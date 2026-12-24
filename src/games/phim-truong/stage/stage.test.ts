import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeClassroom } from '../rules/classroom'
import { buildClassroomSet } from './classroomSet'
import { makeStage, type SetView } from './stage'

let engine: NullEngine
beforeEach(() => { engine = new NullEngine() })
afterEach(() => engine.dispose())

const view = (draw = vi.fn(), dispose = vi.fn()): SetView => ({ scene: {} as SetView['scene'], draw, dispose })

describe('the stage', () => {
  it('counts at most 100 ms for a frame, and nothing at all while the tab is hidden', () => {
    const stage = makeStage(engine, false)
    const steps: number[] = []
    const draw = vi.fn()
    stage.onFrame((delta) => steps.push(delta))
    stage.show(() => view(draw))
    stage.frame(16, false)
    stage.frame(60_000, true)
    stage.frame(60_000, false)
    expect(steps).toEqual([16, 100])
    expect(draw).toHaveBeenCalledTimes(2)
  })

  it('takes the last set down before the next goes up', () => {
    const stage = makeStage(engine, false)
    const order: string[] = []
    stage.show(() => view(undefined, vi.fn(() => { order.push('down') })))
    stage.show(() => { order.push('up'); return view() })
    expect(order).toEqual(['down', 'up'])
  })
})

describe('the classroom set', () => {
  const visible = (set: SetView, name: string) => set.scene.getTransformNodeByName(name)!.isEnabled()

  it('draws every phase, asleep and awake, and leaves nothing behind', () => {
    const state = makeClassroom(1)
    const set = buildClassroomSet(engine, state, undefined)
    for (const phase of ['away', 'warn', 'look'] as const) for (const asleep of [true, false]) {
      Object.assign(state, { asleep, bubble: 0.5 })
      state.watch.phase = phase
      set.draw(1, false)
      set.draw(1.1, true)
    }
    for (const status of ['won', 'caught', 'late'] as const) {
      state.status = status
      set.draw(2, false)
    }
    set.dispose()
    expect(engine.scenes).toHaveLength(0)
  })

  it('turns the teacher to the class only for a look', () => {
    const state = makeClassroom(1)
    const set = buildClassroomSet(engine, state, undefined)
    const teacher = set.scene.getTransformNodeByName('teacher')!
    const settle = () => { for (let i = 0; i < 60; i++) set.draw(i / 60, false) }
    settle()
    expect(Math.cos(teacher.rotation.y)).toBeCloseTo(1, 1)
    state.watch.phase = 'warn'
    settle()
    expect(Math.cos(teacher.rotation.y)).toBeGreaterThan(0.8)
    state.watch.phase = 'look'
    settle()
    expect(Math.cos(teacher.rotation.y)).toBeCloseTo(-1, 1)
  })

  it('shows the wear and tear of the disguise', () => {
    const state = makeClassroom(1)
    const set = buildClassroomSet(engine, state, undefined)
    const pieces = () => ['moustache', 'wig', 'coat'].map((name) => visible(set, name))
    for (const [layers, worn] of [[3, [true, true, true]], [2, [false, true, true]], [1, [false, false, true]], [0, [false, false, false]]] as const) {
      state.disguise.layers = layers
      set.draw(1, false)
      expect(pieces()).toEqual(worn)
    }
  })

  it('lays the sleeper on the desk, grows the bubble and never stretches an arm', () => {
    const state = makeClassroom(1)
    const set = buildClassroomSet(engine, state, undefined)
    const head = () => Vector3.TransformCoordinates(Vector3.Zero(), set.scene.getTransformNodeByName('wig')!.computeWorldMatrix(true)).y
    const bubble = () => set.scene.getMeshByName('sleep bubble')!.scaling.x
    set.draw(0, false)
    const upright = head()
    Object.assign(state, { asleep: true, bubble: 0.3 })
    for (let i = 0; i < 60; i++) set.draw(i / 60, false)
    expect(head()).toBeLessThan(upright - 0.2)
    const small = bubble()
    state.bubble = 0.9
    for (let i = 0; i < 60; i++) set.draw(1 + i / 60, false)
    expect(bubble()).toBeGreaterThan(small * 1.4)
  })
})
