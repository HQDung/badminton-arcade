// The music of the tent: a little tune for every night and a voice that is its own, all made of tones, no files.

/** One sound to hand to the engine: `at` seconds from now or from the start of the tune. */
export type Note = { clip: 'tone' | 'noise'; at: number; from: number; to: number; long: number; loud: number; attack: number }
/** `lead` goes by half beats and `bass` by beats, in half steps above `root`; a dot is a rest. `drum`: x low, - high. */
export type Tune = { bpm: number; root: number; lead: string; bass: string; drum: string }

export const tunes: readonly Tune[] = [
  // The clowns come in: a bright march.
  { bpm: 112, root: 262, lead: '0 4 7 4 12 . 7 . 5 9 12 9 7 . . . 0 4 7 4 12 . 14 12 11 9 7 5 4 . 0 .', bass: '0 7 0 7 5 9 0 7 0 7 0 7 7 2 0 7', drum: 'x-x-' },
  // High on the rope: a slow waltz.
  { bpm: 92, root: 294, lead: '7 . 12 . 11 . 9 . 7 . . . 4 . 7 . 5 . 9 . 7 . 5 . 4 . . . . .', bass: '0 4 4 7 11 11 5 9 9 0 4 4 7 11 11', drum: 'x--' },
  // The flyers: wide and swinging.
  { bpm: 126, root: 220, lead: '0 . 7 . 12 14 15 . 14 . 12 . 7 . . . 3 . 10 . 15 14 12 . 10 . 7 . 0 . . .', bass: '0 7 0 7 8 3 7 2 3 10 3 10 8 7 0 0', drum: 'x--' },
  // Magic: tiptoe in a minor key.
  { bpm: 96, root: 247, lead: '0 . 3 . 7 . 8 7 . . 3 . 2 . . . 0 . 3 . 7 . 12 11 . . 8 . 7 . . .', bass: '0 . 7 . 8 . 7 . 0 . 3 . 5 . 7 .', drum: '.-.-' },
  // The jungle: monkeys and an elephant, bouncing.
  { bpm: 118, root: 196, lead: '12 . 9 12 . 14 16 . 14 12 9 . 7 . . . 9 . 7 9 . 12 14 . 12 9 7 9 0 . . .', bass: '0 0 7 0 5 5 7 7 2 2 9 2 7 7 0 0', drum: 'x-xx' },
  // Snow and cannon: little bells.
  { bpm: 104, root: 349, lead: '12 . 7 . 9 . 4 . 5 7 9 . 7 . . . 12 . 14 . 16 . 12 . 11 9 7 . 12 . . .', bass: '0 7 9 4 5 0 7 7 0 9 4 0 5 7 0 0', drum: '.-' },
  // The great beasts: heavy and proud.
  { bpm: 88, root: 175, lead: '0 . . 3 5 . 6 7 . . 3 . 0 . . . 7 . . 10 12 . 10 7 6 5 3 . 0 . . .', bass: '0 0 5 5 0 0 0 7 7 10 0 7 5 3 0 0', drum: 'x.x-' },
  // Doves and looking glass: soft and odd.
  { bpm: 84, root: 330, lead: '0 . 4 . 8 . 11 . 8 . 4 . 2 . . . 0 . 4 . 9 . 11 . 9 . 6 . 4 . . .', bass: '0 . 8 . 4 . 2 . 0 . 9 . 6 . 4 .', drum: '' },
  // The fair: round and round.
  { bpm: 132, root: 294, lead: '0 2 4 5 7 7 7 . 9 7 5 4 2 . . . 2 4 5 7 9 9 9 . 7 5 4 2 0 . . .', bass: '0 4 7 4 5 9 7 2 7 2 7 2 5 7 0 0', drum: 'x-' },
  // The panda's night: five notes from far away.
  { bpm: 100, root: 262, lead: '0 . 2 4 7 . 9 . 12 . 9 7 4 . . . 9 . 7 4 2 . 4 . 7 . 4 2 0 . . .', bass: '0 7 0 7 9 4 0 7 2 9 7 2 4 7 0 0', drum: 'x..-' },
  // The grand show: everything at once.
  { bpm: 138, root: 262, lead: '0 . 0 4 7 . 12 . 11 12 14 . 12 . 7 . 5 . 9 12 17 . 16 14 12 11 12 14 12 . . .', bass: '0 7 4 7 7 2 0 7 5 9 5 9 7 7 0 0', drum: 'x-x-' },
]

const step = (root: number, half: number) => root * 2 ** (half / 12)
const read = (line: string) => line.split(' ').map((s) => s === '.' ? null : Number(s))
type Track = { line: (number | null)[]; every: number; sound: (value: number, at: number, tune: Tune) => Note }
const tracks = (tune: Tune): Track[] => [
  { line: read(tune.lead), every: 0.5, sound: (v, at) => { const f = step(tune.root, v); return { clip: 'tone', at, from: f, to: f, long: 45 / tune.bpm, loud: 0.05, attack: 0.012 } } },
  { line: read(tune.bass), every: 1, sound: (v, at) => { const f = step(tune.root / 2, v); return { clip: 'tone', at, from: f, to: f, long: 42 / tune.bpm, loud: 0.06, attack: 0.02 } } },
  { line: [...tune.drum].map((c) => c === 'x' ? 1 : c === '-' ? 0 : null), every: 1, sound: (v, at) => v ? { clip: 'noise', at, from: 160, to: 70, long: 0.12, loud: 0.07, attack: 0.004 } : { clip: 'noise', at, from: 3200, to: 2400, long: 0.04, loud: 0.02, attack: 0.002 } },
]

/** The notes that begin from `from` up to `to`, in seconds since the tune started; it goes round and round. */
export function notes(tune: Tune, from: number, to: number): Note[] {
  const out: Note[] = []
  for (const track of tracks(tune)) {
    if (!track.line.length) continue
    const gap = track.every * 60 / tune.bpm
    for (let i = Math.max(0, Math.ceil(from / gap - 1e-9)); i * gap < to - 1e-9; i++) {
      const value = track.line[i % track.line.length]
      if (value !== null) out.push(track.sound(value, i * gap, tune))
    }
  }
  return out
}

const tone = (at: number, from: number, to: number, long: number, loud: number, attack = 0.01): Note => ({ clip: 'tone', at, from, to, long, loud, attack })
const noise = (at: number, from: number, to: number, long: number, loud: number, attack = 0.01): Note => ({ clip: 'noise', at, from, to, long, loud, attack })

/** The voice of each night, heard as one of its acts begins. */
export const voices: readonly (readonly Note[])[] = [
  // A clown's horn, twice.
  [tone(0, 330, 300, 0.16, 0.16), tone(0.2, 440, 392, 0.3, 0.16)],
  // A slide whistle up and down.
  [tone(0, 500, 1400, 0.45, 0.12, 0.04), tone(0.45, 1400, 700, 0.4, 0.1, 0.03)],
  // A brass call.
  [tone(0, 392, 392, 0.14, 0.14), tone(0.15, 523, 523, 0.14, 0.14), tone(0.3, 659, 659, 0.5, 0.16, 0.02)],
  // A shower of magic.
  [0, 1, 2, 3, 4, 5].map((i) => tone(i * 0.07, 900 * 2 ** (i / 6), 910 * 2 ** (i / 6), 0.3, 0.07, 0.004)),
  // An elephant, then a monkey.
  [tone(0, 250, 560, 0.5, 0.13, 0.08), tone(0, 256, 572, 0.5, 0.09, 0.08), tone(0.6, 600, 900, 0.1, 0.11), tone(0.75, 640, 980, 0.1, 0.11), tone(0.9, 700, 500, 0.18, 0.11)],
  // Boom, and two penguins.
  [noise(0, 260, 70, 0.5, 0.3, 0.003), tone(0.55, 620, 480, 0.12, 0.13), tone(0.72, 560, 420, 0.16, 0.13)],
  // A seal barks, a lion answers.
  [tone(0, 330, 240, 0.14, 0.14), tone(0.18, 300, 210, 0.18, 0.14), noise(0.45, 420, 130, 0.8, 0.3, 0.1), tone(0.45, 140, 70, 0.8, 0.18, 0.08)],
  // A dove coos three times.
  [0, 0.28, 0.56].map((at) => tone(at, 520, 390, 0.22, 0.11, 0.06)),
  // Bubbles going pop.
  [0, 0.12, 0.2, 0.34].map((at, i) => tone(at, 500 + i * 180, 1500 + i * 200, 0.07, 0.11, 0.004)),
  // A gong, and a panda squeaks.
  [tone(0, 147, 145, 1.3, 0.2, 0.004), tone(0, 221, 219, 1, 0.08, 0.004), noise(0, 900, 500, 0.6, 0.06), tone(0.7, 800, 1100, 0.12, 0.1), tone(0.85, 1000, 700, 0.16, 0.1)],
  // The whole band.
  [tone(0, 523, 523, 0.12, 0.13), tone(0.14, 523, 523, 0.12, 0.13), tone(0.28, 784, 784, 0.6, 0.15, 0.02), tone(0.28, 988, 988, 0.6, 0.07, 0.02), noise(0.28, 2600, 1200, 0.7, 0.1, 0.004)],
]
