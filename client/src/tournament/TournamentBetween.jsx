import PaperScene from '../theme/PaperScene'
import PlayerAvatar from '../theme/PlayerAvatar'
import ThemedPoints from '../theme/ThemedPoints'
import { useRankSlide } from '../theme/useRankSlide'
import { playerColorMap } from '../playerColors'

const MEDALS = ['🥇', '🥈', '🥉']

// Shown after every game EXCEPT the last one: that game's final standings
// converted to tournament points, plus the running overall leaderboard.
// After the last game the server skips this screen entirely (phase goes
// straight to "complete") so it isn't a redundant beat right before
// TournamentComplete's own grand-finale reveal — see recordGameResult() in
// server/tournament.js.
export default function TournamentBetween({ t, players, myId, isHost, onNext }) {
  const nameById = Object.fromEntries(players.map((p) => [p.id, p.name]))
  const colorById = playerColorMap(players)
  const nameOf = (id) => nameById[id] ?? 'Unknown'
  const last = t.history[t.history.length - 1]

  const gameRanks = last?.skipped
    ? []
    : [...(last?.ranks ?? [])].sort((a, b) => a.rank - b.rank || nameOf(a.playerId).localeCompare(nameOf(b.playerId)))

  // The standings before this game, so the board can move from there to here.
  const gained = Object.fromEntries(gameRanks.map((r) => [r.playerId, r.points]))
  const before = (p) => p.points - (gained[p.playerId] ?? 0)
  const order = t.leaderboard.map((p) => p.playerId)
  const previousOrder = [...t.leaderboard].sort((a, b) => before(b) - before(a)).map((p) => p.playerId)
  const boardRef = useRankSlide(order, t.gamesPlayed > 1 ? previousOrder : null)

  return (
    <div className="screen">
      <PaperScene gameId={last?.gameId} />
      <p className="wyr-round">
        Game {t.gamesPlayed} of {t.totalGames} complete
      </p>
      <h1 className="title">{last?.gameName ?? 'Game'}</h1>

      {last?.skipped ? (
        <p className="hint hint-block">Skipped — not enough players for this game.</p>
      ) : (
        <div>
          <span className="label">This game → tournament points</span>
          <div className="wyr-board">
            {gameRanks.map((r) => (
              <div
                key={r.playerId}
                className={`wyr-board-row ${r.playerId === myId ? 'wyr-me' : ''}`}
              >
                <span className="wyr-board-rank">{r.rank}</span>
                <span>
                  <PlayerAvatar
                    color={colorById[r.playerId]}
                    seed={r.playerId}
                    size={28}
                    expression={r.rank === 1 && r.points > 0 ? 'happy' : 'idle'}
                    className="pface-inline"
                    dotClassName="player-cdot-inline"
                  />
                  {nameOf(r.playerId)}
                </span>
                <span className="tour-game-score">{r.gameScore} in game</span>
                <span className={`wyr-plus ${r.points === 0 ? 'tour-zero' : ''}`}>
                  +{r.points}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div>
        <span className="label">🏆 Tournament leaderboard</span>
        <div className="wyr-board" ref={boardRef}>
          {t.leaderboard.map((p, i) => (
            <div
              key={p.playerId}
              data-rank-id={p.playerId}
              className={`wyr-board-row ${p.playerId === myId ? 'wyr-me' : ''}`}
            >
              <span className="wyr-board-rank">{MEDALS[i] ?? i + 1}</span>
              <span>
                <PlayerAvatar
                  color={colorById[p.playerId]}
                  seed={p.playerId}
                  size={28}
                  expression={i === 0 && p.points > 0 ? 'happy' : 'idle'}
                  className="pface-inline"
                  dotClassName="player-cdot-inline"
                />
                {nameOf(p.playerId)}
              </span>
              <span className="wyr-board-score">
                <ThemedPoints value={p.points} from={before(p)} /> {p.points === 1 ? 'pt' : 'pts'}
              </span>
            </div>
          ))}
        </div>
      </div>

      {isHost ? (
        <button className="btn btn-primary" onClick={onNext}>
          Next Game →
        </button>
      ) : (
        <p className="hint center-text waiting">Waiting for the host to continue…</p>
      )}
    </div>
  )
}
