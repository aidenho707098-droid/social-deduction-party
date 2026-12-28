import InlineAvatar from '../../theme/InlineAvatar'
import OutcomeCard from '../../theme/OutcomeCard'
import { playerColorMap } from '../../playerColors'
import ThemedPoints from '../../theme/ThemedPoints'
import { AFTER_REVEAL_MS } from '../../theme/useRankSlide'
import { GameIcon } from '../gameStyle'
import { tierMeta, tierOf } from './tiers'

// The end: each player's rounds survived (their points) and the final
// chain length. Ties share a place (players out in the same round, or
// everyone still in when the host ended it early).
export default function EchoResults({ game, players, myId, isHost, onBackToLobby }) {
  const nameById = Object.fromEntries(players.map((p) => [p.id, p.name]))
  const colorById = playerColorMap(players)
  const r = game.result
  const rows = r?.rows ?? []
  const winnerIds = game.winnerIds ?? []
  const iWon = winnerIds.includes(myId)
  const names = winnerIds.map((id) => nameById[id] ?? 'Unknown')

  let headline
  if (r?.endedEarly) headline = names.length > 1 ? `Ended early: ${names.join(' & ')} share first` : `Ended early: ${names[0] ?? 'nobody'} wins`
  else if (names.length === 1) headline = `${names[0]} is the last one standing!`
  else if (names.length > 1) headline = `It's a tie: ${names.join(' & ')}`
  else headline = 'Nobody made it.'

  // Places: ties share the higher one (1, 1, 3 ...).
  const placed = rows.map((row, i) => {
    let place = i + 1
    for (let j = i - 1; j >= 0 && rows[j].score === row.score; j--) place = j + 1
    return { ...row, place }
  })

  const outIn = game.eliminatedIn ?? {}
  const detail = (row) => {
    if (row.alive) return r?.endedEarly ? 'still in' : 'winner'
    return outIn[row.playerId] ? `out in round ${outIn[row.playerId]}` : 'out'
  }

  return (
    <div className="screen ec-results">
      <OutcomeCard
        gameId={game.id}
        win={iWon}
        icon={<span className="ec-final-icon"><GameIcon id="echo-chain" /></span>}
        title={iWon ? 'You Win!' : 'Game Over'}
        subtitle={headline}
        faces={winnerIds.map((id) => ({ id, color: colorById[id] }))}
      />

      <div className="ec-final-stats">
        <div>
          <span className="ec-final-num">{r?.chainLength ?? game.chainLength}</span>
          <span className="ec-final-cap">final chain</span>
        </div>
        <div>
          <span className="ec-final-num">{r?.round ?? game.round}</span>
          <span className="ec-final-cap">rounds</span>
        </div>
      </div>
      <p className="hint ec-final-tier">
        <strong>{tierOf(game.difficulty).name}</strong> · {tierMeta(game.difficulty)} · {game.startLives}{' '}
        {game.startLives === 1 ? 'life' : 'lives'} each
      </p>

      <div>
        <span className="label">Rounds survived</span>
        <div className="wyr-board">
          {placed.map((row) => (
            <div key={row.playerId} className={`wyr-board-row ${row.playerId === myId ? 'wyr-me' : ''}`}>
              <span className="wyr-board-rank">{row.place}</span>
              <span>
                <InlineAvatar
                  color={colorById[row.playerId]}
                  seed={row.playerId}
                  expression={winnerIds.includes(row.playerId) ? 'happy' : 'idle'}
                  blink
                />
                {nameById[row.playerId] ?? 'Unknown'}
                <span className="ec-row-detail">{detail(row)}</span>
              </span>
              <span className="wyr-board-score">
                <ThemedPoints value={row.score} delay={AFTER_REVEAL_MS} classicCounts /> {row.score === 1 ? 'pt' : 'pts'}
              </span>
            </div>
          ))}
        </div>
        <p className="hint hint-block">One point per round survived.</p>
      </div>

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
