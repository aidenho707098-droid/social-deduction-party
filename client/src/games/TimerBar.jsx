// The countdown bar. `pct` is what's left. Classic sizes the fill by width;
// Paper slides a full-width fill instead (--pct), so only a transform moves.
export default function TimerBar({ pct, low = false, className = '' }) {
  return (
    <div className={`wyr-timer ${className}`}>
      <div className={`wyr-timer-fill ${low ? 'low' : ''}`} style={{ width: `${pct}%`, '--pct': `${pct}%` }} />
    </div>
  )
}
