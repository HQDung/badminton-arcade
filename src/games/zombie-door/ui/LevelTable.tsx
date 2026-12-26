// The map on the table: the grey street, one house a level, lit once it is held.
import type { Copy } from '../../../i18n'
import { levels } from '../gameplay/levels'
import { unlocked, type DoorSave } from '../save/doorSave'
import { Stars, StreetHouse } from './houseArt'

// The street between the houses, which stand left and right in turn.
const road = levels.map((_, i) => i ? `C${i % 2 ? 26 : 74} ${i * 100 + 10} ${i % 2 ? 74 : 26} ${i * 100 - 10} ${i % 2 ? 74 : 26} ${i * 100 + 50}` : 'M26 50').join('')

export function LevelTable({ text, door, now, onLevel }: { text: Copy; door: DoorSave; now: number; onLevel: (level: number) => void }) {
  return (
    <ol className="house-levels">
      <svg className="house-road" viewBox={`0 0 100 ${levels.length * 100}`} preserveAspectRatio="none" aria-hidden="true"><path d={road} vectorEffect="non-scaling-stroke" /></svg>
      {levels.map(({ id }) => {
        const open = unlocked(door, id), held = door.stars[id - 1] ?? 0, name = text.door.level(id)
        return (
          <li key={id}>
            <button type="button" data-level={id} data-now={id === now || undefined} disabled={!open} aria-current={id === now || undefined}
              aria-label={open ? held ? `${name}, ${text.door.stars(held)}` : name : `${name}, ${text.door.locked}`} onClick={() => onLevel(id)}>
              <StreetHouse lit={held > 0} />
              <b>{id}</b>
              <Stars count={held} />
            </button>
          </li>
        )
      })}
    </ol>
  )
}
