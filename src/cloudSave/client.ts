import { groupIds, groups, storagePrefix, type CloudSave, type Group, type Snapshot } from './schema'

const metaKey = storagePrefix + 'arcade-cloud.v1'
const pendingKey = storagePrefix + 'arcade-cloud-pending.v1'
const backupKey = storagePrefix + 'arcade-cloud-backups.v1'
const incomingKey = storagePrefix + 'arcade-cloud-incoming.v1'
const restoreKey = storagePrefix + 'arcade-cloud-restore.v1'
type Meta = { token: string; recovery?: string; profile?: string; synced: Partial<Record<Group, CloudSave>> }
export type CloudState = { profile: string; epoch: number; writable: boolean; saves: CloudSave[] }
export type Conflict = { group: Group; local: Snapshot; remote: CloudSave }
export type SyncStatus = 'offline' | 'synced' | 'paused' | 'conflict' | 'incoming' | 'revoked'
export type SyncView = { status: SyncStatus; state?: CloudState; conflicts: Conflict[]; incoming?: CloudSave[] }
export type Device = { id: string; created: number; current: boolean; writer: boolean }

export class CloudError extends Error {
  constructor(readonly status: number) { super('Arcade cloud request failed') }
}

function read<T>(key: string): T | null {
  const raw = localStorage.getItem(key)
  return raw ? JSON.parse(raw) : null
}

function store(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value))
}

export function randomSecret() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('')
}

export async function cloudRequest<T>(token: string, action: string, data: object = {}): Promise<T> {
  const response = await fetch('/api/arcade/cloud/' + action, {
    method: 'POST', credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(8000),
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  if (!response.ok) throw new CloudError(response.status)
  return response.json()
}

function makeGuest(): Meta {
  const meta = { token: randomSecret(), recovery: randomSecret(), synced: {} }
  store(metaKey, meta)
  return meta
}

export function readMeta() { return read<Meta>(metaKey) }
type Backup = { at: number; groups: Conflict[] }
export function localBackups() {
  try { return (read<Backup[]>(backupKey) ?? []).filter(item => Array.isArray(item.groups)) }
  catch { return [] }
}
export function pendingDevice() {
  try { return read<{ token: string; expires: number; recovery?: string }>(pendingKey) }
  catch { return null }
}

export function readGroup(storage: Storage, group: Group): Snapshot {
  const values: Snapshot = {}
  for (const key of groups[group]) {
    const value = storage.getItem(storagePrefix + key)
    if (value !== null) values[key] = value
  }
  return values
}

function same(left: Snapshot, right: Snapshot) {
  const keys = Object.keys(left)
  return keys.length === Object.keys(right).length && keys.every(key => left[key] === right[key])
}

export function compare(group: Group, local: Snapshot, baseline: CloudSave | undefined, remote: CloudSave | undefined) {
  if (!remote) return baseline ? 'unavailable' : Object.keys(local).length ? 'write' : 'equal'
  if (baseline && remote.revision < baseline.revision) return 'unavailable'
  if (same(local, remote.values)) return 'equal'
  if (same(local, baseline?.values ?? {})) return 'download'
  if (same(remote.values, baseline?.values ?? {})) return 'write'
  return 'conflict'
}

function remoteFor(state: CloudState, group: Group): CloudSave {
  return state.saves.find(save => save.group === group) ?? { group, revision: 0, values: {} }
}

function backup(items: Conflict[]) {
  if (!items.length) return
  const previous = localBackups()
  store(backupKey, [{ at: Date.now(), groups: items }, ...previous].slice(0, 3))
}

function writeGroup(group: Group, values: Snapshot) {
  for (const key of groups[group]) localStorage.removeItem(storagePrefix + key)
  for (const [key, value] of Object.entries(values)) localStorage.setItem(storagePrefix + key, value)
}

type Journal = { saves: CloudSave[]; previous: Conflict[]; meta: Meta; oldMeta: Meta | null; applying: 0 | 1 }

export function finishRestore() {
  const journal = read<Journal>(restoreKey)
  if (!journal) return
  function rollback() {
    for (const { group } of journal!.previous) writeGroup(group, {})
    for (const { group, local } of journal!.previous) writeGroup(group, local)
    if (journal!.oldMeta) store(metaKey, journal!.oldMeta)
    else localStorage.removeItem(metaKey)
    localStorage.removeItem(restoreKey)
  }
  if (journal.applying) {
    rollback()
    throw new Error('Interrupted restore rolled back')
  }
  if (journal.previous.some(item => !same(readGroup(localStorage, item.group), item.local))
    || JSON.stringify(readMeta()) !== JSON.stringify(journal.oldMeta)) {
    localStorage.removeItem(restoreKey)
    throw new CloudError(409)
  }
  store(restoreKey, { ...journal, applying: 1 })
  try {
    for (const { group } of journal.saves) writeGroup(group, {})
    for (const { group, values } of journal.saves) writeGroup(group, values)
    store(metaKey, journal.meta)
  } catch (error) {
    rollback()
    throw error
  }
  localStorage.removeItem(restoreKey)
  if (pendingDevice()?.token === journal.meta.token) localStorage.removeItem(pendingKey)
}

function stageRestore(meta: Meta, saves: CloudSave[], keepBackup: boolean, cloud?: CloudState) {
  const previous = saves.map(remote => ({ group: remote.group, local: readGroup(localStorage, remote.group), remote }))
  if (keepBackup && previous.some(item => !same(item.local, item.remote.values))) {
    backup(groupIds.map(group => previous.find(item => item.group === group) ?? {
      group, local: readGroup(localStorage, group),
      remote: cloud ? remoteFor(cloud, group) : { group, revision: 0, values: readGroup(localStorage, group) },
    }))
  }
  store(restoreKey, { saves, previous, meta, oldMeta: readMeta(), applying: 0 } satisfies Journal)
}

function restore(meta: Meta, saves: CloudSave[], cloud?: CloudState) {
  stageRestore(meta, saves, true, cloud)
  location.reload()
}

export function finishIncoming() {
  const incoming = read<{ profile: string; saves: CloudSave[] }>(incomingKey)
  if (!incoming) return
  localStorage.removeItem(incomingKey)
  const meta = readMeta()
  if (!meta || meta.profile !== incoming.profile) return
  const saves = incoming.saves.filter(save =>
    compare(save.group, readGroup(localStorage, save.group), meta.synced[save.group], save) === 'download'
    && save.revision > (meta.synced[save.group]?.revision ?? 0))
  if (!saves.length) return
  for (const save of saves) meta.synced[save.group] = save
  stageRestore(meta, saves, false)
  finishRestore()
}

export function restoreBackup(index: number, cloud = false) {
  return exclusive(async () => {
    const backup = localBackups()[index]
    if (!backup) throw new CloudError(404)
    const saves = groupIds.map(group => {
      const item = backup.groups.find(entry => entry.group === group)
      return { group, revision: 0, values: item ? cloud ? item.remote.values : item.local : {} }
    })
    restore({ token: randomSecret(), recovery: randomSecret(), synced: {} }, saves)
  })
}

export function previewDevice(state: CloudState) {
  return groupIds.map(group => ({ group, local: readGroup(localStorage, group), remote: remoteFor(state, group) }))
    .filter(item => !same(item.local, item.remote.values))
}

export function saveSummary(values: Snapshot) {
  let owned: unknown
  try { owned = JSON.parse(values.owned ?? '[]') } catch { owned = [] }
  return { xu: Number(values.xu) || 0, owned: owned && typeof owned === 'object' ? Object.keys(owned).length : 0 }
}

let work: Promise<unknown> = Promise.resolve()
function exclusive<T>(operation: () => Promise<T>): Promise<T> {
  const next = work.then(() => navigator.locks
    ? navigator.locks.request('badminton-arcade-cloud', operation)
    : operation())
  work = next.catch(() => undefined)
  return next
}

async function stateFor(meta: Meta) {
  if (!meta.profile && meta.recovery) {
    const registered = await cloudRequest<{ profile: string }>(meta.token, 'register', { recovery: meta.recovery })
    meta.profile = registered.profile
    store(metaKey, meta)
  }
  return cloudRequest<CloudState>(meta.token, 'state')
}

export function synchronize(): Promise<SyncView> {
  return exclusive(async () => {
    try {
      if (localStorage.getItem(restoreKey)) return { status: 'paused', conflicts: [] }
      const meta = readMeta() ?? makeGuest()
      if (!navigator.onLine) return { status: 'offline', conflicts: [] }
      const state = await stateFor(meta)
      // Never process a partial or older snapshot of a previously synced profile.
      // Check every group before any upload, baseline update or incoming restore.
      if (groupIds.some(group => {
        const baseline = meta.synced[group]
        return baseline && remoteFor(state, group).revision < baseline.revision
      })) return { state, status: 'paused', conflicts: [] }
      const conflicts: Conflict[] = []
      const incoming: CloudSave[] = []
      for (const group of groupIds) {
        const local = readGroup(localStorage, group)
        const remote = remoteFor(state, group)
        const decision = compare(group, local, meta.synced[group], remote.revision ? remote : undefined)
        if (decision === 'equal' && remote.revision) meta.synced[group] = remote
        if (decision === 'download') incoming.push(remote)
        if (decision === 'conflict') conflicts.push({ group, local, remote })
        if (decision !== 'write' || !state.writable) continue
        const response = await cloudRequest<{ revision: number }>(meta.token, 'write', {
          group, values: local, epoch: state.epoch, revision: remote.revision,
        })
        meta.synced[group] = { group, values: local, revision: response.revision }
        store(metaKey, meta)
      }
      store(metaKey, meta)
      if (incoming.length && meta.profile) store(incomingKey, { profile: meta.profile, saves: incoming })
      else localStorage.removeItem(incomingKey)
      return { state, conflicts, incoming, status: conflicts.length ? 'conflict' : incoming.length ? 'incoming' : state.writable ? 'synced' : 'paused' }
    } catch (error) {
      return { status: error instanceof CloudError && error.status === 401 ? 'revoked' : error instanceof CloudError && error.status === 409 ? 'paused' : 'offline', conflicts: [] }
    }
  })
}

export function readyForPair(view: SyncView) {
  const meta = readMeta()
  return view.status === 'synced' && view.state?.writable && navigator.onLine && !!meta
    && groupIds.every(group => same(readGroup(localStorage, group), meta.synced[group]?.values ?? {}))
}

export function resolveConflict(conflict: Conflict, useCloud: boolean) {
  return exclusive(async () => {
    const meta = readMeta()
    if (!meta) return
    const state = await stateFor(meta)
    const remote = remoteFor(state, conflict.group)
    const local = readGroup(localStorage, conflict.group)
    if (remote.revision !== conflict.remote.revision || !same(local, conflict.local)) throw new CloudError(409)
    if (useCloud) {
      meta.synced[conflict.group] = remote
      restore(meta, [remote], state)
      return
    }
    backup(groupIds.map(group => ({ group, local: readGroup(localStorage, group), remote: remoteFor(state, group) })))
    const { revision } = await cloudRequest<{ revision: number }>(meta.token, 'write', {
      group: conflict.group, values: local, epoch: state.epoch, revision: remote.revision,
    })
    meta.synced[conflict.group] = { group: conflict.group, values: local, revision }
    store(metaKey, meta)
  })
}

export async function requestDevice(code: string, recovery: boolean) {
  const pending = { token: randomSecret(), expires: Date.now() + 5 * 60_000, recovery: recovery ? code : undefined }
  store(pendingKey, pending)
  try {
    await cloudRequest(pending.token, recovery ? 'recover' : 'claim', recovery ? { recovery: code } : { code })
  } catch (error) {
    if (error instanceof CloudError && error.status < 500) localStorage.removeItem(pendingKey)
    throw error
  }
}

export function acceptDevice(token: string, preview: CloudState, expected: Conflict[]) {
  return exclusive(async () => {
    const state = await cloudRequest<CloudState>(token, 'state')
    if (state.profile !== preview.profile || JSON.stringify(previewDevice(state)) !== JSON.stringify(expected)) throw new CloudError(409)
    const recovery = pendingDevice()?.token === token ? pendingDevice()?.recovery : undefined
    const saves = groupIds.map(group => remoteFor(state, group))
    const synced = Object.fromEntries(saves.filter(save => save.revision).map(save => [save.group, save]))
    restore({ token, profile: state.profile, recovery, synced }, saves)
  })
}

export function applyIncoming() {
  return exclusive(async () => {
    if (!read<{ saves: CloudSave[] }>(incomingKey)?.saves.length) throw new CloudError(409)
    location.reload()
  })
}

export function startCloudSync() {
  let syncing = false
  const tick = async () => {
    if (syncing || document.hidden) return
    syncing = true
    try { await synchronize() } finally { syncing = false }
  }
  void tick()
  window.addEventListener('online', tick)
  window.addEventListener('focus', tick)
  const interval = window.setInterval(tick, 15_000)
  return () => {
    window.clearInterval(interval)
    window.removeEventListener('online', tick)
    window.removeEventListener('focus', tick)
  }
}
