import InlineAvatar from '../../theme/InlineAvatar'
import ThemedPoints from '../../theme/ThemedPoints'
import { useScoreSlide } from '../../theme/useScoreSlide'
import { playerColorMap } from '../../playerColors'

function ordinal(n) {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return n + (s[(v - 20) % 10] || s[v] || s[0])
}

export default function RoundReveal({ game, players, myId, isHost, onNext }) {
  const nameById = Object.fromEntries(players.map((p) => [p.id, p.name]))
  const colorById = playerColorMap(players)
  const rows = game.result?.rows ?? []
  const board = useScoreSlide(game.scores, (id) => rows.find((r) => r.playerId === id)?.points ?? 0, {
    firstRound: game.roundIndex === 0,
  })
  const isLastRound = game.roundIndex + 1 >= game.totalRounds
  const solvedCount = rows.filter((r) => r.correct).length

  return (
    <div className="screen">
      <p className="wyr-round">Round {game.roundIndex + 1} reveal</p>
      <h1 className="title center-text">Who was who?</h1>
      <p className="hint center-text">
        {solvedCount} of {rows.length} worked it out
      </p>

      <div>
        <span className="label">Everyone's identity</span>
        <div className="wyr-board">
          {rows.map((r) => (
            <div
              key={r.playerId}
              className={`wyr-board-row ${r.playerId === myId ? 'wyr-me' : ''}`}
            >
              <span className={`emoji-verdict ${r.correct ? 'ok' : 'no'}`}>
                {r.correct ? '✓' : r.capped ? '🏳️' : '—'}
              </span>
              <span>
                <InlineAvatar color={colorById[r.playerId]} seed={r.playerId} expression={r.correct ? 'happy' : 'sad'} blink />
                {nameById[r.playerId] ?? 'Unknown'}
              </span>
              <span className="wai-reveal-identity">{r.identity?.name ?? 'Unknown'}</span>
              <span className="emoji-time">{r.questionsAsked} Qs</span>
              {r.correct ? (
                <span className="wyr-plus">
                  +{r.points}
                  <span className="emoji-time"> · {ordinal(r.placement)}</span>
                </span>
              ) : (
                <span className="emoji-guess-text">+0</span>
              )}
            </div>
          ))}
        </div>
      </div>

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
                {nameById[s.playerId] ?? 'Unknown'}
              </span>
              <span className="wyr-board-score">
                <ThemedPoints value={s.score} from={board.before(s)} />
              </span>
            </div>
          ))}
        </div>
      </div>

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
