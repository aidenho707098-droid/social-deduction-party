// The visual themes. Plain data; the visual values themselves are CSS
// tokens in tokens.css, keyed by the same ids.
//
// `variant` is what shared components switch on. A new theme can reuse an
// existing variant and only bring new tokens.

export const THEMES = [
  { id: 'paper', name: 'Paper', blurb: 'Cut-out shapes and faces', variant: 'paper' },
  { id: 'classic', name: 'Classic', blurb: 'Soft and simple', variant: 'classic' },
]

export const DEFAULT_THEME = 'paper'

export const themeById = (id) => THEMES.find((t) => t.id === id) ?? null

// Two things are remembered in this browser:
//   last — the theme last shown here, used by screens outside a room
//   host — what this person last CHOSE as a host, used for rooms they create
// They differ for someone who plays as a guest in a room with another look.
const KEYS = { last: 'party-game:theme', host: 'party-game:host-theme' }

export function loadTheme(which) {
  try {
    const id = localStorage.getItem(KEYS[which])
    return themeById(id) ? id : DEFAULT_THEME
  } catch {
    return DEFAULT_THEME
  }
}

export function saveTheme(which, id) {
  try {
    localStorage.setItem(KEYS[which], id)
  } catch {
    // Storage blocked: it just won't be remembered.
  }
}
