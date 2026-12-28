import { useState } from 'react'
import InlineAvatar from '../../theme/InlineAvatar'
import OutcomeCard from '../../theme/OutcomeCard'
import ThemedPoints from '../../theme/ThemedPoints'
import { useRankSlide } from '../../theme/useRankSlide'
import { playerColorMap } from '../../playerColors'
import SharedCanvas from './SharedCanvas'

export default function RevealScreen({
  game,
  players,
  myId,
  isHost,
  onGuess,
  onSkipGuess,
  onNext,
}) {
  const nameById = Object.fromEntries(players.map((p) => [p.id, p.name]))
  const colorById = playerColorMap(players)
  const r = game.result
  const [guess, setGuess] = useState('')
  const [sent, setSent] = useState(false)
  // The word guess can still change the standings while this screen is up.
  const boardRef = useRankSlide(game.scores.map((s) => s.playerId))

  if (!r) return <div className="screen center"><p className="hint">Tallying votes…</p></div>

  const impName = nameById[r.imposterId] ?? 'Unknown'
  const amImposter = r.imposterId === myId
  const isLastRound = game.roundIndex + 1 >= game.totalRounds
  const maxVotes = Math.max(1, ...Object.values(r.counts ?? {}))
  const ranked = [...game.turnOrder].sort((a, b) => (r.counts[b] ?? 0) - (r.counts[a] ?? 0))

  function submitGuess() {
    const v = guess.trim()
    if (!v || sent) return
    setSent(true)
    onGuess(v)
  }

  return (
    <div className="screen">
      <OutcomeCard
        round
        win={r.caught}
        icon={r.caught ? '🎯' : '🎭'}
        title={r.caught ? 'Caught!' : 'Got away with it'}
        subtitle={
          <>
            The Fake Artist was <strong>{impName}</strong>
          </>
        }
        faces={[{ id: r.imposterId, color: colorById[r.imposterId], expression: r.caught ? 'sad' : 'happy' }]}
      />

      <SharedCanvas src={game.canvas} />

      <p className="emoji-answer-title">
        {r.word ? (
          <>
            The word was: <strong>{r.word}</strong>
          </>
        ) : (
          <>Word hidden until the guess is in…</>
        )}
        <span className="emoji-cat">{r.category}</span>
      </p>

      <div>
        <span className="label">Votes</span>
        <div className="wyr-board">
          {ranked.map((pid) => {
            const c = r.counts[pid] ?? 0
            const isImp = pid === r.imposterId
            return (
              <div key={pid} className={`wyr-board-row ${pid === myId ? 'wyr-me' : ''}`}>
                <span className={`emoji-verdict ${isImp ? 'ok' : 'no'}`}>{isImp ? '🎭' : ''}</span>
                <span>
                  <InlineAvatar color={colorById[pid]} seed={pid} expression={isImp === r.caught ? 'sad' : 'happy'} />
                  {nameById[pid] ?? 'Unknown'}
                </span>
                <span className="fa-vote-meter">
                  <span className="fa-vote-fill" style={{ width: `${(c / maxVotes) * 100}%` }} />
                </span>
                <span className="wyr-board-score">{c}</span>
              </div>
            )
          })}
        </div>
      </div>

      {/* Fake Artist's word-guess bonus — every round, win or lose the vote */}
      <div className="fa-guess-box">
        {r.guessPending ? (
          amImposter ? (
            <>
              <span className="label">Your guess at the real word (+{r.guessBonus} if right)</span>
              {sent ? (
                <p className="hint center-text waiting">Guess locked in…</p>
              ) : (
                <form
                  className="emoji-form"
                  onSubmit={(e) => {
                    e.preventDefault()
                    submitGuess()
                  }}
                >
                  <input
                    className="input"
                    autoComplete="off"
                    autoCorrect="off"
                    spellCheck="false"
                    placeholder="What was the word?"
                    value={guess}
                    onChange={(e) => setGuess(e.target.value)}
                  />
                  <button type="submit" className="btn btn-primary" disabled={!guess.trim()}>
                    Lock in guess
                  </button>
                </form>
              )}
            </>
          ) : (
            <p className="hint center-text waiting">
              Waiting for <strong>{impName}</strong> to guess the word…
            </p>
          )
        ) : (
          <p className="fa-guess-result">
            {r.imposterGuess?.text
              ? r.imposterGuess.correct
                ? `🎯 ${impName} guessed “${r.imposterGuess.text}” — nailed it! +${r.guessBonus}`
                : `❌ ${impName} guessed “${r.imposterGuess.text}” — no bonus.`
              : `${impName} didn't get a guess in.`}
          </p>
        )}
      </div>

      <div>
        <span className="label">Leaderboard</span>
        <div className="wyr-board" ref={boardRef}>
          {game.scores.map((s, i) => (
            <div key={s.playerId} data-rank-id={s.playerId} className={`wyr-board-row ${s.playerId === myId ? 'wyr-me' : ''}`}>
              <span className="wyr-board-rank">{i + 1}</span>
              <span>
                <InlineAvatar color={colorById[s.playerId]} seed={s.playerId} blink />
                {nameById[s.playerId] ?? 'Unknown'}
              </span>
              <span className="wyr-board-score">
                <ThemedPoints value={s.score} from={s.score} />
              </span>
            </div>
          ))}
        </div>
      </div>

      {isHost ? (
        r.guessPending ? (
          <button className="btn btn-text" onClick={onSkipGuess}>
            Skip the guess →
          </button>
        ) : (
          <button className="btn btn-primary" onClick={onNext}>
            {isLastRound ? 'See Final Results' : 'Next Round'}
          </button>
        )
      ) : (
        <p className="hint center-text waiting">Waiting for the host to continue…</p>
      )}
    </div>
  )
}
