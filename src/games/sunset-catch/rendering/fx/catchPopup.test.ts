import { describe, expect, it } from 'vitest'
import { addCatchPopup, createCatchPopupPool, estimateWeightKg, type CatchPopupEvent } from './catchPopup'
import { updateCatchPopups } from './catchPopup.hot'

const event: CatchPopupEvent = { cm: 42, points: 250, kind: 'gold', rarity: 'common', previousRecordCm: 40, locale: 'vi', labels: { record: 'Kỷ lục mới', cm: 'cm', kg: 'kg' }, now: 0, x: 100, y: 100 }
describe('catch popup', () => {
  it('estimates by species and cubic length, with a visible minimum', () => {
    expect(estimateWeightKg('gold', 49)).toBeCloseTo(1.5)
    expect(estimateWeightKg('gold', 24.5)).toBeCloseTo(1.5 / 8)
    expect(estimateWeightKg('minnow', 1)).toBe(0.01)
  })
  it('localizes weight and animates record and points', () => {
    const pool = createCatchPopupPool(); addCatchPopup(pool, event)
    expect(pool[0].text).toContain('~0,94 kg')
    expect(pool[0].recordLabel).toBe('Kỷ lục mới')
    updateCatchPopups(pool, 200, false)
    expect(pool[0].displayPoints).toBe(125)
    updateCatchPopups(pool, 400, false)
    expect(pool[0].displayPoints).toBe(250)
    expect(pool[0].offsetY).toBeCloseTo(-16)
    updateCatchPopups(pool, 900, false)
    expect(pool[0].active).toBe(false)
  })
  it('limits slots, replaces oldest and honors reduced motion', () => {
    const pool = createCatchPopupPool()
    for (let now = 0; now < 4; now++) addCatchPopup(pool, { ...event, now, previousRecordCm: 42, rarity: 'rare' })
    expect(pool.filter(p => p.active)).toHaveLength(3)
    expect(pool[0].started).toBe(3)
    expect(pool[0].color).toBe('#bca5ff')
    updateCatchPopups(pool, 100, true)
    expect(pool[0].displayPoints).toBe(250)
    expect(pool[0].alpha).toBe(1)
    expect(Math.abs(pool[0].offsetY)).toBe(0)
  })
})

it('chooses the left candidate when the right flight area is occupied', async () => {
  const { choosePopupPosition } = await import('./catchPopup')
  const pool = createCatchPopupPool()
  const p = choosePopupPosition(pool, 0, 640, 200, 700, [{left:350,right:640,top:200,bottom:700}])
  expect(p.x).toBe(256)
  expect(choosePopupPosition(pool, 0, 640, 200, 700, []).x).toBe(624)
})
it('suppresses only matching active catch details for the popup lifetime', async () => {
  const { catchPopupActive } = await import('./catchPopup')
  expect(catchPopupActive(10,10,899,0)).toBe(true)
  expect(catchPopupActive(10,10,900,0)).toBe(false)
  expect(catchPopupActive(11,10,20,0)).toBe(false)
})
it('retains the final catch only for the same winning non-boss run and feedback event', async () => {
  const { finalCatchPopupFor } = await import('./catchPopup')
  const run = {}, record = { run, feedbackAt:11290, text:'12 cm · ~0,01 kg', points:50, recordLabel:'Kỷ lục mới' }
  expect(finalCatchPopupFor(record,run,11290,true,false)).toBe(record)
  expect(finalCatchPopupFor(record,{},11290,true,false)).toBeNull()
  expect(finalCatchPopupFor(record,run,11291,true,false)).toBeNull()
  expect(finalCatchPopupFor(record,run,11290,false,false)).toBeNull()
  expect(finalCatchPopupFor(record,run,11290,true,true)).toBeNull()
})
it('loads localized record labels from the UI dictionaries', async () => {
  const { loadCopy } = await import('../../../../i18n')
  expect((await loadCopy('en')).catchPopup.record).toBe('New record')
  expect((await loadCopy('vi')).catchPopup.record).toBe('Kỷ lục mới')
})
