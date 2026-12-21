import { fishingWidth, rodX, type FishingRun } from './fishing.hot'

export function paintHarbour(ctx: CanvasRenderingContext2D, run: FishingRun, time: number, skyScale: number,
  shoreLift: number, surface: number, jokeAge: number, reduced: boolean, gripX = 264) {
  ctx.fillStyle = '#fff5bd'
  for (let i = 0; i < 14; i++) {
    const x = (19 + i * 113) % fishingWidth
    const y = (i * 13 % 42) - shoreLift + 3
    const r = 1.5 + Math.sin(time * 2 + i)
    ctx.fillRect(x - r, y, 2 * r, 1.5)
    ctx.fillRect(x - 0.75, y - r, 1.5, 2 * r)
  }
  // Gulls ride the breeze above the harbour.
  for (let i = 0; i < 3; i++) {
    const x = (330 + i * 31 + time * 14) % 680 - 20
    const y = (18 + i % 2 * 9 + 3 * Math.sin(time + i)) * skyScale
    const flap = Math.sin(time * 5 + i) > 0 ? -3 : 3
    ctx.fillRect(x, y, 7, 3)
    ctx.fillRect(x - 5, y + flap, 6, 3)
    ctx.fillRect(x + 6, y + flap, 6, 3)
  }
  const cheering = !reduced && ((jokeAge >= 0 && jokeAge < 640 &&
    (run.feedback === 'gold' || run.feedback === 'minnow' || run.feedback === 'puffer')) ||
    ((run.phase === 'celebrate' || (run.phase === 'done' && run.bossLanded)) && jokeAge >= 0 && jokeAge < 1400))
  // The pier cat watches the line and jumps when a fish lands.
  // The larger rigs move the angler to the left. Keep the cat by the pier post.
  const artScale = Math.min(1.95, skyScale)
  const zoom = Math.max(1, artScale)
  const space = rodX + (gripX - 56 - rodX) * zoom
  const catScale = space < 28 ? 0 : Math.min(zoom, (space - 4) / 62)
  const t = Math.min(1, Math.max(0, jokeAge / 640))
  const jump = cheering ? 23 * Math.sin(Math.PI * t) : 0
  ctx.save()
  ctx.translate(Math.min(53 * zoom, space / 2), surface - (16 + jump) * artScale)
  ctx.scale(catScale, Math.min(catScale, artScale))
  const wag = Math.round(5 * Math.sin(time * 3))
  ctx.fillStyle = '#49304a'
  ctx.fillRect(-21, -9, 20, 9)
  ctx.fillRect(-24, -21 + wag, 9, 16 - wag)
  ctx.fillRect(-9, -25, 33, 25)
  ctx.fillRect(-3, -40, 31, 24)
  ctx.fillRect(-3, -46, 8, 8)
  ctx.fillRect(20, -46, 8, 8)
  ctx.fillStyle = '#f89646'
  ctx.fillRect(-21, -19 + wag, 4, 15 - wag)
  ctx.fillRect(-19, -7, 16, 5)
  ctx.fillRect(-6, -22, 27, 19)
  ctx.fillRect(0, -37, 25, 19)
  ctx.fillRect(0, -43, 4, 7)
  ctx.fillRect(21, -43, 4, 7)
  ctx.fillStyle = '#ffedbe'
  ctx.fillRect(9, -27, 16, 8)
  ctx.fillRect(10, -17, 9, 14)
  ctx.fillRect(-5, -6, 9, 4)
  ctx.fillRect(15, -6, 9, 4)
  ctx.fillStyle = '#392540'
  const eye = time % 3.4 > 3.25 ? 2 : 6
  ctx.fillRect(7, -32, 4, eye)
  ctx.fillRect(20, -32, 4, eye)
  ctx.fillRect(14, -26, 4, 3)
  ctx.fillStyle = '#ee5463'
  ctx.fillRect(0, -18, 21, 4)
  ctx.restore()
  if (cheering && jokeAge < 640) {
    const size = Math.max(0, 8 * (1 - t))
    for (let i = 0; i < 14; i++) {
      const angle = i * 2.4
      ctx.fillStyle = i % 2 ? '#fff9b7' : '#ffb54b'
      ctx.fillRect(rodX + Math.cos(angle) * t * 90, surface + t * (100 * t - 130 + Math.sin(angle) * 60), size, size)
    }
  }
}
