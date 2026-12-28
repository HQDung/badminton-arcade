import { racePrize } from '../track/grandPrix'

/** Consume one server result on this device before applying the existing wallet payout. */
export function claimRaceResult(
  id: string, xu: number, claimed: Set<string>,
  hasReceipt: (key: string) => boolean, saveReceipt: (key: string) => void,
) {
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id) || !Number.isInteger(xu) ||
    xu < 0 || xu > racePrize(1) || claimed.has(id)) return false
  const key = 'badminton-arcade.race-claimed.' + id
  if (hasReceipt(key)) return false
  claimed.add(id)
  saveReceipt(key)
  return true
}
