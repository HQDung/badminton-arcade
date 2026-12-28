// Any finished game in the city counts for the plants of the park. A game says so
// here and need not know who listens (App does).
import { useEffect, useRef } from 'react'

export const playedEvent = 'city-play-finished'
export function tellPlayed(): void {
  window.dispatchEvent(new Event(playedEvent))
}

/** Tells once each time a game goes from running to over. */
export function usePlayed(over: boolean): void {
  const was = useRef(over)
  useEffect(() => {
    if (over && !was.current) tellPlayed()
    was.current = over
  }, [over])
}
