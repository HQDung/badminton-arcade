export function makeCourtAudio() {
  let context: AudioContext | undefined
  let master: GainNode
  let room: ConvolverNode
  let noise: AudioBuffer
  let muted = false

  function unlock() {
    if (muted || typeof AudioContext === 'undefined') return
    try {
      if (!context) {
        context = new AudioContext()
        master = context.createGain()
        master.gain.value = 0.55
        master.connect(context.destination)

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
    setMuted(value: boolean) {
      muted = value
      if (context) master.gain.setTargetAtTime(value ? 0 : 0.55, context.currentTime, 0.025)
    },
    step(landing = false) {
      if (!context) return
      const at = context.currentTime
      layer('noise', at, landing ? 0.12 : 0.08, 2100, 720, landing ? 0.14 : 0.065)
      layer('tone', at, 0.085, 128, 55, landing ? 0.15 : 0.075)
    },
    swing(strength: number, perfect: boolean, streak: number, highlighted: boolean, cheerOnSwing = true) {
      if (!context) return
      const at = context.currentTime
      layer('noise', at, 0.13, 550, 1250, 0.07)
      if (strength > 0) {
        layer('noise', at, 0.09, 4100, 1700, (0.14 + 0.15 * strength) * (perfect ? 1.2 : 1), 0.003)
        if (highlighted) layer('noise', at, 0.043, 6300, 2900, 0.13, 0.001)
        layer('tone', at, 0.11, perfect ? 260 : 390, 112, 0.16 * strength, 0.004)
      }
      if (cheerOnSwing && (perfect || (streak >= 2 && streak % 2 === 0))) {
        crowd(at + (highlighted ? 0.19 : 0.09), perfect ? 0.18 : 0.11)
      }
    },
    targetImpact(kind: 'graze' | 'broken', gold: boolean) {
      if (!context) return
      const at = context.currentTime
      if (kind === 'graze') {
        layer('noise', at, 0.09, 3200, 1150, 0.13, 0.003)
        layer('tone', at + 0.01, 0.14, 1240, 710, 0.095, 0.004)
        return
      }
      layer('noise', at, 0.17, 4900, 1230, 0.245, 0.002)
      layer('tone', at, 0.13, 480, 135, 0.13, 0.004)
      layer('noise', at + 0.025, 0.16, 2500, 970, 0.12, 0.003)
      if (gold) {
        layer('tone', at + 0.055, 0.23, 880, 720, 0.09)
        crowd(at + 0.13, 0.23)
      }
    },
    dispose() {
      if (context) void context.close().catch(() => {})
    },
  }
}
