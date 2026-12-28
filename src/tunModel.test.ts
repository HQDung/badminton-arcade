import { readFile } from 'node:fs/promises'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import { expect, it, vi } from 'vitest'
import { makeAthlete } from './athlete'
import { changeGender, defaults, type Appearance } from './characterAppearance'
import { judge, makeFeeds } from './games/badminton/gameplay/game'
import { makeGeometry, vector } from './geometry'
import { rallyContact, receiveX } from './games/badminton/gameplay/rally'
import { loadTun } from './tunModel'

it('keeps the fallback on a 404, then mounts Tũn with a rigid arm and working expressions', async () => {
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine)
    scene.useRightHandedSystem = true
    const receiver = new TransformNode('receiver', scene)
    const athlete = makeAthlete(scene, makeGeometry(scene), receiver, true)
    const loaded = vi.fn()
    const fallback = scene.getMeshByName('jersey chest')!
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response(null, { status: 404 }))
    vi.stubGlobal('fetch', fetchMock)
    // The procedural figure is another character: nobody is shown until the model is there, or has failed.
    const missing = loadTun(scene, athlete, loaded)
    expect(fallback.isEnabled()).toBe(false)
    await expect(missing).rejects.toThrow('HTTP 404')
    expect(fallback.isEnabled()).toBe(true)
    expect(loaded).not.toHaveBeenCalled()
    expect(fallback.isVisible).toBe(true)
    expect(scene.getTransformNodeByName('tun')).toBeNull()

    const bytes = await readFile(new URL('./assets/court/people/tun.glb', import.meta.url))
    fetchMock.mockResolvedValueOnce(new Response(new Uint8Array(bytes)))
    await loadTun(scene, athlete, loaded)
    expect(loaded).toHaveBeenCalledOnce()
    expect(fallback.isVisible).toBe(false)
    const joint = (name: string) => scene.getTransformNodeByName(name)!
    expect(joint('racket').parent).toBe(joint('socket_hand_r'))
    const upper = joint('arm_upper_R')
    const lower = joint('arm_lower_R')
    const feed = makeFeeds(428)[0]
    const face = Vector3.Zero()
    const normal = vector(0.24, 0.05, -1).normalize()
    for (const zone of [-1, 0, 1] as const) {
      receiver.position.x = receiveX(zone)
      for (const depth of [-1, 0, 1]) {
        const { x, y, z } = rallyContact(zone, depth)
        for (const side of ['left', 'right'] as const) {
          athlete.pose(0, judge(feed, feed.contact, side), 0, {
            cork: vector(x - receiver.position.x, y, z), normal, age: 0,
          })
          athlete.racketHead(face)
          expect(Vector3.Distance(face, vector(x, y, z))).toBeLessThan(0.05)
          expect(upper.scaling.y).toBe(1)
          expect(lower.scaling.y).toBe(1)
        }
      }
    }

    athlete.walk(0, false)
    const eyes = [joint('eye_L'), joint('eye_R')]
    expect(eyes.every(eye => eye.parent === joint('face_normal'))).toBe(true)
    const heights = eyes.map(mesh => mesh.scaling.y)
    const foot = joint('foot_L').computeWorldMatrix(true).getTranslation()
    athlete.lobbyExpression(2.6, false, false)
    eyes.forEach((mesh, i) => expect(mesh.scaling.y).toBeCloseTo(heights[i] * 0.1))
    expect(joint('head').rotation.y).not.toBe(0)
    expect(joint('foot_L').computeWorldMatrix(true).getTranslation().asArray()).toEqual(foot.asArray())
    athlete.lobbyExpression(2.6, false, true)
    expect(eyes.map(mesh => mesh.scaling.y)).toEqual(heights)
    expect(joint('head').rotation.length()).toBe(0)

    const feather = joint('feather')
    const restZ = feather.rotation.z
    for (const mood of ['fire', 'miss', 'normal'] as const) {
      athlete.setExpression(mood)
      for (const face of ['normal', 'fire', 'miss']) {
        const node = joint(`face_${face}`)
        expect(node.isEnabled()).toBe(face === mood)
        expect(node.scaling.asArray()).toEqual([1, 1, 1])
      }
      expect(feather.rotation.z).toBeCloseTo(restZ - (mood === 'miss' ? Math.PI / 3 : 0))
    }
  } finally {
    vi.unstubAllGlobals()
    engine.dispose()
  }
})

it('gives each arm and trouser leg to its own bones, so no stroke or long step can break a shoulder or a hip', async () => {
  const bytes = await readFile(new URL('./assets/court/people/tun.glb', import.meta.url))
  const size = bytes.readUInt32LE(12)
  const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + size))
  // The body and each garment are meshes of their own, over one skin.
  const skinned: { skin: number; mesh: number }[] = gltf.nodes.filter((node: { skin?: number }) => node.skin !== undefined)
  const names: string[] = gltf.skins[skinned[0].skin].joints.map((joint: number) => gltf.nodes[joint].name)
  let onLegs = 0, onArms = 0
  for (const { attributes } of skinned.flatMap((node) => gltf.meshes[node.mesh].primitives)) {
    const read = (index: number) => {
      const accessor = gltf.accessors[index], view = gltf.bufferViews[accessor.bufferView]
      const width = ({ 5121: 1, 5123: 2, 5126: 4 } as Record<number, number>)[accessor.componentType]
      const start = 28 + size + (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0), stride = view.byteStride ?? width * 4
      return Array.from({ length: accessor.count }, (_, row) => [0, 1, 2, 3].map((column) => {
        const at = start + row * stride + column * width
        return width === 1 ? bytes[at] : width === 2 ? bytes.readUInt16LE(at) : bytes.readFloatLE(at)
      }))
    }
    const joints = read(attributes.JOINTS_0), weights = read(attributes.WEIGHTS_0)
    joints.forEach((row, vertex) => {
      const held = row.filter((_, i) => weights[vertex][i] > 0).map((joint) => names[joint])
      const arm = held.filter((name) => /arm|fore/.test(name))
      if (arm.length) {
        onArms++
        expect(arm).toHaveLength(held.length)
        expect(new Set(arm.map((name) => name.slice(-1))).size).toBe(1)
      }
      const leg = held.filter((name) => /thigh|shin|foot/.test(name))
      if (!leg.length) return
      onLegs++
      expect(leg).toHaveLength(held.length)
      expect(new Set(leg.map((name) => name.slice(-1))).size).toBe(1)
    })
  }
  expect(onLegs).toBeGreaterThan(300)
  expect(onArms).toBeGreaterThan(300)
})

it('hangs every outfit and both builds on the same joints: the racket still meets the shuttle and the shoes stay on the ground', async () => {
  const engine = new NullEngine()
  try {
    const bytes = await readFile(new URL('./assets/court/people/tun.glb', import.meta.url))
    vi.stubGlobal('fetch', vi.fn(async () => new Response(new Uint8Array(bytes))))
    const scene = new Scene(engine)
    scene.useRightHandedSystem = true
    const receiver = new TransformNode('receiver', scene)
    const athlete = makeAthlete(scene, makeGeometry(scene), receiver, true)
    await loadTun(scene, athlete, () => {})
    const headAt = () => { athlete.walk(0, false); return scene.getTransformNodeByName('head')!.computeWorldMatrix(true).getTranslation().y }
    const base = headAt(), feed = makeFeeds(428)[0], face = Vector3.Zero(), normal = vector(0.24, 0.05, -1).normalize()
    const dressed: Appearance = { ...defaults, original: false }
    const looks: Appearance[] = [{ ...defaults, build: 'tall' }, dressed, { ...dressed, build: 'tall' }, { ...changeGender(dressed, 'female'), dress: 'sports-dress' }]
    for (const look of looks) {
      athlete.setAppearance(look)
      const rise = headAt() - base
      if (look.build === 'tall') expect(rise).toBeGreaterThan(0.2)
      else expect(rise).toBeCloseTo(0)
      expect(scene.getTransformNodeByName('bone_footL')!.computeWorldMatrix(true).getTranslation().y).toBeCloseTo(0.08, 1)
      const outfit = scene.getMeshByName('cosmetic body')
      expect(outfit !== null).toBe(!look.original)
      if (outfit) {
        expect(outfit.skeleton).toBe(scene.skeletons[0])
        // Every triangle faces the way its normals point, or the piece shows its dark inside.
        const at = outfit.getVerticesData('position')!, out = outfit.getVerticesData('normal')!, corners = outfit.getIndices()!
        let inside = 0
        for (let i = 0; i < corners.length; i += 3) {
          const [a, b, c] = [0, 1, 2].map((k) => Vector3.FromArray(at, corners[i + k] * 3)), n = Vector3.FromArray(out, corners[i] * 3)
          const plane = Vector3.Cross(c.subtract(a), b.subtract(a))
          if (plane.length() > 1e-9 && Vector3.Dot(plane.normalize(), n) < -0.5) inside++
        }
        expect(inside / (corners.length / 3)).toBeLessThan(0.02)
        // Bones 2 and 3 are the left arm, 4 and 5 the right one: an arm never shares its skin with the chest or the other arm.
        const weights = outfit.getVerticesData('matricesWeights')!, bones = outfit.getVerticesData('matricesIndices')!
        for (let i = 0; i < weights.length; i += 4) {
          expect(weights[i] + weights[i + 1] + weights[i + 2]).toBeCloseTo(1)
          const limbs = new Set([0, 1, 2].filter((k) => weights[i + k] > 0).map((k) => { const bone = bones[i + k]; return bone < 2 || bone > 5 ? 'body' : bone < 4 ? 'left' : 'right' }))
          expect(limbs.size).toBe(1)
        }
      }
      for (const zone of [-1, 0, 1] as const) {
        receiver.position.x = receiveX(zone)
        const { x, y, z } = rallyContact(zone, 0)
        athlete.pose(0, judge(feed, feed.contact, 'right'), 0, { cork: vector(x - receiver.position.x, y, z), normal, age: 0 })
        athlete.racketHead(face)
        expect(Vector3.Distance(face, vector(x, y, z))).toBeLessThan(0.05)
      }
    }
    athlete.setAppearance(defaults)
    expect(headAt()).toBeCloseTo(base)
    expect(scene.getMeshByName('cosmetic body')).toBeNull()
  } finally {
    vi.unstubAllGlobals()
    engine.dispose()
  }
})
