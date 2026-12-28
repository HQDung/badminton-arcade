import type {FishingRun} from './fishing.hot'
/** Cancellation is not a timed release and must not create a pull verdict. */
export function cancelFishingHold(run:FishingRun){run.held=false;run.holdAt=undefined;run.holdAngle=undefined}
