import { fishingMusic } from './fishingMusic'
import type { AudioTimbre } from './fishPersonality'
import type { GhostSound } from './cemeteryGhosts'
import type { SafariSound } from './safariSim'

const masterVolume = 1.15

export type FishingSound = 'waterPull' | 'waterExit' | 'waterReset' | 'ratchet' | 'spool' | 'slip' | 'unlock' | 'musicOn' | 'musicOff' | 'cheer' | 'cast' | 'catch' | 'miss' | 'reel' | 'strain' | 'splash' | 'bite' | 'thrash' | 'lift' | 'clean'
  | 'tick' | 'urgent' | 'clear' | 'bossClear' | 'timeout' | 'blast' | 'ink' | 'steal' | 'tug' | 'recover' | 'kick' | 'hat' | 'inflate' | 'pop' | 'armor'

export type StingerSound = 'pass' | 'fail' | 'stamp'

export type RaceSound =
  | 'countdown'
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
  let context: AudioContext | undefined
  let master: GainNode
  let muffleFilter: BiquadFilterNode
  let room: ConvolverNode
  let noise: AudioBuffer
  let muted = false
  let muffled = false
  let restoreSession: (() => void) | undefined

  function useMediaVolume() {
    if (restoreSession || typeof navigator === 'undefined' || !/iPhone|iPod|iPad/.test(navigator.userAgent)) return
    // Request media playback before Web Audio activates the iOS audio session.
    try {
      const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession
      if (!session || session.type === 'playback') return
      const previous = session.type
      session.type = 'playback'
      restoreSession = () => {
        restoreSession = undefined
        try {
          if (session.type === 'playback') session.type = previous
        } catch { /* Safari may have revoked session access. */ }
      }
    } catch { /* Keep standard Web Audio when Audio Session is unavailable. */ }
  }

  let backing: AudioBuffer | undefined
  let loop: AudioBufferSourceNode | undefined
  let loopGain: GainNode | undefined

  function setBacking(active: boolean) {
    if (!context || active === Boolean(loop)) return
    const at = context.currentTime
    if (!active) {
      loopGain?.gain.setTargetAtTime(0, at, 0.025)
      loop?.stop(at + 0.15)
      loop = undefined
      return
    }
    backing ??= fishingMusic(context)
    loop = context.createBufferSource()
    loop.buffer = backing
    loop.loop = true
    loopGain = context.createGain()
    loopGain.gain.setValueAtTime(0, at)
    loopGain.gain.linearRampToValueAtTime(1, at + 0.3)
    loop.connect(loopGain).connect(master)
    loop.start()
  }

  let music: { gain: GainNode; filter: BiquadFilterNode; low: OscillatorNode; fifth: OscillatorNode } | undefined
  let musicLevel = 0
  let rollLoop: { osc: OscillatorNode; gain: GainNode; filter: BiquadFilterNode } | undefined

  function ensureRollLoop() {
    if (!context || rollLoop) return
    const gain = context.createGain()
    gain.gain.value = 0
    const filter = context.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 260
    const osc = context.createOscillator()
    osc.type = 'sawtooth'
    osc.frequency.value = 42
    osc.connect(filter).connect(gain).connect(master)
    osc.start()
    rollLoop = { osc, gain, filter }
  }

  let dread: GainNode | undefined
  function makeMusic() {
    if (!context || music) return
    const gain = context.createGain()
    gain.gain.value = 0
    const filter = context.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 340
    filter.Q.value = 0.7
    filter.connect(gain).connect(master)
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

  function unlock() {
    if (muted || typeof AudioContext === 'undefined') return
    useMediaVolume()
    try {
      if (!context) {
        context = new AudioContext()
        master = context.createGain()
        master.gain.value = masterVolume
        // Everything reaches the speakers through this lowpass so the
        // race can muffle the world while the chair is underwater.
        muffleFilter = context.createBiquadFilter()
        muffleFilter.type = 'lowpass'
        muffleFilter.frequency.value = muffled ? 550 : 20000
        master.connect(muffleFilter)
        muffleFilter.connect(context.destination)

        room = context.createConvolver()
        const impulse = context.createBuffer(2, Math.floor(context.sampleRate * 0.7), context.sampleRate)
        for (let channel = 0; channel < impulse.numberOfChannels; channel++) {
          const data = impulse.getChannelData(channel)
          const delay = Math.round(context.sampleRate * (0.027 + channel * 0.008))
          for (let i = delay; i < data.length; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.exp(-7 * i / data.length)
          }
        }
        room.buffer = impulse
        const wet = context.createGain()
        wet.gain.value = 0.38
        room.connect(wet).connect(master)

        noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate)
        const samples = noise.getChannelData(0)
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
      }
      if (context.state !== 'running') void context.resume().catch(() => {})
    } catch {
      restoreSession?.()
      // Audio availability must not stop a round.
    }
  }

  function layer(clip: 'noise' | 'tone', start: number, duration: number,
    frequency: number, endFrequency: number, volume: number, attack = 0.006) {
    if (context?.state !== 'running' || muted) return
    const envelope = context.createGain()
    envelope.gain.setValueAtTime(0.0001, start)
    envelope.gain.exponentialRampToValueAtTime(volume, start + attack)
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration)
    envelope.connect(master)
    envelope.connect(room)

    let source: AudioScheduledSourceNode
    if (clip === 'tone') {
      const oscillator = context.createOscillator()
      oscillator.type = 'triangle'
      oscillator.frequency.setValueAtTime(frequency, start)
      oscillator.frequency.exponentialRampToValueAtTime(endFrequency, start + duration)
      oscillator.connect(envelope)
      source = oscillator
    } else {
      const filter = context.createBiquadFilter()
      filter.type = 'bandpass'
      filter.Q.value = 1.15
      filter.frequency.setValueAtTime(frequency, start)
      filter.frequency.exponentialRampToValueAtTime(endFrequency, start + duration)
      const buffer = context.createBufferSource()
      buffer.buffer = noise
      buffer.connect(filter).connect(envelope)
      source = buffer
    }
    source.start(start)
    source.stop(start + duration)
  }

  function crowd(at: number, level: number) {
    layer('noise', at, 1.32, 830, 520, level, 0.17)
    layer('noise', at + 0.10, 1.15, 1900, 850, level * 0.74, 0.21)
    for (let voice = 0; voice < 4; voice++) {
      layer('tone', at + 0.04 + voice * 0.069, 0.48, 420 + voice * 105, 270 + voice * 70, 0.014, 0.09)
    }
  }

  function cheer(at: number, count: number) {
    if (!context || count < 2) return
    const intensity = 1 - 4 / (count + 2)
    crowd(at, 0.085 + intensity * 0.21)
    // Stagger rising and falling calls over the crowd wash.
    const voices = 2 + Math.floor(8 * intensity)
    for (let i = 0; i < voices; i++) {
      const start = at + 0.045 * i + Math.random() * 0.06
      const pitch = 290 + Math.random() * 160
      const end = start + 0.48 + intensity * 0.45
      const voice = context.createOscillator()
      voice.type = 'triangle'
      voice.frequency.setValueAtTime(pitch, start)
      voice.frequency.exponentialRampToValueAtTime(pitch * (1.65 + intensity * 0.55), start + 0.16)
      voice.frequency.exponentialRampToValueAtTime(pitch * 1.12, end)
      const gain = context.createGain()
      gain.gain.setValueAtTime(0, start)
      gain.gain.linearRampToValueAtTime(0.026 + intensity * 0.012, start + 0.12)
      gain.gain.linearRampToValueAtTime(0, end)
      voice.connect(gain).connect(master)
      gain.connect(room)
      voice.start(start)
      voice.stop(end)
    }
  }

  return {
    unlock,
    setMuffled(value: boolean) {
      if (value === muffled) return
      muffled = value
      if (context) muffleFilter.frequency.setTargetAtTime(value ? 550 : 20000, context.currentTime, 0.08)
    },
    setMuted(value: boolean) {
      muted = value
      if (value) restoreSession?.()
      else if (context) useMediaVolume()
      if (context) master.gain.setTargetAtTime(value ? 0 : masterVolume, context.currentTime, 0.025)
    },
    step() {
      if (!context) return
      const at = context.currentTime
      layer('noise', at, 0.08, 2100, 720, 0.065)
      layer('tone', at, 0.085, 128, 55, 0.075)
    },
    fishing(event: FishingSound, count = 0, weight = 0.5, voicePitch = 1, timbre: AudioTimbre = 'bright') {
      if (event === 'waterPull' || event === 'waterExit' || event === 'waterReset') {
        if (context && muffleFilter) {
          const frequency = muffleFilter.frequency
          frequency.cancelScheduledValues(context.currentTime)
          frequency.setValueAtTime(frequency.value, context.currentTime)
          frequency.linearRampToValueAtTime(event === 'waterPull' ? 700 : event === 'waterExit' ? 12000 : muffled ? 550 : 20000, context.currentTime + .07)
        }
        if (event !== 'waterExit') return
        event = 'splash'
      }
      if (event === 'unlock') return unlock()
      if (event === 'musicOff') return setBacking(false)
      if (event === 'musicOn') return setBacking(true)
      if (event === 'cast') unlock()
      if (!context || muted) return
      const at = context.currentTime
      const clampedWeight = Math.max(0, Math.min(1, weight))
      const clampedVoice = Math.max(0.45, Math.min(1.65, voicePitch))
      const pitch = (1.14 - 0.38 * clampedWeight) * clampedVoice
      const timbreVoice = (startAt: number, dur: number, fromHz: number, toHz: number, gain: number) => {
        if (timbre === 'deep') {
          layer('tone', startAt, dur * 1.15, fromHz * 0.58, toHz * 0.52, gain * 0.85, 0.018)
          layer('noise', startAt, dur * 0.75, 680, 240, gain * 0.42)
        } else if (timbre === 'electric') {
          layer('tone', startAt, dur * 0.48, fromHz * 1.08, toHz * 1.32, gain * 0.78)
          layer('tone', startAt + 0.055, dur * 0.55, fromHz * 1.32, toHz * 0.9, gain * 0.62)
        } else if (timbre === 'metallic') {
          layer('tone', startAt, dur * 0.92, fromHz * 1.12, fromHz * 1.11, gain * 0.68)
          layer('tone', startAt + 0.014, dur * 1.06, fromHz * 1.59, fromHz * 1.57, gain * 0.5)
        } else {
          layer('tone', startAt, dur * 0.86, fromHz, toHz * 1.06, gain * 0.82)
          layer('tone', startAt + 0.036, dur * 0.68, fromHz * 1.5, toHz * 1.5, gain * 0.42)
        }
      }
      switch (event) {
        case 'cheer':
          cheer(at + 0.1, count)
          break
        case 'cast':
          layer('tone', at, 0.15, 720, 320, 0.065)
          layer('noise', at + 0.11, 0.11, 1900, 560, 0.075)
          break
        case 'bite':
          layer('noise', at, 0.15 + 0.07 * clampedWeight, 1400 * pitch, 440 * pitch, 0.09 + 0.03 * clampedWeight)
          timbreVoice(at + 0.025, 0.2, 220 * pitch, 480 * pitch, 0.075)
          if (clampedWeight >= 0.55) layer('tone', at, 0.22, 130 * pitch, 62 * pitch, 0.05 + 0.05 * clampedWeight)
          break
        case 'thrash':
          layer('noise', at, 0.2 + 0.08 * clampedWeight, 2200 * pitch, 440 * pitch, 0.12 + 0.04 * clampedWeight)
          timbreVoice(at, 0.21, 180 * pitch, 95 * pitch, 0.07 + 0.03 * clampedWeight)
          break
        case 'steal':
          for (let i = 0; i < 5; i++) layer('tone', at + i * 0.09, 0.11, 740 - 90 * i, 430 - 60 * i, 0.075)
          break
        case 'tug':
          layer('tone', at, 0.15, 170, 630, 0.09)
          layer('noise', at, 0.07, 1700, 400, 0.055)
          break
        case 'recover':
          for (let i = 0; i < 4; i++) layer('tone', at + i * 0.08, 0.14, 330 + i * 110, 440 + i * 110, 0.08)
          break
        case 'urgent':
          layer('tone', at, 0.06, 1180, 790, 0.075)
          layer('tone', at + 0.14, 0.06, 1320, 880, 0.06)
          break
        case 'clear':
          for (const [i, hz] of [523, 659, 784, 1046].entries()) {
            layer('tone', at + 0.12 + i * 0.095, 0.26, hz, hz, 0.065)
          }
          break
        case 'bossClear': {
          const step = timbre === 'deep' ? 0.105 : timbre === 'electric' ? 0.068 : 0.085
          const scale = 0.78 + 0.35 * clampedVoice
          layer('noise', at, 0.2, 2000 * pitch, 480 * pitch, 0.095)
          timbreVoice(at, 0.24, 155 * pitch, 78 * pitch, 0.07 + 0.04 * clampedWeight)
          for (const [i, hz] of [392, 523, 659, 784, 1046].entries()) {
            const noteHz = hz * scale
            if (timbre === 'metallic') {
              layer('tone', at + 0.08 + i * step, 0.34, noteHz, noteHz * 1.414, 0.055)
            } else if (timbre === 'electric') {
              layer('tone', at + 0.08 + i * step, 0.18, noteHz * 0.96, noteHz * 1.12, 0.065)
            } else if (timbre === 'deep') {
              layer('tone', at + 0.08 + i * step, 0.38, noteHz * 0.75, noteHz * 0.75, 0.07)
            } else {
              layer('tone', at + 0.08 + i * step, 0.32, noteHz, noteHz * 1.01, 0.068)
            }
          }
          break
        }
        case 'timeout':
          layer('tone', at, 0.23, 392, 330, 0.065)
          layer('tone', at + 0.22, 0.38, 294, 196, 0.06)
          break
        case 'blast':
          layer('noise', at, 0.32, 1800, 130, 0.16)
          layer('tone', at, 0.28, 165, 54, 0.14)
          break
        case 'ink':
          layer('noise', at, 0.26, 800, 2700, 0.085)
          for (let i = 0; i < 3; i++) layer('tone', at + 0.1 * i, 0.1, 280 - i * 45, 650 - i * 95, 0.06)
          break
        case 'tick':
          layer('tone', at, 0.07, 1050, 660, 0.08)
          break
        case 'kick':
          layer('tone', at, 0.21, 170, 48, 0.18)
          layer('tone', at + 0.19, 0.17, 110, 110, 0.13)
          layer('noise', at + 0.2, 0.065, 7200, 3100, 0.046)
          break
        case 'hat':
          layer('noise', at, 0.09, 3800, 850, 0.09)
          layer('tone', at + 0.18, 0.14, 330, 330, 0.075)
          layer('tone', at + 0.18, 0.14, 392, 392, 0.055)
          break
        case 'inflate':
          layer('tone', at, 0.76, 110, 770, 0.08, 0.16)
          layer('noise', at, 0.65, 550, 2100, 0.045)
          break
        case 'pop':
          layer('tone', at, 0.18, 1050, 84, 0.12)
          break
        case 'clean':
          layer('tone', at, 0.11, 580, 880, 0.07)
          layer('tone', at + 0.09, 0.17, 880, 1320, 0.065)
          break
        case 'lift':
          layer('tone', at + 0.32, 0.24, 1046 * (0.85 + 0.2 * pitch), 1568 * (0.85 + 0.2 * pitch), 0.055)
          layer('tone', at, 0.26 + 0.08 * weight, 350 * pitch, 880 * pitch, 0.07 + 0.04 * weight)
          layer('noise', at + 0.16, 0.18 + 0.08 * weight, 1900, 620, 0.09 + 0.05 * weight)
          break
        case 'ratchet':
          layer('tone', at, .062, 490 * pitch, 830 * pitch, .04, .008)
          layer('noise', at, .035, 2350, 850, .045)
          break
        case 'spool':
          layer('noise', at, .045, 1550 * pitch, 470 * pitch, .04)
          break
        case 'slip':
          layer('noise', at, .18, 3100, 330, .08)
          layer('tone', at, .21, 450, 105, .055)
          break
        case 'reel':
          for (let i = 0; i < 3; i++) layer('tone', at + i * 0.052, 0.045, 1250, 630, 0.07, 0.004)
          break
        case 'strain':
          layer('tone', at, 0.27, 245, 870, 0.09, 0.04)
          break
        case 'splash':
          layer('tone', at, 0.38 + 0.08 * weight, 830 * pitch, 145 * pitch, 0.09 + 0.04 * weight)
          layer('noise', at + 0.38, 0.32 + 0.1 * weight, 2800 * pitch, 380 * pitch, 0.2 + 0.06 * weight)
          layer('tone', at + 0.5, 0.18, 340 * pitch, 95 * pitch, 0.1 + 0.04 * weight)
          break
        case 'catch':
          timbreVoice(at, 0.14, 480 * pitch, 680 * pitch, 0.068 + 0.02 * clampedWeight)
          layer('tone', at + 0.09, 0.16, 720 * pitch, 960 * pitch, 0.06)
          break
        case 'miss':
          layer('noise', at, 0.12, 1200, 350, 0.065)
          break
        case 'armor':
          layer('tone', at, 0.13, 1020, 410, 0.095)
          layer('noise', at, 0.09, 3400, 1300, 0.075)
          break
      }
    },
    safari(event: SafariSound) {
      if (!context || muted || context.state !== 'running') return
      const at = context.currentTime
      switch (event) {
        case 'growl':
          layer('noise', at, 0.7, 420, 160, 0.2, 0.08)
          layer('tone', at, 0.7, 105, 62, 0.16, 0.06)
          break
        case 'snap':
          layer('noise', at, 0.07, 1900, 500, 0.22, 0.002)
          break
        case 'scratch':
          for (let i = 0; i < 3; i++) layer('noise', at + i * 0.06, 0.12, 3400 - i * 300, 1500, 0.12, 0.01)
          break
        case 'bump':
          layer('noise', at, 0.2, 300, 90, 0.3, 0.002)
          layer('tone', at, 0.22, 120, 48, 0.24, 0.002)
          break
        case 'bonk':
          layer('tone', at, 0.16, 520, 210, 0.16, 0.002)
          break
        case 'toss':
          layer('tone', at, 0.55, 260, 980, 0.12, 0.02)
          break
        case 'horn':
          for (const beat of [0, 0.24]) { layer('tone', at + beat, 0.18, 392, 388, 0.13, 0.01); layer('tone', at + beat, 0.18, 494, 489, 0.1, 0.01) }
          break
        case 'shock':
          for (let i = 0; i < 6; i++) layer('noise', at + i * 0.05, 0.05, 5200 - i * 400, 2400, 0.12, 0.002)
          layer('tone', at, 0.4, 900, 120, 0.09, 0.004)
          break
        case 'inflate':
          layer('noise', at, 0.6, 1400, 3200, 0.1, 0.05)
          layer('tone', at + 0.5, 0.12, 300, 700, 0.08, 0.01)
          break
        case 'love':
          for (let i = 0; i < 3; i++) layer('tone', at + i * 0.1, 0.16, [659, 784, 1047][i], [659, 784, 1047][i], 0.07, 0.01)
          break
        case 'mend':
          for (let i = 0; i < 4; i++) layer('tone', at + i * 0.07, 0.14, 520 + i * 130, 560 + i * 130, 0.06, 0.006)
          break
        case 'splash':
          layer('noise', at, 0.35, 900, 2400, 0.16, 0.01)
          layer('noise', at + 0.12, 0.4, 2600, 900, 0.09, 0.03)
          break
        case 'boing':
          layer('tone', at, 0.22, 190, 520, 0.13, 0.005)
          layer('tone', at + 0.14, 0.2, 480, 240, 0.08, 0.005)
          break
        case 'found':
          for (let i = 0; i < 5; i++) layer('tone', at + i * 0.09, 0.3, [523, 659, 784, 1047, 1319][i], [523, 659, 784, 1047, 1319][i], 0.07, 0.01)
          break
        case 'spray':
          // A breath in, then the gush.
          layer('noise', at, 0.25, 500, 1100, 0.07, 0.1)
          layer('noise', at + 0.2, 1.7, 2600, 1500, 0.17, 0.08)
          break
        case 'cough':
          for (let i = 0; i < 3; i++) { layer('noise', at + i * 0.13, 0.1, 520, 150, 0.2, 0.003); layer('tone', at + i * 0.13, 0.1, 95, 52, 0.16, 0.003) }
          break
        case 'monkey':
          for (let i = 0; i < 4; i++) layer('tone', at + i * 0.11, 0.08, 620 + (i % 2) * 260, 880 + (i % 2) * 180, 0.07, 0.006)
          break
      }
    },
    night(event: GhostSound) {
      if (!context || muted || context.state !== 'running') return
      const at = context.currentTime
      switch (event) {
        case 'sting':
          // A low swell, not a shriek: it rises instead of hitting at once.
          layer('noise', at, 0.8, 900, 300, 0.07, 0.12)
          layer('tone', at, 0.9, 330, 196, 0.07, 0.1)
          layer('tone', at, 1, 74, 46, 0.14, 0.08)
          break
        case 'heart':
          for (const beat of [0, 0.24, 0.95, 1.19]) layer('tone', at + beat, 0.16, 62, 40, 0.16, 0.02)
          break
        case 'creak':
          layer('tone', at, 0.5, 170, 95, 0.09, 0.05)
          layer('tone', at + 0.2, 0.35, 210, 120, 0.06, 0.04)
          break
        case 'mumble':
          for (let i = 0; i < 5; i++) layer('tone', at + i * 0.17, 0.15, 120 + (i * 13) % 30, 96, 0.1, 0.02)
          break
        case 'giggle':
          for (let i = 0; i < 5; i++) layer('tone', at + i * 0.13, 0.09, 880 - i * 40, 700 - i * 40, 0.07, 0.006)
          break
        case 'drip':
          layer('tone', at, 0.09, 900, 1500, 0.13, 0.003)
          break
        case 'knock':
          for (let i = 0; i < 3; i++) { layer('noise', at + i * 0.3, 0.09, 420, 180, 0.3, 0.002); layer('tone', at + i * 0.3, 0.1, 130, 70, 0.26, 0.002) }
          break
        case 'call':
          layer('tone', at, 0.7, 392, 330, 0.07, 0.14)
          layer('tone', at + 0.5, 1, 330, 262, 0.07, 0.2)
          break
        case 'rustle':
          layer('noise', at, 0.5, 2100, 1300, 0.2, 0.06)
          layer('noise', at + 0.25, 0.4, 1500, 2300, 0.15, 0.05)
          break
        case 'snuff':
          layer('noise', at, 0.3, 700, 240, 0.24, 0.02)
          break
        case 'flame':
          layer('noise', at, 0.35, 1200, 2600, 0.12, 0.08)
          break
        case 'bell':
          layer('tone', at, 2, 523, 520, 0.12, 0.004)
          layer('tone', at, 1.4, 1387, 1380, 0.05, 0.004)
          break
        case 'clink':
          layer('tone', at, 0.08, 1900, 1500, 0.12, 0.002)
          layer('tone', at + 0.12, 0.08, 1700, 1300, 0.1, 0.002)
          break
        case 'wipe':
          layer('noise', at, 0.16, 2600, 1500, 0.08, 0.02)
          break
        case 'splash':
          layer('noise', at, 0.5, 900, 260, 0.24, 0.02)
          break
      }
    },
    // The cemetery's undertone: two low tones that beat against each other.
    // Level 0 falls away fast, because the silence is what comes before a fright.
    nightAmbience(level: number) {
      if (!context || context.state !== 'running') return
      if (!dread && level > 0 && !muted) {
        const gain = context.createGain()
        gain.gain.value = 0
        gain.connect(master)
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
      if (!context) return
      const at = context.currentTime
      layer('noise', at, 0.13, 550, 1250, 0.07)
      if (strength > 0) {
        layer('noise', at, 0.09, 4100, 1700, (0.14 + 0.15 * strength) * (perfect ? 1.2 : 1), 0.003)
        layer('tone', at, 0.11, perfect ? 260 : 390, 112, 0.16 * strength, 0.004)
        if (perfect) layer('tone', at, 0.035, 2150, 1050, 0.09, 0.002)
      }
    },
    swingMiss() {
      if (!context || muted) return
      const at = context.currentTime
      layer('noise', at, 0.10, 750, 380, 0.075)
      layer('tone', at + 0.025, 0.18, 610, 210, 0.12)
    },
    setRallyMusic(level: number) {
      musicLevel = Math.max(0, Math.min(1, Number.isFinite(level) ? level : 0))
      if (context?.state !== 'running' || muted) return
      makeMusic()
      if (!music || !context) return
      const at = context.currentTime
      music.gain.gain.setTargetAtTime(0.028 + 0.052 * musicLevel, at, 0.35)
      music.filter.frequency.setTargetAtTime(340 + 760 * musicLevel, at, 0.5)
      music.low.frequency.setTargetAtTime(55 + 4 * musicLevel, at, 0.8)
      music.fifth.frequency.setTargetAtTime(82.5 + 7 * musicLevel, at, 0.8)
    },
    stopRallyMusic() {
      if (!context || !music) return
      music.gain.gain.setTargetAtTime(0, context.currentTime, 0.22)
    },
    applause(beats = 8) {
      if (!context || muted) return
      const at = context.currentTime
      for (let clap = 0; clap < beats; clap++) {
        layer('noise', at + 0.06 + clap * 0.063 + (clap % 3) * 0.016,
          0.065, 1900 + (clap % 4) * 220, 940, 0.049 - clap * 0.004, 0.003)
      }
    },
    rallyLift() {
      if (context && !muted) crowd(context.currentTime, 0.062)
    },
    finishingStrike() {
      if (!context || muted) return
      const at = context.currentTime
      layer('noise', at, 0.087, 5800, 1800, 0.19, 0.002)
      layer('tone', at, 0.095, 330, 123, 0.13, 0.003)
    },
    race(event: RaceSound, param = 0) {
      if (!context || muted || context.state !== 'running') return
      const at = context.currentTime
      switch (event) {
        case 'countdown':
          layer('tone', at, 0.13, 520, 480, 0.11, 0.004)
          break
        case 'go':
          layer('tone', at, 0.28, 784, 1046, 0.15, 0.005)
          layer('tone', at + 0.04, 0.24, 523, 784, 0.09, 0.005)
          break
        case 'coin': {
          const combo = Math.min(10, Math.max(0, param))
          const hz = 780 + combo * 55
          layer('tone', at, 0.09, hz, hz * 1.32, 0.08, 0.003)
          break
        }
        case 'boost': {
          const lvl = Math.max(1, Math.min(3, param || 1))
          layer('noise', at, 0.22 + lvl * 0.05, 650, 2600 + lvl * 400, 0.11, 0.01)
          layer('tone', at, 0.22, 260 + lvl * 70, 540 + lvl * 110, 0.09, 0.01)
          break
        }
        case 'carve': {
          const lvl = Math.max(1, Math.min(3, param || 1))
          layer('tone', at, 0.09, 340 + lvl * 130, 410 + lvl * 140, 0.045, 0.004)
          break
        }
        case 'trick':
          for (let i = 0; i < 3; i++) layer('tone', at + i * 0.055, 0.09, 587 + i * 140, 680 + i * 150, 0.075, 0.004)
          break
        case 'kerb':
          layer('noise', at, 0.07, 680, 320, 0.065, 0.002)
          break
        case 'rock':
          layer('tone', at, 0.19, 175, 58, 0.15, 0.003)
          layer('noise', at, 0.14, 1200, 280, 0.12, 0.003)
          break
        case 'roulette':
          layer('tone', at, 0.045, 860 + (param % 4) * 90, 720, 0.055, 0.002)
          break
        case 'bell':
          layer('tone', at, 0.18, 1568, 1540, 0.1, 0.002)
          layer('tone', at + 0.09, 0.2, 1976, 1940, 0.09, 0.002)
          break
        case 'shuttle':
          layer('noise', at, 0.13, 3200, 1100, 0.095, 0.004)
          layer('tone', at, 0.12, 620, 320, 0.075, 0.004)
          break
        case 'peel':
          layer('tone', at, 0.14, 410, 145, 0.09, 0.004)
          layer('noise', at, 0.1, 900, 350, 0.06, 0.004)
          break
        case 'kite':
          layer('noise', at, 0.28, 900, 2100, 0.08, 0.02)
          layer('tone', at, 0.26, 440, 660, 0.06, 0.02)
          break
        case 'thermos':
          layer('tone', at, 0.15, 520, 780, 0.08, 0.005)
          layer('noise', at + 0.04, 0.14, 1400, 2600, 0.06, 0.01)
          break
        case 'overtake':
          crowd(at, 0.065)
          break
        case 'splash':
          layer('noise', at, 0.26, 2400, 420, 0.14, 0.005)
          layer('tone', at, 0.2, 420, 140, 0.09, 0.005)
          break
        case 'finalStretch':
          for (let i = 0; i < 3; i++) layer('tone', at + i * 0.08, 0.12, 587 + i * 110, 620 + i * 110, 0.085, 0.004)
          break
        case 'finish':
          cheer(at, Math.max(2, 7 - Math.max(1, param)))
          break
      }
    },
    stinger(kind: StingerSound) {
      if (!context || muted || context.state !== 'running') return
      const at = context.currentTime
      switch (kind) {
        case 'pass': {
          // Warm GTA-inspired synth swell (C major 9 arpeggio + sub pulse).
          layer('tone', at, 0.55, 130.8, 130.8, 0.085, 0.025)
          const notes = [261.6, 329.6, 392.0, 493.9, 587.3]
          for (let i = 0; i < notes.length; i++) {
            const hz = notes[i]
            layer('tone', at + i * 0.055, 0.48 - i * 0.03, hz, hz * 1.005, 0.055, 0.015)
          }
          break
        }
        case 'stamp':
          layer('tone', at, 0.22, 587.3, 587.3, 0.065, 0.008)
          layer('tone', at + 0.09, 0.34, 880.0, 884.0, 0.072, 0.01)
          break
        case 'fail':
          // Deep freeze-flash impact thud + low descending drop.
          layer('tone', at, 0.42, 110.0, 42.0, 0.14, 0.008)
          layer('noise', at, 0.32, 950, 210, 0.075, 0.01)
          layer('tone', at + 0.14, 0.46, 220.0, 155.6, 0.075, 0.02)
          break
        default: {
          const _exhaustive: never = kind
          return _exhaustive
        }
      }
    },
    setRaceRoll(speed: number, active: boolean, finalStretch = false) {
      if (!context || muted || context.state !== 'running') {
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
    dispose() {
      restoreSession?.()
      if (context) void context.close().catch(() => {})
    },
  }
}
