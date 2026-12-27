import { glint } from '../art/softPen.hot'
import { fishMotionProfile, resetFishMotion, stepFishMotion } from './fishMotion.hot'
import { retainCaughtFish, type FishRigRuntime } from './fishRig'
import { fishDepthTint } from '../fx/tide.hot'
import { lineLoad, fishingFightCue, type Fish, type FishingRun } from '../../gameplay/fishing.hot'
import { fishPersonality } from '../../gameplay/fishPersonality'
import { pondStages } from '../../modes/pond/pond.hot'
import { requiredPull } from '../../modes/voyage/voyageBoss.hot'
import type { Lagoon } from './lagoon'

export function renderLagoon(pass: Lagoon | null, run: FishingRun, time: number, reduced = false) {
  if (!pass || pass.lost) return null
  const atlasTime=pass.fishRig ? run.motion/1000 : time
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
  if (atlasTime < pass.updated || atlasTime - pass.updated >= 1 / 30 || (!pass.fishRig && (pass.night !== night || pass.struggle !== struggle || (pass.poseKey !== undefined && pass.poseKey !== poseKey)))) {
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
      if (pass.fishRig) renderFishRig(pass,run,time,reduced)
      else pass.scene.render(false)
      pass.updated = atlasTime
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

export function actorDrawWidth(slot: number) {
  return slot < 3 ? 67 : slot < 7 ? 126 : 70
}

export function drawActor(ctx: CanvasRenderingContext2D, pass: Lagoon | null, run: FishingRun,
  fish: Fish, unit: number, time: number, lowQuality = false) {
  if (!pass) return false
  const slot = actorCell(run, fish)
  if (slot < 0 || (!pass.loaded && slot > 2)) return false
  const width = unit * actorDrawWidth(slot)
  ctx.save()
  ctx.imageSmoothingEnabled = true
  if (slot < 7) ctx.scale(fish.direction, 1)
  if (slot === 8 || slot === 9 || slot === 10) {
    ctx.fillStyle = slot === 8 ? '#ff322c55' : slot === 9 ? '#ffbd354a' : '#54faff44'
    ctx.beginPath()
    ctx.arc(0, 0, (22 + 2 * Math.sin(time * 6)) * unit, 0, 2 * Math.PI)
    ctx.fill()
  }
  const rig=pass.fishRig
  const active=rig?.activeReady && rig.activeFish===fish
  const source=rig ? active ? rig.activeCanvas : rig.canvas : pass.canvas
  const sourceX=active?0:slot%4*128, sourceY=active?0:Math.floor(slot/4)*128
  ctx.drawImage(source, sourceX, sourceY, 128, 128,
    -width / 2, -width / 2, width, width)
  // Re-draw only existing sprite pixels. Exclude the face and boss weak points.
  if (!lowQuality && slot < 3 && fishDepthTint(fish.y) > 0) {
    ctx.save()
    ctx.beginPath()
    ctx.rect(-width / 2, -width * .03, width * .7, width * .36)
    ctx.clip()
    ctx.globalAlpha *= fishDepthTint(fish.y)
    ctx.filter = 'sepia(1) saturate(2) hue-rotate(155deg)'
    ctx.drawImage(source, sourceX, sourceY, 128, 128,
      -width / 2, -width / 2, width, width)
    ctx.restore()
  }
  if (slot === 9) {
    const shine = (3 + Math.sin(time * 6) * 2) * unit
    glint(ctx, '#fff6b2', 11 * unit, -18 * unit, shine * 1.3)
  }
  ctx.restore()
  return true
}

const rigKinds = ['minnow','puffer','gold','koi','grouper','tuna','shark'] as const
function writeRigAngles(runtime:FishRigRuntime, active:boolean) {
  for (let id=1;id<48;id++) {
    const cell=runtime.rig.cells[id]
    if (cell<0) continue
    const state=active && cell===runtime.activeCell ? runtime.active : runtime.idle[cell]
    const type=runtime.rig.types[id]
    runtime.angles[id]=type===1?state.headYaw:type===2?state.bodyYaw:type===3?state.tailYaw:type===4?state.dorsal:state.pectoral
    runtime.pivotAngles[id*4+3]=runtime.angles[id]
  }
  for (let cell=0;cell<7;cell++) {
    const state=active && cell===runtime.activeCell ? runtime.active : runtime.idle[cell]
    runtime.roots[cell*3]=state.roll
    runtime.roots[cell*3+1]=state.pitch
    runtime.roots[cell*3+2]=state.bounce
  }
}
/** Two snapshots at one atlas tick: idle fish never inherit the hooked fish's pose. */
function renderFishRig(pass:Lagoon,run:FishingRun,time:number,reduced:boolean) {
  const runtime=pass.fishRig!
  if (runtime.owner!==run) {runtime.owner=run;runtime.heldFish=null;runtime.activeFish=null;runtime.heldEvent=-1}
  const validHold=run.lastCatchCredited && (run.awarded>0 || run.feedback==='practice') && (run.feedback==='practice' || (run.lastCatch!==null && (run.feedback===null || run.feedback===run.lastCatch)))
  if (!run.caught && runtime.activeFish && validHold && runtime.heldEvent!==run.feedbackAt && run.phase==='aim') retainCaughtFish(runtime,runtime.activeFish,run.feedbackAt)
  if (run.phase!=='aim' || !validHold || run.motion-runtime.heldStarted>=2000) runtime.heldFish=null
  const fish=run.caught ?? runtime.heldFish ?? (run.bossLanded && run.phase==='celebrate' ? run.fish[0] : null)
  const cell=fish?actorCell(run,fish):-1
  if (runtime.activeFish!==fish) {
    runtime.activeFish=fish;runtime.activeCell=cell;runtime.activeStarted=runtime.heldFish===fish?runtime.heldStarted:run.motion
    resetFishMotion(runtime.active,fishMotionProfile(fish?.kind ?? 'minnow',run.stage),run.motion)
  }
  const caught=run.phase==='land' || fish===runtime.heldFish || run.phase==='celebrate'
  if (caught!==runtime.caught) {runtime.caught=caught;runtime.activeStarted=run.motion}
  for (let i=0;i<7;i++) stepFishMotion(runtime.idle[i],fishMotionProfile(rigKinds[i]),run.motion,'idle',0,0,run.seed+i,0,reduced)
  if (fish && cell>=0 && cell<7) {
    const toward=Math.atan2(run.hookY-fish.y,(run.hookX-fish.x)*fish.direction)/Math.PI
    stepFishMotion(runtime.active,fishMotionProfile(fish.kind,run.stage),run.motion,caught?'caught':'hooked',run.motion-runtime.activeStarted,lineLoad(run),run.seed,toward,reduced)
    // Keep the exposed cheek joined to the torso under the carpet. The rig
    // rotates triangle groups independently, which opens their shared edge.
    if (run.gear?.rodId === 8 && run.caught === fish && fish.kind === 'minnow') {
      runtime.active.headYaw = 0
      runtime.active.bodyYaw = 0
    }
    if (run.phase==='aim' && fish===runtime.heldFish) {runtime.active.roll=0;runtime.active.pitch=0;runtime.active.bounce=0}
  }
  writeRigAngles(runtime,false)
  pass.material.setArray4('rigPivotAngles',runtime.pivotAngles);pass.material.setArray4('rigAxisParents',runtime.axisParents);pass.material.setArray3('rigRoots',runtime.roots)
  pass.scene.render(false)
  runtime.context.clearRect(0,0,512,640);runtime.context.drawImage(pass.canvas,0,0)
  runtime.activeReady=false
  if (fish && cell>=0 && cell<7) {
    writeRigAngles(runtime,true)
    pass.material.setArray4('rigPivotAngles',runtime.pivotAngles);pass.material.setArray4('rigAxisParents',runtime.axisParents);pass.material.setArray3('rigRoots',runtime.roots)
    pass.scene.render(false)
    runtime.activeContext.clearRect(0,0,128,128)
    runtime.activeContext.drawImage(pass.canvas,cell%4*128,Math.floor(cell/4)*128,128,128,0,0,128,128)
    runtime.activeReady=true
  }
}
