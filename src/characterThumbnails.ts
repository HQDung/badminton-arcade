// The small pictures in the character settings: one sheet, photographed from the game's own character
// by scripts/model-pictures/styles.html. The cells follow the order of the style catalog.
import { styleId, styles, type StyleField } from './characterAppearance'

export const styleCell = 112
export const styleColumns = 10
export const styleOrder = (Object.keys(styles) as StyleField[]).flatMap((field) => styles[field].map((name) => [field, styleId(name)] as const))

const rows = Math.ceil(styleOrder.length / styleColumns)
const at = (cell: number, cells: number) => `${+(cell / (cells - 1) * 100).toFixed(3)}%`

/** Where each style lies on the sheet, as a CSS background position. */
export const thumbnails = {} as Record<StyleField, Record<string, string>>
styleOrder.forEach(([field, id], i) => {
  (thumbnails[field] ??= {})[id] = `${at(i % styleColumns, styleColumns)} ${at(Math.floor(i / styleColumns), rows)}`
})
export const thumbnailSheet = `${styleColumns * 100}% ${rows * 100}%`
