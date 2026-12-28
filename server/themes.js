// The room's visual style. Purely cosmetic: it is stored on the room so
// everyone (late joiners and reconnects included) sees the same look, and
// nothing in any game reads it. Ids match client/src/theme/themes.js.
export const THEME_IDS = ["paper", "classic"];
export const DEFAULT_THEME = "paper";

export const isTheme = (id) => THEME_IDS.includes(id);
export const themeOrDefault = (id) => (isTheme(id) ? id : DEFAULT_THEME);
