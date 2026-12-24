import type { PassageParts } from './passages'

const clamp = (value: number) => Math.min(1, Math.max(0, value))
const smooth = (value: number) => { const t = clamp(value); return t * t * (3 - 2 * t) }
// When each piece of the disguise lands on him: moustache, wig, pyjamas.
const lands = [2.05, 1.8, 1.55]

// He walks up with the bread, joins the wrong queue, is dressed from above, and goes in.
export function drawIntro({ impostor, guests }: PassageParts, t: number, reduced: boolean): void {
  const arrive = smooth(t / 1.15)
  const leave = smooth((t - 2.9) / 0.8)
  const { root, athlete, loose } = impostor
  root.position.x = 2.4 * (1 - arrive)
  root.position.z = -0.6 + 2.6 * leave
  const walking = t < 1.1 || t > 2.95
  root.rotation.y = t < 1.1 ? 1.3 : t > 2.85 ? Math.PI : 0
  athlete.walk(3.2 * arrive + 2.6 * leave, walking, 0, !walking && t > 1.35 && t < 2.3 ? 'Statue left' : '')
  let hop = 0
  for (let i = 0; i < loose.length; i++) {
    const { node, worn } = loose[i]
    const fall = (lands[i] - t) / 0.4
    worn.setEnabled(fall <= 0)
    node.setEnabled(!reduced && fall > 0 && fall < 1)
    if (fall > 0 && fall < 1) {
      node.position.copyFrom(worn.getAbsolutePosition())
      node.position.y += 3.4 * fall
      node.rotation.z = 2 * fall
    }
    if (fall <= 0 && fall > -0.6) hop = Math.max(hop, Math.sin(-fall / 0.6 * Math.PI))
  }
  root.position.y = reduced ? 0 : 0.16 * hop
  impostor.cap.setEnabled(t < lands[1])
  impostor.bread.setEnabled(t < lands[2] || t > 2.4)
  // The queue shuffles in ahead of him.
  for (let i = 0; i < guests.length; i++) {
    const { node, x, y, z, beat } = guests[i]
    const step = smooth((t - 0.35 * i) / 1.7)
    node.position.x = x * (1 - step)
    node.position.z = z + 1.9 * smooth((t - 0.35 * i - 1.3) / 0.7)
    node.position.y = y + (reduced ? 0 : 0.05 * Math.abs(Math.sin(t * 9 + beat)))
    node.rotation.y = step < 1 ? 1.3 : Math.PI
    node.setEnabled(t - 0.35 * i < 2.05)
  }
}

// Down he comes, and the balls go up.
export function drawPit({ impostor, guests, pieces }: PassageParts, t: number, reduced: boolean): void {
  const land = 0.45
  const { root, athlete, hinge } = impostor
  const after = Math.max(0, t - land)
  root.position.y = t < land ? (reduced ? -0.75 : -0.75 + 5.5 * (1 - (t / land) * (t / land))) : -0.75 - (reduced ? 0 : 0.5 * Math.exp(-3 * after) * Math.sin(after * 9))
  hinge.rotation.z = reduced ? 0 : t < land ? 0.7 : 0.16 * Math.sin(after * 4)
  athlete.walk(0, false, 0, t < 1.5 ? 'Statue up' : '')
  impostor.bread.setEnabled(t > 1.2)
  for (let i = 0; i < pieces.length; i++) {
    const { mesh, x, y, z } = pieces[i]
    const far = Math.hypot(x, z)
    const wave = after - 0.09 * far
    const jump = reduced || wave <= 0 ? 0 : Math.max(0, Math.sin(wave * 6)) * Math.exp(-2.6 * wave) * 1.9 / (0.6 + far)
    mesh.position.y = y + jump
    mesh.position.x = x * (1 + 0.12 * jump)
  }
  for (let i = 0; i < guests.length; i++) {
    const guest = guests[i]
    guest.node.position.y = guest.y + (reduced ? 0 : 0.06 * Math.sin(t * 3 + guest.beat) + 0.25 * Math.exp(-3 * after) * Math.max(0, Math.sin(after * 8)) * (t > land ? 1 : 0))
    guest.node.rotation.z = 0.12 * Math.sin(t * 2.2 + guest.beat)
  }
}

// Nobody here was who they said they were; there is bread for all of them.
export function drawEnd({ impostor, guests, pieces }: PassageParts, t: number, reduced: boolean): void {
  const bounce = reduced ? 0 : 0.28
  impostor.athlete.walk(0, false, 0, Math.floor(t * 2.4) % 2 ? 'Statue up' : 'Statue left')
  impostor.root.position.y = bounce * Math.abs(Math.sin(t * 7.5))
  for (let i = 0; i < guests.length; i++) {
    const { node, y, beat } = guests[i]
    node.position.y = y + 0.8 * bounce * Math.abs(Math.sin(t * 7.5 + beat))
    node.rotation.z = reduced ? 0 : 0.13 * Math.sin(t * 7.5 + beat)
  }
  for (let i = 0; i < pieces.length; i++) {
    const { mesh, x, y, z, spin } = pieces[i]
    const fallen = reduced ? 0 : (t * (0.8 + 0.12 * spin)) % 7
    mesh.position.x = x + 0.12 * Math.sin(t * 2 + i)
    mesh.position.y = (y - fallen + 7) % 7
    mesh.position.z = z
    if (!reduced) mesh.rotation.x = t * spin
  }
}
