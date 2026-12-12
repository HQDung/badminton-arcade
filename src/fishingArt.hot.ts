import { catchTypes, fishingFightCue, isGiant, fishingHeight, fishingWidth, rodX, rodY, waterline, type Fish, type FishingRun, type Giant } from './fishing.hot'

const spriteRows = { minnow: 0, puffer: 1, gold: 2, boot: 3 }
const giantColors = { grouper: '#456d7d', balloon: '#feab77', tuna: '#52aab5', whale: '#7d91bb' }
const fishColors = { minnow: '#61d8ce', puffer: '#fa9e77', gold: '#ffd15d', boot: '#8f8583' }

function projectY(y: number, skyScale: number, waterScale: number) {
  return y <= waterline ? y * skyScale : waterline * skyScale + (y - waterline) * waterScale
}

function paintGiant(ctx: CanvasRenderingContext2D, kind: Giant, frame: number) {
  const size = catchTypes[kind].radius
  const round = kind === 'balloon'
  ctx.fillStyle = '#163d50'
  ctx.fillRect(-size * 1.8, -5, size * 1.9, 10)
  ctx.fillRect(-size * 1.8, (frame ? -9 : -16), 8, 25)
  ctx.fillStyle = giantColors[kind]
  ctx.fillRect(-size, -size * (round ? 0.72 : 0.45), size * 2, size * (round ? 1.44 : 0.9))
  ctx.fillRect(-size * 0.7, -size * (round ? 0.9 : 0.60), size * 1.4, size * (round ? 1.8 : 1.2))
  ctx.fillStyle = '#fff1bd'
  ctx.fillRect(size * 0.58, -8, 7, 7)
  ctx.fillStyle = '#153642'
  ctx.fillRect(size * 0.66, -6, 3, 4)
  ctx.fillStyle = '#95e9df'
  ctx.fillRect(-size, size * 0.65 + 8, size * 0.75, 2)
  ctx.fillRect(-size * 1.7, size * 0.65 + 14, size * 0.92, 2)
}

function paintFish(ctx: CanvasRenderingContext2D, fish: Fish, x: number, y: number, sprites: HTMLImageElement | null, unit: number, frame: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(fish.direction, 1)
  if (isGiant(fish.kind)) {
    paintGiant(ctx, fish.kind, frame)
    ctx.restore()
    return
  }
  if (sprites) {
    ctx.drawImage(sprites, fish.kind === 'boot' ? 0 : frame * 32, spriteRows[fish.kind] * 24,
      32, 24, -16 * unit, -12 * unit, 32 * unit, 24 * unit)
    ctx.restore()
    return
  }
  ctx.fillStyle = fishColors[fish.kind]
  if (fish.kind === 'boot') {
    ctx.fillRect(-10, -15, 18, 25)
    ctx.fillRect(-10, 1, 30, 12)
    ctx.fillStyle = '#574a54'
    ctx.fillRect(-12, 10, 34, 5)
  } else {
    const round = fish.kind === 'puffer'
    const gold = fish.kind === 'gold'
    const radius = catchTypes[fish.kind].radius
    ctx.beginPath()
    ctx.moveTo(-8, 0)
    ctx.lineTo(gold ? -34 : -25, -11)
    ctx.lineTo(gold ? -28 : -25, 12)
    ctx.closePath()
    ctx.fill()
    ctx.beginPath()
    ctx.ellipse(0, 0, radius, round ? radius : 9, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = round ? '#ffe0a2' : gold ? '#f98b50' : '#247f8e'
    for (let i = 0; i < 3; i++) ctx.fillRect(-10 + i * 5, -6 + i * 2, 3, round ? 6 : 10)
    ctx.fillStyle = '#183340'
    ctx.fillRect(round ? 11 : 9, -4, 4, 4)
  }
  ctx.restore()
}

export function drawFishing(ctx: CanvasRenderingContext2D, backdrop: HTMLCanvasElement, run: FishingRun, reduced: boolean,
  skyScale: number, waterScale: number, sprites: HTMLImageElement | null, unit: number) {
  const surface = waterline * skyScale
  ctx.drawImage(backdrop, 0, 0, fishingWidth, waterline, 0, 0, fishingWidth, surface)
  const depth = fishingHeight - waterline
  ctx.drawImage(backdrop, 0, waterline, fishingWidth, depth, 0, surface, fishingWidth, depth * waterScale)
  ctx.fillStyle = '#8bd8d359'
  for (let i = 0; i < 13; i++) {
    const y = 155 + (i * 49 + (reduced ? 0 : fishingHeight - run.motion * 0.024 % fishingHeight)) % 350
    ctx.fillRect(16 + (i * 131) % 612, projectY(y, skyScale, waterScale), 3 + i % 3, 3 + i % 3)
  }
  const sin = Math.sin(run.angle)
  const cos = Math.cos(run.angle)
  const frame = reduced ? 0 : Math.floor(run.motion / 180) % 2
  const cue = run.phase === 'fight' ? fishingFightCue(run) : null
  const sway = cue === 'release' && !reduced ? Math.sin(run.motion / 30) * 7 : 0
  const hookX = run.hookX + sway
  const jokeAge = run.motion - run.feedbackAt
  drawFestivalReaction(ctx, run, skyScale, surface, jokeAge, reduced, run.feedback)
  const hookY = projectY(run.hookY, skyScale, waterScale)
  for (let i = 0; i < run.fish.length; i++) {
    const fish = run.fish[i]
    if ((isGiant(fish.kind) && run.count.minnow === 0) || fish === run.caught || fish.readyAt !== 0 || (i === 7 && !run.lateSchool)) continue
    const y = projectY(fish.y, skyScale, waterScale)
    const radius = catchTypes[fish.kind].radius
    // Keep the sprite undistorted. The halo describes the actual projected hit area.
    const nearAim = Math.abs((fish.x - rodX) * cos - (fish.y - rodY) * sin) < radius * 2
    ctx.strokeStyle = nearAim ? '#fff0b6ba' : '#e0fff24d'
    ctx.lineWidth = (nearAim ? 1.2 : 0.65) * unit
    ctx.beginPath()
    ctx.ellipse(fish.x, y, radius, radius * waterScale, 0, 0, Math.PI * 2)
    ctx.stroke()
    paintFish(ctx, fish, fish.x, y, sprites, unit, frame)
  }

  if (run.caught) paintFish(ctx, run.caught, hookX, hookY, sprites, unit, frame)

  const tipY = projectY(rodY, skyScale, waterScale)
  if (run.phase === 'splash' || (run.feedback === 'whale' && jokeAge < 1050)) return
  if (!craneUnlocked(run)) {
    ctx.beginPath()
    ctx.moveTo(273 + run.slips * (cue ? 6 : 0), 110 * skyScale)
    ctx.quadraticCurveTo(300, (cue ? 121 : run.caught ? 91 : 70) * skyScale, rodX, tipY)
    ctx.lineWidth = 8
    ctx.strokeStyle = '#49334d'
    ctx.stroke()
    ctx.lineWidth = 4
    ctx.strokeStyle = '#ffdc81'
    ctx.stroke()
  }

  ctx.lineWidth = 3
  ctx.strokeStyle = cue === 'release' ? '#ff8c73' : cue === 'warning' ? '#ffc95d' : '#fff0b6'
  ctx.beginPath()
  ctx.moveTo(rodX, tipY)
  if (run.phase === 'aim') {
    // Split at the waterline, where the projection changes scale.
    const surfaceDistance = (waterline - rodY) / cos
    if (surfaceDistance < 49) ctx.lineTo(rodX + sin * surfaceDistance, surface)
    ctx.lineTo(rodX + sin * 49, projectY(rodY + cos * 49, skyScale, waterScale))
    ctx.stroke()
    ctx.fillStyle = '#fff0b6'
    for (let i = 0; i < 6; i++) {
      const distance = 60 + i * 12
      ctx.fillRect(rodX + distance * sin - 3, projectY(rodY + distance * cos, skyScale, waterScale) - 3, 6, 6)
    }
  } else if (run.phase !== 'done') {
    if (run.hookY > waterline) ctx.lineTo(rodX + sin * (waterline - rodY) / cos, surface)
    if (run.slack > 0) ctx.quadraticCurveTo((rodX + hookX) / 2 + run.slack, (tipY + hookY) / 2, hookX, hookY)
    else ctx.lineTo(hookX, hookY)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(hookX, hookY + 1, 6.5, 0, Math.PI * 1.5)
    ctx.stroke()
    if (run.caught) {
      if (!reduced && Math.abs(run.hookY - waterline) < 17) {
        ctx.fillStyle = '#d9ffec'
        for (let i = -2; i <= 2; i++) ctx.fillRect(run.hookX + i * 9, surface - Math.abs(i) * 5, 4, 4)
      }
    }
  }
}

export function drawFestivalPhoto(ctx: CanvasRenderingContext2D, backdrop: HTMLCanvasElement, run: FishingRun, kind: Giant) {
  ctx.setTransform(0.3, 0, 0, 0.3, 0, 0)
  ctx.drawImage(backdrop, 0, 0)
  drawFestivalReaction(ctx, run, 1, waterline, 430, false, kind)
  if (kind !== 'whale') {
    ctx.save()
    ctx.translate(327, 181)
    paintGiant(ctx, kind, 0)
    ctx.restore()
  }
}

const craneUnlocked = (run: FishingRun) => (run.festival.album & 7) === 7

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

function drawFestivalReaction(ctx: CanvasRenderingContext2D, run: FishingRun, scale: number, surface: number,
  age: number, reduced: boolean, feedback: FishingRun['feedback']) {
  const fighting = run.phase === 'fight'
  const splashing = run.phase === 'splash'
  const landed = age < 1050 && isGiant(feedback)
  const whale = landed && feedback === 'whale'
  const y = 117 * scale
  const slip = fighting ? run.slips * 6 : 0
  if (craneUnlocked(run) && !whale) paintCrane(ctx, rodX, rodY * scale, scale)
  if (!splashing && !craneUnlocked(run) && !whale) {
    ctx.save()
    ctx.translate(slip, 0)
    ctx.fillStyle = '#473750'
    ctx.fillRect(224, 121 * scale, 14, 15 * scale)
    ctx.fillRect(247, 122 * scale, 14, 14 * scale)
    ctx.fillStyle = '#77c4ab'
    ctx.fillRect(222, 103 * scale, 36, 21 * scale)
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
  // The reader lowers the newspaper during a tug; the cook brings a tiny plate.
  ctx.fillStyle = '#69535c'
  ctx.fillRect(149, y, 53, 8)
  ctx.fillStyle = '#798ca4'
  ctx.fillRect(164, y - 26, 21, 27)
  ctx.fillStyle = '#d1aba1'
  ctx.fillRect(163, y - 43, 24, 19)
  ctx.fillStyle = '#fff0d2'
  ctx.fillRect(174, fighting || splashing ? y - 9 : y - 29, 19, 13)
  if (fighting && run.slips && !craneUnlocked(run)) {
    ctx.fillStyle = '#fc9f64'
    ctx.fillRect(292, y + 7, 16, 6)
    ctx.fillRect(312, y + 10, 16, 6)
  }
  if (age < 900 && feedback === 'octopus') {
    ctx.fillStyle = '#f08ba3'
    ctx.fillRect(304, surface + 9, 34, 23)
    for (let i = 0; i < 8; i++) {
      const arm = 277 + i * 12
      ctx.fillRect(arm, surface + 28, 8, 15 - i % 3 * 4)
      ctx.fillStyle = '#e6a86d'
      ctx.fillRect(arm - 3, surface + 38 - i % 3 * 4, 12, 5)
      ctx.fillStyle = '#f08ba3'
    }
    ctx.fillStyle = '#34293d'
    ctx.fillRect(310, surface + 15, 4, 5)
    ctx.fillRect(326, surface + 15, 4, 5)
  }
  if (splashing) {
    ctx.fillStyle = '#b9f4e6'
    const lift = reduced ? 0 : Math.max(0, 24 - age / 25)
    for (let i = -3; i <= 3; i++) ctx.fillRect(317 + i * 13, surface - lift + Math.abs(i) * 4, 8, 10)
    ctx.fillStyle = '#e6a86d'
    ctx.fillRect(222, surface - 12, 20, 6)
    ctx.fillRect(290, surface + 21, 20, 6)
    ctx.fillStyle = '#69ceba'
    ctx.fillRect(305, surface + 14, 20, 8)
    if (age >= 450 || reduced) {
      ctx.fillStyle = '#ffc49b'
      ctx.fillRect(303, surface - 15, 23, 16)
      ctx.fillStyle = '#69ceba'
      ctx.fillRect(300, surface - 23, 20, 7)
    }
  }
  if (landed || (age < 1000 && feedback === 'lid')) {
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
  if (landed && feedback === 'balloon') {
    ctx.fillStyle = '#f5a476'
    ctx.fillRect(80, surface + 7, 55, 34)
    ctx.fillStyle = '#a16648'
    ctx.fillRect(60, surface + 4, 96, 6)
    ctx.fillRect(74, surface + 10, 5, 10)
    ctx.fillRect(140, surface + 10, 5, 10)
  }
  if (whale) {
    const time = Math.min(1, (run.phase === 'done' ? Math.max(age, 430) : age) / 1050)
    const arc = reduced ? 0.82 : Math.sin(time * Math.PI)
    const lift = arc * 62 * scale
    ctx.fillStyle = '#849ec4'
    ctx.fillRect(450, surface - 16, 96, 53)
    ctx.fillRect(535, surface - 20, 30, 22)
    ctx.fillStyle = '#284754'
    ctx.fillRect(465, surface - 3, 6, 6)
    ctx.fillStyle = '#a7ebeb'
    ctx.fillRect(490, surface - lift, 8, lift)
    ctx.fillRect(479, surface - lift + 10, 6, 9)
    ctx.fillRect(505, surface - lift + 10, 6, 9)
    paintCrane(ctx, rodX + arc * 218, rodY * scale - lift, scale)
  }
}
