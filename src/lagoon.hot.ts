import { lineLoad, fishingFightCue, type Fish, type FishingRun } from './fishing.hot'
import { fishPersonality } from './fishPersonality'
import { pondStages } from './pond.hot'
import { requiredPull } from './voyageBoss.hot'
import type { Lagoon } from './lagoon'

export function renderLagoon(pass: Lagoon | null, run: FishingRun, time: number) {
  if (!pass || pass.lost) return null
  const night = run.spot === 'night'
  const struggle = run.phase === 'fight' && time !== 0
  const cue = struggle ? fishingFightCue(run) : null
  const valveHeat = run.stage === 104 && run.voyage ? Math.max(0, Math.min(1, run.voyage.heat / 100)) : 0
  const gearStep = run.stage === 108 ? (run.beats + (cue === 'release' ? 1 : 0)) % 6 : 0
  const req = run.stage === 120 && run.voyage ? Math.max(1, requiredPull(run)) : 1
  const platesLeft = run.stage !== 120 ? 3
    : run.cleanBeats >= 2 ? 0
    : run.cleanBeats === 1 ? (run.beatPull >= req ? 1 : 2)
    : (run.beatPull >= req ? 2 : 3)
  const sailLift = run.stage === 116 ? (run.cleanBeats < 2 ? 0.2 : run.cleanBeats < 3 ? 0.6 : 1) : 0
  const armSpread = run.stage === 120 ? (run.cleanBeats < 2 ? 0 : run.cleanBeats < 4 ? 0.5 : cue === 'release' ? 1 : 0.8) : 0
  const poseKey = Math.round(valveHeat * 20) + gearStep * 32 + platesLeft * 256 + Math.round(sailLift * 10) * 1024 + Math.round(armSpread * 10) * 16384
  if (time < pass.updated || time - pass.updated >= 1 / 30 || pass.night !== night || pass.struggle !== struggle || (pass.poseKey !== undefined && pass.poseKey !== poseKey)) {
    try {
      if (!pass.material.isReady(pass.mesh)) return null
      pass.material.setFloat('clock', time)
      pass.material.setFloat('night', Number(night))
      pass.material.setFloat('struggle', struggle ? Math.max(0, lineLoad(run)) : 0)
      const activeFish = run.caught ?? run.runaway ?? (run.stage && pondStages[run.stage - 1]?.boss ? run.fish[0] : null)
      pass.material.setFloat('bossStyle', activeFish ? fishPersonality(run, activeFish).style : 0)
      const release = struggle && run.voyage && fishingFightCue(run) === 'release'
      const heatClamp = struggle && run.stage === 44 && fishingFightCue(run) === 'pull' ? (run.voyage?.heat ?? 0) / 100 : 0
      pass.material.setFloat('clampClaws', run.stage === 52 ? Number(!!release) : heatClamp)
      const tailFlick = release && run.stage === 44 ? (run.motion - run.beatAt) / 130 : run.stage === 4 && struggle ? 0.55 : 0
      pass.material.setFloat('tailFlick', tailFlick)
      pass.material.setFloat('valveHeat', valveHeat)
      pass.material.setFloat('gearStep', gearStep)
      pass.material.setFloat('platesLeft', platesLeft)
      pass.material.setFloat('sailLift', sailLift)
      pass.material.setFloat('armSpread', armSpread)
      pass.scene.render(false)
      pass.updated = time
      pass.night = night
      pass.struggle = struggle
      pass.poseKey = poseKey
      pass.ready = true
    } catch {
      pass.lost = true
      return null
    }
  }
  return pass.ready ? pass : null
}

export function voyageColumn(fish: Fish) {
  return fish.tool ? 2 : fish.kind === 'grouper' ? 1 : fish.kind === 'puffer' ? 3 : 0
}

export function actorCell(run: FishingRun, fish: Fish) {
  if (fish.visitor) {
    if (run.event === 'chest') return 9
    if (run.event === 'clock') return 11
    if (run.event === 'crab') return -1
  }
  switch (fish.kind) {
    case 'minnow': return 0
    case 'puffer': return 1
    case 'gold': return 2
    case 'grouper': return run.stage === 4 ? 3 : 4
    case 'tuna': return run.stage === 12 ? 5 : -1
    case 'shark': return 6
    case 'boot': return 7
    case 'bomb': return 8
    case 'shield': return 10
    case 'tire': return 13
    case 'can': return 14
    default: return -1
  }
}

export function drawThief(ctx: CanvasRenderingContext2D, pass: Lagoon, width: number) {
  ctx.drawImage(pass.canvas, 384, 384, 128, 128, -width / 2, -width / 2, width, width)
}

export function drawActor(ctx: CanvasRenderingContext2D, pass: Lagoon | null, run: FishingRun,
  fish: Fish, unit: number, time: number) {
  if (!pass) return false
  const slot = actorCell(run, fish)
  if (slot < 0 || (!pass.loaded && slot > 2)) return false
  const width = unit * (slot < 3 ? 67 : slot < 7 ? 126 : 70)
  ctx.save()
  ctx.imageSmoothingEnabled = true
  if (slot < 7) ctx.scale(fish.direction, 1)
  if (slot === 8 || slot === 9 || slot === 10) {
    ctx.fillStyle = slot === 8 ? '#ff322c55' : slot === 9 ? '#ffbd354a' : '#54faff44'
    ctx.beginPath()
    ctx.arc(0, 0, (22 + 2 * Math.sin(time * 6)) * unit, 0, 2 * Math.PI)
    ctx.fill()
  }
  ctx.drawImage(pass.canvas, slot % 4 * 128, Math.floor(slot / 4) * 128, 128, 128,
    -width / 2, -width / 2, width, width)
  if (slot === 9) {
    const shine = (3 + Math.sin(time * 6) * 2) * unit
    ctx.fillStyle = '#fff6b2'
    ctx.fillRect(11 * unit - shine, -19 * unit, shine * 2, 2 * unit)
    ctx.fillRect(10 * unit, -18 * unit - shine, 2 * unit, shine * 2)
  }
  ctx.restore()
  return true
}
