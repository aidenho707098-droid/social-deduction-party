// The room's visual style, against a REAL server: default, host-only,
// reaches everyone at once, late joiners and reconnects, and never touches
// the game (no room update, no change to phase or roles).
//
//   node server/theme.selftest.mjs

import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { THEME_IDS, DEFAULT_THEME } from "./themes.js";
import { THEMES } from "../client/src/theme/themes.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const { io } = createRequire(path.join(here, "../client/package.json"))("socket.io-client");
const PORT = 3977;
let failures = 0;
const check = (name, cond, detail = "") => {
  if (!cond) failures++;
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}${detail ? `  — ${detail}` : ""}`);
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const connect = () => new Promise((ok) => {
  const s = io(`http://localhost:${PORT}`, { transports: ["websocket"], forceNew: true });
  s.log = [];
  s.onAny((ev, data) => s.log.push([ev, data]));
  s.on("connect", () => ok(s));
});
const call = (s, ev, data) => new Promise((ok) => s.timeout(4000).emit(ev, data, (e, r) => ok(e ? { error: "timeout" } : r)));

const server = spawn(process.execPath, ["index.js"], { cwd: here, env: { ...process.env, PORT: String(PORT), OPENAI_API_KEY: "" }, stdio: "ignore" });
try {
  check("client and server list the same themes", JSON.stringify(THEMES.map((t) => t.id)) === JSON.stringify(THEME_IDS));
  const [host, a, b, late] = await Promise.all([connect(), connect(), connect(), connect()]);

  const made = await call(host, "create_room", { name: "Host" });
  const code = made.room.code;
  check("new rooms default to Paper", made.room.theme === "paper" && DEFAULT_THEME === "paper");
  const other = await call(late, "create_room", { name: "X", theme: "classic" });
  check("the host's saved choice is used", other.room.theme === "classic");
  const junk = await call(late, "create_room", { name: "X", theme: "<b>" });
  check("an unknown saved choice falls back to Paper", junk.room.theme === "paper");

  const ja = await call(a, "join_room", { code, name: "A" });
  await call(b, "join_room", { code, name: "B" });
  check("a non-host cannot change it", !!(await call(a, "set_theme", { code, theme: "classic" })).error);
  check("an unknown theme is refused", !!(await call(host, "set_theme", { code, theme: "neon" })).error);

  await call(host, "start_game", { code, gameId: "imposter", options: { imposterCount: 1, category: "Animals" } });
  await wait(200);
  const before = a.log.filter(([e]) => e === "room_update").at(-1)[1];
  for (const s of [host, a, b]) s.log.length = 0;
  check("the host can change it mid-game", (await call(host, "set_theme", { code, theme: "classic" })).ok);
  await wait(200);
  check("everyone gets it at once", [host, a, b].every((s) => s.log.some(([e, d]) => e === "theme_update" && d.theme === "classic")));
  check("nothing else is sent (role and game untouched)", [host, a, b].every((s) => s.log.length === 1));

  a.close();
  const back = await connect();
  const res = await call(back, "resume_session", { code, playerId: ja.playerId, token: ja.token });
  check("a reconnecting player gets it", res.room?.theme === "classic");
  check("the round carried on", res.room?.game?.phase === before.game.phase && res.room?.game?.roundIndex === before.game.roundIndex);

  // New players can only join in the lobby (an existing rule).
  host.emit("back_to_lobby", { code });
  await wait(150);
  const jl = await call(late, "join_room", { code, name: "Late" });
  check("a late joiner gets it", jl.room?.theme === "classic", jl.error);
} finally {
  server.kill();
}
console.log(failures ? `\n${failures} failed` : "\nAll passed");
process.exit(failures ? 1 : 0);
