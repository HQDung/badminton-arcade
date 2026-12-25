import { expect, it } from 'vitest'
import { rodRequirements, rodUnlockStage } from '../gameplay/fishingRods'
import { rewardStages } from '../modes/pond/adventure'
it('uses actual remaining rewards before, at and after every unlock', () => {
 for(let skin=1;skin<rodRequirements.length;skin++) {
  const n=rodRequirements[skin]
  expect(rodUnlockStage([],0,skin)).toBe(rewardStages[n-1])
  expect(rodUnlockStage([],n-1,skin)).toBe(rewardStages[0])
  expect(rodUnlockStage([],n,skin)).toBe(0)
  expect(rodUnlockStage([],n+1,skin)).toBe(0)
  const badges:number[]=[]; badges[rewardStages[0]-1]=1
  expect(rodUnlockStage(badges,n-1,skin)).toBe(rewardStages[1])
 }
})
