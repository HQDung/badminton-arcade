import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { createServer } from 'vite'

const __filename = fileURLToPath(import.meta.url)
const root = path.resolve(path.dirname(__filename), '..')

async function createAuditVite() {
  const vite = await createServer({
    root,
    server: { middlewareMode: true, watch: null, hmr: false },
    appType: 'custom',
    logLevel: 'silent',
    optimizeDeps: { noDiscovery: true },
  })
  const mod = await vite.ssrLoadModule('/src/games/sunset-catch/testing/difficultyAudit.ts')
  return { vite, mod }
}

if (!isMainThread) {
  const { vite, mod } = await createAuditVite()
  try {
    parentPort.on('message', msg => {
      if (msg === null) {
        vite.close().finally(() => process.exit(0))
        return
      }
      const runs = mod.simulateStageBatch({
        stageIds: msg.stageIds,
        seedsCount: workerData.seedsCount,
        rodId: msg.rodId ?? workerData.rodId,
        assist: msg.assist ?? workerData.assist ?? false,
        winStreak: msg.winStreak ?? workerData.winStreak ?? 0,
        frameDeltaMs: workerData.frameDeltaMs,
        waterScale: workerData.waterScale,
      })
      parentPort.postMessage(runs)
    })
  } catch (err) {
    await vite.close()
    throw err
  }
} else {
  await runMain()
}

function parseArgs(argv) {
  const opts = {
    seeds: 30,
    stages: undefined,
    routeMode: 'both',
    rodIds: [0],
    assist: false,
    compareAssist: false,
    winStreak: 0,
    frameDeltaMs: 16.67,
    out: undefined,
    gate: false,
  }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    const next = () => (i + 1 < argv.length ? argv[++i] : '')
    if (arg === '--gate') opts.gate = true
    else if (arg === '--assist') opts.assist = true
    else if (arg === '--compare-assist') opts.compareAssist = true
    else if (arg.startsWith('--streak=')) opts.winStreak = Number(arg.slice(9))
    else if (arg === '--streak') opts.winStreak = Number(next())
    else if (arg.startsWith('--seeds=')) opts.seeds = Number(arg.slice(8))
    else if (arg === '--seeds') opts.seeds = Number(next())
    else if (arg.startsWith('--stages=')) opts.stages = arg.slice(9).split(',').filter(Boolean).map(Number)
    else if (arg === '--stages') opts.stages = next().split(',').filter(Boolean).map(Number)
    else if (arg.startsWith('--route=')) opts.routeMode = arg.slice(8)
    else if (arg === '--route') opts.routeMode = next()
    else if (arg.startsWith('--rod=')) {
      const val = arg.slice(6)
      opts.rodIds = val === 'all' ? [0, 1, 2, 3, 4, 5] : [Number(val)]
    } else if (arg === '--rod') {
      const val = next()
      opts.rodIds = val === 'all' ? [0, 1, 2, 3, 4, 5] : [Number(val)]
    } else if (arg.startsWith('--rods=')) opts.rodIds = arg.slice(7).split(',').filter(Boolean).map(Number)
    else if (arg === '--rods') opts.rodIds = next().split(',').filter(Boolean).map(Number)
    else if (arg.startsWith('--delta=')) opts.frameDeltaMs = Number(arg.slice(8))
    else if (arg === '--delta') opts.frameDeltaMs = Number(next())
    else if (arg.startsWith('--out=')) opts.out = arg.slice(6)
    else if (arg === '--out') opts.out = next()
    else if (arg === '--help' || arg === '-h') {
      console.log('Usage: npm run audit:difficulty -- [--seeds=30] [--stages=4,8,...] [--route=84|100|120|both] [--rod=0..5|all] [--rods=0,1,...] [--delta=16.67] [--out=path.json] [--gate]')
      process.exit(0)
    } else {
      console.error(`Unknown argument: ${arg}`)
      process.exit(2)
    }
  }
  if (!Number.isInteger(opts.seeds) || opts.seeds <= 0) {
    console.error(`Invalid --seeds value: ${opts.seeds}`)
    process.exit(2)
  }
  if (!['84', '100', '120', 'both'].includes(opts.routeMode)) {
    console.error(`Invalid --route value: ${opts.routeMode}`)
    process.exit(2)
  }
  if (!opts.rodIds.length || opts.rodIds.some(r => !Number.isInteger(r) || r < 0 || r > 5)) {
    console.error(`Invalid --rod/--rods value: ${opts.rodIds.join(',')}`)
    process.exit(2)
  }
  if (!Number.isFinite(opts.frameDeltaMs) || opts.frameDeltaMs <= 0) {
    console.error(`Invalid --delta value: ${opts.frameDeltaMs}`)
    process.exit(2)
  }
  return opts
}

function pct(v) {
  return `${(v * 100).toFixed(1)}%`
}

function fmtStageId(m) {
  const disp = m.route84 === 'hidden' ? 'hidden' : `#${String(m.route84).padStart(2, '0')}`
  return `${disp.padEnd(6)} | ID ${String(m.id).padStart(3)} | ${m.name.padEnd(20)}`
}

function printSummaryTable(title, rows) {
  if (!rows.length) return
  console.log(`\n=== ${title} ===`)
  console.log('Group          | Profile      | Stages | Runs  | pWin   | p3★    | avgLeft | avgWinMs | p10WinMs | waitMax   | nearMiss')
  for (const r of rows) {
    console.log(
      `${r.key.padEnd(14)} | ${r.profile.padEnd(12)} | ${String(r.stageCount).padStart(6)} | ${String(r.runs).padStart(5)} | ${pct(r.pWin).padStart(6)} | ${pct(r.p3Star).padStart(6)} | ${(`${r.avgLeftPct}%`).padStart(7)} | ${(`${r.avgWindowMs}ms`).padStart(8)} | ${(`${r.p10WindowMs}ms`).padStart(8)} | ${(`${r.firstCastMaxMs}ms`).padStart(9)} | ${(`${r.nearMissPct}%`).padStart(8)}`,
    )
  }
}

function printStageRows(title, rows, showWilson = false) {
  if (!rows.length) return
  console.log(`\n=== ${title} ===`)
  for (const m of rows) {
    const ci = showWilson ? ` CI95[${pct(m.wilson95[0])}..${pct(m.wilson95[1])}]` : ''
    console.log(
      `${fmtStageId(m)} | ${m.profile.padEnd(12)} | win ${pct(m.pWin).padStart(6)}${ci} | 3★ ${pct(m.p3Star).padStart(6)} | left ${(`${m.avgLeftPct}%`).padStart(6)} | winMs avg=${m.avgWindowMs}/med=${m.medianWindowMs}/p10=${m.p10WindowMs} | entry=${m.openOnEntryPct}% | wait med=${m.firstCastWaitMs.median}/p95=${m.firstCastWaitMs.p95}/max=${m.firstCastWaitMs.max}ms | nearMiss=${m.nearMissPct}%`,
    )
  }
}

async function runPool(stageIds, workerCount, sharedData) {
  // Run heaviest later stages first so workers finish evenly without tail stragglers.
  const queue = [...stageIds].sort((a, b) => b - a)
  const chunkSize = stageIds.length > 40 ? 2 : 1
  const chunks = []
  for (let i = 0; i < queue.length; i += chunkSize) {
    chunks.push(queue.slice(i, i + chunkSize))
  }
  const allRuns = []
  let nextChunk = 0

  await Promise.all(
    Array.from({ length: workerCount }, () => new Promise((resolve, reject) => {
      const worker = new Worker(__filename, { workerData: sharedData })
      const dispatch = () => {
        if (nextChunk < chunks.length) {
          worker.postMessage({ stageIds: chunks[nextChunk++] })
        } else {
          worker.postMessage(null)
        }
      }
      worker.on('message', runs => {
        allRuns.push(...runs)
        dispatch()
      })
      worker.on('error', reject)
      worker.on('exit', code => {
        if (code !== 0) reject(new Error(`Audit worker exited with code ${code}`))
        else resolve()
      })
      dispatch()
    })),
  )
  return allRuns
}

async function runRod(mod, stageIds, workerCount, rodId, opts, waterScale, assist = opts.assist, winStreak = opts.winStreak) {
  const t0 = performance.now()
  const runs = workerCount === 1
    ? mod.simulateStageBatch({
      stageIds,
      seedsCount: opts.seeds,
      rodId,
      assist,
      winStreak,
      frameDeltaMs: opts.frameDeltaMs,
      waterScale,
    })
    : await runPool(stageIds, workerCount, {
      seedsCount: opts.seeds,
      rodId,
      assist,
      winStreak,
      frameDeltaMs: opts.frameDeltaMs,
      waterScale,
    })
  return mod.buildDifficultyAuditReport({
    runs,
    seedsCount: opts.seeds,
    rodId,
    assist,
    winStreak,
    routeMode: opts.routeMode,
    frameDeltaMs: opts.frameDeltaMs,
    waterScale,
    durationMs: Math.round(performance.now() - t0),
  })
}

async function runMain() {
  const opts = parseArgs(process.argv.slice(2))
  const t0 = performance.now()
  const { vite, mod } = await createAuditVite()

  let report
  try {
    const stageIds = mod.resolveAuditStageIds(opts.routeMode, opts.stages)
    const workerCount = stageIds.length > 8 ? Math.min(stageIds.length, Math.max(1, os.cpus().length)) : 1
    const waterScale = mod.DEFAULT_WATER_SCALE

    if (opts.compareAssist) {
      const baseline = await runRod(mod, stageIds, workerCount, opts.rodIds[0], opts, waterScale, false, 0)
      const assisted = await runRod(mod, stageIds, workerCount, opts.rodIds[0], opts, waterScale, true, 0)
      const comparison = mod.buildAssistComparisonReport(baseline, assisted, Math.round(performance.now() - t0))
      console.log(`Sunset Catch Calm Water Assist Comparison (${comparison.rodName}, ${comparison.seedsPerStage} seeds/profile, route=${comparison.routeMode}) completed in ${(comparison.durationMs / 1000).toFixed(2)}s`)
      console.log(`Max 3★ with Assist ON: ${pct(comparison.maxAfterP3Star)}`)
      console.log('\nGroup          | Profile      | Stages | Before pWin | After pWin | Delta    | Before 3★ | After 3★')
      for (const g of comparison.groups) {
        console.log(
          `${g.key.padEnd(14)} | ${g.profile.padEnd(12)} | ${String(g.stageCount).padStart(6)} | ${pct(g.beforePWin).padStart(11)} | ${pct(g.afterPWin).padStart(10)} | ${(g.deltaPWin >= 0 ? '+' : '') + pct(g.deltaPWin).padStart(7)} | ${pct(g.beforeP3Star).padStart(9)} | ${pct(g.afterP3Star).padStart(8)}`,
        )
      }
      if (opts.out) {
        const outPath = path.resolve(opts.out)
        await fs.mkdir(path.dirname(outPath), { recursive: true })
        await fs.writeFile(outPath, `${JSON.stringify(comparison, null, 2)}\n`, 'utf8')
        console.log(`\nSaved Assist comparison report to ${outPath}`)
      }
      if (opts.gate) {
        const failures = mod.evaluateAuditGates(baseline)
        if (failures.length > 0) {
          console.error(`\n[GATE FAILED] ${failures.length} violation(s):`)
          for (const f of failures) console.error(`- ${f}`)
          process.exitCode = 1
        } else {
          console.log('\n[GATE PASSED] Baseline (assist=false, streak=0) satisfied all difficulty thresholds.')
        }
      }
      return
    }

    if (opts.rodIds.length > 1) {
      const reports = []
      for (const rodId of opts.rodIds) {
        reports.push(await runRod(mod, stageIds, workerCount, rodId, opts, waterScale))
      }
      const matrix = mod.buildRodComparisonReport(reports, Math.round(performance.now() - t0))
      console.log(`Sunset Catch 6-Rod Matrix Audit (${opts.seeds} seeds/profile, delta=${opts.frameDeltaMs}ms, route=${opts.routeMode}) completed in ${(matrix.durationMs / 1000).toFixed(2)}s`)
      console.log('\nRod                | All100(Avg) | All100(Pwr) | Armor/Tug | Precision(Avg/WinMs) | Tempo(F/T) | TimedTool | Combo   | ChBoss(Avg) | ChBoss>50%')
      for (const entry of matrix.rods) {
        const g = (k, p) => entry.groups.find(x => x.key === k && x.profile === p)
        const armor = g('armorTugBoss', 'average')
        const prec = g('precision', 'average')
        const tempo = g('tempoFishTask', 'average')
        const tool = g('timedTool', 'average')
        const combo = g('combo', 'average')
        const ch = g('chapterBoss', 'average')
        console.log(
          `${entry.rodName.padEnd(18)} | ${pct(entry.all100AveragePWin).padStart(11)} | ${pct(entry.all100AveragePowerPWin).padStart(11)} | ${pct(armor?.pWin ?? 0).padStart(9)} | ${(pct(prec?.pWin ?? 0) + ' / ' + (prec?.avgWindowMs ?? 0) + 'ms').padStart(20)} | ${pct(tempo?.pWin ?? 0).padStart(10)} | ${pct(tool?.pWin ?? 0).padStart(9)} | ${pct(combo?.pWin ?? 0).padStart(7)} | ${pct(ch?.pWin ?? 0).padStart(11)} | ${String(entry.chapterBossOver50.length).padStart(10)}`,
        )
        if (entry.chapterBossOver50.length) {
          console.log(`  ! Over 50% Chapter Bosses: ${entry.chapterBossOver50.map(b => `ID ${b.id} (${b.name}: ${pct(b.averagePWin)})`).join(', ')}`)
        }
      }
      if (opts.out) {
        const outPath = path.resolve(opts.out)
        await fs.mkdir(path.dirname(outPath), { recursive: true })
        await fs.writeFile(outPath, `${JSON.stringify(matrix, null, 2)}\n`, 'utf8')
        console.log(`\nSaved 6-rod matrix report to ${outPath}`)
      }
      if (opts.gate && reports[0]?.rodId === 0) {
        const failures = mod.evaluateAuditGates(reports[0])
        if (failures.length > 0) {
          console.error(`\n[GATE FAILED] ${failures.length} violation(s):`)
          for (const f of failures) console.error(`- ${f}`)
          process.exitCode = 1
        } else {
          console.log('\n[GATE PASSED] Bamboo Classic satisfied all difficulty thresholds.')
        }
      }
      return
    }

    report = await runRod(mod, stageIds, workerCount, opts.rodIds[0], opts, waterScale)

    console.log(`Sunset Catch Difficulty Audit (${report.rodName}, ${report.seedsPerStage} seeds/profile, delta=${report.frameDeltaMs}ms, waterScale=${report.waterScale}, route=${report.routeMode}, workers=${workerCount}) completed in ${(report.durationMs / 1000).toFixed(2)}s`)

    printSummaryTable('Route 84 vs All 100 vs Hidden 16', [
      ...report.summaries.route84,
      ...report.summaries.all100,
      ...report.summaries.hidden16,
    ])
    printSummaryTable('12 Open Bosses vs 13 Hidden Bosses vs Normal', [
      ...report.summaries.bosses12Open,
      ...report.summaries.bosses13Hidden,
      ...report.summaries.bossVsNormal,
    ])
    printSummaryTable('By Slot (100-stage layout, average & skilled)', report.summaries.bySlot100.filter(r => r.profile === 'average' || r.profile === 'skilled'))
    printSummaryTable('By Chapter (Route 84, average)', report.summaries.byChapter84.filter(r => r.profile === 'average'))
    printSummaryTable('By Chapter (All 100, average)', report.summaries.byChapter100.filter(r => r.profile === 'average'))

    printStageRows('12 Open Bosses (average profile)', report.highlights.open12BossesAverage, true)
    printStageRows('13 Hidden Bosses (average profile)', report.highlights.hidden13BossesAverage, true)
    printStageRows('Hard Walls (average pWin <= 45% or skilled < 85%)', report.highlights.hardWalls, true)
    printStageRows('Perfect Stages (average & skilled)', report.highlights.perfectStages)
    printStageRows('Slowest First-Cast Wait (top 12, average)', report.highlights.slowFirstCastStages)

    if (opts.out) {
      const outPath = path.resolve(opts.out)
      await fs.mkdir(path.dirname(outPath), { recursive: true })
      await fs.writeFile(outPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8')
      console.log(`\nSaved JSON baseline report to ${outPath}`)
    }

    if (opts.gate) {
      const failures = mod.evaluateAuditGates(report)
      if (failures.length > 0) {
        console.error(`\n[GATE FAILED] ${failures.length} violation(s):`)
        for (const f of failures) console.error(`- ${f}`)
        process.exitCode = 1
      } else {
        console.log('\n[GATE PASSED] All difficulty thresholds satisfied.')
      }
    }
  } finally {
    await vite.close()
  }
}
