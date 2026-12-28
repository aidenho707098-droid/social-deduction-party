import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTheme } from './themeContext'

// A paper sheet that slides across when `phaseKey` changes. The new phase is
// already mounted underneath and the sheet ignores the pointer, so nothing
// waits for it: timers run and taps land. Classic renders nothing, and so
// does the first real key after null (arriving or reloading isn't a phase).
// `quiet` skips the slide into a phase that has to be watched from its first
// moment.
export default function PhaseSheet({ phaseKey, quiet = false, color = '#5b3e99' }) {
  const { isPaper } = useTheme()
  const [seen, setSeen] = useState(phaseKey)
  const [run, setRun] = useState(0) // 0 = no sheet; otherwise which slide

  if (seen !== phaseKey) {
    setSeen(phaseKey)
    if (isPaper && seen != null && !quiet) setRun((n) => n + 1)
  }

  useEffect(() => {
    if (!run) return undefined
    const t = setTimeout(() => setRun(0), 600)
    return () => clearTimeout(t)
  }, [run])

  if (!run || !isPaper) return null
  return createPortal(
    <div key={run} className="psheet" aria-hidden="true" style={{ '--sheet': color }}>
      <div className="psheet-under" />
      <div className="psheet-top" />
    </div>,
    document.body
  )
}
