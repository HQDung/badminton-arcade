import { fishingWidth, rodX, type FishingRun } from '../../gameplay/fishing.hot'
import { glint, oval } from '../art/softPen.hot'

export function paintHarbour(ctx: CanvasRenderingContext2D, run: FishingRun, time: number, skyScale: number,
  shoreLift: number, surface: number, jokeAge: number, reduced: boolean, gripX = 264, corgi?: HTMLCanvasElement, hideCorgi = false) {
  for (let i = 0; i < 14; i++) {
    const x = (19 + i * 113) % fishingWidth
    const y = (i * 13 % 42) - shoreLift + 3
    glint(ctx, '#fff5bd', x, y, 2.4 + Math.sin(time * 2 + i))
  }
  ctx.strokeStyle = '#fff5bd'
  ctx.lineWidth = 2
  ctx.lineCap = 'round'
  // Gulls ride the breeze above the harbour.
  for (let i = 0; i < 3; i++) {
    const x = (330 + i * 31 + time * 14) % 680 - 20
    const y = (18 + i % 2 * 9 + 3 * Math.sin(time + i)) * skyScale
    const flap = 1.4 - 3.4 * Math.sin(time * 5 + i)
    ctx.beginPath()
    ctx.moveTo(x - 7, y + flap)
    ctx.quadraticCurveTo(x - 2, y - 4, x + 1.5, y + 1)
    ctx.quadraticCurveTo(x + 5, y - 4, x + 10, y + flap)
    ctx.stroke()
  }
  const creditedCatch = Boolean(run.awarded > 0 && run.lastCatchCredited) ||
    (run.phase === 'aim' && run.lastCatchCredited && run.feedback === 'practice') ||
    run.feedback === 'gold' || run.feedback === 'minnow' || run.feedback === 'puffer'
  const cheering = !reduced && ((jokeAge >= 0 && jokeAge < 640 && creditedCatch) ||
    ((run.phase === 'celebrate' || (run.phase === 'done' && run.bossLanded)) && jokeAge >= 0 && jokeAge < 1400))
  // The pier cat watches the line and jumps when a fish lands.
  // The larger rigs move the angler to the left. Keep the cat by the pier post.
  const artScale = Math.min(1.95, skyScale)
  const zoom = Math.max(1, artScale)
  const padding = gripX === 233 && zoom > 1.5 ? 45 : 56
  const space = rodX + (gripX - padding - rodX) * zoom
  const catScale = space < 28 ? 0 : Math.min(zoom, (space - 4) / 62)
  const corgiShift = gripX === 233 ? 5 * Math.min(1, Math.max(0, (zoom - 1.85) / .1)) : 0
  const t = Math.min(1, Math.max(0, jokeAge / 640))
  const jump = cheering ? 23 * Math.sin(Math.PI * t) : 0
  if (!hideCorgi) {
    ctx.save()
    ctx.translate(Math.min(53 * zoom, space / 2) - corgiShift, surface - (16 + jump) * artScale)
    ctx.scale(catScale, catScale)
    if (jump < .001) {
      oval(ctx, '#553d3899', -14, 0.4, 9, 1.4)
      oval(ctx, '#553d3899', 13, 0.4, 10, 1.4)
    }
    if (corgi) ctx.drawImage(corgi, -31, -51, 62, 52)
    else {
      // Short-legged, upright-eared corgi fallback, anchored on the same boards.
      oval(ctx, '#e9a34e', -4, -15, 21, 11)
      oval(ctx, '#e9a34e', 3, -42, 4, 9)
      oval(ctx, '#e9a34e', 21, -42, 4, 9)
      oval(ctx, '#fff0cd', -15, -4, 5, 5)
      oval(ctx, '#fff0cd', 12, -4, 5, 5)
      oval(ctx, '#e9a34e', 12, -30, 14, 12)
      oval(ctx, '#fff0cd', 13, -23, 9, 6)
      oval(ctx, '#30243f', 7, -32, 2, 2.4)
      oval(ctx, '#30243f', 20, -32, 2, 2.4)
      oval(ctx, '#30243f', 14, -26, 2.6, 1.8)
      oval(ctx, '#ff7899', 14, -19, 2.4, 3)
    }
    ctx.restore()
  }
  if (cheering && jokeAge < 640) {
    const size = Math.max(0, 8 * (1 - t))
    for (let i = 0; i < 14; i++) {
      const angle = i * 2.4
      oval(ctx, i % 2 ? '#fff9b7' : '#ffb54b', rodX - corgiShift + Math.cos(angle) * t * 90, surface + t * (100 * t - 130 + Math.sin(angle) * 60), size / 2)
    }
  }
}
