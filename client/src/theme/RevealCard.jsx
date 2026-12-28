import { useEffect, useState } from 'react'
import { useTheme } from './themeContext'

const FALLBACK_MS = 1500 // a little past --dur-reveal

// A role, vote or winner reveal.
//
//   Classic: just the content, as it was.
//   Paper:   the screen dims, holds a beat, and a paper card flips over.
//
// `ready` says whether the content has arrived. Until then only the card's
// blank back is in the page, and `children` must not be computed either:
// pass null. When it arrives the card flips. A new `revealKey` replays it.
//
// The resting style IS the revealed card. The flip only animates towards
// it, so a skipped, interrupted or hidden-tab animation still ends right.
export default function RevealCard({ ready = true, revealKey = '', tone = 'violet', waiting = null, children }) {
  const { isPaper } = useTheme()
  if (!isPaper) return ready ? children : waiting
  return (
    <PaperReveal key={`${revealKey}:${ready}`} ready={ready} tone={tone} waiting={waiting}>
      {children}
    </PaperReveal>
  )
}

function PaperReveal({ ready, tone, waiting, children }) {
  const [playing, setPlaying] = useState(ready)

  // animationend can be missed (hidden tab, reduced motion): always finish.
  useEffect(() => {
    if (!playing) return undefined
    const t = setTimeout(() => setPlaying(false), FALLBACK_MS)
    return () => clearTimeout(t)
  }, [playing])

  return (
    <div className={`preveal ${playing ? 'preveal-playing' : ''} ${ready ? '' : 'preveal-waiting'}`}>
      {playing && <div className="preveal-dim" />}
      <div className="preveal-card">
        <div className={`preveal-front preveal-${tone}`}>{ready ? children : null}</div>
        {(playing || !ready) && (
          <div className="preveal-back" aria-hidden={ready || undefined}>
            <span className="preveal-mark">?</span>
            {!ready && waiting}
          </div>
        )}
      </div>
    </div>
  )
}
