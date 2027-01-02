// Every kind of animal of the safari, each a dark shape until the visitor has come close to one. A page of the Menu's Book tab.
import type { Copy } from './i18n'
import { albumIds, animalKinds, metStorageKey, readMet, type AnimalId } from './safariKinds'
import { animalPictures } from './safariPictures'

export const loadMet = (): AnimalId[] => { try { return readMet(localStorage.getItem(metStorageKey)) } catch { return [] } }

export function SafariAlbum({ met, text }: { met: readonly AnimalId[]; text: Copy }) {
  const copy = text.city.safari
  return (
    <ul className="safari-album" aria-label={copy.album}>
      {albumIds.map((id) => (
        <li key={id} data-met={met.includes(id)} data-rare={animalKinds[id].rare}>
          <img src={animalPictures[id]} alt={met.includes(id) ? copy.animal[id] : copy.unknown} width="72" height="72" />
          {met.includes(id) && <span aria-hidden="true">{copy.animal[id]}</span>}
        </li>
      ))}
    </ul>
  )
}
