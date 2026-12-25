// Draws the scenery of the last five fishing regions: the far shore, the things under water, the bed
// and the two pictures of drifting light. Run: node scripts/soft/region-art.mjs
// Everything stands at the two sides; the middle, where the fish swim, stays free. Curves in two or three
// tones of the region's own colours. The skies and the water are plain colour runs and stay as they are.
import { writeFileSync } from 'node:fs'
const base = new URL('../../src/assets/fishing/phase5a/', import.meta.url)
const p = (fill, d, more = '') => `<path fill="${fill}" d="${d}"${more}/>`
const line = (stroke, width, d, more = '') => `<path fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" d="${d}"${more}/>`
const dot = (fill, x, y, r, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"${more}/>`
const group = (inside, more) => `<g ${more}>${inside}</g>`
const flip = (inside, width = 360) => group(inside, `transform="translate(${width} 0) scale(-1 1)"`)
const save = (region, name, h, body) => writeFileSync(new URL(`${region}/${name}.svg`, base), `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="${h * 2}" viewBox="0 0 360 ${h}">${body}</svg>\n`)
const fade = (id, color, from, to) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity="${from}"/><stop offset="1" stop-color="${color}" stop-opacity="${to}"/></linearGradient>`
/** A cog with round teeth. */
const cog = (x, y, r, teeth, fill, hub, hole) => {
  let d = ''
  for (let i = 0; i < teeth; i++) {
    const at = (k, q) => { const a = (i + k) / teeth * Math.PI * 2; return `${(x + q * Math.cos(a)).toFixed(1)} ${(y + q * Math.sin(a)).toFixed(1)}` }
    d += `${i ? 'L' : 'M'}${at(0, r * 0.84)} Q${at(0.1, r * 1.03)} ${at(0.22, r)} Q${at(0.32, r * 1.03)} ${at(0.44, r * 0.84)} Q${at(0.72, r * 0.8)} ${at(1, r * 0.84)}`
  }
  return p(fill, d + 'Z') + dot(hub, x, y, r * 0.52) + dot(hole, x, y, r * 0.2)
}
/** The bed: two soft swells. */
const bed = (color) => p(color, 'M0 385 Q34 376 78 388 Q128 398 176 389 Q226 380 268 396 Q314 402 360 380 V410 H0Z', ' opacity=".33"') + p(color, 'M0 398 Q50 390 104 399 Q170 407 232 400 Q300 392 360 400 V410 H0Z', ' opacity=".3"')

// --- Volcanic: basalt columns, worn round, with glowing seams -------------------------------------
{
  const column = (x, w, top, lit) => p('#32283e', `M${x} 230 V${top + 9} Q${x} ${top} ${x + w / 2} ${top - 1.5} Q${x + w} ${top} ${x + w} ${top + 9} V230Z`) + p(lit, `M${x + w * 0.62} 230 V${top + 6} Q${x + w * 0.62} ${top + 1} ${x + w / 2} ${top - 1.5} Q${x + w} ${top} ${x + w} ${top + 9} V230Z`)
  const seam = (d) => line('#b3563f', 3, d, ' opacity=".55"') + line('#e49b69', 1.5, d)
  const side = p('#43344e', 'M0 230 V168 Q12 150 34 156 Q56 164 66 196 Q72 218 78 230Z')
    + column(-4, 17, 148, '#4a3a55') + column(12, 18, 162, '#4a3a55') + column(29, 17, 176, '#4a3a55') + column(45, 14, 197, '#4a3a55')
    + seam('M7 172 Q10 184 7.4 194 Q5.6 204 9 216') + seam('M23 186 Q20 198 24 206 Q26 214 23 226') + seam('M39 198 Q42 208 39.4 220')
    + p('#e49b69', 'M58 230 Q63 224 71 225 Q79 226 82 230Z', ' opacity=".8"')
  const tall = p('#43344e', 'M0 230 V148 Q16 128 38 140 Q60 156 68 196 Q72 218 78 230Z')
    + column(-4, 19, 130, '#4a3a55') + column(14, 18, 148, '#4a3a55') + column(31, 17, 170, '#4a3a55') + column(47, 14, 194, '#4a3a55')
    + seam('M8 156 Q11 170 8 182 Q6 198 10 214') + seam('M24 174 Q21 188 25 198 Q27 210 24 224') + seam('M41 192 Q44 206 41 220')
  save('volcanic', 'far', 230, side + flip(tall))
  const spire = p('#32283e', 'M6 410 Q8 352 14 326 Q20 301 29 300 Q39 303 44 328 Q50 360 53 410Z') + p('#453653', 'M32 410 Q36 352 29 300 Q39 303 44 328 Q50 360 53 410Z') + line('#a8756a', 1.6, 'M24 330 Q28 346 24 360 Q20 376 25 392') + p('#32283e', 'M46 410 Q48 384 56 374 Q66 378 70 410Z')
  save('volcanic', 'underwater', 410, group(spire + flip(spire), 'opacity=".62"'))
  save('volcanic', 'bottom', 410, bed('#33273f'))
  const bubbles = (dy) => [[12, 50, 2.6], [24, 58, 1.7], [17, 132, 2.2], [27, 141, 1.5], [11, 214, 2.4], [22, 223, 1.6]].map(([x, y, r]) => dot('#dfbca9', x, y + dy, r) + dot('#fff0e2', x - r * 0.3, y + dy - r * 0.35, r * 0.34)).join('')
  for (const k of [0, 1]) save('volcanic', `effect-${k}`, 410, group(bubbles(k * 9) + flip(bubbles(k * 9 + 4)), 'opacity=".55"'))
}
// --- Clockwork: an old aqueduct with a wheel turning in it -----------------------------------------
{
  const arch = (x, w, top, fill, lit) => p(fill, `M${x} 230 V${top + w / 2} A${w / 2} ${w / 2} 0 0 1 ${x + w} ${top + w / 2} V230 H${x + w - 8} V${top + w / 2 + 1} A${w / 2 - 8} ${w / 2 - 8} 0 0 0 ${x + 8} ${top + w / 2 + 1} V230Z`) + line(lit, 2.4, `M${x + 3} ${top + w / 2} A${w / 2 - 3} ${w / 2 - 3} 0 0 1 ${x + w - 3} ${top + w / 2}`)
  const side = arch(-26, 56, 132, '#7f5b47', '#94705a') + arch(18, 56, 146, '#946d53', '#c49670') + cog(46, 190, 17, 11, '#c49670', '#946d53', '#dcbb8d') + p('#c49670', 'M14 222 Q46 217 80 222 Q83 226 82 230 H12 Q11 226 14 222Z') + p('#7f5b47', 'M12 227 H82 V230 H12Z')
  save('clockwork', 'far', 230, side + flip(side))
  const wheels = cog(28, 384, 20, 12, '#c19670', '#946c53', '#dab78a') + cog(56, 398, 11, 9, '#946c53', '#c19670', '#6f5241')
  save('clockwork', 'underwater', 410, group(wheels + flip(wheels), 'opacity=".62"'))
  save('clockwork', 'bottom', 410, bed('#936c54'))
  const rays = (dx) => p('url(#ray)', `M${3 + dx} 6 Q${10 + dx} 3 ${17 + dx} 6 Q${26 + dx} 50 ${44 + dx} 100 Q${35 + dx} 106 ${27 + dx} 100 Q${11 + dx} 52 ${3 + dx} 6Z`)
  for (const k of [0, 1]) save('clockwork', `effect-${k}`, 410, `<defs>${fade('ray', '#f0dca5', 0.32, 0)}</defs>` + rays(k * 5) + flip(rays(4 - k * 4)))
}
// --- Starlight: tall gates with a pointed arch, under the stars ------------------------------------
{
  const gate = p('#4b3968', 'M-6 230 V176 Q2 160 14 168 Q24 180 26 230Z') + p('#594478', 'M0 230 Q4 219 20 218 H52 Q64 220 68 230Z')
    + p('#a992c1', 'M10 220 V130 Q11 104 34 86 Q57 104 58 130 V220 H51.5 V131 Q50 110 34 96 Q18 110 16.5 131 V220Z') + p('#cdb7de', 'M34 86 Q57 104 58 130 V220 H54.6 V130 Q53 107 34 90Z') + dot('#e8d9eb', 34, 84, 3.4)
    + p('#594478', 'M7 216 h13 q1.6 3 0 6 h-13 q-1.6 -3 0 -6Z M48 216 h13 q1.6 3 0 6 h-13 q-1.6 -3 0 -6Z')
  const star = (x, y, r) => p('#e8d9eb', `M${x} ${y - r} Q${x + r * 0.16} ${y - r * 0.16} ${x + r} ${y} Q${x + r * 0.16} ${y + r * 0.16} ${x} ${y + r} Q${x - r * 0.16} ${y + r * 0.16} ${x - r} ${y} Q${x - r * 0.16} ${y - r * 0.16} ${x} ${y - r}Z`)
  save('starlight', 'far', 230, star(26, 26, 3.4) + star(72, 54, 2.6) + star(126, 21, 3.6) + star(211, 40, 2.6) + star(299, 27, 3.4) + star(341, 61, 2.8) + dot('#e8d9eb', 98, 38, 1) + dot('#e8d9eb', 170, 58, 1) + dot('#e8d9eb', 250, 16, 1.1) + dot('#e8d9eb', 320, 44, 0.9) + gate + flip(gate))
  const crystal = p('#8b6ba9', 'M8 410 Q14 340 20 314 Q24 298 28 300 Q33 304 36 322 Q42 356 46 410Z') + p('#a98bc4', 'M30 410 Q31 350 27 300 Q33 304 36 322 Q42 356 46 410Z') + p('#7a5c98', 'M38 410 Q44 372 52 358 Q60 368 64 410Z') + p('#8b6ba9', 'M53 410 Q55 378 52 358 Q60 368 64 410Z')
  save('starlight', 'underwater', 410, group(crystal + flip(crystal), 'opacity=".5"'))
  save('starlight', 'bottom', 410, bed('#5a4578'))
  const glow = (dx) => p('url(#glow)', `M${16 + dx} 0 H${32 + dx} Q${37 + dx} 70 ${42 + dx} 130 Q${24 + dx} 144 ${7 + dx} 130 Q${12 + dx} 70 ${16 + dx} 0Z`)
  for (const k of [0, 1]) save('starlight', `effect-${k}`, 410, `<defs>${fade('glow', '#dcc8f0', 0.3, 0)}</defs>` + glow(k * 4) + flip(glow(4 - k * 4)))
}
// --- Mirage: dunes and two palms --------------------------------------------------------------------
{
  const palm = (x, y, h, lean) => { const tx = x + lean, ty = y - h, leaf = (dx, dy, bend) => p('#a86f7c', `M${tx} ${ty} Q${tx + dx * 0.5} ${ty + dy - bend} ${tx + dx} ${ty + dy} Q${tx + dx * 0.45} ${ty + dy - bend + 5} ${tx} ${ty}Z`); return line('#b57a83', 2.4, `M${x} ${y} Q${x + lean * 0.2} ${y - h * 0.6} ${tx} ${ty}`) + leaf(-13, 5, 9) + leaf(13, 5, 9) + leaf(-9, -5, 6) + leaf(9, -5, 6) + leaf(-3, 10, 2) + leaf(4, 10, 2) }
  const dunes = p('#c48894', 'M0 230 V200 Q26 184 56 187 Q82 196 116 230Z') + palm(66, 206, 26, 4) + p('#e1a69f', 'M0 230 V212 Q28 198 60 201 Q82 206 122 230Z') + p('#eebdaf', 'M0 230 V221 Q34 206 60 201 Q52 214 74 230Z', ' opacity=".75"')
  const low = p('#c48894', 'M0 230 V204 Q24 192 48 195 Q76 202 104 230Z') + p('#e1a69f', 'M0 230 V216 Q26 204 48 207 Q74 212 112 230Z') + p('#eebdaf', 'M0 230 V223 Q26 211 48 207 Q44 220 62 230Z', ' opacity=".75"')
  save('mirage', 'far', 230, dunes + flip(low))
  const coral = line('#d79da7', 5, 'M22 408 Q20 388 23 372') + line('#d79da7', 4, 'M22 392 Q12 386 10 370 M23 384 Q33 380 35 362 M23 376 Q21 366 25 356') + line('#d79da7', 3, 'M11 378 Q5 374 4 366 M34 372 Q41 370 42 361') + dot('#e8bcc0', 25, 355, 2.6) + dot('#e8bcc0', 10, 369, 2.4) + dot('#e8bcc0', 35, 361, 2.4) + dot('#e8bcc0', 4, 365, 2) + dot('#e8bcc0', 42, 360, 2)
  save('mirage', 'underwater', 410, group(coral + flip(coral), 'opacity=".62"'))
  save('mirage', 'bottom', 410, bed('#c38793'))
  const shimmer = (dx) => line('#f2c9bc', 2.2, `M${10 + dx} 18 q6 -3.4 12 0 t12 0 t12 0 t10 0`) + line('#f2c9bc', 1.4, `M${22 + dx} 28 q5 -2.6 10 0 t10 0`)
  for (const k of [0, 1]) save('mirage', `effect-${k}`, 410, group(shimmer(k * 5) + flip(shimmer(6 - k * 5)), 'opacity=".55"'))
}
// --- Maelstrom: storm clouds rolling in from both sides ---------------------------------------------
{
  const cloud = (dark, mid, lit) => p(dark, 'M0 176 V96 Q12 84 28 90 Q38 78 56 86 Q72 92 74 106 Q92 104 98 118 Q118 118 130 132 Q112 136 98 134 Q86 148 64 144 Q44 160 24 156 Q12 170 0 176Z')
    + p(mid, 'M0 148 V106 Q14 96 28 104 Q40 94 54 102 Q66 108 66 120 Q82 120 88 130 Q74 134 62 132 Q46 142 28 138 Q14 150 0 148Z') + p(lit, 'M0 124 V114 Q14 108 26 114 Q38 106 50 114 Q36 114 28 122 Q14 118 0 124Z', ' opacity=".8"')
  save('maelstrom', 'far', 230, cloud('#465470', '#52617e', '#687b99') + flip(cloud('#52617e', '#687b99', '#8496b1')))
  const swirl = (x, y) => line('#8ba5b0', 5, `M${x} ${y + 20} Q${x + 20} ${y + 18} ${x + 34} ${y + 8} Q${x + 48} ${y - 4} ${x + 38} ${y - 10} Q${x + 28} ${y - 12} ${x + 28} ${y - 3}`) + line('#8ba5b0', 2.6, `M${x + 2} ${y + 30} Q${x + 26} ${y + 27} ${x + 42} ${y + 16}`)
  save('maelstrom', 'underwater', 410, group(swirl(2, 326) + flip(swirl(2, 332)), 'opacity=".47"'))
  save('maelstrom', 'bottom', 410, bed('#51607e'))
  const gust = (dy) => line('#aabec0', 3.4, `M2 ${128 + dy} Q20 ${126 + dy} 34 ${116 + dy} Q46 ${107 + dy} 60 ${108 + dy}`) + line('#aabec0', 2, `M14 ${134 + dy} Q32 ${131 + dy} 46 ${121 + dy}`)
  for (const k of [0, 1]) save('maelstrom', `effect-${k}`, 410, group(gust(k * 5) + flip(gust(k * 5 + 2)), 'opacity=".42"'))
}
