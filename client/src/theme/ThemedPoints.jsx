import { useEffect, useState } from 'react'
import CountUp from '../games/CountUp'
import { useTheme } from './themeContext'

const DELAY_MS = 450 // in step with useRankSlide's entry

// A total that Classic shows as a plain number and Paper counts up, from
// what it was before this round.
export default function ThemedPoints({ value, from = 0 }) {
  const { isPaper } = useTheme()
  const [started, setStarted] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setStarted(true), DELAY_MS)
    return () => clearTimeout(t)
  }, [])
  if (!isPaper) return <>{value}</>
  return <CountUp value={started ? value : from} from={from} />
}
