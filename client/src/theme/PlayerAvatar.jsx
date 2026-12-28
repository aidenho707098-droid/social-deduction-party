import { PlayerDot } from '../PlayerDot'
import { resolvePlayerColor } from '../playerColors'
import { useTheme } from './themeContext'

// A player beside their name. Classic: the colour dot. Paper: a cut-paper
// face in the player's colour.
//
// `expression` is idle | waiting | nervous | happy | sad. Pass ONLY what
// everyone at the table can already see (has voted, has won, is the public
// front-runner), never anything from this client's private role: a face is
// visible to anyone glancing at the phone.
//
// `blink` is for screens with no clock running (lobby, waiting, results).
// Extra props (onColor, title) go to the Classic dot; `classic` replaces the
// dot where Classic shows something else (an initial in a circle).
export default function PlayerAvatar({
  color,
  seed = '',
  expression = 'idle',
  size = 34,
  className = '',
  dotClassName = '',
  blink = false,
  classic,
  ...dotProps
}) {
  const { isPaper } = useTheme()
  if (!isPaper) return classic ?? <PlayerDot color={color} className={dotClassName} {...dotProps} />
  return <PaperFace color={color} seed={seed} expression={expression} size={size} className={`${blink ? 'pface-blinks' : ''} ${className}`} />
}

// Same player, same face, on every device: picked from the player id.
function hash(text) {
  let h = 2166136261
  for (const ch of String(text)) h = Math.imul(h ^ ch.codePointAt(0), 16777619)
  return h >>> 0
}

const HEADS = [
  'M12 13 25 8 38 13 42 27 36 40 24 43 12 40 7 27Z',
  'M10 12 39 10 41 38 25 43 9 39Z',
  'M24 7 37 12 42 26 38 39 24 42 11 40 6 25 12 11Z',
  'M9 16 17 9 33 9 41 17 41 35 32 42 16 42 8 34Z',
]
const TOPPERS = [
  'M17 13 21 2 25 10 31 3 32 13Z', // tuft
  'M8 17 7 4 18 10ZM41 17 42 4 31 10Z', // ears
  'M9 14 12 5 35 4 39 13 46 15 45 18 9 18Z', // cap
  'M14 13 25 0 35 12Z', // party hat
  'M23 9 13 3 13 14ZM25 9 36 3 36 14Z', // bow
  'M22 11C20 4 25 1 33 2 33 8 28 11 25 11Z', // leaf
]
const MOUTHS = {
  idle: 'M18 33.5Q24.5 37 31 33.5',
  waiting: 'M20 34.5H29',
  nervous: 'M17 35 20.5 32.5 24 35 27.5 32.5 31 35',
  happy: 'M16.5 31.5H32.5Q31 39.5 24.5 39.5 18 39.5 16.5 31.5Z',
  sad: 'M18 36.5Q24.5 31 31 36.5',
}
const LOOK = { idle: [0, 0.4], waiting: [1.8, -1.6], nervous: [-1.4, 0.6], happy: [0, -0.6], sad: [0, 1.8] }

const INK = '#241f33'
const CREAM = '#fffaf0'

function isLight(hex) {
  const n = /^#[0-9a-f]{6}$/i.test(hex) ? parseInt(hex.slice(1), 16) : 0
  const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  return 0.2126 * lin(n >> 16) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255) > 0.18
}

function PaperFace({ color, seed, expression, size, className }) {
  const hex = resolvePlayerColor(color)
  const h = hash(seed || hex)
  const head = HEADS[h % HEADS.length]
  const topper = TOPPERS[(h >>> 4) % TOPPERS.length]
  const mood = MOUTHS[expression] ? expression : 'idle'
  const [dx, dy] = LOOK[mood]
  const line = isLight(hex) ? INK : CREAM
  return (
    <svg
      className={`pface pface-${mood} ${className}`}
      width={size}
      height={size}
      viewBox="0 0 50 50"
      aria-hidden="true"
      style={{ '--blink-delay': `${-(h % 5200)}ms` }}
    >
      <path d={head} className="pface-shadow" transform="translate(3 3)" />
      <path d={topper} fill={hex} className="pface-topper" />
      <path d={head} fill={hex} />
      <g className="pface-eyes">
        <circle cx="18" cy="24" r="4.6" fill={CREAM} />
        <circle cx="31" cy="24" r="4.6" fill={CREAM} />
        <circle cx={18 + dx} cy={24 + dy} r="2.3" fill={INK} />
        <circle cx={31 + dx} cy={24 + dy} r="2.3" fill={INK} />
      </g>
      <path
        d={MOUTHS[mood]}
        fill={mood === 'happy' ? line : 'none'}
        stroke={line}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {mood === 'nervous' && <path d="M40 13 43.5 19.5 40 22 36.5 19.5Z" fill="#bfe3f2" stroke={INK} strokeWidth="1" />}
    </svg>
  )
}
