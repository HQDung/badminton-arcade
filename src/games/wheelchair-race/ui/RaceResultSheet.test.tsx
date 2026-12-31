/** @vitest-environment happy-dom */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi as mock } from 'vitest'
import { copyFor } from '../../../i18n'
import { vi } from '../../../i18n.vi'
import { defaultRacePrefs } from '../modes/raceModes'
import { RaceResultSheet } from './RaceResultSheet'

const result = { seconds: 42, place: 2, total: 6, playerParticipated: true, drifts: 1, driftBoosts: 1, pinkCarves: 0, tricksLanded: 0 }
const record = { prize: 10, coins: 0, best: null, newBest: false }
function render(text = copyFor.en, overrides: Partial<Parameters<typeof RaceResultSheet>[0]> = {}) {
  return renderToStaticMarkup(createElement(RaceResultSheet, { text, raceResult: result, raceRecord: record, raceMode: 'quick', racePrefs: defaultRacePrefs(), cupStandings: null, raceShortTrial: false, onClose: mock.fn(), onRetry: mock.fn(), ...overrides }))
}
describe('race result', () => {
  for (const text of [copyFor.en, vi]) it('renders normal, failed, auto and trial in each locale', () => {
    expect(render(text)).toContain(text.race.rewardLabel)
    expect(render(text)).toContain(text.race.quickFeedback.pink('1'))
    expect(render(text, { raceMode: 'cup' })).not.toContain(text.race.quickFeedback.pink('1'))
    expect(render(text, { raceResult: { ...result, playerParticipated: false } })).not.toContain(text.race.quickFeedback.pink('1'))
    expect(render(text, { raceResult: { ...result, failed: true } })).toContain(text.race.glideFailDesc)
    expect(render(text, { raceResult: { ...result, playerParticipated: false } })).toContain(text.race.autoFinish)
    const trial = render(text, { raceRecord: null, raceShortTrial: true })
    expect(trial).toContain(text.race.shortTrial)
    expect(trial).toContain(text.race.quickFeedback.pink('1'))
    expect(trial).not.toContain(text.race.rewardLabel)
  })
})

it('wires retry and close callbacks on failure', async () => {
  const { act } = await import('react')
  const { createRoot } = await import('react-dom/client')
  const element = document.createElement('div')
  document.body.appendChild(element)
  const root = createRoot(element)
  const onRetry = mock.fn(), onClose = mock.fn()
  await act(async () => root.render(createElement(RaceResultSheet, { text: copyFor.en, raceResult: { ...result, failed: true }, raceRecord: null, raceMode: 'quick', racePrefs: defaultRacePrefs(), cupStandings: null, raceShortTrial: false, onClose, onRetry })))
  const buttons = Array.from(element.querySelectorAll('button'))
  await act(async () => buttons.find(b => b.textContent === copyFor.en.race.quickRetry)!.click())
  await act(async () => buttons.find(b => b.textContent === copyFor.en.race.thanks)!.click())
  expect(onRetry).toHaveBeenCalledOnce()
  expect(onClose).toHaveBeenCalledOnce()
  await act(async () => root.unmount())
  element.remove()
})

it('wires normal result retry and close', async () => {
  const { act } = await import('react')
  const { createRoot } = await import('react-dom/client')
  const element = document.createElement('div'); document.body.appendChild(element)
  const root = createRoot(element), onRetry = mock.fn(), onClose = mock.fn()
  await act(async () => root.render(createElement(RaceResultSheet, { text: copyFor.en, raceResult: result, raceRecord: record, raceMode: 'quick', racePrefs: defaultRacePrefs(), cupStandings: null, raceShortTrial: false, onClose, onRetry })))
  await act(async () => Array.from(element.querySelectorAll('button')).find(b => b.textContent === copyFor.en.race.playAgain)!.click())
  await act(async () => element.querySelector<HTMLButtonElement>(`button[aria-label="${copyFor.en.race.thanks}"]`)!.click())
  expect(onRetry).toHaveBeenCalledOnce(); expect(onClose).toHaveBeenCalledOnce()
  await act(async () => root.unmount()); element.remove()
})

it('carries the shortcut unlock policy into retry and uses the played preferences for results', async () => {
  const { readFileSync } = await import('node:fs')
  const source = readFileSync(`${process.cwd()}/src/App.tsx`, 'utf8')
  const resultSheet = source.match(/<RaceResultSheet[^\n]+/)?.[0] ?? ''
  expect(resultSheet).toContain('racePrefs={racePlayedPrefs}')
  expect(resultSheet).toContain('respectUnlock: raceRespectUnlock.current')
})
