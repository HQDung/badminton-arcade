const masterVolume = 1.15

export interface AudioCore {
  unlock(): void
  setMuted(value: boolean): void
  setMuffled(value: boolean): void
  isMuted(): boolean
  isMuffled(): boolean
  getContext(): AudioContext | undefined
  getMaster(): GainNode
  rampMuffleFilter(targetHz: number, durationSeconds: number): void
  layer(
    clip: 'noise' | 'tone',
    start: number,
    duration: number,
    frequency: number,
    endFrequency: number,
    volume: number,
    attack?: number,
  ): void
  crowd(at: number, level: number): void
  cheer(at: number, count: number): void
  dispose(): void
}

export function createAudioCore(): AudioCore {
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

  function unlock() {
    if (muted || typeof AudioContext === 'undefined') return
    useMediaVolume()
    try {
      if (!context) {
        context = new AudioContext()
        master = context.createGain()
        master.gain.value = masterVolume
        // Everything reaches the speakers through this lowpass so the
        // race and fishing water pull can muffle the world.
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

  function layer(
    clip: 'noise' | 'tone',
    start: number,
    duration: number,
    frequency: number,
    endFrequency: number,
    volume: number,
    attack = 0.006,
  ) {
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
    isMuted: () => muted,
    isMuffled: () => muffled,
    getContext: () => context,
    getMaster: () => master,
    rampMuffleFilter(targetHz: number, durationSeconds: number) {
      if (!context || !muffleFilter) return
      const frequency = muffleFilter.frequency
      frequency.cancelScheduledValues(context.currentTime)
      frequency.setValueAtTime(frequency.value, context.currentTime)
      frequency.linearRampToValueAtTime(targetHz, context.currentTime + durationSeconds)
    },
    layer,
    crowd,
    cheer,
    dispose() {
      restoreSession?.()
      if (context) void context.close().catch(() => {})
    },
  }
}
