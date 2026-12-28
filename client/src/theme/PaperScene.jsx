import { accentName } from '../games/gamePalette'
import { catalogEntry } from '../games/catalog'
import { useTheme } from './themeContext'

// Layered cut-paper background art. A band of its own at the top of a
// screen or in an empty area: never placed behind text. Classic: nothing.
//
// Which motif a game uses is `scene` in games/catalog.js. A new game picks
// one of these or adds its own: a few flat shapes in a 100 x 100 box.

const TONES = {
  violet: { base: '#5b3e99', mid: '#9a82db', pale: '#dccff2', edge: '#2f2059' },
  coral: { base: '#ff7a50', mid: '#ffab8e', pale: '#ffdccf', edge: '#b8461f' },
  gold: { base: '#f0b429', mid: '#f7cf6c', pale: '#fbe7b5', edge: '#a87410' },
  lilac: { base: '#9a82db', mid: '#bfaeea', pale: '#e2d9f5', edge: '#5a4596' },
}
const CREAM = '#fffaf0'
const INK = '#241f33'
const GOLD = '#f0b429'
const CORAL = '#ff7a50'

const disc = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`
const box = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}Z`

// Each motif: [path, fill] from back to front; t = the game's tones.
const MOTIFS = {
  eye: (t) => [['M4 52 26 28 50 18 76 28 96 52 74 74 50 82 24 74Z', CREAM], [disc(50, 50, 21), t.base], [disc(50, 50, 10), INK], [disc(57, 43, 4), CREAM]],
  scales: (t) => [[box(46, 16, 8, 66), t.edge], ['M26 82H74L68 90H32Z', t.base], [box(12, 20, 76, 7), t.base], ['M4 52H36L28 66H12Z', GOLD], ['M64 44H96L88 58H72Z', CREAM]],
  clapper: (t) => [[box(12, 40, 76, 44), INK], ['M10 36 84 16 88 28 14 48Z', CREAM], ['M26 32 38 28.5 34 42 22 45ZM50 25 62 22 58 36 46 39Z', INK], ['M42 52 64 62 42 73Z', t.base]],
  masks: (t) => [['M42 22 90 28 84 66 64 82 44 62Z', t.mid], ['M8 18 58 14 58 54 36 76 12 56Z', CREAM], ['M18 34 28 32 27 38 19 39ZM38 32 49 32 48 38 39 38Z', INK], ['M22 50Q35 64 48 48Z', t.base]],
  crystal: (t) => [['M26 88 34 70H66L74 88Z', t.edge], [disc(50, 44, 32), t.mid], [disc(44, 38, 20), t.pale], ['M52 24 56 36 68 40 56 44 52 56 48 44 36 40 48 36Z', GOLD]],
  dial: (t) => [['M6 74A44 44 0 0 1 94 74Z', CREAM], ['M50 74 26 37A44 44 0 0 1 50 30Z', t.mid], ['M50 74 50 30A44 44 0 0 1 72 36Z', t.base], ['M46 74 66 36 54 76Z', INK], [disc(50, 74, 8), INK]],
  megaphone: (t) => [['M34 60 44 88 56 86 50 60Z', t.edge], ['M14 40 38 36V64L14 60Z', CREAM], ['M38 36 82 14V86L38 64Z', t.base], ['M82 14 90 18V82L82 86Z', INK]],
  palette: (t) => [['M50 14 84 24 94 50 78 66 62 62 58 84 34 84 10 62 14 32Z', CREAM], [disc(34, 40, 8), CORAL], [disc(58, 32, 8), t.base], [disc(74, 46, 7), GOLD], [disc(32, 62, 7), t.edge]],
  nametag: (t) => [[box(8, 22, 84, 58), CREAM], [box(8, 22, 84, 20), t.base], ['M42 54Q44 46 52 47 60 49 56 57 52 60 51 65H46Q46 58 50 55 52 52 49 52 47 52 47 56ZM46 68H52V73H46Z', INK]],
  bowl: (t) => [['M30 8 50 6 52 28 32 30Z', CREAM], ['M56 14 76 18 72 38 52 34Z', GOLD], ['M8 46H92L80 78 64 88H36L20 78Z', t.base], ['M8 46H92L89 54H11Z', t.edge]],
  potato: (t) => [['M28 30 56 20 82 36 88 62 70 84 38 86 14 68 14 44Z', '#c98a4b'], ['M58 22 66 8 72 10 64 26Z', INK], ['M70 0 74 8 84 8 76 14 78 22 70 17 62 21 65 12Z', t.base], [`${disc(38, 52, 4)}${disc(62, 60, 4)}${disc(48, 70, 3)}`, '#7b4e22']],
  cards: (t) => [['M8 26 42 16 56 70 22 80Z', t.mid], ['M44 18 80 22 74 78 38 74Z', CREAM], ['M60 34 70 48 58 62 48 47Z', t.base]],
  tiles: (t) => [[box(14, 14, 33, 33), t.mid], [box(53, 14, 33, 33), CREAM], [box(14, 53, 33, 33), t.base], [box(53, 53, 33, 33), t.edge]],
  safe: (t) => [[box(12, 14, 76, 68), t.base], [box(22, 24, 56, 48), t.pale], [disc(50, 48, 16), INK], ['M48 34H52V46L62 52 60 56 50 51 40 56 38 52 48 46Z', GOLD], ['M18 82H32V90H18ZM68 82H82V90H68Z', t.edge]],
  bomb: (t) => [['M60 26 74 14 80 20 66 34Z', t.mid], [disc(46, 56, 32), INK], ['M78 2 82 12 92 12 84 18 88 28 78 22 70 27 73 17 66 11 75 11Z', GOLD], ['M24 50A24 24 0 0 1 40 34L43 40A17 17 0 0 0 31 53Z', CREAM]],
  party: (t) => [['M22 86 40 34 68 62Z', t.base], ['M30 63 35 48 54 68 41 74Z', GOLD], [`${disc(66, 24, 7)}${disc(84, 46, 5)}`, CORAL], ['M46 8 54 10 52 20 44 18ZM78 68 88 66 90 74 80 76Z', t.mid]],
}

function Cut({ d, fill, edge }) {
  return (
    <>
      <path d={d} fill={edge} transform="translate(3 3)" />
      <path d={d} fill={fill} />
    </>
  )
}

// `gameId` picks the game's motif and accent; without one, the party hat.
export default function PaperScene({ gameId = null, className = '' }) {
  const { isPaper } = useTheme()
  if (!isPaper) return null
  const t = TONES[gameId ? accentName(gameId) : 'violet']
  const motif = (MOTIFS[catalogEntry(gameId)?.scene] ?? MOTIFS.party)(t)
  return (
    <svg className={`pscene ${className}`} viewBox="0 0 400 112" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <Cut d="M0 74 70 48 150 66 240 40 330 62 400 44V120H0Z" fill={t.pale} edge="#cfc3e6" />
      <Cut d="M0 92 90 70 190 88 290 68 400 86V120H0Z" fill={t.mid} edge={t.edge} />
      <g transform="translate(152 4) rotate(-2 50 50)">
        {motif.map(([d, fill], i) => (
          <Cut key={i} d={d} fill={fill} edge="rgba(36,31,51,0.28)" />
        ))}
      </g>
      <Cut d="M0 104 120 94 260 106 400 98V120H0Z" fill={t.base} edge={t.edge} />
      <path d="M60 14 74 11 77 24 63 27Z" fill={GOLD} />
      <path d="M322 18 334 24 326 34 316 28Z" fill={CORAL} />
    </svg>
  )
}
