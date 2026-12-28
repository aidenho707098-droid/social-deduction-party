import { useEffect, useState } from 'react'
import CountUp from '../games/CountUp'
import { useTheme } from './themeContext'
import { ENTRY_DELAY_MS } from './useRankSlide'

// A total that Paper counts up from what it was before this round (`from`),
// in step with useRankSlide. Classic shows a plain number, or counts up from
// zero where it always did (`classicCounts`).
export default function ThemedPoints({ value, from = 0, delay = ENTRY_DELAY_MS, classicCounts = false }) {
  const { isPaper } = useTheme()
  const [started, setStarted] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setStarted(true), delay)
    return () => clearTimeout(t)
  }, [delay])
  if (!isPaper) return classicCounts ? <CountUp value={value} /> : <>{value}</>
  return <CountUp value={started ? value : from} from={from} />
}
