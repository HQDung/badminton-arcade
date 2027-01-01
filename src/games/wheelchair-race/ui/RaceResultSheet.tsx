import { Sheet } from '../../../Sheet'
import { RaceModeIcon } from '../../../actionIcons'
import { TrophyIcon } from '../../../icons'
import type { Copy } from '../../../i18n'
import type { RaceResult } from '../app/cityRace'
import type { RaceRecordSummary } from '../app/raceSession'
import { medalForTime, type RacePrefs, type RaceMode, type CupStandings } from '../modes/raceModes'
import { formatRaceClock } from '../track/grandPrix'
import { quickRacePersonalGoal } from '../gameplay/personalGoal'

export function RaceResultSheet({ text, raceResult, raceRecord, raceMode, racePrefs, cupStandings, raceShortTrial, debugDrive, onClose, onRetry }: { text: Copy; raceResult: RaceResult; raceRecord: RaceRecordSummary | null; raceMode: RaceMode; racePrefs: RacePrefs; cupStandings: CupStandings | null; raceShortTrial: boolean; debugDrive?: boolean; onClose: () => void; onRetry: () => void }) {
  const feedback = quickRacePersonalGoal(raceResult, raceMode, racePrefs.steadyHands)
  const racePlace = Math.min(6, Math.max(1, raceResult.place))
  return <>
        {raceResult.failed && (
          <Sheet open onClose={onClose} title={text.race.glideFailTitle} closeLabel={text.race.thanks} placement="center" className="race-result-sheet race-result-sheet--failed"
            footer={<>
              <button type="button" className="primary" onClick={onRetry}>
                {text.race.quickRetry}
              </button>
              <button type="button" className="mode-secondary" onClick={onClose}>
                {text.race.thanks}
              </button>
            </>}>
            <p className="race-result-desc" role="alert">{text.race.glideFailDesc}</p>
            <dl className="race-result-stats">
              <div>
                <dt>{text.race.time}</dt>
                <dd>{formatRaceClock(raceResult.seconds)}</dd>
              </div>
            </dl>
          </Sheet>
        )}
        {!raceResult.failed && (
          <Sheet open onClose={onClose} title={text.race.kicker} closeLabel={text.race.thanks} placement="center" className="race-result-sheet"
            footer={<>
              <button type="button" className="primary" onClick={onRetry}>
                {!debugDrive && raceMode === 'cup' && cupStandings && cupStandings.raceIndex < 3 ? text.race.nextCupRace : text.race.playAgain}
              </button>
            </>}>
            {debugDrive && !raceShortTrial && <p className="race-result-desc" role="note">{text.race.presetTrial} · {formatRaceClock(raceResult.seconds)}</p>}
            {raceShortTrial && <p className="race-result-desc" role="note">{text.race.shortTrial} · {text.race.time}: {formatRaceClock(raceResult.seconds)}</p>}
            <div className="race-result-place">
              {racePlace <= 3 && <RaceModeIcon mode="cup" />}
              <b aria-hidden="true">{racePlace}</b>
              <span className="race-result-rank">{text.race.rank(racePlace)}</span>
            </div>
            {raceRecord?.cupChampion && (
              <p className="race-result-best" role="status">
                <strong><TrophyIcon /> {text.race.cupChampion(raceRecord.cupChampion)}</strong>
                {raceRecord.unlockedPace ? ` · ${text.race.unlockedBanner(raceRecord.unlockedPace)}` : ''}
              </p>
            )}
            {raceRecord && (
              <dl className="race-result-stats">
                <div>
                  <dt>{text.race.time}</dt>
                  <dd>{formatRaceClock(raceResult.seconds)}</dd>
                </div>
                {raceMode === 'timeTrial' && (() => {
                  const medal = medalForTime(raceResult.seconds, racePrefs.paceClass, racePrefs.trackId ?? 'city')
                  return medal ? (
                    <div>
                      <dt>{text.race.medalLabel}</dt>
                      <dd>{text.race.medals[medal]}</dd>
                    </div>
                  ) : null
                })()}
                <div>
                  <dt>{text.race.rewardLabel}</dt>
                  <dd>{text.race.coins(raceRecord.prize)}</dd>
                </div>
                {(raceRecord.dailyReward ?? 0) > 0 && (
                  <div>
                    <dt>{text.race.dailyTitle}</dt>
                    <dd>+{raceRecord.dailyReward} Xu</dd>
                  </div>
                )}
              </dl>
            )}
            {raceMode === 'cup' && cupStandings && (
              <p className="race-result-best" role="status">
                {text.race.cupStandingsTitle}: {text.race.cupProgress(Math.min(3, cupStandings.raceIndex), cupStandings.scores[0])}
              </p>
            )}
            {raceRecord?.splitComparisons && raceRecord.splitComparisons.length > 0 && (
              <dl className="race-result-stats" aria-label={text.race.time}>
                {raceRecord.splitComparisons.map((split) => (
                  <div key={split.sector}>
                    <dt>{text.race.splitLabel(split.sector)}</dt>
                    <dd>
                      {formatRaceClock(split.seconds)}
                      {split.deltaSec !== null
                        ? ` (${split.deltaSec > 0 ? '+' : ''}${split.deltaSec.toFixed(1)}s)`
                        : ''}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
            {raceRecord?.best && !(raceMode === 'quick' && raceResult.playerParticipated === false) && (
              <p className="race-result-best" role="status">
                {raceRecord.newBest ? <strong>{text.race.newBest}</strong> : text.race.personalBest(formatRaceClock(raceRecord.best.total))}
              </p>
            )}
            {raceResult.drifts !== undefined && raceResult.driftBoosts !== undefined && raceResult.tricksLanded !== undefined && <p className="race-result-desc">{text.race.raceActions(raceResult.drifts, raceResult.driftBoosts, raceResult.tricksLanded)}</p>}
            <p className="race-result-desc">{raceMode === 'quick' && raceResult.playerParticipated === false ? text.race.autoFinish : text.race.desc(racePlace)}</p>
            {raceMode !== 'quick' && raceResult.playerParticipated && <p className="race-result-desc">{racePrefs.steadyHands ? text.race.steadyTip : (raceResult.driftBoosts ?? 0) > 0 ? text.race.driftDoneTip : text.race.driftTip}</p>}
            {feedback && <p className="race-result-desc">{text.race.quickFeedback[feedback.kind](feedback.kind === 'steady' ? formatRaceClock(feedback.target) : String(feedback.target))}</p>}
          </Sheet>
        )}
  </>
}
