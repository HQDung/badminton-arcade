import { createAudioCore, type AudioCore } from '../../../audioEngine'
import { fishingMusic } from './fishingMusic'
import type { AudioTimbre } from '../gameplay/fishPersonality'

export type FishingSound =
  | 'waterPull'
  | 'waterExit'
  | 'waterReset'
  | 'ratchet'
  | 'spool'
  | 'slip'
  | 'unlock'
  | 'musicOn'
  | 'musicOff'
  | 'cheer'
  | 'cast'
  | 'catch'
  | 'miss'
  | 'reel'
  | 'strain'
  | 'splash'
  | 'bite'
  | 'thrash'
  | 'lift'
  | 'clean'
  | 'tick'
  | 'urgent'
  | 'clear'
  | 'bossClear'
  | 'timeout'
  | 'blast'
  | 'ink'
  | 'steal'
  | 'tug'
  | 'recover'
  | 'kick'
  | 'hat'
  | 'inflate'
  | 'pop'
  | 'armor'
  | 'carpet'

export function createFishingPlayer(core: AudioCore) {
  let backing: AudioBuffer | undefined
  let loop: AudioBufferSourceNode | undefined
  let loopGain: GainNode | undefined

  function setBacking(active: boolean) {
    const context = core.getContext()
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
    loop.connect(loopGain).connect(core.getMaster())
    loop.start()
  }

  return function fishing(event: FishingSound, count = 0, weight = 0.5, voicePitch = 1, timbre: AudioTimbre = 'bright') {
    if (event === 'waterPull' || event === 'waterExit' || event === 'waterReset') {
      core.rampMuffleFilter(
        event === 'waterPull' ? 700 : event === 'waterExit' ? 12000 : core.isMuffled() ? 550 : 20000,
        .07,
      )
      if (event !== 'waterExit') return
      event = 'splash'
    }
    if (event === 'unlock') return core.unlock()
    if (event === 'musicOff') return setBacking(false)
    if (event === 'musicOn') return setBacking(true)
    if (event === 'cast') core.unlock()
    const context = core.getContext()
    if (!context || core.isMuted()) return
    const at = context.currentTime
    const clampedWeight = Math.max(0, Math.min(1, weight))
    const clampedVoice = Math.max(0.45, Math.min(1.65, voicePitch))
    const pitch = (1.14 - 0.38 * clampedWeight) * clampedVoice
    const timbreVoice = (startAt: number, dur: number, fromHz: number, toHz: number, gain: number) => {
      if (timbre === 'deep') {
        core.layer('tone', startAt, dur * 1.15, fromHz * 0.58, toHz * 0.52, gain * 0.85, 0.018)
        core.layer('noise', startAt, dur * 0.75, 680, 240, gain * 0.42)
      } else if (timbre === 'electric') {
        core.layer('tone', startAt, dur * 0.48, fromHz * 1.08, toHz * 1.32, gain * 0.78)
        core.layer('tone', startAt + 0.055, dur * 0.55, fromHz * 1.32, toHz * 0.9, gain * 0.62)
      } else if (timbre === 'metallic') {
        core.layer('tone', startAt, dur * 0.92, fromHz * 1.12, fromHz * 1.11, gain * 0.68)
        core.layer('tone', startAt + 0.014, dur * 1.06, fromHz * 1.59, fromHz * 1.57, gain * 0.5)
      } else {
        core.layer('tone', startAt, dur * 0.86, fromHz, toHz * 1.06, gain * 0.82)
        core.layer('tone', startAt + 0.036, dur * 0.68, fromHz * 1.5, toHz * 1.5, gain * 0.42)
      }
    }
    switch (event) {
      case 'cheer':
        core.cheer(at + 0.1, count)
        break
      case 'cast':
        core.layer('tone', at, 0.15, 720, 320, 0.065)
        core.layer('noise', at + 0.11, 0.11, 1900, 560, 0.075)
        break
      case 'bite':
        core.layer('noise', at, 0.15 + 0.07 * clampedWeight, 1400 * pitch, 440 * pitch, 0.09 + 0.03 * clampedWeight)
        timbreVoice(at + 0.025, 0.2, 220 * pitch, 480 * pitch, 0.075)
        if (clampedWeight >= 0.55) core.layer('tone', at, 0.22, 130 * pitch, 62 * pitch, 0.05 + 0.05 * clampedWeight)
        break
      case 'thrash':
        core.layer('noise', at, 0.2 + 0.08 * clampedWeight, 2200 * pitch, 440 * pitch, 0.12 + 0.04 * clampedWeight)
        timbreVoice(at, 0.21, 180 * pitch, 95 * pitch, 0.07 + 0.03 * clampedWeight)
        break
      case 'steal':
        for (let i = 0; i < 5; i++) core.layer('tone', at + i * 0.09, 0.11, 740 - 90 * i, 430 - 60 * i, 0.075)
        break
      case 'tug':
        core.layer('tone', at, 0.15, 170, 630, 0.09)
        core.layer('noise', at, 0.07, 1700, 400, 0.055)
        break
      case 'recover':
        for (let i = 0; i < 4; i++) core.layer('tone', at + i * 0.08, 0.14, 330 + i * 110, 440 + i * 110, 0.08)
        break
      case 'urgent':
        core.layer('tone', at, 0.06, 1180, 790, 0.075)
        core.layer('tone', at + 0.14, 0.06, 1320, 880, 0.06)
        break
      case 'clear':
        for (const [i, hz] of [523, 659, 784, 1046].entries()) {
          core.layer('tone', at + 0.12 + i * 0.095, 0.26, hz, hz, 0.065)
        }
        break
      case 'bossClear': {
        const step = timbre === 'deep' ? 0.105 : timbre === 'electric' ? 0.068 : 0.085
        const scale = 0.78 + 0.35 * clampedVoice
        core.layer('noise', at, 0.2, 2000 * pitch, 480 * pitch, 0.095)
        timbreVoice(at, 0.24, 155 * pitch, 78 * pitch, 0.07 + 0.04 * clampedWeight)
        for (const [i, hz] of [392, 523, 659, 784, 1046].entries()) {
          const noteHz = hz * scale
          if (timbre === 'metallic') {
            core.layer('tone', at + 0.08 + i * step, 0.34, noteHz, noteHz * 1.414, 0.055)
          } else if (timbre === 'electric') {
            core.layer('tone', at + 0.08 + i * step, 0.18, noteHz * 0.96, noteHz * 1.12, 0.065)
          } else if (timbre === 'deep') {
            core.layer('tone', at + 0.08 + i * step, 0.38, noteHz * 0.75, noteHz * 0.75, 0.07)
          } else {
            core.layer('tone', at + 0.08 + i * step, 0.32, noteHz, noteHz * 1.01, 0.068)
          }
        }
        break
      }
      case 'timeout':
        core.layer('tone', at, 0.23, 392, 330, 0.065)
        core.layer('tone', at + 0.22, 0.38, 294, 196, 0.06)
        break
      case 'blast':
        core.layer('noise', at, 0.32, 1800, 130, 0.16)
        core.layer('tone', at, 0.28, 165, 54, 0.14)
        break
      case 'ink':
        core.layer('noise', at, 0.26, 800, 2700, 0.085)
        for (let i = 0; i < 3; i++) core.layer('tone', at + 0.1 * i, 0.1, 280 - i * 45, 650 - i * 95, 0.06)
        break
      case 'tick':
        core.layer('tone', at, 0.07, 1050, 660, 0.08)
        break
      case 'kick':
        core.layer('tone', at, 0.21, 170, 48, 0.18)
        core.layer('tone', at + 0.19, 0.17, 110, 110, 0.13)
        core.layer('noise', at + 0.2, 0.065, 7200, 3100, 0.046)
        break
      case 'hat':
        core.layer('noise', at, 0.09, 3800, 850, 0.09)
        core.layer('tone', at + 0.18, 0.14, 330, 330, 0.075)
        core.layer('tone', at + 0.18, 0.14, 392, 392, 0.055)
        break
      case 'inflate':
        core.layer('tone', at, 0.76, 110, 770, 0.08, 0.16)
        core.layer('noise', at, 0.65, 550, 2100, 0.045)
        break
      case 'pop':
        core.layer('tone', at, 0.18, 1050, 84, 0.12)
        break
      case 'clean':
        core.layer('tone', at, 0.11, 580, 880, 0.07)
        core.layer('tone', at + 0.09, 0.17, 880, 1320, 0.065)
        break
      case 'lift':
        core.layer('tone', at + 0.32, 0.24, 1046 * (0.85 + 0.2 * pitch), 1568 * (0.85 + 0.2 * pitch), 0.055)
        core.layer('tone', at, 0.26 + 0.08 * weight, 350 * pitch, 880 * pitch, 0.07 + 0.04 * weight)
        core.layer('noise', at + 0.16, 0.18 + 0.08 * weight, 1900, 620, 0.09 + 0.05 * weight)
        break
      case 'ratchet':
        core.layer('tone', at, .062, 490 * pitch, 830 * pitch, .04, .008)
        core.layer('noise', at, .035, 2350, 850, .045)
        break
      case 'spool':
        core.layer('noise', at, .045, 1550 * pitch, 470 * pitch, .04)
        break
      case 'slip':
        core.layer('noise', at, .18, 3100, 330, .08)
        core.layer('tone', at, .21, 450, 105, .055)
        break
      case 'reel':
        for (let i = 0; i < 3; i++) core.layer('tone', at + i * 0.052, 0.045, 1250, 630, 0.07, 0.004)
        break
      case 'strain':
        core.layer('tone', at, 0.27, 245, 870, 0.09, 0.04)
        break
      case 'splash':
        core.layer('tone', at, 0.38 + 0.08 * weight, 830 * pitch, 145 * pitch, 0.09 + 0.04 * weight)
        core.layer('noise', at + 0.38, 0.32 + 0.1 * weight, 2800 * pitch, 380 * pitch, 0.2 + 0.06 * weight)
        core.layer('tone', at + 0.5, 0.18, 340 * pitch, 95 * pitch, 0.1 + 0.04 * weight)
        break
      case 'catch':
        timbreVoice(at, 0.14, 480 * pitch, 680 * pitch, 0.068 + 0.02 * clampedWeight)
        core.layer('tone', at + 0.09, 0.16, 720 * pitch, 960 * pitch, 0.06)
        break
      case 'miss':
        core.layer('noise', at, 0.12, 1200, 350, 0.065)
        break
      case 'armor':
        core.layer('tone', at, 0.13, 1020, 410, 0.095)
        core.layer('noise', at, 0.09, 3400, 1300, 0.075)
        break
      case 'carpet':
        // Gust of wind, a cloth snap and a faint tassel chime.
        core.layer('noise', at, 0.18, 1600, 520, 0.06)
        core.layer('noise', at + 0.08, 0.12, 700, 260, 0.09)
        core.layer('tone', at + 0.14, 0.12, 1480, 1320, 0.025)
        core.layer('tone', at + 0.22, 0.1, 1860, 1720, 0.02)
        break
    }
  }
}

export function makeFishingAudio() {
  const core = createAudioCore()
  return {
    unlock: core.unlock,
    setMuted: core.setMuted,
    fishing: createFishingPlayer(core),
    dispose: core.dispose,
  }
}
