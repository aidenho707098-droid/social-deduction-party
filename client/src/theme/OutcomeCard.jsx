import Confetti from '../tournament/Confetti'
import PaperScene from './PaperScene'
import PlayerAvatar from './PlayerAvatar'
import RevealCard from './RevealCard'
import { useTheme } from './themeContext'

// The top of a game's last screen: did I win, and who did.
//
//   Classic: the outcome banner.
//   Paper:   the game's scene, then a card that flips to show the result
//            with the people it is about; confetti on the winners' phones.
//
// `faces`: [{ id, color, expression }], public results only.
// `round`: the same card for one round's result: no scene, no confetti.
// `classic`: the Classic banner, where it isn't the usual one.
export default function OutcomeCard({ gameId, win, icon, title, subtitle, faces = [], round = false, classic }) {
  const { isPaper } = useTheme()
  return (
    <>
      {isPaper && !round && <Confetti run={win} />}
      {!round && <PaperScene gameId={gameId} />}
      <RevealCard
        hold
        tone={win ? 'gold' : 'violet'}
        classic={
          classic ?? <div className={`outcome-banner ${win ? 'outcome-win' : 'outcome-lose'}`}>
            <div className="outcome-icon">{icon}</div>
            <div className="outcome-title">{title}</div>
            <div className="outcome-subtitle">{subtitle}</div>
          </div>
        }
      >
        {faces.length > 0 ? (
          <div className="preveal-faces">
            {faces.map((f) => (
              <PlayerAvatar
                key={f.id}
                color={f.color}
                seed={f.id}
                expression={f.expression ?? 'happy'}
                size={faces.length > 2 ? 46 : 80}
              />
            ))}
          </div>
        ) : (
          <div className="outcome-icon">{icon}</div>
        )}
        <div className="preveal-big">{title}</div>
        <p>{subtitle}</p>
      </RevealCard>
    </>
  )
}
