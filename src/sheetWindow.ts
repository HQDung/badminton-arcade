// The window on a map's sheet: which part of it one sees, always in the window's own
// proportions and never past the edge of what is drawn. No DOM or Babylon.
export type SheetView = { x: number; y: number; w: number }
export type SheetRect = { x: number; y: number; w: number; h: number }

const least = 380
const hold = (from: number, size: number, start: number, length: number) => (
  size >= length ? start + (length - size) / 2 : Math.min(start + length - size, Math.max(start, from))
)

/** `shape` is the height of the window over its width. */
export function sheetWindow(world: SheetRect, shape: number) {
  const fit = ({ x, y, w }: SheetView): SheetView => {
    const wide = Math.min(Math.max(w, least), Math.max(world.w, world.h / shape))
    return { x: hold(x, wide, world.x, world.w), y: hold(y, wide * shape, world.y, world.h), w: wide }
  }
  return {
    fit,
    height: (view: SheetView) => view.w * shape,
    /** `k` times as much in the window, with the point under (`atX`, `atY`), 0 to 1, staying there. */
    zoom(view: SheetView, k: number, atX = 0.5, atY = 0.5): SheetView {
      const { w } = fit({ ...view, w: view.w * k })
      return fit({ x: view.x + (view.w - w) * atX, y: view.y + (view.w - w) * shape * atY, w })
    },
    whole: fit({ x: 0, y: 0, w: Infinity }),
  }
}
export type SheetWindow = ReturnType<typeof sheetWindow>
