import { expect, it } from 'vitest'
import { fishingCopy } from './fishingI18n'
it('uses singular/plural English forms for goalPerfects and goalMisses (0/1/2) and keeps Vietnamese unchanged', () => {
 const en = fishingCopy('en').result
 expect(en.goalPerfects(0)).toBe('Next goal: 0 Perfect catches')
 expect(en.goalPerfects(1)).toBe('Next goal: 1 Perfect catch')
 expect(en.goalPerfects(2)).toBe('Next goal: 2 Perfect catches')
 expect(en.goalMisses(0)).toBe('Next goal: at most 0 missed casts')
 expect(en.goalMisses(1)).toBe('Next goal: at most 1 missed cast')
 expect(en.goalMisses(2)).toBe('Next goal: at most 2 missed casts')

 const vi = fishingCopy('vi').result
 expect(vi.goalPerfects(0)).toBe('Mục tiêu tới: 0 lần bắt Perfect')
 expect(vi.goalPerfects(1)).toBe('Mục tiêu tới: 1 lần bắt Perfect')
 expect(vi.goalPerfects(2)).toBe('Mục tiêu tới: 2 lần bắt Perfect')
 expect(vi.goalMisses(0)).toBe('Mục tiêu tới: trượt tối đa 0 lần')
 expect(vi.goalMisses(1)).toBe('Mục tiêu tới: trượt tối đa 1 lần')
 expect(vi.goalMisses(2)).toBe('Mục tiêu tới: trượt tối đa 2 lần')
})
import {sunsetText,sunsetPower} from './sunsetLocale'
it('localizes generated twin instructions without changing English',()=>{
 const tip='Tap the glowing twin. 4 clean pulls.'
 expect(sunsetText(tip,'en')).toBe(tip)
 expect(sunsetText(tip,'vi')).toBe('Chạm cá song sinh có vòng sáng, bỏ qua cá mồi nhạt màu. 4 nhịp kéo chuẩn.')
 expect(sunsetText('Catch Seahorse','vi')).toBe('Bắt Cá ngựa')
 expect(sunsetPower('shield','vi').name).toBe('Khiên')
})

import { pondStages } from '../modes/pond/pond.hot'
import { areas } from '../modes/pond/adventure'
import { tools } from '../modes/voyage/voyage'
it('covers every route label, tool and coast instruction without altering English or numeric values', () => {
 const strings = new Set<string>()
 for(const stage of pondStages) {
  for(const value of [stage.name,stage.goal,stage.tip]) if(value) strings.add(value)
  if(stage.coast) for(const key of ['name','species','lesson','task','hint','boss','tell'] as const) {
   const value=(stage.coast as unknown as Record<string,unknown>)[key]
   if(typeof value==='string' && value) strings.add(value)
  }
 }
 for(const area of areas) strings.add(area.name)
 for(const tool of Object.values(tools)) {strings.add(tool[0]);strings.add(tool[1])}
 const missing=[...strings].filter(text=>sunsetText(text,'vi')===text)
 expect(missing).toEqual([])
 for(const text of strings) {
  expect(sunsetText(text,'en')).toBe(text)
  // Translators may spell English 'two' as 2; every explicit source value must survive.
  for(const number of text.match(/\d+(?:\.\d+)?/g) ?? []) expect(sunsetText(text,'vi').match(/\d+(?:\.\d+)?/g) ?? [],text).toContain(number)
 }
})
