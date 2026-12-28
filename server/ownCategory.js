// "Make your own" categories: a host-typed list of names/words, no AI.
//
// The host keeps their lists in their own browser (localStorage) and sends
// ONE to the server only when they select it in a setup screen. The server
// re-validates it here (never trusts the client), converts it into the
// same batch shape the game already accepts for its AI custom content, and
// keeps it on the room. Only the NAME is ever broadcast — the list itself
// reaches players solely through each game's normal private/public views
// (e.g. the Imposter crew sees one word, the imposter only the name).
//
// Keep LIMITS and the rules in validateOwnCategory() in sync with
// client/src/games/ownCategories.js (own-category.selftest.mjs checks both).

import { CATEGORY_NAMES as IMPOSTER_BUILTIN } from "./games/imposter.js";
import { AI_CONTENT_RESERVED as FAKE_ARTIST_BUILTIN } from "./games/fake-artist.js";
import { CATEGORY_KEYS as WHO_KEYS, CATEGORY_NAME as WHO_NAMES } from "./games/whoAmIBank.js";

export const OWN_LIMITS = {
  nameMax: 30,
  entryMax: 40,
  entriesMax: 100,
  entriesMin: 5,
  perGamePerRoom: 20,
};

export const OWN_CATEGORY_GAMES = ["imposter", "who-am-i", "fake-artist"];

const RESERVED = {
  imposter: IMPOSTER_BUILTIN,
  "fake-artist": FAKE_ARTIST_BUILTIN,
  "who-am-i": [...WHO_KEYS, ...Object.values(WHO_NAMES)],
};

// Control and invisible formatting characters (zero-width, bidi overrides).
const INVISIBLE = new RegExp(
  '[' +
    [[0x00, 0x1f], [0x7f, 0x9f], [0x200b, 0x200f], [0x202a, 0x202e], [0x2066, 0x2069]]
      .map(([a, b]) => String.fromCharCode(a) + '-' + String.fromCharCode(b))
      .join('') +
    ']',
  'g',
)

// Plain text only: collapse whitespace (tabs, newlines) and drop control
// characters. React renders it as text, so markup stays inert either way.
function clean(raw) {
  return String(raw ?? "")
    .replace(INVISIBLE, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// { ok: true, name, entries } or { ok: false, error }. `minEntries` lets
// Who Am I? demand one entry per player.
export function validateOwnCategory({ name, entries } = {}, { minEntries = OWN_LIMITS.entriesMin } = {}) {
  const cleanName = clean(name);
  if (!cleanName) return { ok: false, error: "Give your category a name." };
  if (cleanName.length > OWN_LIMITS.nameMax) {
    return { ok: false, error: `Keep the name to ${OWN_LIMITS.nameMax} characters.` };
  }
  if (cleanName.startsWith("__")) return { ok: false, error: "Pick a different name." };
  if (!Array.isArray(entries)) return { ok: false, error: "Add some entries." };
  // Generous pre-cap on raw rows so a giant payload is rejected before any
  // per-entry work.
  if (entries.length > OWN_LIMITS.entriesMax * 3) {
    return { ok: false, error: `At most ${OWN_LIMITS.entriesMax} entries.` };
  }

  const out = [];
  const seen = new Set();
  for (const raw of entries) {
    if (typeof raw !== "string") return { ok: false, error: "Entries must be text." };
    const e = clean(raw);
    if (!e) continue; // blank rows are ignored
    if (e.length > OWN_LIMITS.entryMax) {
      return { ok: false, error: `“${e.slice(0, 20)}…” is over ${OWN_LIMITS.entryMax} characters.` };
    }
    const key = e.toLowerCase();
    if (seen.has(key)) return { ok: false, error: `“${e}” is in the list twice.` };
    seen.add(key);
    out.push(e);
  }
  if (out.length > OWN_LIMITS.entriesMax) {
    return { ok: false, error: `At most ${OWN_LIMITS.entriesMax} entries.` };
  }
  const need = Math.max(OWN_LIMITS.entriesMin, minEntries);
  if (out.length < need) {
    return { ok: false, error: `Needs at least ${need} entries (has ${out.length}).` };
  }
  return { ok: true, name: cleanName, entries: out };
}

export function reservedNameFor(gameId, name) {
  const key = name.toLowerCase();
  return (RESERVED[gameId] ?? []).some((n) => n.toLowerCase() === key);
}

// The same batch shape each game already takes for AI content.
export function toGameBatch(gameId, { name, entries }) {
  switch (gameId) {
    case "imposter":
      return { name, words: entries, own: true };
    case "who-am-i":
      return { name, identities: entries.map((e) => ({ name: e, alts: [] })), own: true };
    case "fake-artist":
      // The Fake Artist's hint is normally the category; for a list the
      // host made, that's the category's own name.
      return { name, entries: entries.map((word) => ({ word, category: name })), own: true };
    default:
      return null;
  }
}

// Add or replace (same name, case-insensitive) on the room.
export function addOwnCategory(room, gameId, batch) {
  room.ownContent ??= {};
  const list = (room.ownContent[gameId] ??= []);
  const key = batch.name.toLowerCase();
  const i = list.findIndex((c) => c.name.toLowerCase() === key);
  if (i !== -1) {
    list[i] = batch;
    return { ok: true };
  }
  if (list.length >= OWN_LIMITS.perGamePerRoom) {
    return { error: `This room already has ${OWN_LIMITS.perGamePerRoom} of your categories for this game.` };
  }
  list.push(batch);
  return { ok: true };
}

// The host deleted (or renamed) it in their browser: drop it from every
// game in this room. Returns true if anything was removed.
export function removeOwnCategory(room, name) {
  const key = String(name ?? "").trim().toLowerCase();
  let removed = false;
  for (const gid of Object.keys(room?.ownContent ?? {})) {
    const before = room.ownContent[gid].length;
    room.ownContent[gid] = room.ownContent[gid].filter((c) => c.name.toLowerCase() !== key);
    if (room.ownContent[gid].length !== before) removed = true;
  }
  return removed;
}

export function ownContentFor(room, gameId) {
  return room?.ownContent?.[gameId] ?? [];
}

// Names only, for the public room view.
export function publicOwnContent(room) {
  return Object.fromEntries(
    Object.entries(room?.ownContent ?? {}).map(([gid, list]) => [gid, list.map((c) => c.name)]),
  );
}
