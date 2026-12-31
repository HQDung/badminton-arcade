import { rodIndex, rodProgress, rods } from '../gameplay/fishingRods'
import { compareIsoWeekDesc, parseWeekCode } from '../modes/endless/endlessSchedule'
import { pondStages } from '../modes/pond/pond.hot'
import { readJournal, type Journal } from '../gameplay/fishingJournal'
import { readFestival, readRecords, type FishRecords } from '../gameplay/fishing'
import { giantBits, type FestivalProgress, type Rod, type Spot } from '../gameplay/fishing.hot'

export interface EndlessRecord {
  score: number
  wave: number
  bosses: number
  weekCode: string
  rodId: number
}

export interface EndlessBestSave {
  personal?: EndlessRecord
  weekly?: EndlessRecord[]
}

interface FishingSave {
  rodSkin?: number
  rodProgress?: number
  legacyAdventure?: { pond: number[] }
  pond?: number[]
  route100?: boolean
  winStreak?: number
  failStage?: number
  failStreak?: number
  assistEnabled?: boolean
  endlessBest?: EndlessBestSave
  journal?: Journal
  best: number
  records: FishRecords
  festival: FestivalProgress
  photos: Record<string, string>
  curios: number
  setup: { spot?: Spot, rod?: Rod }
}

export interface SaveStorage {
  load(): Promise<string | null>
  save(data: string): Promise<void>
}

export const saveKey = 'badminton-arcade.fishing-save'
export const cloudMetaKey = 'badminton-arcade.fishing-cloud'
const defaultPagesApiBase = 'https://badminton-arcade.badminton-arcade.workers.dev'
const legacyPrefix = 'badminton-arcade.fishing-'

export interface CloudMeta {
  code: string
  revision: number
  dirty?: boolean
  updatedAt?: number
}

export interface CloudConflict {
  serverSaveJson: string
  serverRevision: number
  serverUpdatedAt: number
}

interface CloudStorageOptions {
  apiBase?: string
  fetchImpl?: typeof fetch
  local?: SaveStorage
  onConflict?: (conflict: CloudConflict) => void
}

function parseEndlessRecord(raw: unknown): EndlessRecord | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  const r = raw as Record<string, unknown>
  // Migrate retired Hover Carpet (#8) to default Bamboo Classic (#0) without dropping the record.
  const rodId = r.rodId === 8 ? 0 : r.rodId
  if (
    !Number.isSafeInteger(r.score) || (r.score as number) < 0 ||
    !Number.isInteger(r.wave) || (r.wave as number) < 1 ||
    !Number.isInteger(r.bosses) || (r.bosses as number) < 0 ||
    typeof r.weekCode !== 'string' || !parseWeekCode(r.weekCode) ||
    !Number.isInteger(rodId) || (rodId as number) < 0 || (rodId as number) >= rods.length
  ) {
    return undefined
  }
  return {
    score: r.score as number,
    wave: r.wave as number,
    bosses: r.bosses as number,
    weekCode: r.weekCode,
    rodId: rodId as number,
  }
}

function isBetterEndlessRecord(candidate: EndlessRecord, existing?: EndlessRecord): boolean {
  if (!existing) return true
  if (candidate.score !== existing.score) return candidate.score > existing.score
  if (candidate.wave !== existing.wave) return candidate.wave > existing.wave
  if (candidate.bosses !== existing.bosses) return candidate.bosses > existing.bosses
  return false
}

function normalizeWeeklyList(list: EndlessRecord[]): EndlessRecord[] {
  const byWeek = new Map<string, EndlessRecord>()
  for (const rec of list) {
    const prev = byWeek.get(rec.weekCode)
    if (!prev || isBetterEndlessRecord(rec, prev)) byWeek.set(rec.weekCode, rec)
  }
  return [...byWeek.values()]
    .sort((a, b) => compareIsoWeekDesc(a.weekCode, b.weekCode))
    .slice(0, 2)
}

function decodeEndlessBest(raw: unknown): EndlessBestSave | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  const obj = raw as Record<string, unknown>
  const personal = parseEndlessRecord(obj.personal)
  const rawWeekly = Array.isArray(obj.weekly) ? obj.weekly : []
  const parsedWeekly: EndlessRecord[] = []
  for (const item of rawWeekly) {
    const rec = parseEndlessRecord(item)
    if (rec) parsedWeekly.push(rec)
  }
  const weekly = normalizeWeeklyList(parsedWeekly)
  if (!personal && weekly.length === 0) return undefined
  return {
    ...(personal ? { personal } : {}),
    ...(weekly.length > 0 ? { weekly } : {}),
  }
}

export function weeklyBestForCode(best: EndlessBestSave | undefined, weekCode: string): EndlessRecord | undefined {
  return best?.weekly?.find(entry => entry.weekCode === weekCode)
}

export function recordEndlessRunBest(
  existing: EndlessBestSave | undefined,
  candidate: EndlessRecord,
): { nextBest: EndlessBestSave; isNewPersonal: boolean; isNewWeekly: boolean } {
  const validCandidate = parseEndlessRecord(candidate)
  if (!validCandidate) {
    return { nextBest: existing ?? {}, isNewPersonal: false, isNewWeekly: false }
  }
  const prevPersonal = existing?.personal
  const isNewPersonal = isBetterEndlessRecord(validCandidate, prevPersonal)
  const personal = isNewPersonal ? validCandidate : prevPersonal

  const prevWeeklyList = existing?.weekly ? existing.weekly.slice() : []
  const prevWeekEntry = prevWeeklyList.find(entry => entry.weekCode === validCandidate.weekCode)
  const mergedWeekly = normalizeWeeklyList([...prevWeeklyList, validCandidate])
  const savedWeekEntry = mergedWeekly.find(entry => entry.weekCode === validCandidate.weekCode)
  const isNewWeekly = Boolean(savedWeekEntry && (!prevWeekEntry || isBetterEndlessRecord(validCandidate, prevWeekEntry)) && savedWeekEntry === validCandidate)

  return {
    nextBest: {
      ...(personal ? { personal } : {}),
      ...(mergedWeekly.length > 0 ? { weekly: mergedWeekly } : {}),
    },
    isNewPersonal,
    isNewWeekly,
  }
}

function decode(raw: string | null): FishingSave {
  const save = raw ? JSON.parse(raw) : { version: 1, fishing: {} }
  const data = save?.fishing
  if ((save?.version !== 1 && save?.version !== 2) || !data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Unsupported fishing save')
  }
  const photos: Record<string, string> = {}
  for (const kind of Object.keys(giantBits)) {
    const url = data.photos?.[kind]
    if (typeof url === 'string' && url.startsWith('data:image/jpeg;base64,')) photos[kind] = url
  }
  const { spot, rod } = data.setup ?? {}
  const pond = Array.isArray(data.pond) ? Array.from({ length: pondStages.length }, (_, i) =>
      [1, 2, 3].includes(data.pond[i]) ? data.pond[i] : 0) : undefined
  // Keep unlocked rods and pre-100-stage route progress from v1 or pre-2B v2 saves.
  const legacy = save.version === 1 ? pond : (data.legacyAdventure?.pond ?? (pond && !data.route100 ? pond : undefined))
  const legacyAdventure = Array.isArray(legacy) ? { pond: legacy.slice() } : undefined
  const imported = save.version === 1
    ? pond?.filter((stars, i) => i % 4 === 3 && stars).length
    : Array.isArray(data.ranks) ? data.ranks.filter((rank: unknown) => rank === 1 || rank === 2 || rank === 3).length : 0
  const maxRodProgress = Math.max(30, pondStages.length / 4)
  const count = pond && rodProgress(pond, Math.max(imported ?? 0,
    Number.isInteger(data.rodProgress) && data.rodProgress >= 0 && data.rodProgress <= maxRodProgress ? data.rodProgress : 0))
  const winStreak = data.winStreak !== undefined
    ? (Number.isInteger(data.winStreak) && data.winStreak >= 0 ? data.winStreak : 0)
    : undefined
  const failStage = data.failStage !== undefined
    ? (Number.isInteger(data.failStage) && data.failStage > 0 && data.failStage <= pondStages.length ? data.failStage : 0)
    : undefined
  const failStreak = data.failStreak !== undefined
    ? ((failStage ?? 0) > 0 && Number.isInteger(data.failStreak) && data.failStreak >= 0 ? data.failStreak : 0)
    : undefined
  const assistEnabled = data.assistEnabled !== undefined
    ? (typeof data.assistEnabled === 'boolean' ? data.assistEnabled : true)
    : undefined
  const endlessBest = decodeEndlessBest(data.endlessBest)
  return {
    pond, legacyAdventure, rodProgress: count,
    ...(pond ? { route100: true } : {}),
    ...(winStreak !== undefined ? { winStreak } : {}),
    ...(failStage !== undefined ? { failStage } : {}),
    ...(failStreak !== undefined ? { failStreak } : {}),
    ...(assistEnabled !== undefined ? { assistEnabled } : {}),
    ...(endlessBest !== undefined ? { endlessBest } : {}),
    rodSkin: data.rodSkin === undefined ? undefined : rodIndex(data.rodSkin, count ?? 0),
    journal: data.journal ? readJournal(data.journal) : undefined,
    best: Number.isSafeInteger(data.best) && data.best > 0 ? data.best : 0,
    records: readRecords(JSON.stringify(data.records)),
    festival: readFestival(JSON.stringify(data.festival)),
    photos,
    curios: Number.isInteger(data.curios) ? data.curios & 7 : 0,
    setup: {
      spot: ['sea', 'river', 'pond', 'night'].includes(spot) ? spot : undefined,
      rod: ['bamboo', 'motor', 'precision'].includes(rod) ? rod : undefined,
    },
  }
}

function encode(fishing: FishingSave) {
  return JSON.stringify({ version: 2, fishing })
}

export const webStorage: SaveStorage = {
  async load() {
    const current = localStorage.getItem(saveKey)
    if (current !== null) return current
    const legacy: Record<string, unknown> = {}
    for (const field of ['best', 'records', 'festival', 'photos', 'curios', 'setup']) {
      const value = localStorage.getItem(legacyPrefix + field)
      if (value !== null) {
        try { legacy[field] = JSON.parse(value) } catch { /* Ignore only the damaged field. */ }
      }
    }
    if (!Object.keys(legacy).length) return null
    const migrated = encode(decode(JSON.stringify({ version: 1, fishing: legacy })))
    try { localStorage.setItem(saveKey, migrated) } catch { /* Keep legacy data for the next launch. */ }
    return migrated
  },
  async save(data) { localStorage.setItem(saveKey, data) },
}

export function youtubeStorage(game: { loadData(): Promise<string>, saveData(data: string): Promise<void> }): SaveStorage {
  return {
    load: () => game.loadData(),
    save: data => game.saveData(data),
  }
}

export function resolveCloudApiBase(override?: string): string {
  if (override !== undefined) return override.replace(/\/+$/, '')
  const envBase = (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_FISHING_API_BASE
  if (envBase) return envBase.replace(/\/+$/, '')
  if (typeof location !== 'undefined' && location.hostname.endsWith('.github.io')) {
    return defaultPagesApiBase
  }
  return ''
}

export function readCloudMeta(): CloudMeta | null {
  try {
    const raw = localStorage.getItem(cloudMetaKey)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<CloudMeta>
    if (
      typeof parsed?.code !== 'string' || !parsed.code ||
      !Number.isInteger(parsed.revision) || (parsed.revision as number) < 1
    ) {
      return null
    }
    return {
      code: parsed.code,
      revision: parsed.revision as number,
      ...(parsed.dirty ? { dirty: true } : {}),
      ...(typeof parsed.updatedAt === 'number' ? { updatedAt: parsed.updatedAt } : {}),
    }
  } catch {
    return null
  }
}

function writeCloudMeta(meta: CloudMeta): void {
  try {
    localStorage.setItem(cloudMetaKey, JSON.stringify(meta))
  } catch { /* Ignore storage quota/restriction errors. */ }
}

export function clearCloudMeta(): void {
  try {
    localStorage.removeItem(cloudMetaKey)
  } catch { /* Ignore storage restriction errors. */ }
}

export function cloudStorage(options: CloudStorageOptions = {}): SaveStorage {
  const local = options.local ?? webStorage
  const fetcher = options.fetchImpl ?? globalThis.fetch
  const base = resolveCloudApiBase(options.apiBase)

  return {
    async load() {
      const localData = await local.load()
      const meta = readCloudMeta()
      if (!meta || !fetcher) return localData

      try {
        const res = await fetcher(`${base}/api/fishing/cloud/load`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: meta.code }),
        })
        if (!res.ok) return localData
        const payload = await res.json() as { saveJson?: unknown; revision?: unknown; updatedAt?: unknown }
        if (
          typeof payload.saveJson !== 'string' ||
          !Number.isInteger(payload.revision) ||
          (payload.revision as number) < 1
        ) {
          return localData
        }
        // Validate save format before touching localStorage.
        decode(payload.saveJson)
        if (meta.dirty && localData !== null) {
          return localData
        }
        const serverRevision = payload.revision as number
        const updatedAt = typeof payload.updatedAt === 'number' ? payload.updatedAt : undefined
        if (serverRevision > meta.revision || localData === null) {
          await local.save(payload.saveJson)
          writeCloudMeta({ code: meta.code, revision: serverRevision, dirty: false, updatedAt })
          return payload.saveJson
        }
        return localData
      } catch {
        return localData
      }
    },

    async save(data: string) {
      await local.save(data)
      const meta = readCloudMeta()
      if (!meta || !fetcher) return

      writeCloudMeta({ ...meta, dirty: true })
      try {
        const res = await fetcher(`${base}/api/fishing/cloud/save`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            code: meta.code,
            saveJson: data,
            expectedRevision: meta.revision,
          }),
        })
        if (res.ok) {
          const payload = await res.json() as { revision?: unknown; updatedAt?: unknown }
          if (Number.isInteger(payload.revision) && (payload.revision as number) >= 1) {
            writeCloudMeta({
              code: meta.code,
              revision: payload.revision as number,
              dirty: false,
              updatedAt: typeof payload.updatedAt === 'number' ? payload.updatedAt : undefined,
            })
          }
          return
        }
        if (res.status === 409) {
          const payload = await res.json() as { saveJson?: unknown; revision?: unknown; updatedAt?: unknown }
          if (
            typeof payload.saveJson === 'string' &&
            Number.isInteger(payload.revision) &&
            typeof payload.updatedAt === 'number'
          ) {
            options.onConflict?.({
              serverSaveJson: payload.saveJson,
              serverRevision: payload.revision as number,
              serverUpdatedAt: payload.updatedAt,
            })
          }
        }
      } catch {
        // Keep local save and dirty flag; next save/sync retries cleanly when online.
      }
    },
  }
}

export async function createCloudBackup(options: Pick<CloudStorageOptions, 'apiBase' | 'fetchImpl' | 'local'> = {}): Promise<{ code: string; revision: number; updatedAt: number }> {
  const local = options.local ?? webStorage
  const fetcher = options.fetchImpl ?? globalThis.fetch
  const base = resolveCloudApiBase(options.apiBase)
  const saveJson = (await local.load()) ?? encode(fishingStore.read())
  const res = await fetcher(`${base}/api/fishing/cloud/create`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ saveJson }),
  })
  const payload = await res.json() as { code?: string; revision?: number; updatedAt?: number; error?: string }
  if (!res.ok || !payload.code || !payload.revision) {
    throw new Error(payload.error ?? `Cloud backup failed (${res.status})`)
  }
  const updatedAt = payload.updatedAt ?? Date.now()
  writeCloudMeta({ code: payload.code, revision: payload.revision, dirty: false, updatedAt })
  return { code: payload.code, revision: payload.revision, updatedAt }
}

export async function restoreCloudBackup(
  code: string,
  options: Pick<CloudStorageOptions, 'apiBase' | 'fetchImpl' | 'local' | 'onConflict'> = {},
): Promise<{ saveJson: string; revision: number; updatedAt: number }> {
  const local = options.local ?? webStorage
  const fetcher = options.fetchImpl ?? globalThis.fetch
  const base = resolveCloudApiBase(options.apiBase)
  const res = await fetcher(`${base}/api/fishing/cloud/load`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  })
  const payload = await res.json() as { saveJson?: string; revision?: number; updatedAt?: number; error?: string }
  if (!res.ok || typeof payload.saveJson !== 'string' || !Number.isInteger(payload.revision)) {
    throw new Error(payload.error ?? `Cloud restore failed (${res.status})`)
  }
  decode(payload.saveJson)
  const revision = payload.revision as number
  const updatedAt = payload.updatedAt ?? Date.now()
  await local.save(payload.saveJson)
  writeCloudMeta({ code: code.trim().toUpperCase(), revision, dirty: false, updatedAt })
  await fishingStore.init(cloudStorage({ ...options, local }))
  return { saveJson: payload.saveJson, revision, updatedAt }
}

export function createFishingStore() {
  let state = decode(null)
  let storage: SaveStorage | undefined
  let writing = false
  let dirty = false
  let pending = false
  const listeners = new Set<() => void>()
  function setPending(value: boolean) {
    if (pending === value) return
    pending = value
    for (const listener of listeners) listener()
  }

  async function flush() {
    if (!storage || writing || !dirty) return
    writing = true
    try {
      while (dirty) {
        dirty = false
        await storage.save(encode(state))
      }
      setPending(false)
    } catch (error) {
      dirty = true
      setPending(true)
      console.warn('Fishing save pending', error)
    } finally {
      writing = false
    }
  }

  return {
    async init(source: SaveStorage) {
      // Never enable writes before a successful, compatible load.
      state = decode(await source.load())
      storage = source
    },
    read: () => state,
    pending: () => pending,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    update(patch: Partial<FishingSave>) {
      state = { ...state, ...patch }
      dirty = true
      void flush()
    },
    flush,
  }
}

export const fishingStore = createFishingStore()
export const loadRecords = () => fishingStore.read().records
export const loadFestival = () => fishingStore.read().festival
