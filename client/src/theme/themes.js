// The visual themes. Plain data; the visual values themselves are CSS
// tokens in tokens.css, keyed by the same ids.
//
// `variant` is what shared components switch on. A new theme can reuse an
// existing variant and only bring new tokens.

export const THEMES = [
  { id: 'paper', name: 'Paper', blurb: 'Cut-out shapes and faces', variant: 'paper' },
  { id: 'classic', name: 'Classic', blurb: 'Soft and simple', variant: 'classic' },
]

export const themeById = (id) => THEMES.find((t) => t.id === id) ?? null
