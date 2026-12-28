// Shared harness for the robot testers.
//
// A robot drives one system headlessly for many steps, the way a player would,
// and reports the places where the game stops working: a walk that never
// arrives, a lap that never finishes, a cast that never bites. A finding is a
// fact about the game, not a broken assertion inside the robot, so every robot
// reports in the same shape and `expectCleanRobot` turns the list into one
// readable failure.
//
// Rules for a robot:
// - Drive the same functions the game calls. A robot that reimplements the
//   rules proves nothing.
// - Cover the whole surface it owns: every route, every stop, every sector.
// - Never narrow the sweep to make a finding disappear. Fix the game instead,
//   or record why the finding was wrong.

export type RobotPoint = { x: number; z: number }

export type Finding = {
  /** Robot that saw it, e.g. 'walk' or 'race'. */
  robot: string
  /** Short machine key, e.g. 'route-stalled' or 'lap-never-finishes'. */
  kind: string
  /** One line a person can act on: what happened, where, how far off. */
  detail: string
  /** Where the robot was when it gave up. */
  at?: RobotPoint
  /** Where the robot was trying to get to. */
  to?: RobotPoint
  /** Extra numbers worth keeping in the report, e.g. { remainingMetres: 3.2 }. */
  meta?: Record<string, string | number>
}

export type RobotReport = {
  robot: string
  /** How many trips, rallies, laps or casts the robot attempted. */
  trials: number
  /** Wall-clock milliseconds the sweep took. */
  elapsedMs: number
  findings: Finding[]
}

export function createReport(robot: string): RobotReport {
  return { robot, trials: 0, elapsedMs: 0, findings: [] }
}

export function addFinding(report: RobotReport, finding: Finding): void {
  report.findings.push(finding)
}

export function pointLabel(point: RobotPoint): string {
  return `(${point.x.toFixed(2)}, ${point.z.toFixed(2)})`
}

const defaultLimit = 12

/** Findings as indented lines, capped so a thousand-finding sweep stays readable. */
export function findingLines(findings: readonly Finding[], limit = defaultLimit): string[] {
  const shown = findings.slice(0, limit).map((f) => `  - [${f.robot}/${f.kind}] ${f.detail}`)
  if (findings.length > limit) shown.push(`  ... and ${findings.length - limit} more`)
  return shown
}

export function robotFailureMessage(report: RobotReport): string {
  const plural = report.findings.length === 1 ? 'finding' : 'findings'
  return [
    `robot ${report.robot}: ${report.findings.length} ${plural} across ${report.trials} trials`,
    ...findingLines(report.findings),
  ].join('\n')
}

/** Throws one readable error when the robot found anything. */
export function expectCleanRobot(report: RobotReport): void {
  if (report.findings.length > 0) throw new Error(robotFailureMessage(report))
}

/** Compact one-line summary for probe runs and perf logs. */
export function reportSummary(report: RobotReport): string {
  return `${report.robot}: ${report.trials} trials, ${report.findings.length} findings, ${report.elapsedMs} ms`
}
