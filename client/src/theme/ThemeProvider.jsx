import { useCallback, useLayoutEffect, useMemo, useState } from 'react'
import { ThemeContext } from './themeContext'
import { loadTheme, saveTheme, themeById } from './themes'

// Puts the theme on <html data-theme>. Changing it is an attribute change
// plus a context update: nothing remounts, so timers, typed text and game
// state are untouched.
//
// Which theme: a page forcing one (/style-preview, never remembered), else
// the last one shown in this browser, else Paper. In a room, the host's
// setting is shown and remembered through showRoomTheme.
export default function ThemeProvider({ children }) {
  const [override, setOverride] = useState(null)
  const [device, setDevice] = useState(() => loadTheme('last'))
  const active = override ?? device

  // The room's theme becomes this device's last theme, so leaving the room
  // changes nothing on screen.
  const showRoomTheme = useCallback((id) => {
    if (!themeById(id)) return // e.g. a server from before themes
    setDevice(id)
    saveTheme('last', id)
  }, [])

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = active
  }, [active])

  const value = useMemo(() => ({ theme: active, setOverride, showRoomTheme }), [active, showRoomTheme])
  return <ThemeContext value={value}>{children}</ThemeContext>
}

// One part of a page in a fixed theme, whatever the page is using.
export function ThemeScope({ theme, className, children }) {
  const value = useMemo(() => ({ theme, setOverride: () => {}, showRoomTheme: () => {} }), [theme])
  return (
    <ThemeContext value={value}>
      <div data-theme={theme} className={className}>
        {children}
      </div>
    </ThemeContext>
  )
}
