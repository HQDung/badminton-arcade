export type FishingSound = 'cast' | 'catch' | 'miss' | 'reel' | 'strain' | 'splash' | 'bite' | 'thrash' | 'lift' | 'clean'
  | 'steal' | 'tug' | 'recover' | 'kick' | 'hat' | 'inflate' | 'pop'

export function makeCourtAudio() {
  let context: AudioContext | undefined
  let master: GainNode
  let muffleFilter: BiquadFilterNode
  let room: ConvolverNode
  let noise: AudioBuffer
  let muted = false
  let muffled = false
  let music: { gain: GainNode; filter: BiquadFilterNode; low: OscillatorNode; fifth: OscillatorNode } | undefined
  let musicLevel = 0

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
    try {
      if (!context) {
        context = new AudioContext()
        master = context.createGain()
        master.gain.value = 0.55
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

  return {
    unlock,
    setMuffled(value: boolean) {
      if (value === muffled) return
      muffled = value
      if (context) muffleFilter.frequency.setTargetAtTime(value ? 550 : 20000, context.currentTime, 0.08)
    },
    setMuted(value: boolean) {
      muted = value
      if (context) master.gain.setTargetAtTime(value ? 0 : 0.55, context.currentTime, 0.025)
    },
    step() {
      if (!context) return
      const at = context.currentTime
      layer('noise', at, 0.08, 2100, 720, 0.065)
      layer('tone', at, 0.085, 128, 55, 0.075)
    },
    fishing(event: FishingSound) {
      if (event === 'cast') unlock()
      if (!context || muted) return
      const at = context.currentTime
      switch (event) {
        case 'cast':
          layer('tone', at, 0.15, 720, 320, 0.065)
          layer('noise', at + 0.11, 0.11, 1900, 560, 0.075)
          break
        case 'bite':
          layer('noise', at, 0.15, 1400, 480, 0.11)
          layer('tone', at + 0.04, 0.19, 210, 490, 0.085)
          break
        case 'thrash':
          layer('noise', at, 0.23, 2400, 490, 0.15)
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
          layer('tone', at + 0.32, 0.24, 1046, 1568, 0.055)
          layer('tone', at, 0.26, 350, 880, 0.07)
          layer('noise', at + 0.19, 0.16, 1900, 700, 0.09)
          break
        case 'reel':
          for (let i = 0; i < 3; i++) layer('tone', at + i * 0.052, 0.045, 1250, 630, 0.07, 0.004)
          break
        case 'strain':
          layer('tone', at, 0.27, 245, 870, 0.09, 0.04)
          break
        case 'splash':
          layer('tone', at, 0.38, 830, 160, 0.09)
          layer('noise', at + 0.38, 0.32, 2800, 420, 0.2)
          layer('tone', at + 0.5, 0.18, 340, 105, 0.1)
          break
        case 'catch':
          layer('tone', at, 0.12, 525, 735, 0.08)
          layer('tone', at + 0.1, 0.16, 785, 1045, 0.075)
          break
        case 'miss':
          layer('noise', at, 0.12, 1200, 350, 0.065)
          break
      }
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
    dispose() {
      if (context) void context.close().catch(() => {})
    },
  }
}
