// A picture of every friend, written out per file so the bundler sees them. Plants are taken
// with scripts/model-pictures/door.html; ghosts and animals share theirs with their own books.
import type { FriendId } from './friends'
import { plantPictures } from './games/zombie-door/ui/doorPictures'
import { ghostPictures } from './games/cemetery/ui/GhostBook'

const from = <K extends string>(kind: string, pictures: Record<K, string>) =>
  Object.fromEntries(Object.entries(pictures).map(([id, url]) => [`${kind}:${id}`, url as string]))
const wild = {
  acacia: new URL('./assets/door/book/acacia.webp', import.meta.url).href,
  co: new URL('./assets/door/book/co.webp', import.meta.url).href,
  baobab: new URL('./assets/door/book/baobab.webp', import.meta.url).href,
  hoa: new URL('./assets/door/book/hoa.webp', import.meta.url).href,
  oaihuong: new URL('./assets/door/book/oaihuong.webp', import.meta.url).href,
  anhdao: new URL('./assets/door/book/anhdao.webp', import.meta.url).href,
  xrong: new URL('./assets/door/book/xrong.webp', import.meta.url).href,
  bui: new URL('./assets/door/book/bui.webp', import.meta.url).href,
  lau: new URL('./assets/door/book/lau.webp', import.meta.url).href,
  duoc: new URL('./assets/door/book/duoc.webp', import.meta.url).href,
  rung: new URL('./assets/door/book/rung.webp', import.meta.url).href,
  duongxi: new URL('./assets/door/book/duongxi.webp', import.meta.url).href,
  tre: new URL('./assets/door/book/tre.webp', import.meta.url).href,
  mo: new URL('./assets/door/book/mo.webp', import.meta.url).href,
  nam: new URL('./assets/door/book/nam.webp', import.meta.url).href,
  thong: new URL('./assets/door/book/thong.webp', import.meta.url).href,
  dua: new URL('./assets/door/book/dua.webp', import.meta.url).href,
  chay: new URL('./assets/door/book/chay.webp', import.meta.url).href,
}
const animals = {
  voi: new URL('./assets/safari/album/voi.webp', import.meta.url).href,
  huou: new URL('./assets/safari/album/huou.webp', import.meta.url).href,
  vang: new URL('./assets/safari/album/vang.webp', import.meta.url).href,
  dadieu: new URL('./assets/safari/album/dadieu.webp', import.meta.url).href,
  sutu: new URL('./assets/safari/album/sutu.webp', import.meta.url).href,
  tegiac: new URL('./assets/safari/album/tegiac.webp', import.meta.url).href,
  hama: new URL('./assets/safari/album/hama.webp', import.meta.url).href,
  honghac: new URL('./assets/safari/album/honghac.webp', import.meta.url).href,
  casau: new URL('./assets/safari/album/casau.webp', import.meta.url).href,
  khi: new URL('./assets/safari/album/khi.webp', import.meta.url).href,
  ho: new URL('./assets/safari/album/ho.webp', import.meta.url).href,
  heovoi: new URL('./assets/safari/album/heovoi.webp', import.meta.url).href,
  gautruc: new URL('./assets/safari/album/gautruc.webp', import.meta.url).href,
  nai: new URL('./assets/safari/album/nai.webp', import.meta.url).href,
  canhcut: new URL('./assets/safari/album/canhcut.webp', import.meta.url).href,
  gautrang: new URL('./assets/safari/album/gautrang.webp', import.meta.url).href,
  denui: new URL('./assets/safari/album/denui.webp', import.meta.url).href,
  gaunau: new URL('./assets/safari/album/gaunau.webp', import.meta.url).href,
  lacda: new URL('./assets/safari/album/lacda.webp', import.meta.url).href,
  cay: new URL('./assets/safari/album/cay.webp', import.meta.url).href,
  trau: new URL('./assets/safari/album/trau.webp', import.meta.url).href,
  cuu: new URL('./assets/safari/album/cuu.webp', import.meta.url).href,
  saola: new URL('./assets/safari/album/saola.webp', import.meta.url).href,
  vooc: new URL('./assets/safari/album/vooc.webp', import.meta.url).href,
  tete: new URL('./assets/safari/album/tete.webp', import.meta.url).href,
  gaudo: new URL('./assets/safari/album/gaudo.webp', import.meta.url).href,
  hotrang: new URL('./assets/safari/album/hotrang.webp', import.meta.url).href,
  cong: new URL('./assets/safari/album/cong.webp', import.meta.url).href,
  chuottui: new URL('./assets/safari/album/chuottui.webp', import.meta.url).href,
  ruabien: new URL('./assets/safari/album/ruabien.webp', import.meta.url).href,
  haicau: new URL('./assets/safari/album/haicau.webp', import.meta.url).href,
  rongdat: new URL('./assets/safari/album/rongdat.webp', import.meta.url).href,
  ruadat: new URL('./assets/safari/album/ruadat.webp', import.meta.url).href,
  okapi: new URL('./assets/safari/album/okapi.webp', import.meta.url).href,
  baotuyet: new URL('./assets/safari/album/baotuyet.webp', import.meta.url).href,
}
export const friendPictures: Record<FriendId, string> = { ...from('plant', plantPictures), ...from('plant', wild), ...from('animal', animals), ...from('ghost', ghostPictures) }
