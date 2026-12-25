// Draws the pictures of the fishing pier: the shore, the angler in each pose, the corgi, the
// fish for when no 3D is there, and the crab. Run: node scripts/soft/shore-art.mjs
// Everything is curves in two tones, lit from the right where the sun is. No outlines, no steps.
// The palm (264, 93), the reel (264, 99) and the boards (y 120) are where the game expects them.
import { writeFileSync, mkdirSync } from 'node:fs'
const out = new URL('../../src/assets/fishing/flat/', import.meta.url)
mkdirSync(out, { recursive: true })
const p = (fill, d, more = '') => `<path fill="${fill}" d="${d}"${more}/>`
const line = (stroke, width, d, more = '') => `<path fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" d="${d}"${more}/>`
const oval = (fill, x, y, rx, ry = rx, more = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"${more}/>`
const bar = (fill, x, y, w, h, r = Math.min(w, h) / 2) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`
const group = (inside, more) => `<g ${more}>${inside}</g>`
const clip = (id, shape, inside) => `<clipPath id="${id}">${shape}</clipPath><g clip-path="url(#${id})">${inside}</g>`
const save = (name, w, h, box, body) => writeFileSync(new URL(name, out), `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${box}">${body}</svg>\n`)

const ink = '#30243f', teal = '#40d1b1', tealDark = '#167078', skin = '#ffbd86', skinLit = '#ffdf98', skinDark = '#e89c68'
const hair = '#63364b', straw = '#ffe288', strawDark = '#e9a94b', orange = '#ff9261', cream = '#fff4c9'

// --- The angler ---------------------------------------------------------------------------
const leg = (x) => p('#463653', `M${x} 104 h12 l-.6 12 q-5.4 1.6 -10.8 0z`) + p('#5a4869', `M${x + 7} 104 h5 l-.6 12 q-2.2 .8 -4 .9z`)
  + p(cream, `M${x - .4} 120 q-.6 -5.4 4.6 -5.6 q4.2 0 5.4 2.2 q4.4 .4 4.6 3.4z`) + p('#d9b98c', `M${x - .4} 120 q-.1 -1 .1 -1.8 h13.8 q.7 .8 .7 1.8z`)
const legs = leg(223) + leg(238.5)
const torso = 'M226 87.5 Q237 84.5 248 87.5 Q252.6 90 252.8 97 L252.4 106.5 Q238 110 222.6 106.5 L222.2 97 Q222.4 90 226 87.5Z'
const body = (id) => clip(`torso-${id}`, `<path d="${torso}"/>`, p(tealDark, torso) + p(teal, 'M233 84 H256 V110 H231 Q236 97 233 84Z') + p('#8bf3cb', 'M247 84 H256 V104 Q250 100 247 84Z')
  + p(orange, 'M218 103.6 Q238 107.4 256 103.6 V112 H218Z') + p('#ffb27f', 'M240 105.4 Q249 105 256 103.6 V106 Q248 107.6 240 107.6Z'))
  // A small bag on the back, on its strap.
  + line('#b96739', 1.6, 'M229 87 Q236 95 246 104') + p('#c98a4b', 'M218.6 94 q0 -2.6 2.8 -2.6 h4.6 q2.6 0 2.6 2.6 v6.6 q0 2.6 -2.6 2.6 h-4.6 q-2.8 0 -2.8 -2.6z') + p(straw, 'M218.6 94 q0 -2.6 2.8 -2.6 h4.6 q2.6 0 2.6 2.6 v1.8 q-5 2.4 -10 0z')
const head = p(hair, 'M218 73 Q217 61 234 60.5 Q249 60 250 71 L246 84 Q240 91.6 229 90 Q218 88 218 73Z')
  + p(skin, 'M231 68 Q241 63.6 251 67.6 Q254.6 71 254.4 77.6 Q254 90 242.6 90.2 Q231.4 90 230.8 78Z')
  + p('#ffda9d', 'M243 67 Q249 66 251 67.6 Q254.6 71 254.4 77.6 Q254 87 246.6 89.4 Q249.6 78 243 67Z')
  // Nose, ear, and the lock of hair before it.
  + oval(skin, 254.2, 79.8, 2, 1.6) + oval('#ffda9d', 254.2, 79.2, 1.7, 1.3) + oval(skin, 231.6, 79, 3.1, 3.9) + oval(skinDark, 232, 79.2, 1.5, 2.2)
  + p(hair, 'M229 67 Q237 64 240 66.6 Q238.6 73 233.6 76 Q229.6 74.6 229 67Z') + oval('#f57968', 241.4, 83.4, 2.9, 1.7, ' opacity=".75"')
const hat = p(strawDark, 'M221.4 66 Q221.6 53.4 236.6 52.6 Q251.8 53 252.4 66Z') + p(straw, 'M238 52.6 Q251.8 53 252.4 66 H243 Q244.6 57.6 238 52.6Z')
  + p(orange, 'M206.6 67.6 Q236 61.6 267 67.2 Q264 72.6 236.6 72.8 Q209.6 72.6 206.6 67.6Z') + p(straw, 'M206.4 67 Q222 62.4 236.6 62.6 Q252 62.4 267.2 66.8 Q252 70.4 236.6 70.4 Q221 70.4 206.4 67Z')
  + p('#fff3bd', 'M238 62.6 Q252 62.4 267.2 66.8 Q257 69.3 247 70 Q250 65.6 238 62.6Z')
  + p(tealDark, 'M221 66.4 Q236.8 69.8 252.6 66.4 L252 60.6 Q236.8 63.8 221.6 60.6Z') + p(teal, 'M241.4 67.9 Q247.6 67.5 252.6 66.4 L252 60.6 Q247 61.7 241.6 62.1Z')

// Faces. The eye is one dark oval with a glint, as on everyone else in the game.
const eye = (rx = 1.7, ry = 2.5) => oval(ink, 248.4, 77.2, rx, ry) + oval('#fff8cd', 249, 76.2, .7, .8)
const brow = (d = 'M245 72.6 Q248 71.2 251 72.6') => line(hair, 1.3, d)
const teeth = p(ink, 'M243.6 83 Q248 81.6 252.6 83 Q253 87 248 87.2 Q243.4 87 243.6 83Z') + p('#ffffff', 'M244.8 83.7 Q248 82.7 251.4 83.7 L251.2 85.6 Q248 86.2 245 85.6Z')
const sweat = p('#91f6e6', 'M260 73.4 Q263 77.4 260.2 79 Q257.2 78.4 260 73.4Z')
const faces = {
  calm: eye() + brow() + line(ink, 1.2, 'M247.6 85.6 Q250 86.6 252 85.2'),
  blink: line(ink, 1.4, 'M246.4 77.6 Q248.4 79 250.4 77.6') + brow() + line(ink, 1.2, 'M247.6 85.6 Q250 86.6 252 85.2'),
  bite: eye(2.2, 3) + brow('M245 70.8 Q248 69 251.4 70.8') + oval(ink, 250, 85.6, 1.7, 2.1),
  heavy: eye(1.8, 1.7) + line(hair, 1.6, 'M244 71.8 L249 74.2 M253 72.2 L251.4 74') + sweat + teeth,
  pull: line(ink, 1.5, 'M246.2 76.6 Q248.6 75.4 251 76.8') + oval(ink, 248.6, 77.6, 1.2, 1.3) + line(hair, 1.4, 'M244.6 73 L250.4 74.2') + sweat + teeth,
  sad: eye(1.6, 2.1) + line(hair, 1.3, 'M245 73.6 Q247.6 71.6 250.8 71.6') + line(ink, 1.3, 'M246.6 86.4 Q249 83.6 251.8 85.8'),
  squint: line(ink, 1.5, 'M246 77 H250.6') + brow() + line(ink, 1.3, 'M247.8 85.6 L252.2 85.4'),
  happy: line(ink, 1.6, 'M245.6 78.2 Q248.4 74 251 78.2') + brow('M245 71.6 Q248 70 251 71.6') + p(ink, 'M245.4 82.6 Q249 84 252.4 82.4 Q252 87.4 248.8 87.4 Q245.8 87.2 245.4 82.6Z') + p(orange, 'M246.8 85.8 Q249 84.8 251.2 85.6 Q250.4 87.4 248.8 87.4 Q247.4 87.4 246.8 85.8Z'),
}
// An arm is a tapered sleeve and a bare forearm; the hand closes round the grip.
const hand = (x, y, lit = skinLit) => oval(skin, x, y, 3.9, 3.5) + oval(lit, x + .7, y - .9, 2.7, 2.1) + line(skinDark, .8, `M${x - 1.2} ${y + 1.4} q1.6 1 3.2 .2`)
const arm = (d, sleeve, far = false) => line(far ? skinDark : skin, 6.2, d) + (far ? '' : line(skinLit, 2, d, ' transform="translate(0 -1.5)"')) + line(far ? '#115a62' : tealDark, 8.2, sleeve) + (far ? '' : line(teal, 4.4, sleeve, ' transform="translate(.4 -1.5)"'))
const lifted = group(line(skin, 5.4, 'M221 93 Q213 90 207.4 82.6') + line(skinLit, 1.8, 'M219 91 Q213 88 208.4 82') + line(tealDark, 7.6, 'M225 93.4 Q221.4 93.2 218 91.4') + oval(skin, 206.8, 82.2, 3.7, 3.1) + oval(skinLit, 206.4, 81.2, 2.7, 1.7), 'id="arm-lift"')
const heldFish = group(p('#3ba893', 'M194 74 Q187 68.6 188.4 78 Q188 84 194.6 78.6Z') + p('#82e5cf', 'M192.4 76.4 Q199 69 209.6 71 Q216 73 216.8 76.4 Q214 81.6 206.4 82 Q197.6 82 192.4 76.4Z') + p('#d6fff0', 'M195 78 Q205 80.6 216 77.6 Q213.4 81.6 206.4 82 Q199 82 195 78Z') + oval(ink, 211.4, 75.6, 1.3, 1.5), 'id="held-fish"')

const poses = {
  1: { face: 'calm', arm: ['M224 92.4 Q240 92.4 264 93', 'M225 92 Q231 91.6 238 92.4'] },
  2: { face: 'heavy', knees: .85, lean: 'translate(-4 2) rotate(-14 238 110)', far: ['M228 92 L257 92.4', 'M228 91.6 L237 92'], arm: ['M224 92.4 Q242 92 264 93', 'M225 92.2 L238 92.2'] },
  3: { face: 'pull', knees: .9, lean: 'rotate(-12 238 109)', far: ['M226 90 Q240 91 256 92.4', 'M226 90 L236 91'], arm: ['M223 90.6 Q240 92 264 93', 'M224 91 L237 91.8'] },
  4: { face: 'sad', arm: ['M224 92 Q240 97 249 98.4 Q257 97 264 93', 'M225 92.4 Q231 93.6 237 95.8'] },
  5: { face: 'squint', lean: 'matrix(1 0 -0.14 1 12.74 0)', arm: ['M224 92.4 Q240 92.4 264 93', 'M225 92 Q231 91.6 238 92.4'] },
  6: { face: 'happy', lift: true, front: true },
}
const figure = (id, { face, knees = 1, lean = '', lift = false, fish = false }) =>
  group(legs, knees === 1 ? '' : `transform="translate(237 120) scale(1 ${knees}) translate(-237 -120)"`)
  + group(body(id) + (lift ? lifted : '') + head + group(faces[face], `id="face-${face}"`) + hat + (fish ? heldFish : ''), lean ? `transform="${lean}"` : '')
const reel = bar('#8a5a3c', 262.6, 94, 2.8, 4) + oval('#ffb346', 264, 99, 4.6) + oval('#1d535d', 264, 99, 3.3) + line(cream, 1.2, 'M264 99 L266.4 96.8') + oval(cream, 266.6, 96.6, 1.2)
const front = line(skin, 6.2, 'M246 98.6 Q254 98 264 93.4') + line(skinLit, 2, 'M247 97 Q254 96.4 263 92') + line(tealDark, 8.4, 'M242 97 Q245.6 98.8 248.6 98.6') + line(teal, 4.6, 'M242.4 95.6 Q245.6 97.2 248.8 97') + hand(264, 93.4)
const angler = (name, inside) => save(`angler-${name}.svg`, 1280, 272, '0 0 640 136', inside)
for (const [id, pose] of Object.entries(poses)) {
  angler(`${id}-0`, figure(id, { ...pose, fish: id === '6' }))
  angler(`${id}-1`, pose.front ? front : (pose.far ? arm(...pose.far, true) + hand(257, 92.4, skin) : '') + arm(...pose.arm) + hand(264, 93))
  angler(`${id}-2`, reel)
}
angler('blink', figure(1, { ...poses[1], face: 'blink' }))
angler('bite', figure(1, { ...poses[1], face: 'bite' }))
angler('catch-empty', figure(6, poses[6]))

// --- The shore ----------------------------------------------------------------------------
const cloud = (x, y, s) => group(p('#fba69a', 'M4 22 Q-2 12 11 11 Q15 1 29 4 Q40 -6 54 4 Q68 0 73 10 Q90 9 92 18 Q92 23 84 22.6 Q44 25 4 22Z') + p('#ffd39f', 'M4 22 Q2 17.6 10 17 Q28 21 48 17.4 Q68 21.6 90 15.6 Q94 22 84 22.6 Q44 25 4 22Z') + p('#ffc4a8', 'M30 5 Q42 -4 54 4.6 Q44 3.6 38 9 Q34 5 30 5Z'), `transform="translate(${x} ${y}) scale(${s})"`)
// A limestone hill rising from the water: round top, steep sides, the right side in the sun.
const karst = (x, y, w, h, dark, lit) => p(dark, `M${x} ${y} C${x + w * .08} ${y - h * .5} ${x + w * .16} ${y - h * .92} ${x + w * .42} ${y - h} C${x + w * .72} ${y - h * 1.02} ${x + w * .86} ${y - h * .55} ${x + w} ${y}Z`)
  + p(lit, `M${x + w * .46} ${y - h} C${x + w * .72} ${y - h * 1.02} ${x + w * .86} ${y - h * .55} ${x + w} ${y} H${x + w * .74} C${x + w * .76} ${y - h * .4} ${x + w * .66} ${y - h * .8} ${x + w * .46} ${y - h}Z`)
const tree = (x, y, s) => group(line('#4a353e', 3.4, 'M0 0 Q-1 -8 1 -16') + line('#4a353e', 2, 'M.4 -10 L6 -16') + oval('#3f5c40', -7, -18, 9, 7) + oval('#496744', 6, -19, 10, 7.6) + oval('#496744', 0, -25, 10, 7.4) + oval('#6f8a4b', 8, -21.4, 7, 4.6) + oval('#6f8a4b', 3, -27.4, 6.6, 4) + oval('#c2bc62', 10, -23.4, 3.6, 1.9) + oval('#c2bc62', 5, -29.2, 3.6, 1.8), `transform="translate(${x} ${y}) scale(${s})"`)
const reed = (x, h, bend) => line('#334d42', 2.6, `M${x} 136 Q${x - 1} ${136 - h * .6} ${x + bend} ${136 - h}`) + line('#5c7c4e', 1, `M${x + .7} 132 Q${x} ${136 - h * .6} ${x + bend + .5} ${138 - h}`) + oval('#7a4a3c', x + bend, 134 - h, 1.7, 4.4)
const shimmer = [[462, 106, 58], [474, 111.4, 66], [454, 117, 54], [478, 122.6, 46], [450, 128.6, 62], [468, 133.4, 50]].map(([x, y, w]) => p('#ffe695', `M${x} ${y} q${w * .25} -1.9 ${w * .5} -.4 t${w * .5} .4 q${-w * .25} 2.1 ${-w * .5} 1 t${-w * .5} -1z`)).join('')
const waves = [[290, 111, 120], [330, 118, 96], [286, 126, 150], [560, 121, 74], [522, 130, 108], [398, 131, 60]].map(([x, y, w]) => p('#925678', `M${x} ${y} q${w * .25} -2.6 ${w * .5} -.4 t${w * .5} .4 q${-w * .2} 2.8 ${-w * .5} 1.6 t${-w * .5} -1.6z`, ' opacity=".75"')).join('')
const boat = p('#e8604f', 'M533 107 Q577 111.6 622 104 Q616 114.6 604 115 H548 Q538 114 533 107Z') + p('#382a51', 'M530 103 Q577 108.6 626 100 Q623 106.6 620 108.6 Q577 112.6 537 109.4 Q532 107 530 103Z')
  + p('#4b3866', 'M552 104.6 V96.6 Q552 94 555 94 H598 Q601 94 601 96.6 V103.4 Q577 106.4 552 104.6Z') + p('#5f4a80', 'M563 94 V89.6 Q563 87.6 565 87.6 H588 Q590 87.6 590 89.6 V94Z') + p('#fff0cb', 'M560 86.6 Q577 84.6 593 86.6 L592 89 H561Z')
  + [559, 569, 579, 589].map((x) => oval('#ffca69', x + 1.4, 99.4, 2.7)).join('') + line('#382a51', 1.6, 'M576 87 V68') + p('#ed5958', 'M577 68.6 Q585 66 592.6 69.6 Q588 73.4 593 77 Q585 74.4 577 77.4Z')
const board = Array.from({ length: 9 }, (_, i) => { const x = i * 33.2 - 4; return bar('#c66a49', x, 121.6, 32, 13, 2.4) + bar('#ffb364', x + .6, 121.4, 30.8, 5, 2.4) + line('#a4553f', .8, `M${x + 5} 130.4 Q${x + 14} 129 ${x + 26} 130.6`) + oval('#80434a', x + 3.4, 128.6, .9) + oval('#80434a', x + 28.6, 128.6, .9) }).join('')
const post = (x) => bar('#a65b46', x, 91, 13, 34, 3) + p('#d98a5b', `M${x + 7} 91 h3 q3 0 3 3 v31 h-6z`) + p('#6a3a40', `M${x} 94 q0 -3 3 -3 v34 h-3z`) + oval('#ffd485', x + 6.5, 92, 6.5, 2.4) + bar('#e8b06f', x - .8, 98.6, 14.6, 2.6) + bar('#c98a4b', x - .8, 101.6, 14.6, 2.4)
const rope = line('#4e3347', 3.4, 'M121 101 Q160 112 195 101') + line('#8a5a55', 1.1, 'M121 100.2 Q160 111 195 100.2')
const lantern = line('#4c293e', 1.4, 'M119 48 V54') + bar('#4c293e', 113.6, 53.4, 11, 3, 1.4) + oval('#ff6c49', 119.2, 64, 10.4, 8.6) + oval('#ff9a55', 121, 64, 7.4, 8) + oval('#ffca59', 122, 63.6, 4.4, 6.8) + oval('#fff8b3', 123, 62.6, 2, 4.2) + bar('#4c293e', 114.4, 71.4, 9.6, 2.8, 1.3) + line('#ffca59', 1.2, 'M119 74 V80')
const hut = p('#635469', 'M0 48 H89 V120 H0Z') + p('#7a6a80', 'M78 48 H91 V120 H80Z') + Array.from({ length: 6 }, (_, i) => line('#574a5f', 1, `M0 ${58 + i * 11} H78`)).join('')
  + bar('#3f3a50', 8, 62, 66, 38, 5) + bar('#596878', 11, 65, 60, 32, 3.4) + p('#7690a0', 'M46 65 H67.6 Q71 65 71 68.4 V93.6 Q71 97 67.6 97 H30Z') + line('#3f3a50', 2.4, 'M41 64 V98 M10 81 H72') + bar('#8a6a62', 5, 98.6, 72, 5, 2.4) + bar('#b08674', 5, 98.4, 72, 2.2, 1.1)
  // The roof hangs over in rows of round tiles.
  + p('#18364c', 'M0 14 Q58 14 84 28 Q104 40 122 47 Q121 52 114 51.4 H0Z') + p('#22757a', 'M0 13 Q58 13 84 26 Q103 37.6 121 45.4 H0Z')
  + clip('roof', '<path d="M0 13 Q58 13 84 26 Q103 37.6 121 45.4 H0Z"/>', [[0, 24, 84, 4.6], [0, 32, 97, 4.6], [0, 40, 111, 4.6]].map(([x, y, to]) => Array.from({ length: Math.floor((to - x) / 9) }, (_, i) => p(i % 2 ? '#2b878a' : '#1f6c72', `M${x + i * 9} ${y - 4} h9 v3 a4.5 4.4 0 0 1 -9 0z`)).join('')).join(''))
  + p('#63b7a1', 'M0 12 Q58 12 84 25 Q103 36.6 121.6 44.6 Q121.6 46.6 119 46 Q101 38.6 82.6 28 Q56 16.6 0 16.6Z') + bar('#ffaf66', -6, 45.6, 127, 5, 2.4) + bar('#ffd09a', -6, 45.6, 127, 1.8, .9)

const crane = (() => {
  const wheel = (x) => oval('#b1a19d', x, 114.6, 3) + oval('#8b7d7c', x, 114.6, 1.4)
  return bar('#4b3f55', 197, 110, 82, 9.4, 4.7) + bar('#63546a', 199, 111.4, 78, 6.4, 3.2) + [206, 222, 238, 254, 270].map(wheel).join('')
    + p('#db6c2c', 'M196 98 Q196 94 200 93.6 H270 Q281 93.6 281.6 101 V106 Q281.6 109.4 278 109.4 H200 Q196 109.4 196 106Z') + p('#ffcf4d', 'M196 98 Q196 94 200 93.6 H270 Q281 93.6 281.6 101 V102 H196Z') + [248, 258, 268].map((x) => bar('#7c3d33', x, 98, 5, 9, 2)).join('')
    + p('#db6c2c', 'M202 94 V60 Q202 55 207 55 H239 Q244 55 244 60 V94Z') + p('#ffcf4d', 'M236 55 H239 Q244 55 244 60 V94 H238Z') + bar('#194762', 206, 59.6, 33, 29, 4) + p('#4099a5', 'M206 64 Q206 59.6 210 59.6 H226 L212 88.6 H210 Q206 88.6 206 84Z')
    + oval(hair, 221, 76, 8, 8) + oval(skin, 224, 77, 6.6, 6.6) + oval(ink, 227.4, 76.6, 1, 1.4) + p(teal, 'M213 88.6 Q214 83 222 83 Q230 83 231 88.6Z') + p(straw, 'M212 72 Q222 69 234 72 Q230 74 222.6 74 Q215 74 212 72Z') + p('#ffdb6a', 'M215 71.4 Q215.6 64 222.6 64 Q229.6 64 230 71.4 Q222 73 215 71.4Z')
    + bar('#db6c2c', 194, 49.4, 56, 7, 3.4) + bar('#ffcf4d', 194, 48.4, 56, 5, 2.4) + oval('#38d8af', 242, 46.6, 3.2, 2.8)
})()
const boom = line('#a94f2a', 11, 'M255 91 Q262 52 279 30 Q300 44 317 74') + line('#da6c2e', 8.6, 'M255 90 Q262 52 279 30 Q300 44 317 74') + line('#ffcd48', 4, 'M253.6 88 Q260.6 50 278.6 28 Q300 42 316.6 71') + line('#ffedaa', 1.5, 'M266 48 Q271 36 278.6 27.4 Q284 29 289 34')
  + [[260, 64], [272, 38], [291, 40], [306, 58]].map(([x, y]) => oval('#7c3d33', x, y, 2)).join('') + line('#422643', 2.2, 'M317.6 76 V90') + bar('#422643', 312.6, 88, 12, 8, 3) + bar('#ff9769', 314, 89.4, 9, 3.4, 1.7)

const row = (n, inside) => group(inside, `transform="translate(0 ${n * 136})"`)
save('shore.svg', 1280, 2448, '0 0 640 1224',
  `<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#795b8c"/><stop offset=".5" stop-color="#f78777"/><stop offset="1" stop-color="#ffdf91"/></linearGradient><clipPath id="top"><path d="M0 0H640V136H0z"/></clipPath></defs>`
  + group(p('url(#sky)', 'M0 0H640V136H0z') + cloud(66, 14, 1) + cloud(290, 26, 1.05)
    + oval('#ffd98a', 492, 40, 29.5) + oval('#fffab1', 492, 39, 27) + cloud(512, 38, .95)
    // Far hills, near hills, then the bay.
    + karst(96, 112, 74, 58, '#bb657a', '#cf7680') + karst(150, 112, 92, 40, '#bb657a', '#cf7680') + karst(300, 112, 96, 60, '#bb657a', '#cf7680') + karst(362, 112, 74, 42, '#bb657a', '#cf7680') + karst(420, 112, 70, 26, '#bb657a', '#cf7680') + karst(528, 112, 66, 40, '#bb657a', '#cf7680') + karst(572, 112, 96, 74, '#bb657a', '#cf7680')
    + karst(110, 114, 110, 44, '#704970', '#86587e') + karst(196, 114, 98, 24, '#704970', '#86587e') + karst(262, 114, 80, 22, '#704970', '#86587e') + karst(318, 114, 104, 34, '#704970', '#86587e') + karst(404, 114, 62, 14, '#704970', '#86587e') + karst(548, 114, 58, 20, '#704970', '#86587e') + karst(586, 114, 90, 38, '#704970', '#86587e')
    + p('#f68a70', 'M100 104.6 H640 V136 H100z') + p('#ffa884', 'M100 104.6 H640 V107 Q400 109 100 107z') + waves + shimmer + boat
    + p('#5e4658', 'M440 136 Q470 124 500 128 Q530 118 566 123 Q604 114 640 121 V136z', ' opacity="0"')
    + oval('#33505a', 128, 118, 24, 24) + oval('#3f6066', 158, 118, 24, 20) + oval('#4e7071', 166, 112, 15, 12) + oval('#33505a', 184, 122, 20, 14) + tree(134, 122, 1.5)
    + reed(100, 26, -2) + reed(105, 19, 2) + hut + lantern + rope + post(115) + post(188)
    + p('#673545', 'M0 124 H296 V136 H0z') + board + p('#ffca78', 'M0 119 H292 Q296 119 296 121.4 Q296 123.6 292 123.6 H0z') + p('#ffe0a4', 'M0 119 H292 Q294.6 119 295.6 120.4 H0z'), 'clip-path="url(#top)"')
  + row(4, figure('s', poses[1]) + arm(...poses[1].arm) + hand(264, 93))
  + row(5, p('#b96739', 'M220 103 Q238 107.4 255 103 V109.6 Q238 113.6 220 109.6Z') + p('#d98a5b', 'M220 103 Q238 107.4 255 103 V105 Q238 109.2 220 105Z') + bar('#ffe07d', 230.6, 100.4, 15, 13.4, 4) + line('#643043', 1.8, 'M238 103 V110.4 M233.6 107.6 Q234 111 238 111 Q242 111 242.6 107.6') + oval('#643043', 238, 103, 1.5))
  + row(6, line('#2b2342', 3.2, 'M265 89 Q272 90 272 98') + bar('#2b2342', 263.6, 95.6, 20, 17, 6) + bar('#ffb346', 265.4, 97.2, 16.4, 13.8, 5) + oval('#1d535d', 273.6, 104, 5.4) + oval('#74ffd2', 273.6, 104, 3.2) + oval('#e6fff6', 274.6, 102.9, 1.2) + oval('#fff7ba', 281, 98, 2.2))
  + row(7, crane) + row(8, boom))

// --- The corgi: sitting low on short legs, big ears up, white chest, red collar --------------
const fur = '#f0b862', furLit = '#ffd48a', furDark = '#d4954a', white = '#fff4de'
const paw = (x) => bar(furDark, x, 100, 17, 20, 7) + bar(white, x - 1, 111, 20, 11, 5.4) + line('#dcc7a4', 1.2, `M${x + 6} 117 v4 M${x + 12} 117 v4`)
save('corgi.svg', 296, 248, '0 0 148 124',
  // Tail stump, body, legs.
  oval(furDark, 15, 74, 8, 7) + oval(white, 11.4, 73, 4, 4.4) + paw(24) + paw(76)
  + p(furDark, 'M14 84 Q14 60 40 58 Q70 56 92 62 Q108 70 106 92 Q100 110 74 110 H34 Q15 108 14 84Z') + p(fur, 'M18 80 Q22 60 44 58.6 Q72 56 92 62 Q108 70 106 92 Q100 104 74 104 H40 Q20 102 18 80Z') + p(furLit, 'M30 64 Q50 56 74 58 Q90 59 96 65 Q70 62 50 66 Q36 68 26 74 Q26 68 30 64Z')
  + p(white, 'M40 104 Q60 98 84 102 Q80 111 66 111 H48 Q40 110 40 104Z') + oval(furDark, 32, 94, 13, 13) + oval(fur, 33.6, 92, 12, 12) + paw(34) + paw(90)
  // Ears, head, blaze, muzzle.
  + p(furDark, 'M66 40 Q60 12 72 3 Q84 10 90 32Z') + p('#f39aa0', 'M71 34 Q68 16 73.6 10 Q81 16 84 31Z') + p(furDark, 'M106 32 Q110 10 122 3 Q133 12 128 40Z') + p(fur, 'M112 32 Q115 13 122.6 5 Q133 12 128 40Z') + p('#f39aa0', 'M113 31 Q116 16 121.6 10.4 Q127 17 124 34Z')
  + p(white, 'M76 74 Q98 88 118 74 Q120 96 98 106 Q78 98 76 74Z')
  + p(furDark, 'M60 50 Q60 26 97 25 Q134 26 134 50 Q134 78 97 82 Q60 78 60 50Z') + p(fur, 'M64 48 Q66 26.4 97 25 Q134 26 134 50 Q133 76 104 80 Q66 76 64 48Z') + p(furLit, 'M106 26 Q134 28 134 50 Q133 70 114 78 Q128 52 106 26Z')
  + p(white, 'M93 25 Q97 24 103 25 Q104 40 108 47 Q128 50 126 64 Q122 82 98 82.6 Q74 82 71 65 Q70 51 88 47 Q92 40 93 25Z')
  + oval('#30243f', 81, 50, 4.6, 5.4) + oval('#30243f', 116, 50, 4.6, 5.4) + oval('#fff', 82.8, 48, 1.7) + oval('#fff', 117.8, 48, 1.7) + line(furDark, 2, 'M76 41 Q80 38.6 85 40 M112 40 Q117 38.6 121 41')
  + p('#30243f', 'M91 57 Q99 53.6 107 57 Q106 64 99 65.6 Q92 64 91 57Z') + oval('#7a6a8c', 101.4, 58, 2.4, 1.2) + line('#30243f', 1.7, 'M99 65 V69 Q92 74.6 86 69.6 M99 69 Q106 74.6 112 69.6') + p('#ff7899', 'M94 71.6 Q99 73.6 104.4 71.6 Q105 80.6 99.4 81 Q93.6 80.6 94 71.6Z') + line('#d95a7c', 1, 'M99.2 73.4 V77.6')
  + oval('#f39a8a', 75, 62, 4.6, 3, ' opacity=".6"') + oval('#f39a8a', 122, 62, 4.6, 3, ' opacity=".6"')
  + line('#cf4a42', 5, 'M70 80 Q97 94 125 79') + line('#ef6d5c', 1.8, 'M71 79 Q97 92.4 124 78') + oval('#ffca59', 98, 91.6, 4) + oval('#fff0b0', 99.2, 90.4, 1.5))

// --- The water: daylight above, dusk below, the pier's posts mirrored in it --------------------
save('sea.svg', 1280, 768, '0 0 640 384', `<defs><linearGradient id="water" x2="0" y2="1"><stop stop-color="#2ec6b4"/><stop offset=".35" stop-color="#137f99"/><stop offset=".8" stop-color="#19446e"/><stop offset="1" stop-color="#242751"/></linearGradient>`
  + `<linearGradient id="fade" x2="0" y2="1"><stop stop-color="#273452" stop-opacity=".55"/><stop offset="1" stop-color="#273452" stop-opacity="0"/></linearGradient></defs>` + p('url(#water)', 'M0 0H640V384H0z')
  + [35, 120, 190, 268].map((x) => { const h = 44 + x % 45; return p('url(#fade)', `M${x} 0 h15 q-2 ${h * .25} 1 ${h * .5} t-1 ${h * .5} q-7 5 -14 0 q-3 ${-h * .25} 0 ${-h * .5} t-1 ${-h * .5}z`) + line('#ffd69b', 2.6, `M${x + 12} 1 q-2 ${h * .22} .6 ${h * .42}`, ' opacity=".34"') }).join('')
  + Array.from({ length: 30 }, (_, i) => { const x = i * 79 % 640, y = 3 + i * 17 % 44, w = 14 + i % 5 * 7; return line(i % 3 ? '#d4fff3' : '#227a86', 1.5, `M${x} ${y} q${w * .25} -1.8 ${w * .5} 0 t${w * .5} 0`, ` opacity="${i % 3 ? .3 : .28}"`) }).join(''))

// --- The two giants no model stands for; scripts/model-pictures lays them beside the others ---
const giants = new URL('../model-pictures/', import.meta.url)
const giant = (name, body) => writeFileSync(new URL(`${name}.svg`, giants), `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="384" viewBox="0 0 128 96">${body}</svg>\n`)
const lookout = (x, y, r) => oval('#1b1430', x, y, r, r * 1.14) + oval('#ffffff', x + r * .3, y - r * .4, r * .38)
giant('whale', p('#35428a', 'M27 50 Q14 46 5 27 Q18 25 24 36 Q26 24 38 21 Q40 36 34 50Z') + p('#5f70cc', 'M22 48 C30 38 44 24 72 23 C102 22 122 38 122 54 C122 72 102 80 74 79 C48 78 30 66 22 48Z')
  + p('#8ea2ff', 'M24 46 C32 37 46 24 72 23 C102 22 122 38 122 54 C116 46 92 42 72 46 C52 50 36 52 24 46Z') + p('#c6e2ff', 'M44 66 C60 62 90 66 121 58 C117 74 98 80 74 79 C60 78.4 52 73 44 66Z')
  + [0, 1, 2, 3].map((i) => line('#93b4dd', 1.3, `M${62 + i * 11} ${70 + (i % 2)} q-1 4 -4 ${7 - i * .8}`)).join('') + p('#35428a', 'M58 60 Q62 76 48 85 Q40 78 46 62Z') + p('#5f70cc', 'M58 60 Q61 72 53 78 Q48 70 50 61Z')
  + lookout(97, 49, 4.4) + oval('#ff8fb0', 88, 57, 4.4, 2.6, ' opacity=".8"') + line('#35428a', 1.8, 'M104 60 Q112 62 119 56') + oval('#c3cfff', 62, 31, 10, 3, ' opacity=".8" transform="rotate(-14 62 31)"') + oval('#35428a', 76, 24, 3.6, 1.2))
giant('balloon', p('#ff6c73', 'M36 48 Q18 44 5 24 Q21 24 38 40Z M36 48 Q18 54 5 74 Q22 73 38 58Z') + p('#ff9aa0', 'M36 47 Q20 40 10 27 Q22 28 37 42Z') + [[-86, 13], [-54, 12], [-22, 10], [24, 10], [56, 12], [88, 13], [122, 12], [-120, 12], [158, 9], [-156, 9]].map(([a, l]) => { const t = a * Math.PI / 180, c = Math.cos(t), s = Math.sin(t), x = 68 + c * 36, y = 48 + s * 34; return p('#fff0a8', `M${x - s * 4.4} ${y + c * 4.4} L${x + c * l} ${y + s * l} L${x + s * 4.4} ${y - c * 4.4}Z`) }).join('')
  + clip('ball', '<ellipse cx="68" cy="48" rx="38" ry="36"/>', oval('#e0553f', 68, 48, 38, 36) + oval('#ff8a4f', 74, 42, 37, 36) + p('#ffe28c', 'M28 60 Q66 78 110 60 V96 H28Z')) + oval('#ffc08a', 64, 21, 13, 4.4, ' transform="rotate(-8 64 21)"')
  + p('#ff6c73', 'M46 52 Q32 46 28 57 Q36 67 49 60Z') + lookout(64, 45, 6) + lookout(90, 45, 6) + line('#7c1f3a', 3, 'M55 34 L69 38 M99 34 L85 38') + p('#7c1f3a', 'M70 58 Q78 53 86 58 Q86 66 78 66 Q70 66 70 58Z') + p('#ff8a96', 'M73 63 Q78 60 83 63 Q81 66 78 66 Q75 66 73 63Z') + oval('#ff8a7a', 53, 54, 4.6, 2.8) + oval('#ff8a7a', 100, 54, 4, 2.6))

// --- The crab at the net --------------------------------------------------------------------
const claw = (side) => group(line('#d63c36', 4, 'M12 22 Q17 20 16.4 12') + p('#f54b42', 'M15.6 13 Q9.6 8 13 2 Q15 1 15.4 5.6 Q17.4 1.4 19.6 2.6 Q21.6 9 15.6 13Z') + p('#ff8a63', 'M17 10.6 Q17.8 5 19.6 2.8 Q21.4 8.6 17 10.6Z'), `transform="translate(20 0) scale(${side} 1)"`)
const feet = (side) => group(line('#ffad5e', 2.6, 'M9 22.6 Q15 22 15.4 28.6 M6 24.6 Q9.6 25.6 9.6 30'), `transform="translate(20 0) scale(${side} 1)"`)
save('crab.svg', 160, 128, '0 0 40 32', feet(1) + feet(-1) + claw(1) + claw(-1) + line('#f54b42', 2, 'M15.6 13 V8 M24.4 13 V8')
  + p('#f54b42', 'M6 19 Q6.6 11.6 20 11.4 Q33.4 11.6 34 19 Q33 27 20 27.2 Q7 27 6 19Z') + p('#ff7a5a', 'M22 11.4 Q33.4 11.8 34 19 Q33.4 24 27 26.2 Q31 18 22 11.4Z') + p('#ffad5e', 'M9.4 23.4 Q20 27.6 30.6 23.4 Q27 27.2 20 27.2 Q13 27.2 9.4 23.4Z')
  + oval('#fff3cb', 15.4, 7.6, 4, 4.4) + oval('#fff3cb', 24.6, 7.6, 4, 4.4) + oval('#291b3e', 16.4, 8.2, 2, 2.5) + oval('#291b3e', 23.8, 8.2, 2, 2.5) + oval('#fff', 17, 7.2, .7) + oval('#fff', 24.4, 7.2, .7)
  + p('#291b3e', 'M16 18.4 Q20 20 24 18.4 Q23.4 22.4 20 22.4 Q16.6 22.4 16 18.4Z') + p('#ff8a9a', 'M17.8 21.2 Q20 20.2 22.2 21.2 Q21.4 22.4 20 22.4 Q18.6 22.4 17.8 21.2Z') + oval('#ffa98a', 10.6, 18.6, 2, 1.2) + oval('#ffa98a', 29.4, 18.6, 2, 1.2))
