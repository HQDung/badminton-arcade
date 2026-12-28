// Shared layout of the gear atlas: 44 Forma cells (rows 0-10) and the effect row below them.
export const gearAtlasCols = 4
export const gearCellRows = 11
export const gearFxRow = 11
export const gearAtlasRows = gearFxRow + 1
export const gearCellPx = 128
export const gearAtlasWidth = gearAtlasCols * gearCellPx
export const gearAtlasHeight = gearAtlasRows * gearCellPx
export const gearFxTrailCell = 44
export const gearFxHaloCell = 45
export const gearFxFishCell = 46
export const gearFxEmptyCell = 47
export const gearGullRow = 8
export const gearSplitRow = 9
export const gearAtlasHasRow = (height: number, row: number) => height >= (row + 1) * gearCellPx
