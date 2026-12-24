import { describe, expect, it, vi } from 'vitest'
import type { AudioCore } from '../../audioEngine'
import { makeClassroom } from './rules/classroom'
import { makeMuseum } from './rules/museum'
import { createFilmSetPlayer, filmSetSounds, makeCues, type FilmSetSound } from './sound'

const core = (context: { currentTime: number } | undefined, muted = false) => ({
  getContext: () => context, isMuted: () => muted, unlock: vi.fn(), layer: vi.fn(),
}) as unknown as AudioCore & { layer: ReturnType<typeof vi.fn> }

describe('the sounds of the show', () => {
  it('makes every sound, and none without a context or while muted', () => {
    for (const event of filmSetSounds) {
      const on = core({ currentTime: 1 })
      createFilmSetPlayer(on)(event)
      expect(on.layer.mock.calls.length, event).toBeGreaterThan(0)
      for (const off of [core(undefined), core({ currentTime: 1 }, true)]) {
        createFilmSetPlayer(off)(event)
        expect(off.layer).not.toHaveBeenCalled()
      }
    }
  })

  it('lets the chalk squeak, stop as the warning, and the teacher turn', () => {
    const heard: FilmSetSound[] = []
    const cue = makeCues((event) => heard.push(event))
    const state = makeClassroom(1)
    for (let t = 0; t < 1000; t += 50) cue('classroom', state, 50)
    expect(heard.length).toBeGreaterThanOrEqual(3)
    expect(new Set(heard)).toEqual(new Set(['chalk']))
    heard.length = 0
    state.watch.phase = 'warn'
    for (let t = 0; t < 800; t += 50) cue('classroom', state, 50)
    state.watch.phase = 'look'
    for (let t = 0; t < 800; t += 50) cue('classroom', state, 50)
    expect(heard).toEqual(['chalkStop', 'look'])
  })

  it('warns in the museum with keys, and lets a statue sneeze on every third look', () => {
    const heard: FilmSetSound[] = []
    const cue = makeCues((event) => heard.push(event))
    const state = makeMuseum(1)
    for (let look = 0; look < 6; look++) for (const phase of ['away', 'warn', 'look'] as const) {
      state.watch.phase = phase
      for (let t = 0; t < 1000; t += 50) cue('museum', state, 50)
    }
    expect(heard.filter((event) => event === 'keys')).toHaveLength(6)
    expect(heard.filter((event) => event === 'sneeze')).toHaveLength(2)
  })

  it('counts the looks afresh in every round, as the picture does', () => {
    const heard: FilmSetSound[] = []
    const cue = makeCues((event) => heard.push(event))
    const state = makeMuseum(1)
    const looks = (count: number) => {
      for (let look = 0; look < count; look++) for (const phase of ['away', 'look'] as const) {
        state.watch.phase = phase
        for (let t = 0; t < 1000; t += 50) cue('museum', state, 50)
      }
    }
    looks(2)
    cue('museum', { ...state, status: 'caught' }, 50)
    looks(2)
    expect(heard).not.toContain('sneeze')
    looks(1)
    expect(heard).toContain('sneeze')
  })

  it('tells a drop and the end of a round once each', () => {
    for (const [status, sound] of [['won', 'win'], ['caught', 'caught'], ['late', 'caught']] as const) {
      const heard: FilmSetSound[] = []
      const cue = makeCues((event) => heard.push(event))
      const state = makeClassroom(1)
      cue('classroom', { ...state, dropped: true }, 16)
      heard.splice(0, heard.length, ...heard.filter((event) => event !== 'chalk'))
      cue('classroom', { ...state, status }, 16)
      cue('classroom', { ...state, status }, 16)
      expect(heard).toEqual(['drop', sound])
    }
  })
})
