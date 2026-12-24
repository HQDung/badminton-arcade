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
      ctx.fillStyle = '#ffd87a'
      for (let i = 0; i < 10; i++) ctx.fillRect(264 + i * 7, 91 - i * 4, 8, 5)
      ctx.fillStyle = '#fff0b6'
      ctx.fillRect(319, 63, 3, 94)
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
  ctx.fillStyle = '#49384b'
  ctx.fillRect(-105, 23, 69, 10)
  ctx.fillRect(-100, 29, 16, 10)
  ctx.fillRect(-57, 29, 16, 10)
  ctx.fillStyle = '#89726d'
  ctx.fillRect(-96, 32, 7, 5)
  ctx.fillRect(-53, 32, 7, 5)
  ctx.fillStyle = '#ffc453'
  ctx.fillRect(-108, 15, 74, 11)
  ctx.fillRect(-102, -8, 36, 26)
  ctx.fillRect(-105, -11, 42, 5)
  ctx.fillStyle = '#335765'
  ctx.fillRect(-98, -4, 27, 19)
  ctx.fillStyle = '#6bc9af'
  ctx.fillRect(-92, 7, 15, 8)
  ctx.fillStyle = '#ffc49b'
  ctx.fillRect(-90, 0, 12, 9)
  ctx.fillStyle = '#544059'
  ctx.fillRect(-91, -2, 14, 4)
  ctx.fillRect(-81, 3, 2, 2)
  ctx.fillStyle = '#d18b39'
  ctx.fillRect(-66, 6, 20, 14)
  ctx.fillRect(-54, -20, 12, 31)
  ctx.fillStyle = '#ffda75'
  ctx.fillRect(-52, -22, 15, 10)
  ctx.fillRect(-40, -29, 17, 9)
  ctx.fillRect(-26, -24, 16, 8)
  ctx.fillRect(-13, -17, 12, 9)
  ctx.fillRect(-5, -10, 8, 7)
  ctx.fillStyle = '#7a533e'
  ctx.fillRect(-4, -5, 8, 6)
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
    ctx.fillStyle = '#ffc49b'
    ctx.fillRect(-14, -36, 28, 27)
    ctx.fillStyle = '#412e4f'
    ctx.fillRect(6, -30, 5, 7)
  }
}

function tumblingAngler(ctx: CanvasRenderingContext2D, shore: Atlas | null, voxel: boolean | undefined, wave: number) {
  ctx.lineCap = 'round'
  for (let side = -1; side <= 1; side += 2) {
    ctx.save()
    ctx.translate(side * 8, 12)
    ctx.rotate(side * (0.45 + wave * 0.93))
    ctx.fillStyle = '#412e4f'
    ctx.fillRect(-5, 0, 11, 21)
    ctx.fillStyle = '#fff2cf'
    ctx.fillRect(-5, 17, 16, 7)
    ctx.restore()
  }
  ctx.fillStyle = '#167078'
  ctx.fillRect(-17, -10, 34, 26)
  ctx.fillStyle = '#40d1b1'
  ctx.fillRect(-12, -9, 27, 21)
  anglerHead(ctx, shore, voxel)
  ctx.save()
  ctx.translate(-13, -4)
  ctx.rotate(0.45 + 1.22 * wave)
  ctx.fillStyle = '#ffbd86'
  ctx.fillRect(-33, -5, 33, 10)
  ctx.fillRect(-39, -8, 13, 15)
  ctx.restore()
  ctx.fillStyle = '#ffbd86'
  ctx.fillRect(6, -10, 27, 10)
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
    ctx.fillStyle = '#473750'
    ctx.fillRect(224, 121 * scale, 14, 15 * scale)
    ctx.fillRect(247, 122 * scale, 14, 14 * scale)
    ctx.fillStyle = '#77c4ab'
    ctx.fillRect(222, 103 * scale, 36, 21 * scale)
    if (run.festival.album) {
      ctx.fillStyle = run.anchor ? '#f9ca73' : '#806977'
      ctx.fillRect(222, 118 * scale, 36, 5 * scale)
      ctx.fillStyle = '#77584e'
      ctx.fillRect(239, 117 * scale, 6, 7 * scale)
    }
    ctx.fillStyle = '#ffc49b'
    ctx.fillRect(227, 81 * scale, 26, 23 * scale)
    ctx.fillRect(250, 107 * scale, 24, 8 * scale)
    ctx.fillStyle = '#533f60'
    ctx.fillRect(225, 77 * scale, 28, 11 * scale)
    ctx.fillRect(247, 92 * scale, 4, 4 * scale)
    ctx.fillStyle = '#ffe2a0'
    ctx.fillRect(220, 82 * scale, 42, 5 * scale)
    ctx.restore()
  }
  if (!shore) {
    // The reader lowers the newspaper during a tug; the cook brings a tiny plate.
    ctx.fillStyle = '#69535c'
    ctx.fillRect(149, y, 53, 8)
    ctx.fillStyle = '#798ca4'
    ctx.fillRect(164, y - 26, 21, 27)
    ctx.fillStyle = '#d1aba1'
    ctx.fillRect(163, y - 43, 24, 19)
    ctx.fillStyle = '#fff0d2'
    ctx.fillRect(174, fighting || splashing || landed ? y - 9 : y - 29, 19, 13)
  }
  if (fighting && run.slips && !craneUnlocked(run)) {
    ctx.fillStyle = '#fc9f64'
    ctx.fillRect(292, y + 7, 16, 6)
    ctx.fillRect(312, y + 10, 16, 6)
  }
  if (age < 1000 && feedback === 'pearl') {
    ctx.fillStyle = '#bd6990'
    ctx.fillRect(310, surface + 15, 34, 12)
    ctx.fillStyle = '#ffe2d5'
    ctx.fillRect(321, surface + 7, 12, 12)
    ctx.fillStyle = '#fff1bd'
    ctx.fillRect(325, surface + 4, 4, 18)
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
        ctx.fillRect(x + 38, bodyY - 68 * scale, 9, 21 * scale)
        ctx.fillRect(x + 38, bodyY - 43 * scale, 9, 8 * scale)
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
    ctx.fillStyle = '#f3c657'
    ctx.fillRect(duckX, y - 13, 30, 12)
    ctx.fillRect(duckX - 5, y - 20, 15, 14)
    ctx.fillStyle = '#e58753'
    ctx.fillRect(duckX - 12, y - 13, 10, 4)
    ctx.fillStyle = '#f98974'
    ctx.fillRect(duckX - 19, y - 9, 16, 5)
    ctx.fillStyle = '#fcdfae'
    ctx.fillRect(duckX - 20, y - 4, 17, 2)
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
      ctx.fillRect(345, surface + 8, 70, 4)
    }
    if (!reduced) spray(ctx, 380, surface, impact / 890)
  }
  const served = run.motion - run.orderAt < 1200 && !photo
  if ((!shore && (landed || served)) || (age < 1000 && feedback === 'lid')) {
    ctx.fillStyle = '#efe6ca'
    ctx.fillRect(388, y - 47, 28, 21)
    ctx.fillStyle = '#c48162'
    ctx.fillRect(392, y - 25, 22, 17)
    ctx.fillStyle = '#efe6ca'
    ctx.fillRect(389, y - 9, 27, 13)
    ctx.fillRect(367, y - 29, 19, 5)
    if (feedback === 'lid') {
      ctx.fillStyle = '#ffcb68'
      ctx.fillRect(366, y - 41 - (reduced ? 0 : Math.sin(age * Math.PI / 1000) * 14), 22, 5)
    } else {
      ctx.fillStyle = '#c0e5c4'
      ctx.fillRect(198, y - 36, 25, 6)
      ctx.fillRect(426, y - 38, 25, 6)
    }
  }
  if (!shore && landed && feedback === 'grouper') {
    ctx.save()
    ctx.translate(156, y)
    ctx.rotate(reduced ? -0.4 : -0.55 * Math.sin(age * Math.PI / 1050))
    ctx.fillStyle = '#8f694e'
    ctx.fillRect(-17, -5, 35, 8)
    ctx.fillRect(-15, 1, 6, 14)
    ctx.fillRect(11, 1, 6, 14)
    ctx.restore()
  }
  if (!shore && landed && feedback === 'tuna') {
    const spin = reduced ? 0.4 : age * 0.013
    ctx.save()
    ctx.translate(374, y - 45)
    ctx.rotate(spin)
    ctx.fillStyle = '#ffcb68'
    ctx.fillRect(-12, -3, 24, 6)
    ctx.fillRect(-3, -8, 6, 6)
    ctx.restore()
  }
  if (!shore && landed && feedback === 'balloon') {
    ctx.fillStyle = '#f5a476'
    ctx.fillRect(80, surface + 7, 55, 34)
    ctx.fillStyle = '#a16648'
    ctx.fillRect(60, surface + 4, 96, 6)
    ctx.fillRect(74, surface + 10, 5, 10)
    ctx.fillRect(140, surface + 10, 5, 10)
  }
  if (whale) {
    const time = Math.min(1, age / celebrationMs)
    const arc = reduced ? 0.82 : Math.sin(time * Math.PI)
    const lift = arc * 62 * scale
    if (fish) {
      paintAtlasFish(ctx, fish, 'whale', 500, surface + 8 * unit, unit, -1, 0)
      paintSpout(ctx, 500 - 4 * unit, surface - 4 * unit, lift, unit, fish.voxel)
    } else {
      ctx.fillStyle = '#849ec4'
      ctx.fillRect(450, surface - 16, 96, 53)
      ctx.fillRect(535, surface - 20, 30, 22)
      ctx.fillStyle = '#284754'
      ctx.fillRect(465, surface - 3, 6, 6)
      ctx.fillStyle = '#a7ebeb'
      ctx.fillRect(490, surface - lift, 8, lift)
      ctx.fillRect(479, surface - lift + 10, 6, 9)
      ctx.fillRect(505, surface - lift + 10, 6, 9)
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

