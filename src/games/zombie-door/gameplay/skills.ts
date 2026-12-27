// What every friend costs, how far it reaches and how long it rests: the numbers
// behind the skills of skills.hot.ts, one row for each in the book.
import type { FighterId } from '../../../friends'

/** `reach` in metres, `rest` seconds between two goes; `uses` for one that only acts so often in a wave. */
export type Skill = { price: number; reach: number; rest: number; uses?: boolean }

const row = (price: number, reach: number, rest: number, uses?: boolean): Skill => ({ price, reach, rest, uses })

export const skills: Record<string, Skill> = {
  duaHau: row(50, 7, 0.8), ot: row(75, 3, 2), sauRieng: row(75, 1, 2.6), chuoi: row(25, 5, 1), chomChom: row(50, 6, 1.2), sen: row(25, 1.2, 0),
  'plant:acacia': row(25, 5, 2), 'plant:co': row(25, 5, 2), 'plant:baobab': row(50, 1.5, 6), 'plant:hoa': row(50, 6, 4), 'plant:oaihuong': row(50, 4, 3),
  'plant:anhdao': row(50, 4, 3), 'plant:xrong': row(25, 1.6, 1), 'plant:bui': row(75, 3, 4), 'plant:lau': row(50, 9, 8), 'plant:duoc': row(25, 1.8, 9),
  'plant:rung': row(75, 1.8, 0.5), 'plant:duongxi': row(75, 4, 8), 'plant:tre': row(50, 1.8, 0.5), 'plant:mo': row(50, 5, 7), 'plant:nam': row(25, 5, 2),
  'plant:thong': row(75, 6, 2), 'plant:dua': row(50, 5, 3.5), 'plant:chay': row(50, 2, 1),
  'animal:voi': row(75, 6, 6), 'animal:huou': row(50, 5, 2), 'animal:vang': row(50, 5, 7), 'animal:dadieu': row(25, 4, 14), 'animal:sutu': row(75, 5, 10),
  'animal:tegiac': row(75, 6, 5), 'animal:hama': row(75, 4, 5), 'animal:honghac': row(50, 5, 10), 'animal:casau': row(75, 4, 9), 'animal:khi': row(50, 7, 5),
  'animal:ho': row(75, 12, 7), 'animal:heovoi': row(25, 1.5, 9), 'animal:gautruc': row(50, 5, 16), 'animal:nai': row(50, 4, 4), 'animal:canhcut': row(50, 7, 9),
  'animal:gautrang': row(75, 6, 9), 'animal:denui': row(50, 4, 5), 'animal:gaunau': row(75, 5, 12), 'animal:lacda': row(50, 6, 5), 'animal:cay': row(25, 1.5, 9),
  'animal:trau': row(50, 4, 9), 'animal:cuu': row(75, 5, 14), 'animal:saola': row(50, 8, 14), 'animal:vooc': row(50, 8, 2), 'animal:tete': row(50, 6, 1, true),
  'animal:gaudo': row(50, 5, 8), 'animal:hotrang': row(75, 7, 7), 'animal:cong': row(50, 6, 11), 'animal:chuottui': row(50, 3, 4), 'animal:ruabien': row(50, 7, 10),
  'animal:haicau': row(75, 5, 14), 'animal:rongdat': row(75, 4.5, 4), 'animal:ruadat': row(50, 4, 1), 'animal:okapi': row(50, 6, 14), 'animal:baotuyet': row(75, 10, 3, true),
  'ghost:phong': row(50, 6, 4), 'ghost:dinh': row(50, 6, 10), 'ghost:nhai': row(75, 6, 1, true), 'ghost:luoi': row(50, 12, 5), 'ghost:chui': row(50, 12, 0.5, true),
  'ghost:den': row(50, 12, 2, true), 'ghost:do': row(50, 6, 1, true), 'ghost:chuong': row(25, 1.5, 3), 'ghost:giay': row(50, 8, 9), 'ghost:non': row(50, 6, 6),
  'ghost:gieng': row(50, 6, 8), 'ghost:domdom': row(25, 9, 3), 'ghost:trang': row(75, 40, 7), 'ghost:bong': row(50, 3, 0.5), 'ghost:em': row(75, 8, 2, true),
  'ghost:nhang': row(25, 8, 5), 'ghost:thay': row(50, 7, 14), 'ghost:ruoc': row(50, 7, 6),
}
export const skillOf = (id: FighterId): Skill => skills[id]
/** How far a friend with these hearts reaches, before the map has its say. */
export function circleOf(id: FighterId, hearts: 1 | 2 | 3): number {
  const { reach } = skills[id]
  if (id === 'sauRieng') return reach + hearts
  if (id === 'plant:bui') return hearts > 1 ? 5 : reach
  if (id === 'plant:nam') return hearts === 1 ? 3 : hearts === 2 ? 5 : 8
  if (id === 'animal:sutu') return hearts === 1 ? 5 : hearts === 2 ? 7 : 12
  if (id === 'animal:rongdat') return hearts === 1 ? 2.5 : hearts === 2 ? 3.5 : reach
  if (id === 'ghost:bong') return 1 + hearts
  return reach
}
