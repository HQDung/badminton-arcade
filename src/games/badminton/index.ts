/**
 * Narrow public surface for the Badminton feature.
 *
 * Keep this barrel free of eager Babylon/3D scene imports so callers that only
 * need pure match rules, timing helpers, or lazy UI loaders never pull the 3D
 * court renderer into the initial bundle.
 */
export { makeCourtClock } from './app/courtClock'

export {
  canDragCourtX,
  courtGestureAxis,
  courtReleaseSwings,
  courtSwipeAxes,
  courtSwipeDirection,
  courtSwipeMinDistance,
  courtTapSlop,
  resolveCourtGesture,
  type CourtGestureOutcome,
  type CourtSwipe,
  type GestureStep,
} from './app/courtGesture'

export {
  gateApproachRadius,
  initialCourtMenu,
  nearSinglesGate,
  parseRoomParam,
  pvpMessageText,
  type CourtMenuState,
  type CourtMenuStep,
  type PvpMessage,
  type PvpStatus,
} from './app/courtMenu'

export {
  gripSettingKey,
  legacyGripQuestKey,
  lilacGrip,
  readGrip,
  trailPaletteForGrip,
  type Grip,
  type TrailPalette,
} from './app/grip'

export {
  playbackRate,
  replayDuration,
  replayFrame,
  replayStart,
} from './app/shotPractice'

export {
  incoming,
  isPerfect,
  judge,
  makeFeeds,
  returning,
  summarize,
  timingWindowFor,
  type Feed,
  type Shot,
  type Side,
} from './gameplay/game'

export {
  baseline,
  lineCallAt,
  makeRallyMatch,
  missReason,
  predictionFloorPoint,
  quickPlayGoal,
  rallyContact,
  rallyShuttle,
  receiveSpacing,
  singlesSideline,
} from './gameplay/rally'

export {
  shooterPerfectWindowMs,
  streakTimingWindows,
} from './gameplay/timingWindows'

export {
  PVP_CONTACT_Y,
  PVP_FAR_Z,
  PVP_NEAR_Z,
  pvpCountdownLabel,
  pvpShuttlePoint,
  pvpTimingCue,
  viewCornerX,
  viewSide,
} from './multiplayer/pvpScene'

export const loadShotReview = () => import('./ui/ShotReview')
