import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { CreateBoxVertexData } from '@babylonjs/core/Meshes/Builders/boxBuilder'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import type { Scene } from '@babylonjs/core/scene'
import { attachFlatTone } from './flatTone'
import { leafClumpData, softBoxData, type Bend } from './softShapes'

export const vector = (x: number, y: number, z: number) => new Vector3(x, y, z)
export const color = Color3.FromHexString

// A box whose edges are eased: each face shrinks inside its outline, and strips join the
// faces. The flat light turns each strip into a clean cut, for the same 24 vertices.
const cube = CreateBoxVertexData({ size: 2 })
const cubeAt = Array.from(cube.positions!)
const cubeNormals = Array.from(cube.normals!)
const cubeUvs = Array.from(cube.uvs!)
const cubeIndices = Array.from(cube.indices!)
const easedIndices = (() => {
  const at = (i: number) => cubeAt.slice(i * 3, i * 3 + 3)
  const indices = cubeIndices.slice()
  const [a, b, c] = indices.map(at)
  const cross = (p: number[], q: number[], r: number[]) => {
    const u = q.map((v, k) => v - p[k])
    const w = r.map((v, k) => v - p[k])
    return [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]
  }
  const along = (p: number[], q: number[]) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2]
  const winding = Math.sign(along(cross(a, b, c), cubeNormals.slice(indices[0] * 3, indices[0] * 3 + 3)))
  const inset = (i: number) => at(i).map((v, k) => cubeNormals[i * 3 + k] ? v : v * 0.8)
  const add = (i: number, j: number, k: number) => {
    const [p, q, r] = [i, j, k].map(inset)
    const outward = along(cross(p, q, r), p.map((v, n) => v + q[n] + r[n]))
    indices.push(i, ...(Math.sign(outward) === winding ? [j, k] : [k, j]))
  }
  const same = (i: number, j: number) => at(i).every((v, k) => v === at(j)[k])
  const twin = (i: number, face: number) => [0, 1, 2, 3].map((k) => face * 4 + k).find((j) => same(i, j))
  for (let face = 0; face < 6; face++) for (let other = face + 1; other < 6; other++) {
    const shared = [0, 1, 2, 3].map((k) => face * 4 + k).filter((i) => twin(i, other) !== undefined)
    if (shared.length !== 2) continue
    const [i, j] = shared
    add(i, j, twin(j, other)!)
    add(i, twin(j, other)!, twin(i, other)!)
  }
  for (let i = 0; i < 24; i++) {
    const corner = Array.from({ length: 24 }, (_, j) => j).filter((j) => same(i, j))
    if (corner[0] === i) add(corner[0], corner[1], corner[2])
  }
  return indices
})()
const widestEase = 0.075
// Lines, trims and thin plates stay plain: their edges are too small to see.
const thinnestEased = 0.1

/** Corner positions and triangles of a box with eased edges, before it is placed. */
export function easedBoxData(width: number, height: number, depth: number) {
  const size = [width || 1, height || 1, depth || 1]
  const least = Math.min(...size)
  const ease = least < thinnestEased ? 0 : Math.min(widestEase, least * 0.3)
  return {
    positions: cubeAt.map((v, i) => v * (size[i % 3] / 2 - (cubeNormals[i] ? 0 : ease))),
    normals: cubeNormals,
    uvs: cubeUvs,
    indices: ease ? easedIndices : cubeIndices,
  }
}

/** Gives a block its square corners back, for pieces that must meet without a groove. */
export function squareBlock(mesh: Mesh, width: number, height: number, depth: number) {
  mesh.setVerticesData('position', cubeAt.map((v, i) => v * [width || 1, height || 1, depth || 1][i % 3] / 2))
  mesh.setIndices(cubeIndices.slice())
  return mesh
}

function easedBox(name: string, width: number, height: number, depth: number, scene: Scene) {
  const { positions, normals, uvs, indices } = easedBoxData(width, height, depth)
  const data = new VertexData()
  data.positions = positions
  data.normals = normals.slice()
  data.uvs = uvs.slice()
  data.indices = indices.slice()
  const mesh = new Mesh(name, scene)
  data.applyToMesh(mesh)
  return mesh
}

/** Colour, centre, size and an optional lean sideways. */
export type FigurePart = readonly [hex: string, x: number, y: number, z: number, width: number, height: number, depth: number, lean?: number]

export function makeGeometry(scene: Scene) {
  function paint(name: string, hex: string, glow = 0) {
    const material = new StandardMaterial(name, scene)
    material.diffuseColor = color(hex)
    material.emissiveColor = material.diffuseColor.scale(glow)
    material.specularColor = Color3.Black()
    return material
  }

  function box(name: string, x: number, y: number, z: number,
    width: number, height: number, depth: number, material: StandardMaterial) {
    const mesh = easedBox(name, width, height, depth, scene)
    mesh.position.set(x, y, z)
    mesh.material = material
    return mesh
  }

  /** A rounded piece of a person or an animal; `bend` rounds it together with its neighbours. */
  function soft(name: string, x: number, y: number, z: number,
    width: number, height: number, depth: number, material: StandardMaterial, bend?: Bend, step?: number) {
    const { positions, normals, indices } = softBoxData([0, 0, 0, width, height, depth],
      bend && { ...bend, centre: [bend.centre[0] - x, bend.centre[1] - y, bend.centre[2] - z] }, step)
    const data = new VertexData()
    data.positions = positions
    data.normals = normals
    data.uvs = new Array<number>(positions.length / 3 * 2).fill(0)
    data.indices = indices
    const mesh = new Mesh(name, scene)
    data.applyToMesh(mesh)
    mesh.position.set(x, y, z)
    mesh.material = attachFlatTone(material, { figure: true })
    return mesh
  }

  /** A whole figure in one mesh, so one person costs one draw call. Colours sit in the corners. */
  function figure(name: string, parts: readonly FigurePart[], material: StandardMaterial, step?: number) {
    const positions: number[] = [], normals: number[] = [], colors: number[] = [], indices: number[] = []
    for (const [hex, x, y, z, width, height, depth, lean = 0] of parts) {
      const shape = softBoxData([0, 0, 0, width, height, depth], undefined, step)
      const { r, g, b } = color(hex)
      const base = positions.length / 3
      const cos = Math.cos(lean), sin = Math.sin(lean)
      const { positions: p, normals: n } = shape
      for (let i = 0; i < p.length; i += 3) {
        positions.push(x + p[i] * cos - p[i + 1] * sin, y + p[i] * sin + p[i + 1] * cos, z + p[i + 2])
        normals.push(n[i] * cos - n[i + 1] * sin, n[i] * sin + n[i + 1] * cos, n[i + 2])
        colors.push(r, g, b, 1)
      }
      for (const index of shape.indices) indices.push(base + index)
    }
    const data = new VertexData()
    Object.assign(data, { positions, normals, colors, indices })
    const mesh = new Mesh(name, scene)
    data.applyToMesh(mesh)
    mesh.material = material
    return mesh
  }

  /** A bush or a tree crown in the place of a green block. */
  function leaves(name: string, x: number, y: number, z: number,
    width: number, height: number, depth: number, material: StandardMaterial) {
    const mesh = new Mesh(name, scene)
    const data = new VertexData()
    Object.assign(data, leafClumpData(width, height, depth))
    data.applyToMesh(mesh)
    mesh.position.set(x, y, z)
    mesh.material = material
    return mesh
  }

  function ball(name: string, x: number, y: number, z: number,
    width: number, height: number, depth: number, material: StandardMaterial, segments = 12) {
    const mesh = CreateSphere(name, { diameterX: width, diameterY: height, diameterZ: depth, segments }, scene)
    mesh.position.set(x, y, z)
    mesh.material = material
    return mesh
  }

  function beam(name: string, from: Vector3, to: Vector3, diameter: number, material: StandardMaterial) {
    const direction = to.subtract(from)
    const mesh = CreateCylinder(name, { height: direction.length(), diameter, tessellation: 10 }, scene)
    mesh.position.copyFrom(from.add(to).scale(0.5))
    mesh.rotationQuaternion = Quaternion.FromUnitVectorsToRef(Vector3.Up(), direction.normalize(), new Quaternion())
    mesh.material = material
    return mesh
  }

  function blockBeam(name: string, from: Vector3, to: Vector3, width: number, material: StandardMaterial) {
    const direction = to.subtract(from)
    const center = from.add(to).scaleInPlace(0.5)
    const mesh = box(name, center.x, center.y, center.z, width, direction.length(), width, material)
    mesh.rotationQuaternion = Quaternion.FromUnitVectorsToRef(Vector3.Up(), direction.normalize(), new Quaternion())
    return mesh
  }

  return { paint, box, soft, figure, leaves, ball, beam, blockBeam }
}
