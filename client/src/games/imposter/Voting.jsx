import { useState } from 'react'
import WordPeek from './WordPeek'
import InlineAvatar from '../../theme/InlineAvatar'
import { VotedIndicator } from '../../VotedIndicator'
import { useSound } from '../../sound/SoundContext'

export default function Voting({ players, myId, myRole, votedPlayerIds, totalVoters, voteLimit, onToggleVote }) {
  const [myVotes, setMyVotes] = useState([])
  const { play } = useSound()

  const hasFinished = votedPlayerIds.includes(myId)
  const remaining = voteLimit - myVotes.length

  function handleToggle(playerId) {
    const isSelected = myVotes.includes(playerId)
    if (!isSelected && myVotes.length >= voteLimit) return // already used all votes

    if (!isSelected) play('confirm') // casting a vote (not taking one back)
    setMyVotes((prev) => (isSelected ? prev.filter((id) => id !== playerId) : [...prev, playerId]))
    onToggleVote(playerId)
  }

  return (
    <div className="screen">
      <h1 className="title">{voteLimit > 1 ? 'Who Are the Imposters?' : "Who's the Imposter?"}</h1>
      <p className="hint center-text">
        {voteLimit > 1 ? `Pick ${voteLimit} suspects` : 'Pick 1 suspect'} · {votedPlayerIds.length}/{totalVoters} done
      </p>

      <WordPeek word={myRole?.word ?? null} />
      <VotedIndicator players={players} votedPlayerIds={votedPlayerIds} myId={myId} />

      <ul className="player-list">
        {players.map((p) => {
          const selected = myVotes.includes(p.id)
          const disabled = !selected && myVotes.length >= voteLimit
          return (
            <li key={p.id}>
              <button
                type="button"
                className={`vote-btn ${selected ? 'vote-btn-selected' : ''}`}
                disabled={disabled}
                onClick={() => handleToggle(p.id)}
              >
                <InlineAvatar color={p.colorHex ?? p.color} seed={p.id} size={36} />
                {p.name}
              </button>
            </li>
          )
        })}
      </ul>

      {hasFinished ? (
        <p className="banner">✓ Votes submitted — tap a pick to change it</p>
      ) : voteLimit > 1 ? (
        <p className="hint center-text">
          {remaining} vote{remaining === 1 ? '' : 's'} left to use
        </p>
      ) : null}
    </div>
  )
}
