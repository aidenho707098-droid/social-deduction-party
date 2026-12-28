import { useLayoutEffect, useMemo, useState } from 'react'
import { ThemeContext } from './themeContext'

// Puts the theme on <html data-theme>. Changing it is an attribute change
// plus a context update: nothing remounts, so timers, typed text and game
// state are untouched.
//
// `theme` is what the app itself uses. It stays Classic until Paper has
// been approved and applied to the real screens; only /style-preview
// overrides it for now.
export default function ThemeProvider({ theme = 'classic', children }) {
  const [override, setOverride] = useState(null)
  const active = override ?? theme

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = active
  }, [active])

  const value = useMemo(() => ({ theme: active, setOverride }), [active])
  return <ThemeContext value={value}>{children}</ThemeContext>
}

// One part of a page in a fixed theme, whatever the page is using.
export function ThemeScope({ theme, className, children }) {
  const value = useMemo(() => ({ theme, setOverride: () => {} }), [theme])
  return (
    <ThemeContext value={value}>
      <div data-theme={theme} className={className}>
        {children}
      </div>
    </ThemeContext>
  )
}
