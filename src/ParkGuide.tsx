import { useState } from 'react'
import { heartsOf, plantFriend, type FriendsSave, type ParkPlantId } from './friends'
import type { Copy } from './i18n'
import './parkGuide.css'

/** The first friend made in the park, one short step at a time: go to the plant, press its button, and it is yours. */
export default function ParkGuide({ text, name, plant, save, near, running, onRun, onGate, onClose }: {
  text: Copy['park']['guide']; name: string; plant: ParkPlantId; save: FriendsSave
  /** The walker stands at the plant, where its button is out. */
  near: boolean; running: boolean
  onRun: () => void; onGate: () => void; onClose: () => void
}) {
  const made = heartsOf(save, plantFriend(plant)) > 0
  const [reached, setReached] = useState(near)
  if (near && !reached) setReached(true)
  // While the plant is being shaken its button is away: nothing is said then.
  if (!made && !near && reached) return null
  return (
    <div className="park-guide" data-step={made ? 3 : near ? 2 : 1} role="status">
      <p>{made ? text.made(name) : near ? text.press(name) : text.walk(name)}</p>
      <div>
        {!made && !near && !running && <button type="button" className="primary" onClick={onRun}>{text.run}</button>}
        {made && <button type="button" className="primary" onClick={onGate}>{text.gate}</button>}
        <button type="button" onClick={onClose}>{made ? text.done : text.skip}</button>
      </div>
    </div>
  )
}
