import InlineAvatar from '../../theme/InlineAvatar'
import ThemedPoints from '../../theme/ThemedPoints'
import { useScoreSlide } from '../../theme/useScoreSlide'
import { playerColorMap } from '../../playerColors'

const NOTHING = () => 0

// Running totals between rounds. `gained(playerId)`, what the round was worth,
// lets Paper move the board from the old standings to these; `delay` holds
// that back until a reveal card above has flipped.
export default function Leaderboard({ scores, players, myId, label = 'Leaderboard', gained = NOTHING, firstRound = false, delay }) {
  const nameById = Object.fromEntries(players.map((p) => [p.id, p.name]))
  const colorById = playerColorMap(players)
  const board = useScoreSlide(scores ?? [], gained, { firstRound, delay })
  return (
    <div>
      <span className="label">{label}</span>
      <div className="wyr-board" ref={board.ref}>
        {(scores ?? []).map((s, i) => (
          <div key={s.playerId} data-rank-id={s.playerId} className={`wyr-board-row ${s.playerId === myId ? 'wyr-me' : ''}`}>
            <span className="wyr-board-rank">{i + 1}</span>
            <span>
              <InlineAvatar color={colorById[s.playerId]} seed={s.playerId} />
              {nameById[s.playerId] ?? 'Unknown'}
            </span>
            <span className="wyr-board-score">
              <ThemedPoints value={s.score} from={board.before(s)} delay={delay} />
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
