import InlineAvatar from '../../theme/InlineAvatar'
import OutcomeCard from '../../theme/OutcomeCard'
import { playerColorMap } from '../../playerColors'
import ThemedPoints from '../../theme/ThemedPoints'
import { AFTER_REVEAL_MS } from '../../theme/useRankSlide'

const MEDALS = ['🥇', '🥈', '🥉']

export default function FinalStandings({ game, players, myId, isHost, onBackToLobby }) {
  const nameById = Object.fromEntries(players.map((p) => [p.id, p.name]))
  const colorById = playerColorMap(players)
  const winnerIds = game.winnerIds ?? []
  const awards = game.awards ?? []
  const iWon = winnerIds.includes(myId)
  const winnerNames = winnerIds.map((id) => nameById[id] ?? 'Unknown')

  let headline
  if (winnerNames.length === 0) headline = 'Nobody scored a point!'
  else if (winnerNames.length === 1) headline = `${winnerNames[0]} wins!`
  else headline = `It's a tie: ${winnerNames.join(' & ')}`

  return (
    <div className="screen">
      <OutcomeCard
        gameId={game.id}
        win={iWon}
        icon="🏆"
        title={iWon ? 'You Win!' : 'Game Over'}
        subtitle={headline}
        faces={winnerIds.map((id) => ({ id, color: colorById[id] }))}
      />

      <div>
        <span className="label">Final standings</span>
        <div className="wyr-board">
          {game.scores.map((s, i) => (
            <div
              key={s.playerId}
              className={`wyr-board-row ${s.playerId === myId ? 'wyr-me' : ''}`}
            >
              <span className="wyr-board-rank">{MEDALS[i] ?? i + 1}</span>
              <span>
                <InlineAvatar
                  color={colorById[s.playerId]}
                  seed={s.playerId}
                  expression={winnerIds.includes(s.playerId) ? 'happy' : 'idle'}
                  blink
                />
                {nameById[s.playerId] ?? 'Unknown'}
              </span>
              <span className="wyr-board-score">
                <ThemedPoints value={s.score} delay={AFTER_REVEAL_MS} classicCounts /> {s.score === 1 ? 'pt' : 'pts'}
              </span>
            </div>
          ))}
        </div>
      </div>

      {awards.length > 0 && (
        <div>
          <span className="label">Awards</span>
          <div className="wyr-awards">
            {awards.map((a) => (
              <div
                key={a.id}
                className={`wyr-award ${a.playerId === myId ? 'wyr-me' : ''}`}
              >
                <span className="wyr-award-emoji">{a.emoji}</span>
                <div className="wyr-award-body">
                  <div className="wyr-award-title">{a.title}</div>
                  <div className="wyr-award-winner">
                    <InlineAvatar color={colorById[a.playerId]} seed={a.playerId} expression="happy" />
                    {nameById[a.playerId] ?? 'Unknown'}
                  </div>
                  <div className="wyr-award-detail">{a.detail}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {isHost ? (
        <button className="btn btn-primary" onClick={onBackToLobby}>
          Back to Lobby
        </button>
      ) : (
        <p className="hint center-text waiting">Waiting for the host to return to the lobby…</p>
      )}
    </div>
  )
}
