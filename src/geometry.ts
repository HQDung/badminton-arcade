import './packedGeometry'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import type { Scene } from '@babylonjs/core/scene'
import { cubeAt, cubeIndices, easedBoxData } from './boxShapes'
import { attachFlatTone } from './flatTone'
import { leafClumpData, softBoxData, type Bend } from './softShapes'
import type { Piece } from './peopleShapes'
import { roundBlockData, roundKind, type Shape } from './roundShapes'

export const vector = (x: number, y: number, z: number) => new Vector3(x, y, z)
export const color = Color3.FromHexString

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

export { easedBoxData }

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

  /** Any shape made of plain numbers, as one mesh. */
  function shaped(name: string, x: number, y: number, z: number, { positions, normals, uvs, indices }: Shape, material: StandardMaterial) {
    const mesh = new Mesh(name, scene)
    const data = new VertexData()
    Object.assign(data, { positions, normals, uvs, indices })
    data.applyToMesh(mesh)
    mesh.position.set(x, y, z)
    mesh.material = material
    return mesh
  }

  /** One item of the static world in one mesh: its colours, and the plain block pattern, sit in the corners. */
  function item(name: string, pieces: readonly Piece[], x: number, y: number, z: number, material: StandardMaterial) {
    const mesh = figure(name, pieces, material)
    const count = mesh.getTotalVertices()
    mesh.setVerticesData('uv', new Float32Array(count * 2))
    mesh.setVerticesData('uv2', new Float32Array(count * 2))
    mesh.position.set(x, y, z)
    return mesh
  }

  /** A block that is round when its size says so: posts, rails, tins, pots, cups and lamps. */
  function prop(name: string, x: number, y: number, z: number,
    width: number, height: number, depth: number, material: StandardMaterial) {
    const kind = roundKind(width, height, depth)
    return kind ? shaped(name, x, y, z, roundBlockData(kind, width, height, depth), material)
      : box(name, x, y, z, width, height, depth, material)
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

  /** Several shapes of one colour in one mesh, on a person's own material. */
  function surface(name: string, shapes: readonly Shape[], material: StandardMaterial) {
    const positions: number[] = [], normals: number[] = [], indices: number[] = []
    for (const shape of shapes) {
      const base = positions.length / 3
      for (const v of shape.positions) positions.push(v)
      for (const v of shape.normals) normals.push(v)
      for (const index of shape.indices) indices.push(base + index)
    }
    const data = new VertexData()
    Object.assign(data, { positions, normals, indices, uvs: new Array<number>(positions.length / 3 * 2).fill(0) })
    const mesh = new Mesh(name, scene)
    data.applyToMesh(mesh)
    mesh.material = attachFlatTone(material, { figure: true })
    return mesh
  }

  /** A whole figure in one mesh, so one person costs one draw call. Colours sit in the corners. */
  function figure(name: string, parts: readonly (FigurePart | Piece)[], material: StandardMaterial, step?: number) {
    const positions: number[] = [], normals: number[] = [], colors: number[] = [], indices: number[] = []
    for (const part of parts) {
      if ('shape' in part) {
        const { r, g, b } = color(part.hex), base = positions.length / 3, { shape } = part
        for (const v of shape.positions) positions.push(v)
        for (const v of shape.normals) normals.push(v)
        for (let i = 0; i < shape.positions.length; i += 3) colors.push(r, g, b, 1)
        for (const index of shape.indices) indices.push(base + index)
        continue
      }
      const [hex, x, y, z, width, height, depth, lean = 0] = part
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

  return { paint, box, prop, shaped, item, soft, surface, figure, leaves, ball, beam, blockBeam }
}
