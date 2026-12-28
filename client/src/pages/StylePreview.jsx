import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CATALOG } from '../games/catalog'
import { accentHex } from '../games/gamePalette'
import CountUp from '../games/CountUp'
import { PLAYER_COLORS } from '../playerColors'
import { PlayerDot } from '../PlayerDot'
import Confetti from '../tournament/Confetti'
import PaperScene from '../theme/PaperScene'
import PhaseSheet from '../theme/PhaseSheet'
import PlayerAvatar from '../theme/PlayerAvatar'
import RevealCard from '../theme/RevealCard'
import ThemePicker from '../theme/ThemePicker'
import { useTheme, useThemeOverride } from '../theme/themeContext'
import { useRankSlide } from '../theme/useRankSlide'
import './StylePreview.css'

// /style-preview: sample screens for judging the themes. Everything on it is
// made up and local: it never talks to the server or touches a room.
//   ?theme=paper|classic  ?tab=lobby|role|vote|scores|pieces

const NAMES = [
  'Alexandria-Josephine', 'Bo', 'Maximilian Featherst', 'Priya', 'WWWWWWWWWWWWWWWWWWWW',
  'Tom', 'Oluwaseun Adebayo', 'Zoë', 'Christopher Robinson', 'Kai',
]
const PLAYERS = NAMES.map((name, i) => ({ id: `sample-${i}`, name, color: PLAYER_COLORS[i].id }))
const ME = PLAYERS[0].id
const TABS = [
  ['lobby', 'Lobby', 'imposter'],
  ['role', 'Role', 'imposter'],
  ['vote', 'Vote', 'would-you-rather'],
  ['scores', 'Scores', 'emoji-movie'],
  ['pieces', 'Pieces', 'black-magic'],
]

export default function StylePreview() {
  const [params, setParams] = useSearchParams()
  const theme = params.get('theme') === 'classic' ? 'classic' : 'paper'
  const tab = TABS.find(([id]) => id === params.get('tab')) ?? TABS[0]
  useThemeOverride(theme)
  const set = (next) => setParams({ theme, tab: tab[0], ...next }, { replace: true })

  return (
    <>
      <div className="sprev-bar">
        <div className="sprev-switch" role="group" aria-label="Theme">
          {['classic', 'paper'].map((id) => (
            <button key={id} type="button" aria-pressed={theme === id} onClick={() => set({ theme: id })}>
              {id === 'paper' ? 'Paper' : 'Classic'}
            </button>
          ))}
        </div>
        <div className="sprev-tabs" role="group" aria-label="Sample screen">
          {TABS.map(([id, label]) => (
            <button key={id} type="button" aria-pressed={tab[0] === id} onClick={() => set({ tab: id })}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <PhaseSheet phaseKey={tab[0]} color={accentHex(tab[2])} />
      {tab[0] === 'lobby' && <SampleLobby theme={theme} onTheme={(id) => set({ theme: id })} />}
      {tab[0] === 'role' && <SampleRole />}
      {tab[0] === 'vote' && <SampleVote />}
      {tab[0] === 'scores' && <SampleScores />}
      {tab[0] === 'pieces' && <Pieces />}
    </>
  )
}

function SampleLobby({ theme, onTheme }) {
  const [count, setCount] = useState(10)
  return (
    <div className="screen">
      <PaperScene />
      <div className="lobby-header">
        <span className="label">Room Code</span>
        <div className="room-code">PLAY</div>
      </div>
      <div className="player-section">
        <span className="label">Players ({count})</span>
        <ul className="player-list">
          {PLAYERS.slice(0, count).map((p) => (
            <li key={p.id} className="player-item">
              <PlayerAvatar color={p.color} seed={p.id} size={38} />
              {p.name}
              {p.id === ME && ' (you)'}
            </li>
          ))}
        </ul>
      </div>
      <div>
        <span className="label">Visual style</span>
        <ThemePicker value={theme} onChange={onTheme} />
      </div>
      <div className="stack">
        <button className="btn btn-start">▶ Start Game</button>
        <button className="btn btn-secondary">🏆 Tournament Mode</button>
        <button className="btn btn-text" onClick={() => setCount((n) => (n === 10 ? 3 : 10))}>
          Show {count === 10 ? 3 : 10} players
        </button>
      </div>
    </div>
  )
}

const ROLES = {
  crew: { tone: 'violet', icon: '✅', title: 'The secret word is:', big: 'Hippopotamus' },
  imposter: { tone: 'coral', icon: '🕵️', title: 'You are the Imposter!', text: "Category: Animals. You don't know the word. Listen closely and bluff." },
}

function SampleRole() {
  const [run, setRun] = useState(0)
  // The role "arrives" a moment after the phase starts, as in a real round.
  const [role, setRole] = useState(null)
  const [next, setNext] = useState('crew')
  useEffect(() => {
    const t = setTimeout(() => setRole(next), 600)
    return () => clearTimeout(t)
  }, [run, next])
  const deal = (id) => {
    setRole(null)
    setNext(id)
    setRun((n) => n + 1)
  }
  const r = role && ROLES[role]
  return (
    <div className="screen">
      <PaperScene gameId="imposter" />
      <RevealCard
        ready={!!r}
        revealKey={run}
        tone={r?.tone}
        waiting={<p className="hint">Revealing your role…</p>}
      >
        {r && <RoleFace role={r} id={role} />}
      </RevealCard>
      <div className="stack">
        <button className="btn btn-primary" onClick={() => deal('crew')}>Deal a word</button>
        <button className="btn btn-secondary" onClick={() => deal('imposter')}>Deal the Imposter</button>
      </div>
    </div>
  )
}

// Classic draws its own coloured card; in Paper the flipping card is the card.
function RoleFace({ role, id }) {
  const { isPaper } = useTheme()
  const body = (
    <>
      <div className="role-card-icon">{role.icon}</div>
      <h2>{role.title}</h2>
      {role.big && <div className={isPaper ? 'preveal-big' : 'role-word'}>{role.big}</div>}
      {role.text && <p>{role.text}</p>}
    </>
  )
  return isPaper ? body : <div className={`role-card role-card-${id}`}>{body}</div>
}

const VOTE_SECONDS = 30
// Who each sample player votes for (indexes), and when.
const BALLOTS = [null, 4, 4, 1, 1, 4, 4, 2, 4, 1]

function SampleVote() {
  const [mine, setMine] = useState(null)
  const [left, setLeft] = useState(VOTE_SECONDS)
  const [shown, setShown] = useState(false)
  useEffect(() => {
    if (shown) return undefined
    const t = setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000)
    return () => clearInterval(t)
  }, [shown])
  const elapsed = VOTE_SECONDS - left
  const voted = (i) => shown || (i === 0 ? mine !== null : elapsed >= i * 2)
  const tally = PLAYERS.map((_, i) => BALLOTS.filter((b, k) => (k === 0 ? mine : b) === i).length)
  const top = tally.indexOf(Math.max(...tally))

  if (shown) {
    return (
      <div className="screen">
        <PaperScene gameId="imposter" />
        <RevealCard revealKey="result" tone="gold">
          <VoteResult player={PLAYERS[top]} votes={tally[top]} />
        </RevealCard>
        <ul className="player-list">
          {PLAYERS.map((p, i) => ({ p, n: tally[i] }))
            .sort((a, b) => b.n - a.n)
            .map(({ p, n }) => (
              <li key={p.id} className="player-item">
                <PlayerAvatar color={p.color} seed={p.id} expression={n === tally[top] ? 'sad' : n ? 'nervous' : 'happy'} />
                {p.name}
                <span className="vote-count">{n} vote{n === 1 ? '' : 's'}</span>
              </li>
            ))}
        </ul>
        <button className="btn btn-primary" onClick={() => { setShown(false); setLeft(VOTE_SECONDS); setMine(null) }}>
          Vote again
        </button>
      </div>
    )
  }

  return (
    <div className="screen" data-timed="true">
      <h1 className="title">Who&apos;s the Imposter?</h1>
      <div className="wyr-timer">
        <div className={`wyr-timer-fill ${left <= 5 ? 'low' : ''}`} style={{ width: `${(left / VOTE_SECONDS) * 100}%` }} />
      </div>
      <p className="hint center-text">Pick 1 suspect · {PLAYERS.filter((_, i) => voted(i)).length}/10 done · {left}s</p>
      <ul className="player-list">
        {PLAYERS.map((p, i) => (
          <li key={p.id}>
            <button
              type="button"
              className={`vote-btn ${mine === i ? 'vote-btn-selected' : ''}`}
              onClick={() => setMine(mine === i ? null : i)}
            >
              {/* Waiting until that player has voted: public either way. */}
              <PlayerAvatar
                color={p.color}
                seed={p.id}
                expression={voted(i) ? 'happy' : 'waiting'}
                dotClassName="player-cdot-inline"
              />
              <span>{p.name}</span>
              {voted(i) && <span className="vote-count">✓ voted</span>}
            </button>
          </li>
        ))}
      </ul>
      <button className="btn btn-start" onClick={() => setShown(true)}>Reveal the votes</button>
    </div>
  )
}

function VoteResult({ player, votes }) {
  const { isPaper } = useTheme()
  if (!isPaper) {
    return (
      <div className="outcome-banner outcome-win">
        <div className="outcome-title sprev-name">{player.name}</div>
        <div className="outcome-subtitle">{votes} votes</div>
      </div>
    )
  }
  return (
    <>
      <PlayerAvatar color={player.color} seed={player.id} expression="sad" size={84} />
      <p>The group picked</p>
      <div className="preveal-big">{player.name}</div>
      <p>{votes} votes</p>
    </>
  )
}

const START = [340, 310, 290, 260, 240, 210, 180, 150, 120, 90]
const GAINS = [0, 60, 20, 150, 10, 90, 200, 30, 170, 40]

function SampleScores() {
  const { isPaper } = useTheme()
  const [round, setRound] = useState(0)
  const [win, setWin] = useState(0) // 0 = not shown; otherwise which reveal
  const rows = PLAYERS.map((p, i) => ({ ...p, score: START[i] + GAINS.reduce((s, _, k) => s + (k < round ? GAINS[(i + k * 3) % 10] : 0), 0) }))
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
  const board = useRankSlide(rows.map((r) => r.id))
  const mood = (i) => (!win ? 'idle' : i === 0 ? 'happy' : i > 6 ? 'sad' : 'idle')
  return (
    <div className="screen">
      <PaperScene gameId="emoji-movie" />
      <h1 className="title">Leaderboard</h1>
      {win > 0 && (
        <>
          <RevealCard revealKey={win} tone="gold">
            {isPaper ? (
              <>
                <PlayerAvatar color={rows[0].color} seed={rows[0].id} expression="happy" size={92} />
                <p>The winner is</p>
                <div className="preveal-big">{rows[0].name}</div>
              </>
            ) : (
              <div className="outcome-banner outcome-win">
                <div className="outcome-icon">🏆</div>
                <div className="outcome-title sprev-name">{rows[0].name}</div>
              </div>
            )}
          </RevealCard>
          <LateConfetti key={`c${win}`} delay={isPaper ? 850 : 0} />
        </>
      )}
      <div className="wyr-board" ref={board}>
        {rows.map((r, i) => (
          <div key={r.id} data-rank-id={r.id} className={`wyr-board-row ${r.id === ME ? 'wyr-me' : ''}`}>
            <span className="wyr-board-rank">{i + 1}</span>
            <PlayerAvatar color={r.color} seed={r.id} expression={mood(i)} />
            <span className="sprev-name">{r.name}</span>
            <span className="wyr-board-score"><CountUp value={r.score} /></span>
          </div>
        ))}
      </div>
      <div className="stack">
        <button className="btn btn-start" onClick={() => { setWin(0); setRound((n) => (n + 1) % 9) }}>Next round</button>
        <button className="btn btn-secondary" onClick={() => setWin((n) => n + 1)}>Reveal the winner</button>
      </div>
    </div>
  )
}

function LateConfetti({ delay }) {
  const [run, setRun] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setRun(true), delay)
    return () => clearTimeout(t)
  }, [delay])
  return <Confetti run={run} />
}

function Pieces() {
  const { isPaper } = useTheme()
  const [pill, setPill] = useState('One')
  const [sheet, setSheet] = useState(0)
  return (
    <div className="screen">
      <h1 className="title">Pieces</h1>
      <div>
        <span className="label">Expressions</span>
        <div className="sprev-grid">
          {['idle', 'waiting', 'nervous', 'happy', 'sad'].map((e, i) => (
            <span key={e} className="sprev-face">
              <PlayerAvatar color={PLAYER_COLORS[i].id} seed={`sample-${i}`} expression={e} size={52} />
              {e}
            </span>
          ))}
        </div>
      </div>
      <div>
        <span className="label">All 20 player colours</span>
        <div className="sprev-grid">
          {PLAYER_COLORS.map((c) =>
            isPaper ? <PlayerAvatar key={c.id} color={c.id} seed={c.name} size={44} /> : <PlayerDot key={c.id} color={c.id} />
          )}
        </div>
      </div>
      <div className="stack">
        <span className="label">Buttons and inputs</span>
        <button className="btn btn-primary">Primary</button>
        <button className="btn btn-secondary">Secondary</button>
        <button className="btn btn-primary" disabled>Disabled</button>
        <div className="pill-group">
          {['One', 'Two', 'Three'].map((p) => (
            <button key={p} className={`pill ${pill === p ? 'pill-active' : ''}`} onClick={() => setPill(p)}>{p}</button>
          ))}
        </div>
        <input className="input" placeholder="Type here, then switch theme" aria-label="Sample input" />
        <p className="banner">✓ Vote in, tap another pick to change it</p>
      </div>
      {isPaper && (
        <>
          <button className="btn btn-start" onClick={() => setSheet((n) => n + 1)}>Play the phase transition</button>
          <PhaseSheet phaseKey={sheet} color={accentHex(CATALOG[sheet % CATALOG.length].id)} />
          <div className="stack">
            <span className="label">One scene per game</span>
            {CATALOG.map((g) => (
              <figure key={g.id} className="sprev-scene">
                <PaperScene gameId={g.id} />
                <figcaption>{g.name}</figcaption>
              </figure>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
