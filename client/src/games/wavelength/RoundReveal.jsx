import { useEffect } from 'react'
import Spectrum from './Spectrum'
import InlineAvatar from '../../theme/InlineAvatar'
import OutcomeCard from '../../theme/OutcomeCard'
import RevealCard from '../../theme/RevealCard'
import ThemedPoints from '../../theme/ThemedPoints'
import { AFTER_REVEAL_MS } from '../../theme/useRankSlide'
import { useScoreSlide } from '../../theme/useScoreSlide'
import { playerColorMap } from '../../playerColors'
import { useSound } from '../../sound/SoundContext'

const CLS_LABEL = { exact: 'Exact!', close: 'Close', miss: 'Off' }

function shortLabel(name) {
  return (name || '?').trim().slice(0, 3).toUpperCase()
}

export default function RoundReveal({ game, players = [], myId, isHost, onNext }) {
  const nameById = Object.fromEntries(players.map((p) => [p.id, p.name]))
  const colorById = playerColorMap(players)
  const nameOf = (id) => nameById[id] ?? 'Someone'
  const r = game.result
  const isLastRound = game.roundIndex + 1 >= game.totalRounds
  const { play } = useSound()

  useEffect(() => {
    if (r?.skipped) return
    play('reveal')
    if (r?.exactCount > 0) {
      const t = setTimeout(() => play('correct'), 650) // land the needle first
      return () => clearTimeout(t)
    }
    return undefined
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (r?.skipped) {
    return (
      <div className="screen">
        <p className="wyr-round">Round {game.roundIndex + 1} — skipped</p>
        <OutcomeCard
          round
          win={false}
          icon="⏭️"
          title="No clue this round"
          subtitle="Nobody scored — on to the next one."
        />
        <Leaderboard game={game} nameOf={nameOf} colorById={colorById} myId={myId} />
        {isHost ? (
          <button className="btn btn-primary" onClick={onNext}>
            {isLastRound ? 'See Final Results' : 'Next Round'}
          </button>
        ) : (
          <p className="hint center-text waiting">Waiting for the host to continue…</p>
        )}
      </div>
    )
  }

  const guessMarkers = r.rows
    .filter((row) => row.guess != null)
    .map((row) => ({
      id: row.playerId,
      value: row.guess,
      color: colorById[row.playerId],
      label: shortLabel(nameOf(row.playerId)),
      cls: row.cls,
    }))

  return (
    <div className="screen">
      <p className="wyr-round">Round {game.roundIndex + 1} results</p>

      <RevealCard
        hold
        revealKey={game.roundIndex}
        tone="coral"
        classic={
          <div className="wv-reveal-head">
            <span className="wv-clue-cat">{r.category}</span>
            <p className="wv-clue-text">"{r.clue}"</p>
            <span className="wv-clue-by">
              <InlineAvatar color={colorById[r.clueGiverId]} seed={r.clueGiverId} size={24} />
              {nameOf(r.clueGiverId)} was aiming for <strong>{r.target}</strong>
            </span>
          </div>
        }
      >
        <p>{r.category}</p>
        <h2>"{r.clue}"</h2>
        <p>{nameOf(r.clueGiverId)} was aiming for</p>
        <div className="preveal-big">{r.target}</div>
      </RevealCard>

      <Spectrum
        min={r.min}
        max={r.max}
        poleA={r.poleA}
        poleB={r.poleB}
        target={r.target}
        guesses={guessMarkers}
        animate
      />

      <div>
        <span className="label">Guesses</span>
        <div className="wyr-board">
          {r.rows.map((row) => (
            <div
              key={row.playerId}
              className={`wyr-board-row ${row.playerId === myId ? 'wyr-me' : ''}`}
            >
              <span>
                <InlineAvatar
                  color={colorById[row.playerId]}
                  seed={row.playerId}
                  expression={row.points > 0 ? 'happy' : 'sad'}
                />
                {nameOf(row.playerId)}
              </span>
              <span className={`wv-guess-chip wv-guess-${row.cls}`}>
                {row.guess == null ? '—' : row.guess}
              </span>
              <span className="wv-cls-tag">{CLS_LABEL[row.cls]}</span>
              <span className="wyr-board-score">{row.points > 0 ? `+${row.points}` : '+0'}</span>
            </div>
          ))}
          <div className={`wyr-board-row wv-giver-row ${r.clueGiverId === myId ? 'wyr-me' : ''}`}>
            <span>
              <InlineAvatar color={colorById[r.clueGiverId]} seed={r.clueGiverId} expression={r.giverPoints > 0 ? 'happy' : 'sad'} />
              {nameOf(r.clueGiverId)} <span className="hint">Clue-Giver</span>
            </span>
            <span className="wv-cls-tag">
              {r.exactCount} exact · {r.closeCount} close
            </span>
            <span className="wyr-board-score">
              {r.giverPoints > 0 ? `+${r.giverPoints}` : '+0'}
            </span>
          </div>
        </div>
      </div>

      <Leaderboard game={game} nameOf={nameOf} colorById={colorById} myId={myId} />

      {isHost ? (
        <button className="btn btn-primary" onClick={onNext}>
          {isLastRound ? 'See Final Results' : 'Next Round'}
        </button>
      ) : (
        <p className="hint center-text waiting">Waiting for the host to continue…</p>
      )}
    </div>
  )
}

function Leaderboard({ game, nameOf, colorById, myId }) {
  const r = game.result
  const gained = Object.fromEntries(r.rows.map((row) => [row.playerId, row.points]))
  gained[r.clueGiverId] = r.giverPoints
  const board = useScoreSlide(game.scores, (id) => gained[id], {
    firstRound: game.roundIndex === 0,
    delay: AFTER_REVEAL_MS,
  })

  return (
    <div>
      <span className="label">Leaderboard</span>
      <div className="wyr-board" ref={board.ref}>
        {game.scores.map((s, i) => (
          <div
            key={s.playerId}
            data-rank-id={s.playerId}
            className={`wyr-board-row ${s.playerId === myId ? 'wyr-me' : ''}`}
          >
            <span className="wyr-board-rank">{i + 1}</span>
            <span>
              <InlineAvatar color={colorById[s.playerId]} seed={s.playerId} blink />
              {nameOf(s.playerId)}
            </span>
            <span className="wyr-board-score">
              <ThemedPoints value={s.score} from={board.before(s)} delay={AFTER_REVEAL_MS} classicCounts />
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
