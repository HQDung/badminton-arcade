import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { vector } from './geometry'
import type { makeGeometry } from './geometry'
import type { Point } from './game'
import type { LineEnd, RallyResult } from './rally'

export function makeOfficials(scene: Scene, { paint, box, ball, beam }: ReturnType<typeof makeGeometry>) {
  const root = new TransformNode('court officials', scene)
  const umpire = new TransformNode('umpire seat position', scene)
  umpire.parent = root
  umpire.position.set(3.52, 0, -0.26)
  const blazer = paint('official jacket', '#375574', 0.2)
  const pants = paint('official trousers', '#2b4445')
  const skin = paint('official skin', '#b4775b')
  const cap = paint('official cap', '#d0e1d5', 0.14)
  const chair = paint('line chair', '#3c5355')
  const flagCloth = paint('inside line flag', '#deffc1', 0.68)
  const outCloth = paint('outside line flag', '#ffb477', 0.68)

  function makeJudge(end: LineEnd, x: number, z: number) {
    const base = new TransformNode(`line judge ${end}`, scene)
    base.parent = root
    base.position.set(x, 0, z)
    base.rotation.y = end === 'near' ? 2.12 : 0
    box('line chair seat', 0, 0.42, 0, 0.42, 0.068, 0.4, chair).parent = base
    box('line chair base', 0, 0.21, 0, 0.28, 0.42, 0.24, chair).parent = base
    box('line chair back', 0, 0.66, -0.18, 0.39, 0.43, 0.06, chair).parent = base
    ball('line judge torso', 0, 0.63, 0, 0.33, 0.42, 0.23, blazer).parent = base
    const head = new TransformNode('line judge head', scene)
    head.parent = base
    head.position.set(0, 0.91, 0)
    ball('line judge face', 0, 0.075, 0, 0.22, 0.25, 0.21, skin).parent = head
    ball('line judge cap', 0, 0.167, 0.012, 0.24, 0.12, 0.23, cap).parent = head
    box('line judge cap brim', 0, 0.135, 0.11, 0.186, 0.018, 0.09, cap).parent = head
    const arms = [-1, 1].map((side) => {
      beam('line judge thigh', vector(side * 0.09, 0.48, 0), vector(side * 0.10, 0.42, 0.29), 0.125, pants).parent = base
      beam('line judge shin', vector(side * 0.10, 0.42, 0.29), vector(side * 0.11, 0.07, 0.3), 0.095, pants).parent = base
      const arm = new TransformNode('line judge arm', scene)
      arm.parent = base
      arm.position.set(side * 0.157, 0.74, 0)
      beam('line judge sleeve', vector(0, 0, 0), vector(side * 0.045, -0.22, 0.075), 0.099, blazer).parent = arm
      ball('line judge hand', side * 0.045, -0.225, 0.075, 0.081, 0.084, 0.075, skin).parent = arm
      return arm
    })
    const flag = box('line judge signal', 0, -0.274, 0.125, 0.24, 0.17, 0.025, flagCloth)
    flag.parent = arms[1]
    flag.setEnabled(false)
    return { end, base, head, arms, flag }
  }

  const judges = [makeJudge('near', -2.88, 4.4), makeJudge('far', -2.85, -7.07)]
  function pose(point: Point, at: number, result: RallyResult | undefined, simplified: boolean) {
    const age = result ? at - result.at : -1
    const amount = age < 0 || age >= 1400 ? 0
      : simplified ? 1 : Math.min(1, age / 90, (1400 - age) / 275)
    for (const { end, base, head, arms, flag } of judges) {
      const yaw = Math.atan2(point.x - base.position.x, point.z - base.position.z) - base.rotation.y
      head.rotation.y = simplified ? 0 : Math.max(-0.88, Math.min(0.88, Math.atan2(Math.sin(yaw), Math.cos(yaw))))
      const call = end === result?.lineCall?.end ? result.lineCall : undefined
      const signal = call ? amount : 0
      arms[0].rotation.z = call && !call.inside ? -1.35 * signal : 0
      arms[1].rotation.z = (call?.inside ? 0.28 : 1.35) * signal
      arms[1].rotation.x = (call?.inside ? -1.15 : -0.08) * signal
      flag.setEnabled(signal > 0.08)
      if (call) flag.material = call.inside ? flagCloth : outCloth
    }
  }

  return { umpire, pose, setEnabled: (on: boolean) => root.setEnabled(on) }
}
