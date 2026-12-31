import { createAudioCore } from './audioEngine'
import { createFishingPlayer, type AudioTimbre, type FishingSound } from './games/sunset-catch'
import type { GhostSound } from './games/cemetery/gameplay/cemeteryGhosts'
import type { SafariSound } from './safariSim'

export type { FishingSound }

export type PhoSound = 'interact' | 'boil' | 'drain' | 'broth' | 'serve' | 'reject' | 'discard' | 'pay' | 'clear'

export type StingerSound = 'pass' | 'fail' | 'stamp' | 'dark' | 'lit'

export type RaceSound =
  | 'countdown'
  | 'pushOffTick'
  | 'go'
  | 'coin'
  | 'boost'
  | 'carve'
  | 'trick'
  | 'kerb'
  | 'rock'
  | 'roulette'
  | 'bell'
  | 'shuttle'
  | 'peel'
  | 'kite'
  | 'thermos'
  | 'overtake'
  | 'splash'
  | 'finish'
  | 'finalStretch'

export function makeCourtAudio() {
  const core = createAudioCore()
  const fishing = createFishingPlayer(core)

  let music: { gain: GainNode; filter: BiquadFilterNode; low: OscillatorNode; fifth: OscillatorNode } | undefined
  let musicLevel = 0
  let rollLoop: { osc: OscillatorNode; gain: GainNode; filter: BiquadFilterNode } | undefined

  function ensureRollLoop() {
    const context = core.getContext()
    if (!context || rollLoop) return
    const gain = context.createGain()
    gain.gain.value = 0
    const filter = context.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 260
    const osc = context.createOscillator()
    osc.type = 'sawtooth'
    osc.frequency.value = 42
    osc.connect(filter).connect(gain).connect(core.getMaster())
    osc.start()
    rollLoop = { osc, gain, filter }
  }

  let dread: GainNode | undefined
  function makeMusic() {
    const context = core.getContext()
    if (!context || music) return
    const gain = context.createGain()
    gain.gain.value = 0
    const filter = context.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 340
    filter.Q.value = 0.7
    filter.connect(gain).connect(core.getMaster())
    const low = context.createOscillator()
    low.type = 'sine'
    low.frequency.value = 55
    const fifth = context.createOscillator()
    fifth.type = 'triangle'
    fifth.frequency.value = 82.5
    low.connect(filter)
    fifth.connect(filter)
    low.start()
    fifth.start()
    music = { gain, filter, low, fifth }
  }

  function playApplause(at: number, beats: number) {
    for (let clap = 0; clap < beats; clap++) {
      core.layer('noise', at + 0.06 + clap * 0.063 + (clap % 3) * 0.016,
        0.065, 1900 + (clap % 4) * 220, 940, 0.049 - clap * 0.004, 0.003)
    }
  }

  function clearChime(at: number) {
    for (const [i, hz] of [523, 659, 784, 1046].entries()) {
      core.layer('tone', at + 0.12 + i * 0.095, 0.26, hz, hz, 0.065)
    }
  }

  return {
    unlock: core.unlock,
    setMuffled: core.setMuffled,
    setMuted: core.setMuted,
    step() {
      const context = core.getContext()
      if (!context) return
      const at = context.currentTime
      core.layer('noise', at, 0.08, 2100, 720, 0.065)
      core.layer('tone', at, 0.085, 128, 55, 0.075)
    },
    pho(event: PhoSound) {
      core.unlock()
      const context = core.getContext()
      if (!context || core.isMuted()) return
      const at = context.currentTime
      switch (event) {
        case 'interact':
          core.layer('tone', at, 0.09, 780, 560, 0.055)
          break
        case 'boil':
          for (let i = 0; i < 4; i++) core.layer('noise', at + i * 0.075, 0.09, 650 + i * 190, 420, 0.065)
          break
        case 'drain':
          core.layer('noise', at, 0.24, 2200, 690, 0.085)
          core.layer('tone', at, 0.095, 950, 620, 0.055)
          break
        case 'broth':
          core.layer('noise', at, 0.29, 1450, 460, 0.09)
          break
        case 'serve':
          core.layer('tone', at, 0.13, 1260, 820, 0.08)
          break
        case 'reject':
          core.layer('tone', at, 0.12, 550, 420, 0.08)
          core.layer('tone', at + 0.12, 0.16, 415, 300, 0.07)
          break
        case 'discard':
          core.layer('noise', at, 0.14, 1700, 410, 0.085)
          core.layer('tone', at + 0.04, 0.16, 270, 105, 0.075)
          break
        case 'clear':
          if (context.state !== 'running') break
          clearChime(at)
          for (const [i, hz] of [784, 880, 1046, 1318].entries()) {
            core.layer('tone', at + 0.60 + i * 0.15, i === 3 ? 0.58 : 0.20, hz, hz, 0.087)
            core.layer('tone', at + 0.60 + i * 0.15, i === 3 ? 0.58 : 0.20, hz / 2, hz / 2, 0.045)
          }
          core.cheer(at + 0.03, 5)
          core.cheer(at + 0.87, 4)
          playApplause(at + 0.12, 8)
          playApplause(at + 1.30, 8)
          break
        case 'pay':
          core.layer('tone', at + 0.12, 0.11, 1047, 1047, 0.08)
          core.layer('tone', at + 0.22, 0.16, 1568, 1568, 0.075)
          break
      }
    },
    fishing(event: FishingSound, count = 0, weight = 0.5, voicePitch = 1, timbre: AudioTimbre = 'bright') {
      fishing(event, count, weight, voicePitch, timbre)
    },
    safari(event: SafariSound) {
      const context = core.getContext()
      if (!context || core.isMuted() || context.state !== 'running') return
      const at = context.currentTime
      switch (event) {
        case 'growl':
          core.layer('noise', at, 0.7, 420, 160, 0.2, 0.08)
          core.layer('tone', at, 0.7, 105, 62, 0.16, 0.06)
          break
        case 'snap':
          core.layer('noise', at, 0.07, 1900, 500, 0.22, 0.002)
          break
        case 'scratch':
          for (let i = 0; i < 3; i++) core.layer('noise', at + i * 0.06, 0.12, 3400 - i * 300, 1500, 0.12, 0.01)
          break
        case 'bump':
          core.layer('noise', at, 0.2, 300, 90, 0.3, 0.002)
          core.layer('tone', at, 0.22, 120, 48, 0.24, 0.002)
          break
        case 'bonk':
          core.layer('tone', at, 0.16, 520, 210, 0.16, 0.002)
          break
        case 'toss':
          core.layer('tone', at, 0.55, 260, 980, 0.12, 0.02)
          break
        case 'horn':
          for (const beat of [0, 0.24]) { core.layer('tone', at + beat, 0.18, 392, 388, 0.13, 0.01); core.layer('tone', at + beat, 0.18, 494, 489, 0.1, 0.01) }
          break
        case 'shock':
          for (let i = 0; i < 6; i++) core.layer('noise', at + i * 0.05, 0.05, 5200 - i * 400, 2400, 0.12, 0.002)
          core.layer('tone', at, 0.4, 900, 120, 0.09, 0.004)
          break
        case 'inflate':
          core.layer('noise', at, 0.6, 1400, 3200, 0.1, 0.05)
          core.layer('tone', at + 0.5, 0.12, 300, 700, 0.08, 0.01)
          break
        case 'love':
          for (let i = 0; i < 3; i++) core.layer('tone', at + i * 0.1, 0.16, [659, 784, 1047][i], [659, 784, 1047][i], 0.07, 0.01)
          break
        case 'mend':
          for (let i = 0; i < 4; i++) core.layer('tone', at + i * 0.07, 0.14, 520 + i * 130, 560 + i * 130, 0.06, 0.006)
          break
        case 'splash':
          core.layer('noise', at, 0.35, 900, 2400, 0.16, 0.01)
          core.layer('noise', at + 0.12, 0.4, 2600, 900, 0.09, 0.03)
          break
        case 'boing':
          core.layer('tone', at, 0.22, 190, 520, 0.13, 0.005)
          core.layer('tone', at + 0.14, 0.2, 480, 240, 0.08, 0.005)
          break
        case 'found':
          for (let i = 0; i < 5; i++) core.layer('tone', at + i * 0.09, 0.3, [523, 659, 784, 1047, 1319][i], [523, 659, 784, 1047, 1319][i], 0.07, 0.01)
          break
        case 'spray':
          // A breath in, then the gush.
          core.layer('noise', at, 0.25, 500, 1100, 0.07, 0.1)
          core.layer('noise', at + 0.2, 1.7, 2600, 1500, 0.17, 0.08)
          break
        case 'cough':
          for (let i = 0; i < 3; i++) { core.layer('noise', at + i * 0.13, 0.1, 520, 150, 0.2, 0.003); core.layer('tone', at + i * 0.13, 0.1, 95, 52, 0.16, 0.003) }
          break
        case 'monkey':
          for (let i = 0; i < 4; i++) core.layer('tone', at + i * 0.11, 0.08, 620 + (i % 2) * 260, 880 + (i % 2) * 180, 0.07, 0.006)
          break
      }
    },
    night(event: GhostSound) {
      const context = core.getContext()
      if (!context || core.isMuted() || context.state !== 'running') return
      const at = context.currentTime
      switch (event) {
        case 'sting':
          // A low swell, not a shriek: it rises instead of hitting at once.
          core.layer('noise', at, 0.8, 900, 300, 0.07, 0.12)
          core.layer('tone', at, 0.9, 330, 196, 0.07, 0.1)
          core.layer('tone', at, 1, 74, 46, 0.14, 0.08)
          break
        case 'heart':
          for (const beat of [0, 0.24, 0.95, 1.19]) core.layer('tone', at + beat, 0.16, 62, 40, 0.16, 0.02)
          break
        case 'creak':
          core.layer('tone', at, 0.5, 170, 95, 0.09, 0.05)
          core.layer('tone', at + 0.2, 0.35, 210, 120, 0.06, 0.04)
          break
        case 'mumble':
          for (let i = 0; i < 5; i++) core.layer('tone', at + i * 0.17, 0.15, 120 + (i * 13) % 30, 96, 0.1, 0.02)
          break
        case 'giggle':
          for (let i = 0; i < 5; i++) core.layer('tone', at + i * 0.13, 0.09, 880 - i * 40, 700 - i * 40, 0.07, 0.006)
          break
        case 'drip':
          core.layer('tone', at, 0.09, 900, 1500, 0.13, 0.003)
          break
        case 'knock':
          for (let i = 0; i < 3; i++) { core.layer('noise', at + i * 0.3, 0.09, 420, 180, 0.3, 0.002); core.layer('tone', at + i * 0.3, 0.1, 130, 70, 0.26, 0.002) }
          break
        case 'call':
          core.layer('tone', at, 0.7, 392, 330, 0.07, 0.14)
          core.layer('tone', at + 0.5, 1, 330, 262, 0.07, 0.2)
          break
        case 'rustle':
          core.layer('noise', at, 0.5, 2100, 1300, 0.2, 0.06)
          core.layer('noise', at + 0.25, 0.4, 1500, 2300, 0.15, 0.05)
          break
        case 'snuff':
          core.layer('noise', at, 0.3, 700, 240, 0.24, 0.02)
          break
        case 'flame':
          core.layer('noise', at, 0.35, 1200, 2600, 0.12, 0.08)
          break
        case 'bell':
          core.layer('tone', at, 2, 523, 520, 0.12, 0.004)
          core.layer('tone', at, 1.4, 1387, 1380, 0.05, 0.004)
          break
        case 'clink':
          core.layer('tone', at, 0.08, 1900, 1500, 0.12, 0.002)
          core.layer('tone', at + 0.12, 0.08, 1700, 1300, 0.1, 0.002)
          break
        case 'wipe':
          core.layer('noise', at, 0.16, 2600, 1500, 0.08, 0.02)
          break
        case 'splash':
          core.layer('noise', at, 0.5, 900, 260, 0.24, 0.02)
          break
      }
    },
    // The cemetery's undertone: two low tones that beat against each other.
    // Level 0 falls away fast, because the silence is what comes before a fright.
    nightAmbience(level: number) {
      const context = core.getContext()
      if (!context || context.state !== 'running') return
      if (!dread && level > 0 && !core.isMuted()) {
        const gain = context.createGain()
        gain.gain.value = 0
        gain.connect(core.getMaster())
        for (const frequency of [55, 58.3, 82]) {
          const tone = context.createOscillator()
          tone.type = 'triangle'
          tone.frequency.value = frequency
          tone.connect(gain)
          tone.start()
        }
        dread = gain
      }
      dread?.gain.setTargetAtTime(Math.max(0, Math.min(1, level)) * 0.09, context.currentTime, level > 0 ? 0.6 : 0.09)
    },
    swing(strength: number, perfect: boolean) {
      const context = core.getContext()
      if (!context) return
      const at = context.currentTime
      core.layer('noise', at, 0.13, 550, 1250, 0.07)
      if (strength > 0) {
        core.layer('noise', at, 0.09, 4100, 1700, (0.14 + 0.15 * strength) * (perfect ? 1.2 : 1), 0.003)
        core.layer('tone', at, 0.11, perfect ? 260 : 390, 112, 0.16 * strength, 0.004)
        if (perfect) core.layer('tone', at, 0.035, 2150, 1050, 0.09, 0.002)
      }
    },
    swingMiss() {
      const context = core.getContext()
      if (!context || core.isMuted()) return
      const at = context.currentTime
      core.layer('noise', at, 0.10, 750, 380, 0.075)
      core.layer('tone', at + 0.025, 0.18, 610, 210, 0.12)
    },
    setRallyMusic(level: number) {
      const context = core.getContext()
      musicLevel = Math.max(0, Math.min(1, Number.isFinite(level) ? level : 0))
      if (context?.state !== 'running' || core.isMuted()) return
      makeMusic()
      if (!music || !context) return
      const at = context.currentTime
      music.gain.gain.setTargetAtTime(0.028 + 0.052 * musicLevel, at, 0.35)
      music.filter.frequency.setTargetAtTime(340 + 760 * musicLevel, at, 0.5)
      music.low.frequency.setTargetAtTime(55 + 4 * musicLevel, at, 0.8)
      music.fifth.frequency.setTargetAtTime(82.5 + 7 * musicLevel, at, 0.8)
    },
    stopRallyMusic() {
      const context = core.getContext()
      if (!context || !music) return
      music.gain.gain.setTargetAtTime(0, context.currentTime, 0.22)
    },
    applause(beats = 8) {
      const context = core.getContext()
      if (!context || core.isMuted()) return
      const at = context.currentTime
      for (let clap = 0; clap < beats; clap++) {
        core.layer('noise', at + 0.06 + clap * 0.063 + (clap % 3) * 0.016,
          0.065, 1900 + (clap % 4) * 220, 940, 0.049 - clap * 0.004, 0.003)
      }
    },
    rallyLift() {
      const context = core.getContext()
      if (context && !core.isMuted()) core.crowd(context.currentTime, 0.062)
    },
    quickFireStrike() {
      const context = core.getContext()
      if (!context || core.isMuted()) return
      const at = context.currentTime
      core.layer('noise', at, 0.1, 5800, 1400, 0.19, 0.002)
      core.layer('tone', at, 0.13, 190, 72, 0.18, 0.003)
    },
    finishingStrike() {
      const context = core.getContext()
      if (!context || core.isMuted()) return
      const at = context.currentTime
      core.layer('noise', at, 0.087, 5800, 1800, 0.19, 0.002)
      core.layer('tone', at, 0.095, 330, 123, 0.13, 0.003)
    },
    race(event: RaceSound, param = 0) {
      const context = core.getContext()
      if (!context || core.isMuted() || context.state !== 'running') return
      const at = context.currentTime
      switch (event) {
        case 'countdown':
          core.layer('tone', at, 0.13, 520, 480, 0.11, 0.004)
          break
        case 'pushOffTick':
          core.layer('tone', at, 0.06, 960, 720, 0.055, 0.002)
          break
        case 'go':
          core.layer('tone', at, 0.28, 784, 1046, 0.15, 0.005)
          core.layer('tone', at + 0.04, 0.24, 523, 784, 0.09, 0.005)
          break
        case 'coin': {
          const combo = Math.min(10, Math.max(0, param))
          const hz = 780 + combo * 55
          core.layer('tone', at, 0.09, hz, hz * 1.32, 0.08, 0.003)
          break
        }
        case 'boost': {
          const lvl = Math.max(1, Math.min(3, param || 1))
          core.layer('noise', at, 0.22 + lvl * 0.05, 650, 2600 + lvl * 400, 0.11, 0.01)
          core.layer('tone', at, 0.22, 260 + lvl * 70, 540 + lvl * 110, 0.09, 0.01)
          break
        }
        case 'carve': {
          const lvl = Math.max(1, Math.min(3, param || 1))
          core.layer('tone', at, 0.09, 340 + lvl * 130, 410 + lvl * 140, 0.045, 0.004)
          break
        }
        case 'trick':
          for (let i = 0; i < 3; i++) core.layer('tone', at + i * 0.055, 0.09, 587 + i * 140, 680 + i * 150, 0.075, 0.004)
          break
        case 'kerb':
          core.layer('noise', at, 0.07, 680, 320, 0.065, 0.002)
          break
        case 'rock':
          core.layer('tone', at, 0.19, 175, 58, 0.15, 0.003)
          core.layer('noise', at, 0.14, 1200, 280, 0.12, 0.003)
          break
        case 'roulette':
          core.layer('tone', at, 0.045, 860 + (param % 4) * 90, 720, 0.055, 0.002)
          break
        case 'bell':
          core.layer('tone', at, 0.18, 1568, 1540, 0.1, 0.002)
          core.layer('tone', at + 0.09, 0.2, 1976, 1940, 0.09, 0.002)
          break
        case 'shuttle':
          core.layer('noise', at, 0.13, 3200, 1100, 0.095, 0.004)
          core.layer('tone', at, 0.12, 620, 320, 0.075, 0.004)
          break
        case 'peel':
          core.layer('tone', at, 0.14, 410, 145, 0.09, 0.004)
          core.layer('noise', at, 0.1, 900, 350, 0.06, 0.004)
          break
        case 'kite':
          core.layer('noise', at, 0.28, 900, 2100, 0.08, 0.02)
          core.layer('tone', at, 0.26, 440, 660, 0.06, 0.02)
          break
        case 'thermos':
          core.layer('tone', at, 0.15, 520, 780, 0.08, 0.005)
          core.layer('noise', at + 0.04, 0.14, 1400, 2600, 0.06, 0.01)
          break
        case 'overtake':
          core.crowd(at, 0.065)
          break
        case 'splash':
          core.layer('noise', at, 0.26, 2400, 420, 0.14, 0.005)
          core.layer('tone', at, 0.2, 420, 140, 0.09, 0.005)
          break
        case 'finalStretch':
          for (let i = 0; i < 3; i++) core.layer('tone', at + i * 0.08, 0.12, 587 + i * 110, 620 + i * 110, 0.085, 0.004)
          break
        case 'finish':
          core.cheer(at, Math.max(2, 7 - Math.max(1, param)))
          break
      }
    },
    stinger(kind: StingerSound) {
      const context = core.getContext()
      if (!context || core.isMuted() || context.state !== 'running') return
      const at = context.currentTime
      switch (kind) {
        case 'pass': {
          // Warm GTA-inspired synth swell (C major 9 arpeggio + sub pulse).
          core.layer('tone', at, 0.55, 130.8, 130.8, 0.085, 0.025)
          const notes = [261.6, 329.6, 392.0, 493.9, 587.3]
          for (let i = 0; i < notes.length; i++) {
            const hz = notes[i]
            core.layer('tone', at + i * 0.055, 0.48 - i * 0.03, hz, hz * 1.005, 0.055, 0.015)
          }
          break
        }
        case 'stamp':
          core.layer('tone', at, 0.22, 587.3, 587.3, 0.065, 0.008)
          core.layer('tone', at + 0.09, 0.34, 880.0, 884.0, 0.072, 0.01)
          break
        case 'fail':
          // Deep freeze-flash impact thud + low descending drop.
          core.layer('tone', at, 0.42, 110.0, 42.0, 0.14, 0.008)
          core.layer('noise', at, 0.32, 950, 210, 0.075, 0.01)
          core.layer('tone', at + 0.14, 0.46, 220.0, 155.6, 0.075, 0.02)
          break
        // A lamp going out somewhere in the house: a breath, and two notes sinking.
        case 'dark':
          core.layer('noise', at, 0.4, 700, 160, 0.06, 0.03)
          core.layer('tone', at, 0.34, 233.1, 220.0, 0.075, 0.015)
          core.layer('tone', at + 0.2, 0.5, 174.6, 155.6, 0.075, 0.02)
          break
        // And lit again: a match, and the same two notes rising.
        case 'lit':
          core.layer('noise', at, 0.16, 3200, 900, 0.05, 0.004)
          core.layer('tone', at + 0.06, 0.24, 349.2, 349.2, 0.065, 0.01)
          core.layer('tone', at + 0.17, 0.42, 466.2, 468.0, 0.07, 0.012)
          break
        default: {
          const _exhaustive: never = kind
          return _exhaustive
        }
      }
    },
    setRaceRoll(speed: number, active: boolean, finalStretch = false) {
      const context = core.getContext()
      if (!context || core.isMuted() || context.state !== 'running') {
        if (rollLoop && context) rollLoop.gain.gain.setTargetAtTime(0, context.currentTime, 0.04)
        return
      }
      if (!active || speed < 0.6) {
        if (rollLoop) rollLoop.gain.gain.setTargetAtTime(0, context.currentTime, 0.05)
        return
      }
      ensureRollLoop()
      if (!rollLoop) return
      const at = context.currentTime
      const norm = Math.min(1.5, Math.max(0, speed / 10))
      const tempoBoost = finalStretch ? 1.12 : 1
      rollLoop.osc.frequency.setTargetAtTime((36 + norm * 34) * tempoBoost, at, 0.05)
      rollLoop.filter.frequency.setTargetAtTime(180 + norm * 320, at, 0.06)
      rollLoop.gain.gain.setTargetAtTime(0.016 + norm * 0.018, at, 0.06)
    },
    dispose: core.dispose,
  }
}
