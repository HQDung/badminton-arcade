import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import type { Material } from '@babylonjs/core/Materials/material'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { CreateBox, CreateBoxVertexData } from '@babylonjs/core/Meshes/Builders/boxBuilder'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import type { Scene } from '@babylonjs/core/scene'

export const vector = (x: number, y: number, z: number) => new Vector3(x, y, z)
export const color = Color3.FromHexString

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
    const mesh = CreateBox(name, { width, height, depth }, scene)
    mesh.position.set(x, y, z)
    mesh.material = material
    return mesh
  }

  function boxData(x: number, y: number, z: number,
    width: number, height: number, depth: number, yaw = 0, hex?: string) {
    const data = CreateBoxVertexData({ width, height, depth })
    data.transform(Matrix.Compose(Vector3.One(), Quaternion.RotationYawPitchRoll(yaw, 0, 0), new Vector3(x, y, z)))
    if (hex) {
      const { r, g, b } = Color3.FromHexString(hex)
      const colors = new Float32Array((data.positions!.length / 3) * 4)
      for (let index = 0; index < colors.length; index += 4) colors.set([r, g, b, 1], index)
      data.colors = colors
    }
    return data
  }

  function meshFromData(name: string, parts: VertexData[], material: Material) {
    const mesh = new Mesh(name, scene)
    if (parts.length) {
      const [first, ...rest] = parts
      first.merge(rest, true)
      first.applyToMesh(mesh)
    }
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

  return { paint, box, boxData, meshFromData, ball, beam, blockBeam }
}
