import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { AssetContainer } from '@babylonjs/core/assetContainer'
import type { Scene } from '@babylonjs/core/scene'
import { concertAudience, type ConcertAudienceMember } from '../layout'
import { fillAudiencePose, type ConcertMode } from './math'
import type { makeGeometry } from '../../../geometry'
import { cutData, roundedRect } from '../../../roundShapes'
import type { ConcertAssetLoader } from './stage'

const banners = [
  { indices: [5, 9], text: 'jack 5 củ', icon: '🥔', color: '#ffe297', url: new URL('../../../assets/concert/soft/banner-yellow.glb', import.meta.url).href },
  { indices: [4, 8], text: 'a ơi, con anh nè', icon: '👶', color: '#ffa8ca', url: new URL('../../../assets/concert/soft/banner-pink.glb', import.meta.url).href },
] as const
const bannerPhases = new Map<ConcertAudienceMember, number>()
for (const [index, banner] of banners.entries()) {
  for (const memberIndex of banner.indices) bannerPhases.set(concertAudience[memberIndex]!, index === 0 ? 1.9 : 0)
}

export function crowdPropPhase(member: ConcertAudienceMember) {
  return bannerPhases.get(member) ?? member.phase
}

const phoneIndices = [17, 22, 31]
const phoneUrl = new URL('../../../assets/concert/soft/phone.glb', import.meta.url).href
const propMembers = new Set([...banners.flatMap(banner => banner.indices), ...phoneIndices].map(index => concertAudience[index]!))

export function hasCrowdProp(member: ConcertAudienceMember) {
  return propMembers.has(member)
}

function bannerInk(scene: Scene, banner: typeof banners[number]) {
  const material = new StandardMaterial(banner.text, scene)
  material.diffuseColor = Color3.FromHexString(banner.color)
  material.specularColor.set(0, 0, 0)
  if (typeof document === 'undefined') return material

  const width = 1024
  const height = 272
  const texture = new DynamicTexture(banner.text, { width, height }, scene, true)
  const ctx = texture.getContext() as CanvasRenderingContext2D
  ctx.fillStyle = banner.color
  ctx.fillRect(0, 0, width, height)
  ctx.strokeStyle = '#8c4f5140'
  ctx.lineWidth = 6
  ctx.strokeRect(11, 11, width - 22, height - 22)
  ctx.strokeStyle = '#fff7df'
  ctx.lineWidth = 3
  ctx.setLineDash([8, 6])
  ctx.strokeRect(19, 19, width - 38, height - 38)
  ctx.font = '900 112px ui-rounded, "Arial Rounded MT Bold", "Trebuchet MS", sans-serif'
  ctx.textBaseline = 'middle'
  const textWidth = Math.min(795, ctx.measureText(banner.text).width)
  const x = (width - textWidth - 125) / 2
  ctx.fillStyle = '#421033'
  ctx.fillText(banner.text, x, height / 2 + 8, textWidth)
  ctx.font = '104px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif'
  ctx.fillText(banner.icon, x + textWidth + 16, height / 2 + 6, 109)
  texture.update(false)
  // Keep the printed colors readable independently of the plaza lights.
  material.disableLighting = true
  material.diffuseColor.set(0, 0, 0)
  texture.level = 0.88
  material.emissiveTexture = texture
  return material
}

export function makeConcertCrowdProps(scene: Scene, parent: TransformNode, geometry: ReturnType<typeof makeGeometry>) {
  const skin = new StandardMaterial('concert raised hands', scene)
  skin.diffuseColor = Color3.FromHexString('#d8a27c')
  skin.specularColor.set(0, 0, 0)
  const phoneMaterial = new StandardMaterial('concert phone fallback', scene)
  phoneMaterial.diffuseColor.set(0.12, 0.18, 0.25)

  function arm(member: ConcertAudienceMember, x: number, y: number, z: number, root: TransformNode) {
    const shoulderX = member.x + Math.sign(x - member.x) * 0.14 - root.position.x
    const shoulderY = 0.45 + (0.72 * 1.165 - 0.47) * member.scale - root.position.y
    const shoulderZ = member.z - root.position.z
    const hand = CreateSphere('concert prop grip', { diameter: 0.11, segments: 5 }, scene)
    hand.position.set(x - root.position.x, y - root.position.y, z - root.position.z)
    const sleeve = CreateSphere('concert raised arm', { diameter: 1, segments: 5 }, scene)
    const dx = hand.position.x - shoulderX
    const dy = hand.position.y - shoulderY
    const dz = hand.position.z - shoulderZ
    sleeve.position.set(shoulderX + dx / 2, shoulderY + dy / 2, shoulderZ + dz / 2)
    sleeve.scaling.set(0.115, Math.hypot(dx, dy, dz) + 0.12, 0.115)
    sleeve.rotation.set(Math.atan2(dz, Math.hypot(dx, dy)), 0, -Math.atan2(dx, dy))
    for (const mesh of [hand, sleeve]) {
      mesh.material = skin
      mesh.parent = root
      mesh.isPickable = false
    }
  }

  const signs = banners.map(banner => {
    const left = concertAudience[banner.indices[0]]!
    const right = concertAudience[banner.indices[1]]!
    const root = new TransformNode(banner.text, scene)
    root.parent = parent
    root.position.set((left.x + right.x) / 2, 1.78, left.z + 0.16)
    const halfWidth = Math.abs(right.x - left.x) / 2 - 0.11
    const visual = new TransformNode('concert banner cloth', scene)
    visual.parent = root
    visual.scaling.set(halfWidth * 1.38, 1.65, 1.25)
    const material = bannerInk(scene, banner)
    const fallback = [-1, 1].map(side => {
      const plane = CreatePlane('concert banner fallback', { width: 2, height: 0.525 }, scene)
      plane.setVerticesData(VertexBuffer.UVKind, [1, 1, 0, 1, 0, 0, 1, 0])
      plane.parent = visual
      plane.position.set(0, 0.0275, side * 0.002)
      plane.rotation.y = side === 1 ? Math.PI : 0
      plane.material = material
      plane.isPickable = false
      return plane
    })
    for (const member of [left, right]) {
      const x = root.position.x + Math.sign(member.x - root.position.x) * halfWidth * 1.12
      arm(member, x, root.position.y - 0.36, root.position.z, root)
    }
    return { root, visual, material, fallback, banner, phase: crowdPropPhase(left) }
  })

  const phones = phoneIndices.map(index => {
    const member = concertAudience[index]!
    const root = new TransformNode('concert recording fan prop', scene)
    root.parent = parent
    root.position.set(member.x + 0.14, 1.3, member.z + 0.22)
    const visual = new TransformNode('concert phone model', scene)
    visual.parent = root
    visual.rotation.y = member.yaw + Math.PI
    const fallback = geometry.surface('concert phone fallback', [cutData(roundedRect(0.08, 0.15, 0.012, 3), 0.011)], phoneMaterial)
    fallback.parent = visual
    fallback.material = phoneMaterial
    fallback.isPickable = false
    arm(member, root.position.x, root.position.y - 0.045, root.position.z, root)
    return { root, visual, fallback, phase: member.phase }
  })

  const assets: AssetContainer[] = []
  const pose = { bob: 0, glow: 0, stick: 0, sway: 0 }
  return {
    update(now: number, mode: ConcertMode, resting: boolean, reduced: boolean) {
      for (const sign of signs) {
        fillAudiencePose(pose, now, sign.phase, mode, reduced)
        sign.root.position.y = (resting ? 1.73 : 1.78) + pose.bob
      }
      for (const phone of phones) {
        fillAudiencePose(pose, now, phone.phase, mode, reduced)
        phone.root.position.y = 1.3 + pose.bob
        phone.visual.rotation.z = pose.stick * 0.16
      }
    },
    dispose() {
      for (const asset of assets) asset.dispose()
    },
    async load(loadAsset: ConcertAssetLoader, isDisposed: () => boolean) {
      await Promise.all([
        ...signs.map(async ({ banner, fallback, material, visual }) => {
          const asset = await loadAsset(scene, banner.url)
          if (isDisposed()) { asset.dispose(); return }
          assets.push(asset)
          asset.addAllToScene()
          for (const node of asset.rootNodes) node.parent = visual
          for (const mesh of asset.meshes) {
            mesh.isPickable = false
            if (mesh.getTotalVertices()) mesh.material = material
          }
          for (const plane of fallback) plane.setEnabled(false)
        }),
        (async () => {
          const asset = await loadAsset(scene, phoneUrl)
          if (isDisposed()) { asset.dispose(); return }
          assets.push(asset)
          for (const { visual, fallback } of phones) {
            asset.instantiateModelsToScene(undefined, false, { doNotInstantiate: true })
              .rootNodes.forEach(node => {
                node.parent = visual
                for (const mesh of node.getChildMeshes()) mesh.isPickable = false
              })
            fallback.setEnabled(false)
          }
        })(),
      ])
    },
  }
}
