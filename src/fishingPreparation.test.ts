import { expect, it } from 'vitest'
import { preparationComplete, PREPARATION_TIMEOUT_MS } from './fishingPreparation'
import { adventureHudSnapshot } from './fishingPrompt'
import { pondRun } from './fishing'
it('releases immediately for warm assets or errors, and bounds cold loading', () => {
  expect(preparationComplete(100,100,true,false)).toBe(true)
  expect(preparationComplete(100,101,false,true)).toBe(true)
  expect(preparationComplete(100,100+PREPARATION_TIMEOUT_MS-1,false,false)).toBe(false)
  expect(preparationComplete(100,100+PREPARATION_TIMEOUT_MS,false,false)).toBe(true)
})
it('uses a fresh budget for retries; readiness does not alter run clocks or inputs', () => {
  const run=pondRun(42,{motor:false,album:0},48)
  const before={elapsed:run.elapsed,motion:run.motion,held:run.held,phase:run.phase}
  for(let now=0;now<1800;now+=16) expect(preparationComplete(0,now,false,false)).toBe(false)
  expect({elapsed:run.elapsed,motion:run.motion,held:run.held,phase:run.phase}).toEqual(before)
  expect(preparationComplete(2000,2000,false,false)).toBe(false)
})
it('localizes Twin Carp HUD in VI while preserving EN', () => {
  const run=pondRun(42,{motor:false,album:0},48)
  expect(adventureHudSnapshot(run,'vi').stripPhase).toContain('Cá chép song sinh')
  expect(adventureHudSnapshot(run,'en').stripPhase).toContain('Twin Carp')
})
