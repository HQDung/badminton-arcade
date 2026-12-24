import { fishingHeight, fishingWidth, waterline, type FishingRun } from '../../gameplay/fishing.hot'

const tau = Math.PI * 2

export function paintTide(ctx: CanvasRenderingContext2D, light: HTMLCanvasElement, surface: number,
  scale: number, time: number, voxel = false, dashX = -999, dashStrength = 0, reduced = false, lowQuality = false) {
  if (reduced) { time = 0; dashStrength = 0 }
  const depth = fishingHeight - waterline
  ctx.drawImage(light, 0, waterline, fishingWidth, depth, 0, surface, fishingWidth, depth * scale)
  ctx.save()
  ctx.translate(0, surface)
  // Split light shafts refract together, narrowing and fading into deep water.
  for (let i = 0; i < (lowQuality || reduced ? 3 : 9); i++) {
    const x = 44 + i * 71 + Math.sin(time * 0.65 + i) * 12
    const reach = (128 + i * 67 % 210) * scale
    const drift = (x - 492) * 0.32 + Math.sin(time * 0.72 + i) * 21
    ctx.fillStyle = i % 3 ? '#a2fff612' : '#fff6b71c'
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x + 18 + i % 3 * 14, 0)
    ctx.lineTo(x + drift, reach)
    ctx.fill()
  }
  for (let i = 0; i < (lowQuality || reduced ? 6 : 22); i++) {
    const wave = Math.sin(i * 13 + time * 1.9)
    const x = 492 + (27 + i * 1.5) * Math.sin(i * 7.4 + time * 0.49)
    ctx.fillStyle = i % 3 ? '#ffefa478' : '#fffbdaba'
    ctx.fillRect(x, (3 + i * 2.7 + wave) * scale, 14 + 11 * wave, 1.7)
  }
  // Double crest follows the surface across x; time is in seconds.
  for (let x = 0; x < fishingWidth; x += lowQuality ? 16 : 8) {
    const wave = Math.sin(x * tau / 160 + time * 1.1) * 2
    ctx.fillStyle = '#FFE2A1'
    ctx.fillRect(x, wave, lowQuality ? 16 : 8, 1)
    ctx.fillStyle = '#B9FFEC'
    ctx.fillRect(x, wave + 2, lowQuality ? 16 : 8, 1)
  }
  for (let i = 0; i < (reduced ? 0 : lowQuality ? 8 : 28); i++) {
    const phase = (i * 0.618 + time * (0.036 + i % 4 * 0.012)) % 1
    const x = (i * 137 + 29) % fishingWidth + Math.sin(i + time * 1.5) * 6
    const y = depth * scale * (1 - phase)
    const r = 1.8 + i % 4
    ctx.strokeStyle = '#bcfff673'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    if (voxel) ctx.rect(x - r, y - r, 2 * r, 2 * r)
    else ctx.arc(x, y, r, 0, tau)
    ctx.stroke()
    ctx.fillRect(x - r * 0.65, y - r * 0.72, 1.6, 1.6)
  }
  // Two foreground reefs leave the casting lanes clear and sway when a fish dashes past.
  ctx.translate(0, depth * scale)
  for (let i = 0; i < 20; i++) {
    const side = i < 10 ? 1 : -1
    const x = (side > 0 ? 0 : fishingWidth) + side * (i % 10 * 12)
    const h = (42 + i * 37 % 72) * Math.min(1.3, scale)
    const push = dashStrength > 0 ? Math.max(0, 1 - Math.abs(x - dashX) / 190) * dashStrength * (x < dashX ? -18 : 18) : 0
    const bend = Math.sin(time * 1.25 + i * 0.47) * 12 + push
    ctx.fillStyle = i % 3 === 0 ? '#228d91' : i % 3 === 1 ? '#12516a' : '#113651'
    if (voxel) {
      for (let j = 0; j < 5; j++) {
        const offset = Math.round(bend * j / 16) * 4
        ctx.fillRect(x + offset - 8 + j, -h * (j + 1) / 5, 16 - j * 2, h / 5 + 1)
      }
      continue
    }
    ctx.beginPath()
    ctx.moveTo(x - 9, 0)
    ctx.quadraticCurveTo(x - 17 + bend, -h * 0.65, x + bend, -h)
    ctx.quadraticCurveTo(x + 11 + bend, -h * 0.48, x + 9, 0)
    ctx.fill()
  }
  ctx.restore()
}

// Subdued depth-layered ambient schools, region water texture, and wake disturbance.
// Drawn behind gameplay fish, hooks, and rings so targets always remain clear.
export function paintUnderwaterWorld(ctx: CanvasRenderingContext2D, run: FishingRun, surface: number,
  waterScale: number, time: number, reduced: boolean, dashX: number, dashY: number, dashStrength: number) {
  const depth = (fishingHeight - waterline) * waterScale
  if (depth <= 0) return
  const spot = run.spot
  const habitat = run.voyage?.coast.habitat
  ctx.save()
  ctx.translate(0, surface)

  // 1. Smooth layered depth fade without any hard horizontal band
  ctx.fillStyle = spot === 'night' ? '#040924' : spot === 'pond' ? '#0f3627' : spot === 'river' ? '#0b343f' : '#08233d'
  for (let band = 0; band < 6; band++) {
    ctx.globalAlpha = 0.032 + band * 0.012
    const y0 = depth * (0.18 + band * 0.135)
    ctx.fillRect(0, y0, fishingWidth, depth - y0)
  }
  ctx.globalAlpha = 1

  // 2. Region-specific aquatic flora, sunbeams, currents, and plankton reacting to dashX
  if (spot === 'pond' || habitat === 'bamboo' || run.stage === 20) {
    ctx.strokeStyle = run.stage === 20 ? '#123626a0' : '#0d36249c'
    ctx.fillStyle = run.stage === 20 ? '#58b37b78' : '#4ec08874'
    ctx.lineWidth = 2.6
    ctx.lineCap = 'round'
    for (let i = 0; i < 7; i++) {
      const baseX = 44 + i * 92
      const h = depth * (0.26 + (i % 3) * 0.09)
      const push = dashStrength > 0 ? Math.max(0, 1 - Math.abs(baseX - dashX) / 150) * dashStrength * (baseX < dashX ? -18 : 18) : 0
      const sway = (reduced ? 0 : Math.sin(time * 1.15 + i * 1.3) * 7) + push
      const topX = baseX + sway
      const topY = depth - h
      ctx.beginPath()
      ctx.moveTo(baseX, depth)
      ctx.quadraticCurveTo(baseX + sway * 0.35, depth - h * 0.55, topX, topY)
      ctx.stroke()
      const leaves = 4 + (i % 2)
      for (let l = 1; l <= leaves; l++) {
        const frac = l / (leaves + 0.5)
        const lx = baseX + sway * frac * 0.85
        const ly = depth - h * frac
        const side = (l + i) % 2 ? 1 : -1
        ctx.beginPath()
        ctx.moveTo(lx, ly)
        ctx.quadraticCurveTo(lx + side * 10, ly - 5, lx + side * 14, ly - 1)
        ctx.quadraticCurveTo(lx + side * 7, ly + 4, lx, ly)
        ctx.fill()
      }
    }
  } else if (spot === 'river' || habitat === 'storm') {
    const flowDir = habitat === 'storm' ? -1 : 1
    if (run.stage !== 30) {
      ctx.fillStyle = '#9ef5ff26'
      for (let i = 0; i < 10; i++) {
        const y = depth * (0.14 + i * 0.08)
        const x = ((i * 157 + (reduced ? 0 : time * 145 * flowDir)) % 720 + 720) % 720 - 80
        ctx.fillRect(x, y, 42 + (i % 3) * 14, 2)
      }
    }
    ctx.strokeStyle = '#11444e94'
    ctx.fillStyle = '#4cb3bd72'
    ctx.lineWidth = 2.2
    for (let i = 0; i < 5; i++) {
      const baseX = 68 + i * 124
      const h = depth * (0.18 + (i % 2) * 0.07)
      const push = dashStrength > 0 ? Math.max(0, 1 - Math.abs(baseX - dashX) / 140) * dashStrength * (baseX < dashX ? -15 : 15) : 0
      const sway = flowDir * 10 + (reduced ? 0 : Math.sin(time * 1.8 + i) * 5) + push
      ctx.beginPath()
      ctx.moveTo(baseX, depth)
      ctx.quadraticCurveTo(baseX + sway * 0.4, depth - h * 0.5, baseX + sway, depth - h)
      ctx.stroke()
      for (let l = 1; l <= 3; l++) {
        const frac = l / 3.4
        const lx = baseX + sway * frac * 0.85
        const ly = depth - h * frac
        ctx.beginPath()
        ctx.ellipse(lx + flowDir * 6, ly - 2, 7, 2.4, flowDir * 0.25, 0, tau)
        ctx.fill()
      }
    }
  } else if (spot === 'night' || habitat === 'abyss' || habitat === 'moon') {
    ctx.fillStyle = habitat === 'moon' ? '#dcb8ff46' : '#6effea42'
    for (let i = 0; i < 12; i++) {
      const x = (i * 127 + (reduced ? 0 : Math.sin(time * 0.6 + i) * 18)) % fishingWidth
      const y = depth * (0.18 + ((i * 53) % 72) / 100)
      ctx.fillRect(x, y, 2.5, 2.5)
    }
    ctx.strokeStyle = habitat === 'moon' ? '#4a357090' : '#19545890'
    ctx.fillStyle = habitat === 'moon' ? '#b08ee86c' : '#52cbbd6c'
    ctx.lineWidth = 2.2
    for (let i = 0; i < 5; i++) {
      const baseX = 76 + i * 120
      const h = depth * (0.2 + (i % 3) * 0.05)
      const push = dashStrength > 0 ? Math.max(0, 1 - Math.abs(baseX - dashX) / 140) * dashStrength * (baseX < dashX ? -14 : 14) : 0
      const sway = (reduced ? 0 : Math.sin(time * 0.9 + i) * 6) + push
      ctx.beginPath()
      ctx.moveTo(baseX, depth)
      ctx.quadraticCurveTo(baseX + sway * 0.4, depth - h * 0.5, baseX + sway, depth - h)
      ctx.stroke()
      for (let l = 1; l <= 3; l++) {
        const frac = l / 3.4
        const side = (l + i) % 2 ? 1 : -1
        ctx.beginPath()
        ctx.ellipse(baseX + sway * frac + side * 5, depth - h * frac, 6, 2.2, side * 0.4, 0, tau)
        ctx.fill()
      }
    }
  } else {
    // Sea / reef / sunset: angled sunbeams + branching kelp/coral silhouettes
    ctx.fillStyle = habitat === 'sunset' ? '#ffd77b18' : '#8cf9ff16'
    for (let i = 0; i < 4; i++) {
      const sx = 95 + i * 145 + (reduced ? 0 : Math.sin(time * 0.45 + i) * 14)
      ctx.beginPath()
      ctx.moveTo(sx, 0)
      ctx.lineTo(sx + 26, 0)
      ctx.lineTo(sx + 68, depth * 0.78)
      ctx.lineTo(sx + 22, depth * 0.78)
      ctx.closePath()
      ctx.fill()
    }
    ctx.strokeStyle = habitat === 'sunset' ? '#16374794' : '#0e3c4c94'
    ctx.fillStyle = habitat === 'sunset' ? '#58a6b872' : '#4cb4cc72'
    ctx.lineWidth = 2.4
    for (let i = 0; i < 6; i++) {
      const baseX = 52 + i * 106
      const h = depth * (0.22 + (i % 3) * 0.08)
      const push = dashStrength > 0 ? Math.max(0, 1 - Math.abs(baseX - dashX) / 145) * dashStrength * (baseX < dashX ? -16 : 16) : 0
      const sway = (reduced ? 0 : Math.sin(time * 1.05 + i * 1.2) * 6) + push
      ctx.beginPath()
      ctx.moveTo(baseX, depth)
      ctx.quadraticCurveTo(baseX + sway * 0.4, depth - h * 0.5, baseX + sway, depth - h)
      ctx.stroke()
      for (let l = 1; l <= 4; l++) {
        const frac = l / 4.4
        const lx = baseX + sway * frac * 0.85
        const ly = depth - h * frac
        const side = (l + i) % 2 ? 1 : -1
        ctx.beginPath()
        ctx.ellipse(lx + side * 6, ly - 1, 7, 2.6, side * 0.35, 0, tau)
        ctx.fill()
      }
    }
  }

  // 3. Cohesive background fish schools (clear body + forked tail, velocity-aligned turns, tuned contrast)
  const shallowFish = spot === 'night' ? '#040c24' : spot === 'pond' ? '#082520' : spot === 'river' ? '#07222b' : '#072033'
  const deepFish = spot === 'night' ? '#7ab8ed' : spot === 'pond' ? '#72dbba' : spot === 'river' ? '#6ed2ea' : '#74d3ed'
  for (let school = 0; school < 3; school++) {
    const basePhase = time * 0.24 + school * 2.1
    const schoolY = depth * (school === 0 ? 0.26 : school === 1 ? 0.5 : 0.72)
    const scale = school === 0 ? 1 : school === 1 ? 0.88 : 0.78
    const alpha = school === 0 ? 0.46 : school === 1 ? 0.34 : 0.36
    ctx.fillStyle = school === 0 ? shallowFish : deepFish
    for (let m = 0; m < 4; m++) {
      const fishPhase = basePhase - m * 0.085
      const dir = reduced || Math.cos(fishPhase) >= 0 ? 1 : -1
      const fx = 320 + Math.sin(fishPhase) * 235 + (m % 2 ? 4 : -4) * scale
      const fy = schoolY + (m - 1.5) * 9 * scale + (reduced ? 0 : Math.sin(time * 2.6 + m + school) * 2.5)
      const dist = Math.hypot(fx - dashX, fy + surface - dashY)
      const flee = dashStrength > 0 && dist < 120 ? (1 - dist / 120) * dashStrength * 18 : 0
      const drawY = fy + (fy + surface < dashY ? -flee : flee)
      const wag = reduced ? 0 : Math.sin(time * 7 + m * 1.1) * 1.6
      ctx.globalAlpha = alpha
      ctx.beginPath()
      ctx.ellipse(fx, drawY, 6.8 * scale, 2.8 * scale, 0, 0, tau)
      ctx.fill()
      ctx.beginPath()
      ctx.moveTo(fx - dir * 5.2 * scale, drawY)
      ctx.lineTo(fx - dir * 10.5 * scale, drawY - 3.6 * scale + wag)
      ctx.lineTo(fx - dir * 9.2 * scale, drawY)
      ctx.lineTo(fx - dir * 10.5 * scale, drawY + 3.6 * scale + wag)
      ctx.closePath()
      ctx.fill()
    }
  }

  // 4. Wake bubbles / silt disturbance when a fish dashes past
  if (!reduced && dashStrength > 0.08) {
    const localY = Math.max(8, Math.min(depth - 8, dashY - surface))
    ctx.globalAlpha = Math.min(0.65, dashStrength * 0.6)
    ctx.fillStyle = spot === 'pond' || run.stage === 20 ? '#d8d29c' : '#c8fff8'
    for (let i = 0; i < 6; i++) {
      const spread = (time * 9 + i * 1.7) % 1
      const rx = dashX + Math.sin(i * 2.3 + time * 8) * (10 + spread * 26)
      const ry = localY - spread * 22 + (i % 2 ? 4 : -4)
      const sz = 2 + (1 - spread) * 2.5
      ctx.fillRect(rx, ry, sz, sz)
    }
  }
  ctx.restore()
}

export function paintWake(ctx: CanvasRenderingContext2D, x: number, surface: number, time: number, voxel = false) {
  ctx.lineWidth = 2
  for (let i = 0; i < 2; i++) {
    const phase = (time * 1.4 + i / 2) % 1
    ctx.globalAlpha = 0.8 * (1 - phase)
    ctx.strokeStyle = '#edffdf'
    ctx.beginPath()
    if (voxel) {
      const reach = 6 + 38 * phase
      for (let side = -1; side <= 1; side += 2) {
        ctx.rect(x + side * reach - 5, surface + phase * 7, 10, 2)
        ctx.rect(x + side * reach * 0.55 - 4, surface - phase * 4, 8, 2)
      }
    } else ctx.ellipse(x, surface + 2, 6 + 38 * phase, 2 + 6 * phase, 0, 0, tau)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
}

export function paintArcadeWeather(ctx: CanvasRenderingContext2D, run: FishingRun, surface: number,
  waterScale: number, time: number, reduced: boolean) {
  if (run.stage) return
  const weather = run.weather
  ctx.save()
  if (weather === 'rain') {
    ctx.fillStyle = '#2d4c7a26'
    ctx.fillRect(0, 0, fishingWidth, surface + 60 * waterScale)
    ctx.strokeStyle = '#cceaff68'
    ctx.lineWidth = 1.4
    for (let i = 0; i < 18; i++) {
      const fall = reduced ? (i * 0.17) % 1 : (time * 1.65 + i * 0.23) % 1
      const rx = ((i * 89 + fall * -28) % fishingWidth + fishingWidth) % fishingWidth
      const ry = fall * (surface + 24)
      ctx.beginPath()
      ctx.moveTo(rx, ry)
      ctx.lineTo(rx - 4, ry + 11)
      ctx.stroke()
    }
    ctx.strokeStyle = '#d4f6ff55'
    for (let r = 0; r < 4; r++) {
      const p = reduced ? 0.45 : (time * 1.1 + r * 0.27) % 1
      ctx.globalAlpha = (1 - p) * 0.65
      ctx.beginPath()
      ctx.ellipse(90 + r * 155, surface + 6 + (r % 2) * 8, 5 + p * 18, 1.5 + p * 4, 0, 0, tau)
      ctx.stroke()
    }
  } else if (weather === 'breeze') {
    ctx.strokeStyle = '#e7fbff45'
    ctx.lineWidth = 1.6
    for (let i = 0; i < 6; i++) {
      const progress = reduced ? 0.3 : (time * 0.55 + i * 0.19) % 1
      const wx = progress * (fishingWidth + 120) - 60
      const wy = 24 + (i % 4) * (surface * 0.22)
      ctx.beginPath()
      ctx.moveTo(wx, wy)
      ctx.quadraticCurveTo(wx + 24, wy - 4, wx + 46, wy)
      ctx.stroke()
    }
    ctx.strokeStyle = '#bdf7ff38'
    for (let i = 0; i < 5; i++) {
      const sx = ((i * 131 + (reduced ? 0 : time * 48)) % (fishingWidth + 60)) - 30
      ctx.beginPath()
      ctx.moveTo(sx, surface + 5 + (i % 2) * 5)
      ctx.lineTo(sx + 26, surface + 5 + (i % 2) * 5)
      ctx.stroke()
    }
  } else if (weather === 'mist') {
    ctx.fillStyle = '#dff2ff28'
    for (let i = 0; i < 4; i++) {
      const drift = reduced ? 0 : Math.sin(time * 0.35 + i * 1.6) * 28
      ctx.beginPath()
      ctx.ellipse(110 + i * 145 + drift, surface + (i % 2 ? 10 : -8), 95, 16, 0, 0, tau)
      ctx.fill()
    }
  } else {
    ctx.fillStyle = '#ffe29618'
    for (let i = 0; i < 3; i++) {
      const sx = 140 + i * 165 + (reduced ? 0 : Math.sin(time * 0.4 + i) * 10)
      ctx.beginPath()
      ctx.moveTo(sx, 0)
      ctx.lineTo(sx + 34, 0)
      ctx.lineTo(sx + 76, surface + 70 * waterScale)
      ctx.lineTo(sx + 24, surface + 70 * waterScale)
      ctx.closePath()
      ctx.fill()
    }
  }
  ctx.restore()
}

/** Presentation-only mix, never affects fish positions or contrast of the head. */
export function fishDepthTint(y: number, lowQuality = false) {
  if (lowQuality) return 0
  return Math.min(.14, Math.max(0, (y - waterline) / (fishingHeight - waterline) * .14))
}
