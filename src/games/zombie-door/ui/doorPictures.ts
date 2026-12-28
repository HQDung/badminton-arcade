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
/** What is thrown at the bitten. The lotus throws nothing. */
export const fruitPictures: Record<ParkPlantId, string> = {
  duaHau: at(new URL('../../../assets/door/ui/duaHau.webp', import.meta.url)),
  ot: at(new URL('../../../assets/door/ui/ot.webp', import.meta.url)),
  sauRieng: at(new URL('../../../assets/door/ui/sauRieng.webp', import.meta.url)),
  chuoi: at(new URL('../../../assets/door/ui/chuoi.webp', import.meta.url)),
  chomChom: at(new URL('../../../assets/door/ui/chomChom.webp', import.meta.url)),
  sen: plantPictures.sen,
}
export const doorPictures = {
  bitten: at(new URL('../../../assets/door/ui/bitten.webp', import.meta.url)),
  cured: at(new URL('../../../assets/door/ui/cured.webp', import.meta.url)),
}
