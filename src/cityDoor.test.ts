import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Scene } from '@babylonjs/core/scene'
import { expect, it } from 'vitest'
import { makeCityDoor } from './cityDoor'
import { parkPlantIds } from './friends'
import { makeGeometry } from './geometry'
import { makeSeeThrough } from './seeThrough'
import { seeThrough } from './seeThrough.hot'
import { farGate as cityDoor } from './gateLayout'

it('shows a pot for everyone who came along, without piling up meshes', () => {
  const scene = new Scene(new NullEngine())
  scene.useRightHandedSystem = true
  scene.activeCamera = new FreeCamera('eye', new Vector3(cityDoor.x, 4, cityDoor.z + 8), scene)
  makeSeeThrough(scene)
  const door = makeCityDoor(scene, makeGeometry(scene)), all = scene.meshes.length
  const grown = () => scene.meshes.filter((m) => m.name.startsWith('door plant') && m.isEnabled()).map((m) => m.name.split(' ')[2])
  const shoots = () => scene.meshes.filter((m) => m.name.startsWith('door shoot') && m.isEnabled()).length
  for (const ids of [[], ['ot', 'sen', 'chuoi'], parkPlantIds, ['ot']] as const) {
    door.setPots(ids)
    expect(grown().sort()).toEqual([...ids].sort())
    expect(shoots()).toBe(6 - ids.length)
    expect(scene.meshes).toHaveLength(all)
  }
  const lamps = scene.meshes.find((m) => m.name === 'door lamps')!, dark = lamps.material
  door.setLit(true)
  expect(lamps.material).not.toBe(dark)
  door.setLit(false)
  expect(lamps.material).toBe(dark)
  expect(scene.meshes).toHaveLength(all)
  // Whatever stands between the camera and the walker can turn see-through.
  for (const mesh of scene.meshes.filter((m) => m.name.startsWith('door'))) expect(mesh.material?.pluginManager?.getPlugin('SeeThrough'), mesh.name).toBeTruthy()
})

it('stays whole for whoever stands in front of it, and fades for whoever is behind it', () => {
  const scene = new Scene(new NullEngine())
  scene.useRightHandedSystem = true
  scene.activeCamera = new FreeCamera('eye', new Vector3(cityDoor.x, 4, cityDoor.z + 8), scene)
  const effect = makeSeeThrough(scene)
  makeCityDoor(scene, makeGeometry(scene))
  const fading = (z: number) => {
    for (let i = 0; i < 40; i++) effect.step({ x: cityDoor.x + 0.1, y: 3.2, z: cityDoor.z + 7 }, { x: cityDoor.x, y: 0.04, z }, true, 0.05)
    return Array.from(seeThrough.fade).filter((v) => v > 0.5).length
  }
  expect(fading(cityDoor.z + 0.6)).toBe(0)
  expect(fading(cityDoor.z - 1.2)).toBeGreaterThan(0)
})
