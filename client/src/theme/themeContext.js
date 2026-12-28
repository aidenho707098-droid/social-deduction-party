import { createContext, useContext, useEffect } from 'react'
import { themeById } from './themes'

export const ThemeContext = createContext({
  theme: 'classic',
  setOverride: () => {},
  showRoomTheme: () => {},
})

// { theme, isPaper }. Only the shared components in this folder should need
// it: screens use those components and stay theme-free.
export function useTheme() {
  const { theme } = useContext(ThemeContext)
  return { theme, isPaper: themeById(theme)?.variant === 'paper' }
}

// For the room screen: show whatever theme the host has set.
export const useShowRoomTheme = () => useContext(ThemeContext).showRoomTheme

// Forces a theme while the calling page is mounted (the style preview).
export function useThemeOverride(theme) {
  const { setOverride } = useContext(ThemeContext)
  useEffect(() => {
    setOverride(theme)
    return () => setOverride(null)
  }, [theme, setOverride])
}

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
