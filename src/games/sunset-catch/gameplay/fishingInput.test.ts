import {expect,it} from 'vitest'
import {makeFishingRun} from './fishing'
import {cancelFishingHold} from './fishingInput'
it('cancels hold without fabricating a release timestamp or advancing the run',()=>{
 const run=makeFishingRun(42);run.phase='fight';run.held=true;run.motion=1234;run.releasedAt=800
 const elapsed=run.elapsed,score=run.score
 cancelFishingHold(run);cancelFishingHold(run)
 expect(run.held).toBe(false);expect(run.releasedAt).toBe(800);expect(run.motion).toBe(1234);expect(run.elapsed).toBe(elapsed);expect(run.score).toBe(score)
})
