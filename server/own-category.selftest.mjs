// "Make your own" categories: validator parity (client vs server) plus an
// end-to-end run against a REAL server with the AI key removed, driving
// Imposter, Who Am I? and Fake Artist (standalone and via Tournament Mode)
// with a 5-name "Friends" list over real sockets.
//
//   node server/own-category.selftest.mjs

import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { validateOwnCategory, OWN_LIMITS as SERVER_LIMITS } from "./ownCategory.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(path.join(here, "../client/package.json"));
const { io } = require("socket.io-client");

let failures = 0;
function check(name, cond, detail = "") {
  if (!cond) failures++;
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}${detail ? `  — ${detail}` : ""}`);
}

const FRIENDS = ["Alex", "Bea", "Cam", "Dani", "Eli"];

// ---------------------------------------------------------------------------
// 1. Rules — server validator, and the client editor's check agreeing.
// ---------------------------------------------------------------------------
{
  // The client module imports React only for its hook; stub nothing — the
  // pure functions don't touch it at import time beyond the import itself.
  const client = await import("../client/src/games/ownCategories.js").catch(() => null);

  const ok = validateOwnCategory({ name: "  Friends ", entries: ["Alex", " Bea ", "", "Cam", "Dani", "Eli"] });
  check("trims and ignores blank rows", ok.ok && ok.name === "Friends" && ok.entries.length === 5 && ok.entries[1] === "Bea");
  check("rejects duplicates ignoring case", !validateOwnCategory({ name: "F", entries: [...FRIENDS, "alex"] }).ok);
  check("needs 5 entries", !validateOwnCategory({ name: "F", entries: FRIENDS.slice(0, 4) }).ok);
  check("Who Am I? needs one per player", !validateOwnCategory({ name: "F", entries: FRIENDS }, { minEntries: 6 }).ok);
  check("name max 30", !validateOwnCategory({ name: "x".repeat(31), entries: FRIENDS }).ok);
  check("entry max 40", !validateOwnCategory({ name: "F", entries: [...FRIENDS, "y".repeat(41)] }).ok);
  const hundredOne = Array.from({ length: 101 }, (_, i) => `P${i}`);
  check("max 100 entries", !validateOwnCategory({ name: "F", entries: hundredOne }).ok);
  check("100 entries is fine", validateOwnCategory({ name: "F", entries: hundredOne.slice(0, 100) }).ok);
  check("non-string entry rejected", !validateOwnCategory({ name: "F", entries: [...FRIENDS, { x: 1 }] }).ok);
  const markup = validateOwnCategory({ name: "<b>F</b>", entries: [...FRIENDS.slice(0, 4), "<img src=x onerror=alert(1)>"] });
  check("markup is kept as plain text (React renders it inert)", markup.ok && markup.entries[4].startsWith("<img"));

  if (client) {
    const L = client.OWN_LIMITS;
    check(
      "client and server limits match",
      L.nameMax === SERVER_LIMITS.nameMax && L.entryMax === SERVER_LIMITS.entryMax &&
        L.entriesMax === SERVER_LIMITS.entriesMax && L.entriesMin === SERVER_LIMITS.entriesMin,
    );
    const c = client.checkOwnCategory({ name: "Friends", rows: [...FRIENDS, "ALEX", ""] });
    check("client flags both duplicate rows", c.duplicateRows.has(0) && c.duplicateRows.has(5) && c.problems.length > 0);
    const c2 = client.checkOwnCategory({ name: "Friends", rows: ["Alex", "Bea", "", "Cam", "Dani", "Eli", "Fin"] });
    check("client live count", c2.count === 6 && c2.need === 5 && c2.problems.length === 0);
    check("client paste split on lines and commas", client.splitPasted("Alex, Bea\nCam\r\nDani,Eli").filter(Boolean).length === 5);
    check(
      "client Who Am I? floor explains itself",
      client.checkOwnCategory({ name: "F", rows: FRIENDS }, { minEntries: 7 }).problems.some((p) => /one per player/.test(p)),
    );
  } else {
    check("client module importable for parity check", false);
  }
}

// ---------------------------------------------------------------------------
// 2. End to end, AI key removed.
// ---------------------------------------------------------------------------
const PORT = 3990 + Math.floor(Math.random() * 8);
const URL = `http://localhost:${PORT}`;
const server = spawn(process.execPath, ["index.js"], {
  cwd: here,
  env: { ...process.env, PORT: String(PORT), OPENAI_API_KEY: "", ADMIN_TOKEN: "" },
  stdio: ["ignore", "pipe", "pipe"],
});
let serverLog = "";
server.stdout.on("data", (d) => (serverLog += d));
server.stderr.on("data", (d) => (serverLog += d));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitForServer() {
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(`${URL}/health`)).ok) return true;
    } catch {}
    await sleep(150);
  }
  return false;
}

function client(label) {
  const s = io(URL, { transports: ["websocket"], forceNew: true });
  const got = []; // every payload this socket received, for the privacy scan
  s.onAny((event, payload) => got.push({ event, payload }));
  const ask = (ev, data) =>
    new Promise((res) => s.timeout(5000).emit(ev, data, (err, r) => res(err ? { error: "timeout" } : r)));
  const next = (ev, pred = () => true) =>
    new Promise((res) => {
      const h = (p) => {
        if (pred(p)) {
          s.off(ev, h);
          res(p);
        }
      };
      s.on(ev, h);
    });
  return { s, got, ask, next, label };
}

// Payloads that contain the WHOLE list (every Friends entry) — must never
// reach a non-host socket.
function sawWholeList(c) {
  return c.got.some(({ payload }) => {
    const text = JSON.stringify(payload ?? "");
    return FRIENDS.every((n) => text.includes(`"${n}"`));
  });
}

try {
  check("server boots with the AI key removed", await waitForServer(), serverLog.slice(-300));

  const host = client("host");
  await new Promise((r) => host.s.on("connect", r));
  const created = await host.ask("create_room", { name: "Host" });
  const code = created.room.code;
  check("AI is reported off", created.room.aiContentEnabled === false);

  const players = [];
  for (const n of ["P1", "P2", "P3"]) {
    const p = client(n);
    await new Promise((r) => p.s.on("connect", r));
    const j = await p.ask("join_room", { code, name: n });
    p.playerId = j.playerId;
    players.push(p);
  }

  // ---- registering ----
  const dup = await host.ask("own_category_use", { code, gameId: "imposter", name: "Friends", entries: [...FRIENDS, "alex"] });
  check("server rejects duplicates", Boolean(dup.error), dup.error);
  const notHost = await players[0].ask("own_category_use", { code, gameId: "imposter", name: "Friends", entries: FRIENDS });
  check("non-host can't register", Boolean(notHost.error));
  const builtin = await host.ask("own_category_use", { code, gameId: "imposter", name: "animals", entries: FRIENDS });
  check("can't shadow a built-in name", Boolean(builtin.error), builtin.error);
  const tooFewWho = await host.ask("own_category_use", {
    code, gameId: "who-am-i", name: "Duo", entries: ["A", "B", "C", "D", "E"],
  });
  check("Who Am I? with 4 players accepts 5 entries", tooFewWho.ok === true);

  const roomAfter = host.next("room_update", (r) => (r.ownContent?.imposter ?? []).includes("Friends"));
  const reg = await host.ask("own_category_use", { code, gameId: "imposter", name: " Friends ", entries: FRIENDS });
  check("register Friends for Imposter (AI off)", reg.ok && reg.name === "Friends", JSON.stringify(reg));
  const pub = await roomAfter;
  check("room update carries only the NAME", JSON.stringify(pub.ownContent) === JSON.stringify({ "who-am-i": ["Duo"], imposter: ["Friends"] }));

  // ---- Imposter: 5 games, no repeat until all 5 used; imposter sees name ----
  const words = [];
  let imposterSawName = true;
  let crewWordsInList = true;
  for (let round = 0; round < 6; round++) {
    const roles = [host, ...players].map((c) => c.next("your_role"));
    const st = await host.ask("start_game", { code, gameId: "imposter", options: { imposterCount: 1, category: "Friends" } });
    if (!st.ok) {
      check(`imposter start ${round + 1}`, false, st.error);
      break;
    }
    const got = await Promise.all(roles);
    const crew = got.filter((r) => r.role === "crew");
    const imp = got.filter((r) => r.role === "imposter");
    if (!(imp.length === 1 && imp[0].category === "Friends" && !imp[0].word)) imposterSawName = false;
    if (!crew.every((r) => FRIENDS.includes(r.word) && r.word === crew[0].word)) crewWordsInList = false;
    words.push(crew[0].word);
    await host.ask("back_to_lobby", { code });
    host.s.emit("back_to_lobby", { code });
    await sleep(80);
  }
  check("imposter sees the category name, not the word", imposterSawName);
  check("crew gets one word from the list", crewWordsInList);
  check("no repeats until every entry is used", new Set(words.slice(0, 5)).size === 5, words.join(","));

  // ---- Fake Artist ----
  await host.ask("own_category_use", { code, gameId: "fake-artist", name: "Friends", entries: FRIENDS });
  const faRoles = [host, ...players].map((c) => c.next("your_role", (r) => r?.fakeArtist));
  const fa = await host.ask("start_game", { code, gameId: "fake-artist", options: { rounds: 2, categories: ["Friends"] } });
  check("Fake Artist starts with Friends", fa.ok, fa.error);
  if (fa.ok) {
    const r = await Promise.race([Promise.all(faRoles), sleep(4000).then(() => null)]);
    if (r) {
      const fake = r.map((x) => x.fakeArtist).filter((x) => x.role === "imposter");
      const artists = r.map((x) => x.fakeArtist).filter((x) => x.role === "artist");
      check("Fake Artist's hint is the category name", fake.length === 1 && fake[0].category === "Friends" && !fake[0].word);
      check("artists get a word from the list", artists.every((a) => FRIENDS.includes(a.word)));
    } else check("Fake Artist roles arrived", false);
  }
  host.s.emit("back_to_lobby", { code });
  await sleep(150);

  // ---- Who Am I? ----
  await host.ask("own_category_use", { code, gameId: "who-am-i", name: "Friends", entries: FRIENDS });
  const whoRoles = [host, ...players].map((c) => c.next("your_role", (r) => r?.whoAmI));
  const who = await host.ask("start_game", { code, gameId: "who-am-i", options: { rounds: 1, categories: ["Friends"] } });
  check("Who Am I? starts with Friends", who.ok, who.error);
  if (who.ok) {
    const r = (await Promise.race([Promise.all(whoRoles), sleep(4000).then(() => null)]))?.map((x) => x.whoAmI);
    if (r) {
      const mine = r.map((x) => x.myCategory);
      const others = r.flatMap((x) => x.identities.filter((i) => i.identity).map((i) => i.identity.name));
      check("Who Am I? labels it Friends", mine.every((m) => m === "Friends"), mine.join(","));
      check("Who Am I? identities come from the list", others.length > 0 && others.every((n) => FRIENDS.includes(n)));
      check("nobody sees their own identity", r.every((x) => !x.myIdentity));
    } else check("Who Am I? roles arrived", false);
  }
  host.s.emit("back_to_lobby", { code });
  await sleep(150);

  // ---- Tournament Mode ----
  const tc = await host.ask("tournament_configure", {
    code, mode: "manual", lineup: ["imposter", "fake-artist"],
    lineupSettings: [{ imposterCount: 1, category: "Friends" }, { rounds: 1, categories: ["Friends"] }],
    totalGames: 2,
  });
  check("tournament accepts a Friends slot", tc.ok, tc.error);
  host.s.emit("tournament_start", { code });
  await sleep(200);
  const tRoles = [host, ...players].map((c) => c.next("your_role"));
  const ts = await host.ask("tournament_intro_start", { code });
  check("tournament game starts", ts.ok, ts.error);
  if (ts.ok) {
    const r = await Promise.race([Promise.all(tRoles), sleep(4000).then(() => null)]);
    check("tournament Imposter plays from Friends", r && r.some((x) => x.role === "imposter" && x.category === "Friends") && r.filter((x) => x.role === "crew").every((x) => FRIENDS.includes(x.word)));
  }
  host.s.emit("tournament_end", { code });
  await sleep(150);

  // ---- Page refresh: host reconnects, Friends is still in the room ----
  const sess = created;
  host.s.disconnect();
  const host2 = client("host-refreshed");
  await new Promise((r) => host2.s.on("connect", r));
  const resumed = await host2.ask("resume_session", { code, playerId: sess.playerId, token: sess.token });
  check("host resumes after refresh", !resumed.error, resumed.error);
  check("Friends still registered after refresh", (resumed.room?.ownContent?.imposter ?? []).includes("Friends"));
  const again = await host2.ask("start_game", { code, gameId: "imposter", options: { imposterCount: 1, category: "Friends" } });
  check("can start with Friends after refresh", again.ok, again.error);

  // ---- Deleting it in the browser forgets it in the room (all games) ----
  await host2.ask("back_to_lobby", { code });
  host2.s.emit("back_to_lobby", { code });
  await sleep(150);
  const nonHostRemove = await players[0].ask("own_category_remove", { code, name: "Friends" });
  check("non-host can't remove", Boolean(nonHostRemove.error));
  const gone = host2.next("room_update", (r) => !Object.values(r.ownContent ?? {}).flat().includes("Friends"));
  const rm = await host2.ask("own_category_remove", { code, name: "friends" });
  check("host removes Friends", rm.ok);
  check("Friends gone from every game in the room", Boolean(await Promise.race([gone, sleep(2000).then(() => null)])));
  const after = await host2.ask("start_game", { code, gameId: "imposter", options: { imposterCount: 1, category: "Friends" } });
  check("can't start with a removed category", Boolean(after.error), after.error);

  // ---- Privacy: the full list never reached a non-host player ----
  for (const p of players) check(`${p.label} never received the whole list`, !sawWholeList(p));

  for (const c of [host2, ...players]) c.s.disconnect();
} catch (err) {
  check("e2e run", false, err.stack);
} finally {
  server.kill();
}

console.log(failures ? `\n${failures} FAILED` : "\nAll own-category checks passed.");
process.exit(failures ? 1 : 0);
