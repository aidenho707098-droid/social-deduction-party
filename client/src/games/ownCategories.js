// "Make your own" categories — the host's hand-typed lists. No AI.
//
// Kept in THIS browser's localStorage so the host can reuse them in later
// rooms and in every game that supports them (Imposter, Who Am I?, Fake
// Artist). A list goes to the server only when it's selected on a setup
// screen (the `own_category_use` socket event), and the server validates it
// again. Keep OWN_LIMITS and checkOwnCategory() in sync with
// server/ownCategory.js — server/own-category.selftest.mjs runs both.
import { useSyncExternalStore } from 'react'

export const OWN_LIMITS = {
  nameMax: 30,
  entryMax: 40,
  entriesMax: 100,
  entriesMin: 5,
  savedMax: 50,
}

export const OWN_CATEGORY_GAMES = ['imposter', 'who-am-i', 'fake-artist']

const STORAGE_KEY = 'party-game:own-categories'

// Control and invisible formatting characters (zero-width, bidi overrides).
const INVISIBLE = new RegExp(
  '[' +
    [[0x00, 0x1f], [0x7f, 0x9f], [0x200b, 0x200f], [0x202a, 0x202e], [0x2066, 0x2069]]
      .map(([a, b]) => String.fromCharCode(a) + '-' + String.fromCharCode(b))
      .join('') +
    ']',
  'g',
)

// Same cleanup as the server: plain text, whitespace collapsed.
export function cleanText(raw) {
  return String(raw ?? '')
    .replace(INVISIBLE, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

// Split pasted text into rows: line breaks or commas.
export function splitPasted(text) {
  return String(text ?? '')
    .split(/\r?\n|,/)
    .map((s) => s.trim())
}

// Live check for the editor. Returns:
//   { entries, count, need, duplicateRows:Set<rowIndex>, longRows:Set,
//     problems: string[] (why Save is off; empty = OK to save) }
// `minEntries` raises the floor (Who Am I?: one per player).
// `otherNames` are the host's other saved names (to flag a clash).
export function checkOwnCategory({ name, rows }, { minEntries = 0, otherNames = [] } = {}) {
  const problems = []
  const cleanName = cleanText(name)
  if (!cleanName) problems.push('Give your category a name.')
  else if (cleanName.length > OWN_LIMITS.nameMax) {
    problems.push(`Keep the name to ${OWN_LIMITS.nameMax} characters.`)
  } else if (cleanName.startsWith('__')) problems.push('Pick a different name.')
  else if (otherNames.some((n) => n.toLowerCase() === cleanName.toLowerCase())) {
    problems.push(`You already have a category called “${cleanName}”.`)
  }

  const entries = []
  const firstRowFor = new Map()
  const duplicateRows = new Set()
  const longRows = new Set()
  rows.forEach((raw, i) => {
    const e = cleanText(raw)
    if (!e) return
    if (e.length > OWN_LIMITS.entryMax) longRows.add(i)
    const key = e.toLowerCase()
    if (firstRowFor.has(key)) {
      duplicateRows.add(i)
      duplicateRows.add(firstRowFor.get(key))
      return
    }
    firstRowFor.set(key, i)
    entries.push(e)
  })

  if (duplicateRows.size) problems.push('Remove the duplicate entries (marked in red).')
  if (longRows.size) problems.push(`Keep each entry to ${OWN_LIMITS.entryMax} characters.`)
  if (entries.length > OWN_LIMITS.entriesMax) {
    problems.push(`At most ${OWN_LIMITS.entriesMax} entries.`)
  }
  const need = Math.max(OWN_LIMITS.entriesMin, minEntries)
  if (entries.length < need) {
    const more = need - entries.length
    problems.push(
      minEntries > OWN_LIMITS.entriesMin
        ? `Add ${more} more — Who Am I? needs one per player (${need}).`
        : `Add ${more} more ${more === 1 ? 'entry' : 'entries'} (${need} needed).`,
    )
  }
  return { name: cleanName, entries, count: entries.length, need, duplicateRows, longRows, problems }
}

// ---- storage (per browser) ----------------------------------------------

let cache = null
const listeners = new Set()

function read() {
  if (cache) return cache
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    cache = Array.isArray(raw)
      ? raw.filter(
          (c) => c && typeof c.id === 'string' && typeof c.name === 'string' && Array.isArray(c.entries),
        )
      : []
  } catch {
    cache = [] // private mode / blocked storage: works for this visit only
  }
  return cache
}

function write(next) {
  cache = next
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    // storage full or blocked — still usable until the tab closes
  }
  listeners.forEach((fn) => fn())
}

export function listOwnCategories() {
  return read()
}

// Insert (no id) or update (with id). Returns the saved record.
export function saveOwnCategory({ id, name, entries }) {
  const list = read()
  const record = {
    id: id ?? `own-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    name,
    entries,
    updatedAt: Date.now(),
  }
  const i = list.findIndex((c) => c.id === record.id)
  const next = i === -1 ? [...list, record].slice(-OWN_LIMITS.savedMax) : list.map((c, j) => (j === i ? record : c))
  write(next)
  return record
}

export function deleteOwnCategory(id) {
  write(read().filter((c) => c.id !== id))
}

function subscribe(fn) {
  listeners.add(fn)
  // Another tab edited them.
  const onStorage = (e) => {
    if (e.key === STORAGE_KEY) {
      cache = null
      fn()
    }
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(fn)
    window.removeEventListener('storage', onStorage)
  }
}

export function useOwnCategories() {
  return useSyncExternalStore(subscribe, read)
}
