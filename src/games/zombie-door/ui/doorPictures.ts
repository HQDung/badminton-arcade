// Pictures taken from the models with scripts/model-pictures/door.html, written out per file so the bundler sees them.
import type { ParkPlantId } from '../../../friends'

const at = (url: URL) => url.href
export const plantPictures: Record<ParkPlantId, string> = {
  duaHau: at(new URL('../../../assets/door/book/duaHau.webp', import.meta.url)),
  ot: at(new URL('../../../assets/door/book/ot.webp', import.meta.url)),
  sauRieng: at(new URL('../../../assets/door/book/sauRieng.webp', import.meta.url)),
  chuoi: at(new URL('../../../assets/door/book/chuoi.webp', import.meta.url)),
  chomChom: at(new URL('../../../assets/door/book/chomChom.webp', import.meta.url)),
  sen: at(new URL('../../../assets/door/book/sen.webp', import.meta.url)),
}
/** What flies from the sling. The lotus throws nothing. */
export const fruitPictures: Record<ParkPlantId, string> = {
  duaHau: at(new URL('../../../assets/door/ui/duaHau.webp', import.meta.url)),
  ot: at(new URL('../../../assets/door/ui/ot.webp', import.meta.url)),
  sauRieng: at(new URL('../../../assets/door/ui/sauRieng.webp', import.meta.url)),
  chuoi: at(new URL('../../../assets/door/ui/chuoi.webp', import.meta.url)),
  chomChom: at(new URL('../../../assets/door/ui/chomChom.webp', import.meta.url)),
  sen: plantPictures.sen,
}
export const doorPictures = {
  map: at(new URL('../../../assets/door/map.webp', import.meta.url)),
  held: at(new URL('../../../assets/door/ui/held.webp', import.meta.url)),
  next: at(new URL('../../../assets/door/ui/next.webp', import.meta.url)),
  hero: at(new URL('../../../assets/door/ui/hero.webp', import.meta.url)),
  zombie: at(new URL('../../../assets/door/ui/zombie.webp', import.meta.url)),
  tough: at(new URL('../../../assets/door/ui/zombie-toc.webp', import.meta.url)),
  bitten: at(new URL('../../../assets/door/ui/bitten.webp', import.meta.url)),
  cured: at(new URL('../../../assets/door/ui/cured.webp', import.meta.url)),
  door: at(new URL('../../../assets/door/ui/door.webp', import.meta.url)),
}
