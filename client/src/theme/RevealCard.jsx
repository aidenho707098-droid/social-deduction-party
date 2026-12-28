import { useEffect, useState } from 'react'
import { useTheme } from './themeContext'

const FALLBACK_MS = 1500 // a little past --dur-reveal

// A role, vote or winner reveal.
//
//   Classic: `classic` (or the content itself), exactly as it always was.
//   Paper:   the screen dims, holds a beat, and a paper card flips over.
//
// `ready` says whether the content has arrived. Until then only the card's
// blank back is in the page, and `children` must not be computed either:
// pass null. When it arrives the card flips. A new `revealKey` replays it. When
// several cards flip together, give only one of them the `dim`. `hold` keeps
// the rest of the screen (the card's later siblings) blank until the flip is
// done, for results that would give the card away.
//
// The resting style IS the revealed card. The flip only animates towards
// it, so a skipped, interrupted or hidden-tab animation still ends right.
export default function RevealCard({ ready = true, revealKey = '', tone = 'violet', waiting = null, dim = true, hold = false, classic, children }) {
  const { isPaper } = useTheme()
  if (!isPaper) return ready ? (classic ?? children) : waiting
  return (
    <PaperReveal key={`${revealKey}:${ready}`} ready={ready} tone={tone} waiting={waiting} dim={dim} hold={hold}>
      {children}
    </PaperReveal>
  )
}

function PaperReveal({ ready, tone, waiting, dim, hold, children }) {
  const [playing, setPlaying] = useState(ready)

  // animationend can be missed (hidden tab, reduced motion): always finish.
  useEffect(() => {
    if (!playing) return undefined
    const t = setTimeout(() => setPlaying(false), FALLBACK_MS)
    return () => clearTimeout(t)
  }, [playing])

  return (
    <div className={`preveal ${playing ? 'preveal-playing' : ''} ${ready ? '' : 'preveal-waiting'} ${hold ? 'preveal-hold' : ''}`}>
      {playing && dim && <div className="preveal-dim" />}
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
