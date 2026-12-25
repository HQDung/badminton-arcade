import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import type { Scene } from '@babylonjs/core/scene'
import { isPerfect } from '../../gameplay/game'
import { trailPaletteForGrip, type TrailPalette } from '../../app/grip'
import { rallyShuttle, returnLaunchAt } from '../../gameplay/rally'
import type { RallyState } from '../../gameplay/rally'

const samples = 11
const bands = [-1, -0.46, 0, 0.46, 1]
const regular = {
  life: 200, hold: 64, history: 105, width: 0.051,
  rim: [1, 0.34, 0.07], core: [1, 0.65, 0.23], alpha: 0.86,
}
const precise = {
  life: 325, hold: 108, history: 135, width: 0.104,
  rim: [1, 0.24, 0.065], core: [1, 0.97, 0.70], alpha: 1,
}
const fireSmash = {
  life: 620, hold: 420, history: 155, width: 0.215,
  rim: [1, 0.24, 0.035], core: [1, 0.91, 0.57], alpha: 1,
}

export function makeShuttleFire(scene: Scene, cameraPosition: Vector3) {
  const mesh = new Mesh('shuttle fire', scene)
  const positions = new Float32Array(samples * bands.length * 3)
  const colors = new Float32Array(samples * bands.length * 4)
  const indices = []
  for (let row = 0; row < samples - 1; row++) {
    for (let band = 0; band < bands.length - 1; band++) {
      const i = row * bands.length + band
      indices.push(i, i + 1, i + bands.length, i + 1, i + bands.length + 1, i + bands.length)
    }
  }
  const data = new VertexData()
  data.positions = positions
  data.colors = colors
  data.indices = indices
  data.applyToMesh(mesh, true)

  const material = new ShaderMaterial('shuttle fire color', scene, {
    vertexSource: `
      attribute vec3 position;
      attribute vec4 color;
      uniform mat4 worldViewProjection;
      varying vec4 fireColor;
      void main() {
        gl_Position = worldViewProjection * vec4(position, 1.0);
        fireColor = color;
      }`,
    fragmentSource: `
      precision mediump float;
      varying vec4 fireColor;
      void main() { gl_FragColor = fireColor; }`,
  }, { attributes: ['position', 'color'], uniforms: ['worldViewProjection'], needAlphaBlending: true })
  material.backFaceCulling = false
  material.disableDepthWrite = true
  mesh.material = material
  mesh.alwaysSelectAsActiveMesh = true
  mesh.isPickable = false
  mesh.setEnabled(false)
  const points = Array.from({ length: samples }, () => Vector3.Zero())
  const tangent = Vector3.Zero()
  const sight = Vector3.Zero()
  const across = Vector3.Zero()
  let customTrail: TrailPalette | undefined

  function setTrailColor(hex?: string) {
    customTrail = trailPaletteForGrip(hex)
  }

  function draw(state: RallyState, at: number, visible: boolean) {
    mesh.setEnabled(false)
    if (!visible || state.phase !== 'return' || state.shot.timing !== 'hit') return
    const baseStyle = state.fireSmash ? fireSmash : isPerfect(state.feed, state.shot) ? precise : regular
    // Preserve unmistakable crimson-gold Fire Smash flame; tint regular & Perfect trails to equipped grip color.
    const style = !state.fireSmash && customTrail
      ? { ...baseStyle, rim: customTrail.rim, core: customTrail.core }
      : baseStyle
    const contact = returnLaunchAt(state)
    const life = state.fireSmash ? state.until - contact : style.life
    const age = at - contact
    if (age <= 0 || age >= life || at >= state.until) return

    const nose = rallyShuttle(state, at)
    const earlier = rallyShuttle(state, Math.max(contact, at - 20))
    const interval = Math.min(20, age)
    const speed = Math.hypot(nose.x - earlier.x, nose.y - earlier.y, nose.z - earlier.z) / interval
    // Leave room for the entire skirt. Nothing can appear ahead of the cork or before the hit.
    const skirtLength = state.fireSmash ? 0.69 : 0.29
    const head = at - skirtLength / Math.max(speed, 0.001)
    if (head <= contact) return
    const tail = Math.max(contact, head - style.history)
    const fade = Math.min(1, (head - contact) / 28, (life - age) / (life - style.hold))
    for (const [i, sample] of points.entries()) {
      const point = rallyShuttle(state, head + (tail - head) * i / (samples - 1))
      sample.set(point.x, point.y, point.z)
    }
    for (const [i, point] of points.entries()) {
      points[Math.max(0, i - 1)].subtractToRef(points[Math.min(samples - 1, i + 1)], tangent)
      cameraPosition.subtractToRef(point, sight)
      Vector3.CrossToRef(tangent, sight, across).normalize()
      const progress = i / (samples - 1)
      const width = style.width * (1 - progress) ** 0.82 * (0.67 + 0.48 * Math.sin(Math.PI * progress))
      const opacity = style.alpha * fade * (1 - progress) ** 0.85
      for (const [band, offset] of bands.entries()) {
        const vertex = i * bands.length + band
        const span = offset * width
        const position = vertex * 3
        positions[position] = point.x + across.x * span
        positions[position + 1] = point.y + across.y * span
        positions[position + 2] = point.z + across.z * span
        const line = offset === 0 ? style.core : style.rim
        const color = vertex * 4
        colors[color] = line[0]
        colors[color + 1] = line[1]
        colors[color + 2] = line[2]
        colors[color + 3] = Math.abs(offset) === 1 ? 0 : opacity * (offset === 0 ? 1 : 0.82)
      }
    }
    mesh.updateVerticesData(VertexBuffer.PositionKind, positions, false)
    mesh.updateVerticesData(VertexBuffer.ColorKind, colors, false)
    mesh.setEnabled(true)
  }

  return { mesh, draw, setTrailColor }
}
