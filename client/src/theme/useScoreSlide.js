import { useRankSlide } from './useRankSlide'

// A round's leaderboard, moving from the standings before the round to the
// ones after it. `scores` is in rank order ([{ playerId, score }]);
// `gained(playerId)` is what the round was worth.
//
// Returns the ref for the list (rows need data-rank-id) and `before(row)`,
// the total to count up from.
export function useScoreSlide(scores, gained, { firstRound = false, delay } = {}) {
  const before = (s) => s.score - (gained(s.playerId) ?? 0)
  const previous = [...scores].sort((a, b) => before(b) - before(a)).map((s) => s.playerId)
  const ref = useRankSlide(scores.map((s) => s.playerId), firstRound ? null : previous, delay)
  return { ref, before }
}
