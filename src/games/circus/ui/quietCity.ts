import { useEffect, useRef } from 'react'

/** The concert next door would play on through the held breath: the city is silent while the player is in the tent. */
export function useQuietCity(inside: boolean, muted: boolean, setCityMuted: (muted: boolean) => void) {
  const set = useRef(setCityMuted), was = useRef(false)
  set.current = setCityMuted
  useEffect(() => {
    // The sound button inside speaks to the city as well, so this is said again after each press.
    if (inside) set.current(true)
    else if (was.current) set.current(muted)
    was.current = inside
  }, [inside, muted])
}
