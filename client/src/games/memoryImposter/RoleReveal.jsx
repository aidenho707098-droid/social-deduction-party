import RevealCard from '../../theme/RevealCard'
import { useKeptRole } from '../useKeptRole'
import { SequenceStrip } from './items'
import { RoundLine } from './shared'

// ROLE REVEAL (3s, right after the look). Private: the Imposter's strip
// turns to blanks of the same size; everyone else keeps theirs.
export default function RoleReveal({ game, priv }) {
  const mine = useKeptRole(priv?.role ? priv : null)
  const imposter = mine?.role === 'imposter'
  const text = mine && (
    <>
      <h2>{imposter ? 'You are the Imposter' : 'You can see the sequence'}</h2>
      <p>
        {imposter
          ? "Your sequence is gone. Bluff like you still have it, and don't get voted out."
          : 'It stays on your screen all round. Find the player who lost theirs.'}
      </p>
    </>
  )
  return (
    <div className={`screen ${mine ? 'mi-roles' : 'center'}`}>
      {mine && <RoundLine game={game} />}
      <RevealCard
        hold
        ready={!!mine}
        tone={imposter ? 'coral' : 'violet'}
        waiting={<p className="hint">Dealing roles…</p>}
        classic={
          <div className={`role-card mi-role-card ${imposter ? 'role-card-imposter' : 'role-card-crew'}`}>{text}</div>
        }
      >
        {text}
      </RevealCard>
      {mine && <SequenceStrip items={imposter ? null : mine.sequence} length={game.length} />}
    </div>
  )
}
