import PlayerAvatar from './PlayerAvatar'

// The avatar as it sits in front of a name inside a row, chip or sentence.
// Same rule as PlayerAvatar: `expression` may only say what is public.
export default function InlineAvatar({ size = 28, ...props }) {
  return <PlayerAvatar size={size} className="pface-inline" dotClassName="player-cdot-inline" {...props} />
}
