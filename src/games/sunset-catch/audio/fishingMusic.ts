// Eight bars at 120 BPM. Render once so the loop stays in time during busy frames.
export function fishingMusic(context: AudioContext) {
  const rate = 22050
  const buffer = context.createBuffer(1, rate * 16, rate)
  const samples = buffer.getChannelData(0)
  function pluck(step: number, note: number, level: number, length: number) {
    const offset = Math.round(step * rate / 4)
    const omega = 2 * Math.PI * 440 * 2 ** ((note - 69) / 12) / rate
    const size = Math.floor(length * rate)
    for (let i = 0; i < size; i++) {
      const phase = i * omega
      const decay = (1 - i / size) ** 3
      samples[(offset + i) % samples.length] += level * Math.min(1, i / 120) * decay *
        (Math.sin(phase) + 0.35 * Math.sin(phase * 2) + 0.18 * decay * Math.sin(phase * 3))
    }
  }
  const chords = [[48, 64, 67], [43, 62, 71], [45, 60, 64], [41, 60, 69]]
  const melody = [
    [76, 79, 81, 79], [74, 0, 71, 74], [72, 76, 79, 76], [69, 0, 72, 74],
    [76, 79, 84, 83], [79, 0, 74, 71], [72, 76, 81, 79], [77, 76, 74, 0],
  ]
  for (const [bar, notes] of melody.entries()) {
    const start = bar * 8
    const [root, third, fifth] = chords[bar % chords.length]
    pluck(start, root, 0.055, 0.9)
    pluck(start + 4, root + 7, 0.042, 0.8)
    for (const offbeat of [1, 5]) {
      pluck(start + offbeat, third, 0.022, 0.36)
      pluck(start + offbeat, fifth, 0.022, 0.36)
    }
    for (const [i, note] of notes.entries()) {
      if (note) pluck(start + [0, 3, 4, 6][i], note, 0.036, 0.72)
    }
  }
  return buffer
}
