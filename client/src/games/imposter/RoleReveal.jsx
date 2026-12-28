import { useState } from 'react'
import PaperScene from '../../theme/PaperScene'
import RevealCard from '../../theme/RevealCard'

export default function RoleReveal({ gameId, myRole, isHost, onStartTurns }) {
  // Briefly true right as a round starts: room_update (which switches the
  // screen to this phase) and your_role (which fills this in) are two
  // separate messages, so there's a beat where we know a round has begun
  // but haven't been told our own role yet. Showing nothing here — rather
  // than falling through to a guessed default — is what keeps this safe.
  //
  // Once told, keep it for as long as this screen is up: another update
  // (someone reconnecting) clears it for a moment and must not re-deal it.
  const [known, setKnown] = useState(myRole)
  if (myRole && myRole !== known) setKnown(myRole)
  const role = myRole ?? known
  const isImposter = role?.role === 'imposter'

  return (
    <div className="screen center">
      {role && <PaperScene gameId={gameId} />}
      <RevealCard
        ready={!!role}
        tone={isImposter ? 'coral' : 'violet'}
        waiting={<p className="hint">Revealing your role…</p>}
        classic={role && <div className={`role-card ${isImposter ? 'role-card-imposter' : 'role-card-crew'}`}>{roleText(role)}</div>}
      >
        {role && roleText(role)}
      </RevealCard>

      {role &&
        (isHost ? (
          <button className="btn btn-start" onClick={onStartTurns}>
            Start Discussion
          </button>
        ) : (
          <p className="hint center-text waiting">Waiting for the host to start discussion…</p>
        ))}
    </div>
  )
}

function roleText(role) {
  if (role.role === 'imposter') {
    return (
      <>
        <div className="role-card-icon">🕵️</div>
        <h2>You are the Imposter!</h2>
        <p>
          Category: <strong>{role.category}</strong>
        </p>
        <p>You don't know the word. Listen closely and bluff.</p>
      </>
    )
  }
  return (
    <>
      <div className="role-card-icon">✅</div>
      <h2>The secret word is:</h2>
      <div className="role-word">{role.word}</div>
    </>
  )
}
