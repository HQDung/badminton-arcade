// The Xu of Flappy Bird: a coin hangs in every third ring, and is worth more where it is harder to get.
const every = 3, second = 10, third = 25
/** What hangs in the nth ring, counted from 0: 0 for none. */
export function coinIn(n: number): number {
  const ring = n + 1
  return ring % every ? 0 : ring < second ? 1 : ring < third ? 2 : 3
}
/** For a new best of ten rings or more. */
const bestPrize = 5, bestFrom = 10
export const prizeFor = (score: number, best: number) => score > best && score >= bestFrom ? bestPrize : 0
