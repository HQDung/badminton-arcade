import { glint, oval, pill, mark } from './softPen.hot'
import { rodBody, rodLine, rodEnd, rodLayout } from './rodArt.hot'
import type { Lagoon } from '../lagoon/lagoon'
import { paintHarbour } from '../fx/voxelCatch.hot'
import { celebrationMs, fishingRadius, impactMs, isGiant, phase5aBossAnchorX, rodX, rodY, stumbleMs, waterline, type FishingRun, type Giant } from '../../gameplay/fishing.hot'
import type { Phase5aArt } from './phase5aArt'
import { spray } from './fishingShow.hot'
import { anchorCanvasX, anchorCanvasY } from './fishingToolArt.hot'
import { paintShore, shoreLayer, strokeLine, type Atlas } from './fishingShoreArt.hot'
import { drawFightingFish, loaded, paintAtlasFish, paintGiant, paintSpout, type FishingArt } from './fishingFishArt.hot'

export function drawFestivalPhoto(ctx: CanvasRenderingContext2D, backdrop: HTMLCanvasElement, run: FishingRun, kind: Giant, art?: FishingArt) {
  ctx.setTransform(0.3, 0, 0, 0.3, 0, 0)
  const shore = art && loaded(art.shore) ? art.shore : null
  const fish = art && loaded(art.fish) ? art : null
  if (art && loaded(art.sea)) ctx.drawImage(art.sea, 0, 0, 1280, 208, 0, waterline, 640, 104)
  else ctx.drawImage(backdrop, 0, 0)
  if (shore) paintShore(ctx, shore, run, 1, false, kind === 'whale', 0)
  else if (art && loaded(art.sea)) ctx.drawImage(backdrop, 0, 0, 640, 136, 0, 0, 640, 136)
  if (art?.voxel) {
    paintHarbour(ctx, run, 0, 1, 0, waterline, 430, true)
    if (kind !== 'whale') {
      ctx.lineCap = 'round'
      ctx.strokeStyle = '#ffd87a'
      ctx.lineWidth = 4.5
      ctx.beginPath()
      ctx.moveTo(266, 94)
      ctx.quadraticCurveTo(300, 78, 320, 62)
      ctx.stroke()
      ctx.strokeStyle = '#fff0b6'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(320, 62)
      ctx.quadraticCurveTo(317, 112, 322, 158)
      ctx.stroke()
    }
  }
  drawFestivalReaction(ctx, run, 1, waterline, 430, false, kind, true, shore, fish)
  if (kind !== 'whale') {
    if (fish) paintAtlasFish(ctx, fish, kind, 327, 181, 2.2, 1, 0)
    else {
      ctx.save()
      ctx.translate(327, 181)
      paintGiant(ctx, kind, 0)
      ctx.restore()
    }
  }
}

export const craneUnlocked = (run: FishingRun) => !run.stage && (run.festival.album & 7) === 7

// Both poses share the same chassis, driver and boom, anchored at the cable tip.
function paintCrane(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(1, scale)
  // Tracks with their wheels, the cab around the driver, then the boom in one curve.
  pill(ctx, '#49384b', -108, 22, 76, 17)
  for (let i = 0; i < 4; i++) {
    oval(ctx, '#89726d', -99.5 + i * 19.5, 30.5, 6)
    oval(ctx, '#49384b', -99.5 + i * 19.5, 30.5, 2.4)
  }
  pill(ctx, '#ffc453', -108, 13, 74, 13, 5)
  pill(ctx, '#d18b39', -68, 4, 24, 15, 5)
  pill(ctx, '#ffc453', -103, -10, 38, 28, 7)
  pill(ctx, '#e39c3f', -106, -13, 44, 6)
  pill(ctx, '#335765', -98, -5, 27, 20, 5)
  pill(ctx, '#6bc9af', -92, 7, 15, 9, 4)
  oval(ctx, '#ffc49b', -84.5, 3, 6)
  ctx.fillStyle = '#544059'
  ctx.beginPath()
  ctx.arc(-84.5, 2, 6.4, Math.PI, 0)
  ctx.quadraticCurveTo(-82, -2, -90.9, 2)
  ctx.fill()
  oval(ctx, '#544059', -81, 4, 0.9)
  ctx.lineCap = ctx.lineJoin = 'round'
  ctx.strokeStyle = '#d18b39'
  ctx.lineWidth = 13
  ctx.beginPath()
  ctx.moveTo(-49, 9)
  ctx.quadraticCurveTo(-51, -26, -31, -25)
  ctx.quadraticCurveTo(-10, -22, 0, -5)
  ctx.stroke()
  ctx.strokeStyle = '#ffda75'
  ctx.lineWidth = 7
  ctx.stroke()
  oval(ctx, '#7a533e', 0, -3, 4.4)
  ctx.restore()
}

// Crop just the head so limbs can move independently of the seated sprite.
function anglerHead(ctx: CanvasRenderingContext2D, shore: Atlas | null, voxel = false) {
  const v7 = (shore as (Atlas & { angler?: HTMLCanvasElement; corgi?: HTMLCanvasElement }) | null)?.angler
  if (v7) {
    ctx.drawImage(v7, 96, 6 * 240 + 66, 118, 74, -30, -46, 59, 37)
  } else if (shore) {
    if (voxel) ctx.drawImage(shore, 414, 1192, 118, 74, -30, -46, 59, 37)
    else ctx.drawImage(shore, 398, 1156, 92, 88, -23, -53, 46, 44)
  } else {
    oval(ctx, '#ffc49b', 0, -22, 14)
    oval(ctx, '#412e4f', 8, -23, 2, 2.8)
    ctx.fillStyle = '#533f60'
    ctx.beginPath()
    ctx.arc(0, -24, 14.6, Math.PI, 0)
    ctx.quadraticCurveTo(2, -31, -14.6, -24)
    ctx.fill()
  }
}

function tumblingAngler(ctx: CanvasRenderingContext2D, shore: Atlas | null, voxel: boolean | undefined, wave: number) {
  ctx.lineCap = 'round'
  for (let side = -1; side <= 1; side += 2) {
    ctx.save()
    ctx.translate(side * 8, 12)
    ctx.rotate(side * (0.45 + wave * 0.93))
    pill(ctx, '#412e4f', -5, -2, 11, 23)
    pill(ctx, '#fff2cf', -5, 16, 17, 8)
    ctx.restore()
  }
  pill(ctx, '#167078', -17, -12, 34, 29, 12)
  pill(ctx, '#40d1b1', -11, -11, 27, 23, 10)
  anglerHead(ctx, shore, voxel)
  ctx.save()
  ctx.translate(-13, -4)
  ctx.rotate(0.45 + 1.22 * wave)
  pill(ctx, '#ffbd86', -34, -5, 36, 10)
  oval(ctx, '#ffbd86', -34, 0, 7)
  ctx.restore()
  pill(ctx, '#ffbd86', 4, -10, 29, 10)
}

// Rotate the outlet around the hand or cab. Keep the cable in world space so
// the fish stays attached throughout the stumble, launch and water impact.
function draggedRig(ctx: CanvasRenderingContext2D, atlas: HTMLCanvasElement, id: number, x: number, y: number,
  fishX: number, fishY: number, unit: number, time: number, wave: number, slip: number, flight: number,
  shore: Atlas | null, voxel?: boolean) {
  const rig = rodLayout[id]
  const angle = rig.tilt * (slip + .18 * wave + 1.3 * flight)
  const shrink = 1 - .33 * flight
  const dx = (rodX - rig.gripX) * shrink
  const dy = (rig.originY - 95) * shrink
  const tipX = x + dx * Math.cos(angle) - dy * Math.sin(angle)
  const tipY = y + dx * Math.sin(angle) + dy * Math.cos(angle)
  rodLine(ctx, atlas, id, unit, time, tipX, tipY, fishX, fishY, 32, true)
  if (!rig.seated) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    ctx.scale(shrink, shrink)
    ctx.translate(-24, 4)
    tumblingAngler(ctx, shore, voxel, wave)
    ctx.restore()
  }
  ctx.translate(tipX, tipY)
  ctx.rotate(angle)
  rodBody(ctx, atlas, id, rig.size * shrink, time, 0, true, 1)
}

// The pilot bobs up with the vehicle. Other rigs float beside the hat.
function resurface(ctx: CanvasRenderingContext2D, atlas: HTMLCanvasElement, id: number, time: number,
  shore: Atlas | null, voxel?: boolean) {
  if (rodLayout[id].seated) {
    ctx.translate(id === 1 ? 40 : 8, id === 1 ? -42 : 12)
    ctx.rotate(-.2)
    rodBody(ctx, atlas, id, 112, time, 0, false, 0)
    return
  }
  ctx.translate(-32, 0)
  anglerHead(ctx, shore, voxel)
  ctx.translate(id === 2 ? 95 : 112, id === 5 ? -31 : id === 3 ? -7 : -26)
  ctx.rotate(-.16 + .07 * Math.sin(time * 5))
  rodBody(ctx, atlas, id, 88, time, 0, false, 0)
  if (id === 2) rodEnd(ctx, atlas, id, 2, -12, .66, time, Math.PI, false, false)
}

export function drawFestivalReaction(ctx: CanvasRenderingContext2D, run: FishingRun, scale: number, surface: number,
  age: number, reduced: boolean, feedback: FishingRun['feedback'], photo = false, shore: Atlas | null = null, fish: FishingArt | null = null, unit = 2.2, coastAtlas: HTMLCanvasElement | null = null, actors: Lagoon | null = null, sprites: HTMLImageElement | null = null, seated = false, atlas?: HTMLCanvasElement, phase5a: Phase5aArt | null = null) {
  const fighting = run.phase === 'fight'
  const splashing = run.phase === 'splash'
  const landed = (run.phase === 'celebrate' || photo) && isGiant(feedback)
  const whale = landed && feedback === 'whale'
  const y = 117 * scale
  const slip = fighting ? run.slips * 6 : 0
  const airborneCrane = whale
  if (!shore && !splashing && craneUnlocked(run) && !airborneCrane) paintCrane(ctx, rodX, rodY * scale, scale)
  if (!shore && !splashing && !seated && !craneUnlocked(run) && !whale) {
    const cheerHop = !reduced && landed ? Math.abs(Math.sin(Math.max(0, age) / 180)) * 8 * scale : 0
    ctx.save()
    ctx.translate(slip + (atlas && run.gear ? rodLayout[run.gear.rodId].gripX - 264 : 0), -cheerHop)
    ctx.scale(1, scale)
    pill(ctx, '#473750', 224, 118, 14, 19, 6)
    pill(ctx, '#473750', 246, 118, 14, 19, 6)
    pill(ctx, '#77c4ab', 222, 101, 36, 25, 11)
    if (run.festival.album) {
      pill(ctx, run.anchor ? '#f9ca73' : '#806977', 222, 118, 36, 5)
      pill(ctx, '#77584e', 239, 117, 6, 7, 2)
    }
    pill(ctx, '#ffc49b', 248, 106, 27, 9)
    oval(ctx, '#ffc49b', 240, 92, 13)
    oval(ctx, '#533f60', 248.6, 93, 1.8, 2.4)
    ctx.fillStyle = '#533f60'
    ctx.beginPath()
    ctx.arc(240, 87, 13, Math.PI, 0)
    ctx.closePath()
    ctx.fill()
    pill(ctx, '#ffe2a0', 220, 84, 42, 5)
    ctx.restore()
  }
  if (!shore) {
    // The reader lowers the newspaper during a tug; the cook brings a tiny plate.
    pill(ctx, '#69535c', 149, y, 53, 8)
    pill(ctx, '#798ca4', 163, y - 28, 23, 31, 9)
    oval(ctx, '#d1aba1', 175, y - 34, 11)
    pill(ctx, '#fff0d2', 174, fighting || splashing || landed ? y - 9 : y - 29, 19, 13, 2)
  }
  if (fighting && run.slips && !craneUnlocked(run)) {
    ctx.fillStyle = '#fc9f64'
    mark(ctx, 292, y + 7, 16, 6)
    mark(ctx, 312, y + 10, 16, 6)
  }
  if (age < 1000 && feedback === 'pearl') {
    // An open shell with its pearl.
    for (let side = -1; side <= 1; side += 2) {
      ctx.fillStyle = side < 0 ? '#d988ab' : '#bd6990'
      ctx.beginPath()
      ctx.moveTo(310, surface + 18)
      ctx.quadraticCurveTo(327, surface + 18 + side * 17, 344, surface + 18)
      ctx.fill()
    }
    oval(ctx, '#ffe2d5', 327, surface + 15, 6)
    glint(ctx, '#fff8dc', 329, surface + 12, 7)
  }
  if (splashing) {
    const impact = age - impactMs
    const slip = Math.min(1, age / stumbleMs)
    const flight = Math.min(1, Math.max(0, (age - stumbleMs) / (impactMs - stumbleMs)))
    const skin = atlas && run.gear ? run.gear.rodId : -1
    const wave = reduced ? 0 : Math.sin(age / 70)
    const pivot = skin < 0 ? 242 : rodLayout[skin].gripX
    const x = pivot + 47 * slip + (380 - pivot - 47) * flight
    const bodyY = (95 + 41 * flight * flight - (seated || skin === 5 ? 16 : 43) * Math.sin(Math.PI * flight)) * scale
    const pullX = 404 + slip * (atlas ? 32 : 52) + 290 * Math.max(0, impact / 840) ** 2
    const pullY = surface + (86 + 10 * Math.sin(age / 80)) * scale
    const time = reduced ? 0 : run.motion / 1000
    const toolUnit = unit / Math.max(1, scale)
    if (!reduced && impact < 0) {
      if (atlas && skin >= 0) {
        ctx.save()
        ctx.scale(1, scale)
        draggedRig(ctx, atlas, skin, x, bodyY / scale, pullX, pullY / scale, toolUnit, time, wave, slip, flight, shore, fish?.voxel)
        ctx.restore()
      } else {
        const lean = slip * .56 + wave * .14 + flight * 1.55
        ctx.beginPath()
        ctx.moveTo(x + 90 * Math.cos(lean), bodyY + 90 * scale * Math.sin(lean))
        ctx.lineTo(pullX, pullY)
        strokeLine(ctx, '#ff947c', unit)
        ctx.save()
        ctx.translate(x, bodyY)
        ctx.scale(1, scale)
        ctx.rotate(lean)
        tumblingAngler(ctx, shore, fish?.voxel, wave)
        ctx.beginPath()
        ctx.moveTo(10, 0)
        ctx.quadraticCurveTo(67, -24 + wave * 7, 90, 0)
        ctx.strokeStyle = '#ffda6f'
        ctx.lineWidth = 6
        ctx.stroke()
        ctx.restore()
      }
      if (age < 900) {
        ctx.fillStyle = '#ff524b'
        mark(ctx, x + 38, bodyY - 68 * scale, 9, 21 * scale)
        mark(ctx, x + 38, bodyY - 43 * scale, 9, 8 * scale)
      }
    }
    if (!reduced && run.runaway && impact < 840) {
      const runUnit = run.voyage || atlas ? toolUnit : unit
      ctx.save()
      ctx.translate(pullX, pullY)
      if (run.runaway.direction < 0) ctx.scale(-1, 1)
      drawFightingFish(ctx, run, run.runaway, runUnit, time, Math.floor(age / 100) % 2, actors, coastAtlas, fish, sprites, reduced, phase5a)
      ctx.restore()
      if (atlas && skin >= 0 && impact < 0) {
        const has5aRun = isGiant(run.runaway.kind) && phase5aBossAnchorX(run.stage) !== 0
        const runSize = runUnit * 3.65 * fishingRadius(run.runaway, run.elapsed) / 43
        const endX = has5aRun ? anchorCanvasX(run.stage, pullX, run.runaway.direction, runSize, 0) : pullX
        const endY = has5aRun ? anchorCanvasY(run.stage, pullY, run.runaway.direction, runSize, 0) : pullY
        ctx.save()
        ctx.scale(1, scale)
        rodEnd(ctx, atlas, skin, endX, endY / scale, toolUnit, time, 0, true, false, 1)
        ctx.restore()
      }
    }
    const duckX = reduced ? 116 : 218 - Math.min(115, age * 0.14)
    // The duck runs off with a slipper.
    ctx.fillStyle = '#f3c657'
    ctx.beginPath()
    ctx.moveTo(duckX - 5, y - 6)
    ctx.bezierCurveTo(duckX, y - 13, duckX + 20, y - 14, duckX + 31, y - 15)
    ctx.bezierCurveTo(duckX + 28, y - 2, duckX + 14, y + 1, duckX + 6, y)
    ctx.quadraticCurveTo(duckX - 4, y, duckX - 5, y - 6)
    ctx.fill()
    oval(ctx, '#f3c657', duckX + 1, y - 14, 7.4)
    oval(ctx, '#e0a83f', duckX + 14, y - 7, 8, 3.8)
    oval(ctx, '#4a3244', duckX - 1, y - 15.4, 1.2)
    pill(ctx, '#e58753', duckX - 12, y - 14, 9, 4)
    pill(ctx, '#f98974', duckX - 20, y - 10, 17, 6)
    pill(ctx, '#fcdfae', duckX - 20, y - 5, 17, 3)
    if (impact >= 430 || reduced) {
      const rise = reduced ? 1 : Math.min(1, (impact - 430) / 360)
      ctx.save()
      ctx.beginPath()
      ctx.rect(270, 0, 220, surface + 9)
      ctx.clip()
      ctx.translate(380, surface + 10 + (atlas ? 72 : 46) * (1 - rise) + (reduced ? 0 : 3 * Math.sin(age / 90)))
      if (atlas && skin >= 0) {
        ctx.scale(1, scale)
        resurface(ctx, atlas, skin, time, shore, fish?.voxel)
      } else anglerHead(ctx, shore, fish?.voxel)
      ctx.restore()
      ctx.fillStyle = '#b9f4e6'
      mark(ctx, 345, surface + 8, 70, 4)
    }
    if (!reduced) spray(ctx, 380, surface, impact / 890)
  }
  const served = run.motion - run.orderAt < 1200 && !photo
  if ((!shore && (landed || served)) || (age < 1000 && feedback === 'lid')) {
    // The cook: a tall hat, a round face, an apron.
    pill(ctx, '#efe6ca', 391, y - 13, 24, 18, 7)
    oval(ctx, '#c48162', 403, y - 18, 10)
    pill(ctx, '#efe6ca', 393, y - 34, 20, 13, 4)
    oval(ctx, '#efe6ca', 396, y - 38, 7)
    oval(ctx, '#fbf5e2', 404, y - 41, 8)
    oval(ctx, '#efe6ca', 411, y - 37, 6)
    pill(ctx, '#efe6ca', 367, y - 29, 19, 5)
    if (feedback === 'lid') {
      ctx.fillStyle = '#ffcb68'
      mark(ctx, 366, y - 41 - (reduced ? 0 : Math.sin(age * Math.PI / 1000) * 14), 22, 5)
    } else {
      ctx.fillStyle = '#c0e5c4'
      mark(ctx, 198, y - 36, 25, 6)
      mark(ctx, 426, y - 38, 25, 6)
    }
  }
  if (!shore && landed && feedback === 'grouper') {
    ctx.save()
    ctx.translate(156, y)
    ctx.rotate(reduced ? -0.4 : -0.55 * Math.sin(age * Math.PI / 1050))
    ctx.fillStyle = '#8f694e'
    mark(ctx, -17, -5, 35, 8)
    mark(ctx, -15, 1, 6, 14)
    mark(ctx, 11, 1, 6, 14)
    ctx.restore()
  }
  if (!shore && landed && feedback === 'tuna') {
    const spin = reduced ? 0.4 : age * 0.013
    ctx.save()
    ctx.translate(374, y - 45)
    ctx.rotate(spin)
    ctx.fillStyle = '#ffcb68'
    mark(ctx, -12, -3, 24, 6)
    mark(ctx, -3, -8, 6, 6)
    ctx.restore()
  }
  if (!shore && landed && feedback === 'balloon') {
    ctx.fillStyle = '#f5a476'
    mark(ctx, 80, surface + 7, 55, 34)
    ctx.fillStyle = '#a16648'
    mark(ctx, 60, surface + 4, 96, 6)
    mark(ctx, 74, surface + 10, 5, 10)
    mark(ctx, 140, surface + 10, 5, 10)
  }
  if (whale) {
    const time = Math.min(1, age / celebrationMs)
    const arc = reduced ? 0.82 : Math.sin(time * Math.PI)
    const lift = arc * 62 * scale
    if (fish) {
      paintAtlasFish(ctx, fish, 'whale', 500, surface + 8 * unit, unit, -1, 0)
      paintSpout(ctx, 500 - 4 * unit, surface - 4 * unit, lift, unit)
    } else {
      ctx.fillStyle = '#849ec4'
      ctx.beginPath()
      ctx.moveTo(450, surface + 12)
      ctx.bezierCurveTo(452, surface - 24, 512, surface - 24, 540, surface - 2)
      ctx.quadraticCurveTo(549, surface - 12, 566, surface - 20)
      ctx.bezierCurveTo(564, surface - 6, 556, surface + 6, 545, surface + 12)
      ctx.bezierCurveTo(520, surface + 40, 458, surface + 42, 450, surface + 12)
      ctx.fill()
      oval(ctx, '#284754', 468, surface, 3.2)
      paintSpout(ctx, 494, surface - 14, lift, unit)
    }
    if (airborneCrane && shore) {
      ctx.imageSmoothingEnabled = true
      // The tall voxel boom recedes as the crane flies, keeping the tip in frame.
      const zoom = fish?.voxel ? 1 - arc * 0.45 : 1
      ctx.save()
      ctx.translate(arc * 218 + 255 * (1 - zoom), 121 * scale * (1 - zoom) - lift)
      ctx.scale(zoom, zoom)
      shoreLayer(ctx, shore, 7, scale)
      shoreLayer(ctx, shore, 8, scale)
      ctx.restore()
    } else if (airborneCrane) paintCrane(ctx, rodX + arc * 218, rodY * scale - lift, scale)
  }
}
