// The rule of docs/LOOK.md, section 8: the buttons round the big one in the corner lie on an arc and each keeps its place.
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { bagSlots } from './SafariOverlay'

const read = (file: string) => readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
const css = ['src/hud.css', 'src/style.css', 'src/gokuGame.css', 'src/games/zombie-door/ui/guardHud.css'].map(read).join('\n')
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => ({ selector: selector.trim(), body }))

it('places every button of the corner on the arc and by nothing else', () => {
  for (const [file, group] of [['src/SafariOverlay.tsx', 'className="safari-acts"'], ['src/games/zombie-door/ui/GuardHud.tsx', 'className="house-acts"'], ['src/App.tsx', 'className="harry-actions"'], ['src/App.tsx', 'className="goku-acts"']]) {
    const code = readFileSync(file, 'utf8'), from = code.indexOf(group), part = code.slice(from, code.indexOf('</div>\n', code.indexOf('<button', from)))
    expect(from, file).toBeGreaterThan(0)
    for (const [tag] of part.matchAll(/<button [^>]*/g)) expect(/data-arc=|data-main/.test(tag), `${file}: ${tag.slice(0, 90)}`).toBe(true)
  }
  for (const { selector, body } of rules) {
    if (!/\.(safari-acts|house-acts|harry-actions|goku-acts|safari-bag)\b.*button/.test(selector) || /::|data-main|\bb$|kbd/.test(selector) || /data-arc\]$|"stick"|safari-drive/.test(selector)) continue
    expect(body, selector).not.toMatch(/(^|[;\s])(position|top|bottom|left|right|inset|translate|grid-template-columns)\s*:/)
  }
  for (const { selector, body } of rules) if (/\.(safari-acts|house-acts|harry-actions|goku-acts|safari-bag)$/.test(selector)) expect(body, selector).not.toMatch(/flex|display: grid/)
})

it('stands the top one right over the middle of the big button, and the running button over the middle of the stick', () => {
  const sprint = rules.find(({ selector }) => selector.endsWith('.arcade .lobby-sprint-btn'))!.body
  expect(sprint).toContain('left: calc(var(--safe-left) + var(--move-left))')
  expect(sprint).toContain('bottom: calc(var(--safe-bottom) + var(--over-stick))')
  expect(sprint).not.toMatch(/right:/)
  expect(css).toContain('--over-stick: 150px;\n  --move-left: 50px')
  expect(css).toContain('--over-stick: 20px; --move-left: 146px')
  expect(rules.find(({ selector }) => selector.endsWith('.safari-acts.safari-drive'))!.body).toContain('left: calc(var(--safe-left) + var(--move-left)); bottom: calc(var(--safe-bottom) + var(--over-stick) + 64px)')
  expect(sprint).toContain('width: 56px')
  expect(rules.find(({ selector }) => selector.endsWith('button[data-arc]'))!.body).toMatch(/right: 50%; bottom: 50%; translate: calc\(50% \+/)
})

it('leaves room between all of them, the stick and the button over it, on narrow and low phones too', () => {
  const number = (from: string, name: string) => Number(new RegExp(`${name}: (\\d+)`).exec(from)![1])
  const out = number(css, '--arc-out'), far = number(css, '--arc-far'), step = 48
  expect(css).toContain('--arc: calc(var(--w-act) / 2 + 40px)')
  expect(css).toContain('calc(86deg + var(--i) * 48rad / var(--out))')
  for (const { w, h, act, up, low, drive, left = 50 } of [
    { w: 320, h: 568, act: 74, up: 40, low: 26, drive: 150 },
    { w: 360, h: 640, act: 74, up: 40, low: 26, drive: 150 },
    { w: 375, h: 667, act: 84, up: 40, low: 26, drive: 150 },
    { w: 390, h: 844, act: 84, up: 40, low: 26, drive: 150 },
    { w: 667, h: 375, act: 74, up: 30, low: 20, drive: 20, left: 146 },
  ]) {
    const arc = act / 2 + 40, x = w - 18 - act / 2, y = up + act / 2, at = (turn: number, away: number, wide: number) => ({ x: x - Math.sin(turn) * away, y: y + Math.cos(turn) * away, r: wide / 2 })
    const all = [{ x, y, r: act / 2 }, at(0, arc, 56), at(Math.PI / 4, arc, 56), at(Math.PI / 2, arc, 56),
      ...bagSlots.fan.map((_, i) => at(i * step / out - 4 * Math.PI / 180, out, 44)), // Goku's bolt comes after the shoes.
      ...[...bagSlots.far, 'transform'].map((_, i) => at(i * step / far - 4 * Math.PI / 180, far, 44)), { x: 78, y: low + 56, r: 56 }, { x: left + 28, y: drive + 28, r: 28 }, { x: left + 28, y: drive + 92, r: 28 }]
    // Goku's bolt, in the city and beyond the gate, stands right over the top one.
    const over = [...all.slice(0, 4), at(0, arc + 62, 56), all.at(-2)!]
    for (const a of over) for (const b of over) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y) - a.r - b.r, `${w}: ${JSON.stringify([a, b])}`).toBeGreaterThan(0)
    for (const a of all) {
      for (const b of all) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y) - a.r - b.r, `${w}: ${JSON.stringify([a, b])}`).toBeGreaterThan(0)
      expect(a.x + a.r).toBeLessThanOrEqual(w)
      expect(a.y + a.r).toBeLessThan(h - 50)
    }
  }
})

// The golden ring of the friends button lay over the button to its left (owner, 2027-01-02).
it('lights a button of the corner on its own edge, never past it', () => {
  const ring = rules.filter(({ selector }) => selector.includes('.house-acts') && selector.includes('::before')).at(-1)!
  expect(ring.body).toMatch(/inset: 0;/)
  for (const shadow of /box-shadow: ([^;]+)/.exec(ring.body)![1].split(', ')) expect(shadow).toMatch(/^inset /)
  expect(ring.body).toContain('animation-name: house-edge')
  expect(css).toMatch(/@keyframes house-edge \{ from \{ opacity: [.\d]+; \} to \{ opacity: 1; \} \}/)
})
