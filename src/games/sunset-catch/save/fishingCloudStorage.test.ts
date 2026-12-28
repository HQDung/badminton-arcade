// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  clearCloudMeta,
  cloudMetaKey,
  cloudStorage,
  createCloudBackup,
  readCloudMeta,
  resolveCloudApiBase,
  restoreCloudBackup,
  type SaveStorage,
} from './fishingSave'

function makeMemoryLocal(initial: string | null = null): SaveStorage & { value: string | null } {
  return {
    value: initial,
    async load() { return this.value },
    async save(data: string) { this.value = data },
  }
}

describe('fishingSave cloudStorage adapter', () => {
  beforeEach(() => {
    localStorage.clear()
    clearCloudMeta()
  })

  it('works purely locally when no cloud code is linked', async () => {
    const local = makeMemoryLocal()
    const fetchMock = vi.fn()
    const storage = cloudStorage({ local, fetchImpl: fetchMock as unknown as typeof fetch })

    const payload = JSON.stringify({ version: 2, fishing: { best: 400 } })
    await storage.save(payload)
    expect(local.value).toBe(payload)
    expect(await storage.load()).toBe(payload)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('writes localStorage first, syncs to cloud, and stays playable when offline', async () => {
    const initial = JSON.stringify({ version: 2, fishing: { best: 500 } })
    const local = makeMemoryLocal(initial)
    localStorage.setItem(cloudMetaKey, JSON.stringify({ code: 'SUNSET-2345-6789', revision: 1 }))

    const offlineFetch = vi.fn(async () => { throw new Error('Network offline') })
    const storage = cloudStorage({
      apiBase: 'https://api.example.test',
      local,
      fetchImpl: offlineFetch as unknown as typeof fetch,
    })

    const nextSave = JSON.stringify({ version: 2, fishing: { best: 900 } })
    await storage.save(nextSave)
    expect(local.value).toBe(nextSave)
    expect(readCloudMeta()?.dirty).toBe(true)

    // Loading while offline still returns local progress without throwing.
    expect(await storage.load()).toBe(nextSave)

    // Once online, next save updates revision and clears dirty flag.
    const onlineFetch = vi.fn(async () => new Response(JSON.stringify({ revision: 2, updatedAt: 1700000000 }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }))
    const onlineStorage = cloudStorage({
      apiBase: 'https://api.example.test',
      local,
      fetchImpl: onlineFetch as unknown as typeof fetch,
    })
    await onlineStorage.save(nextSave)
    expect(readCloudMeta()).toMatchObject({ code: 'SUNSET-2345-6789', revision: 2, updatedAt: 1700000000 })
    expect(readCloudMeta()?.dirty).toBeUndefined()
  })

  it('invokes onConflict and preserves local save on 409 revision conflict', async () => {
    const localData = JSON.stringify({ version: 2, fishing: { best: 1100 } })
    const serverData = JSON.stringify({ version: 2, fishing: { best: 1500 } })
    const local = makeMemoryLocal(localData)
    localStorage.setItem(cloudMetaKey, JSON.stringify({ code: 'SUNSET-2345-6789', revision: 1 }))

    const onConflict = vi.fn()
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({
      error: 'revision_conflict',
      saveJson: serverData,
      revision: 3,
      updatedAt: 1700000500,
    }), { status: 409, headers: { 'Content-Type': 'application/json' } }))

    const storage = cloudStorage({
      apiBase: 'https://api.example.test',
      local,
      fetchImpl: fetchMock as unknown as typeof fetch,
      onConflict,
    })

    await storage.save(localData)
    expect(local.value).toBe(localData)
    expect(readCloudMeta()?.dirty).toBe(true)
    expect(onConflict).toHaveBeenCalledWith({
      serverSaveJson: serverData,
      serverRevision: 3,
      serverUpdatedAt: 1700000500,
    })
  })

  it('supports createCloudBackup and restoreCloudBackup helpers', async () => {
    const localSave = JSON.stringify({ version: 2, fishing: { best: 750, pond: [3] } })
    const local = makeMemoryLocal(localSave)

    const createFetch = vi.fn(async () => new Response(JSON.stringify({
      code: 'SUNSET-ABCD-EFGH',
      revision: 1,
      updatedAt: 1700000100,
    }), { status: 201, headers: { 'Content-Type': 'application/json' } }))

    const created = await createCloudBackup({
      apiBase: 'https://api.example.test',
      local,
      fetchImpl: createFetch as unknown as typeof fetch,
    })
    expect(created.code).toBe('SUNSET-ABCD-EFGH')
    expect(readCloudMeta()).toMatchObject({ code: 'SUNSET-ABCD-EFGH', revision: 1 })

    const restoredLocal = makeMemoryLocal(null)
    const remoteSave = JSON.stringify({ version: 2, fishing: { best: 2100, pond: [3, 3] } })
    const loadFetch = vi.fn(async () => new Response(JSON.stringify({
      saveJson: remoteSave,
      revision: 4,
      updatedAt: 1700000900,
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }))

    const restored = await restoreCloudBackup('sunset-abcd-efgh', {
      apiBase: 'https://api.example.test',
      local: restoredLocal,
      fetchImpl: loadFetch as unknown as typeof fetch,
    })
    expect(restored.revision).toBe(4)
    expect(restoredLocal.value).toBe(remoteSave)
    expect(readCloudMeta()).toMatchObject({ code: 'SUNSET-ABCD-EFGH', revision: 4 })
  })

  it('resolves explicit override and strips trailing slashes', () => {
    expect(resolveCloudApiBase('https://worker.example.dev///')).toBe('https://worker.example.dev')
    expect(resolveCloudApiBase('')).toBe('')
  })

  it('preserves onConflict callback across restoreCloudBackup for subsequent 409 responses', async () => {
    const local = makeMemoryLocal(null)
    const remoteSave = JSON.stringify({ version: 2, fishing: { best: 1200, pond: [1] } })
    const serverConflictSave = JSON.stringify({ version: 2, fishing: { best: 3400, pond: [3] } })
    const onConflict = vi.fn()
    const fetchMock = vi.fn(async (url: string) => {
      if (url.endsWith('/api/fishing/cloud/load')) {
        return new Response(JSON.stringify({
          saveJson: remoteSave,
          revision: 2,
          updatedAt: 1700000200,
        }), { status: 200, headers: { 'Content-Type': 'application/json' } })
      }
      return new Response(JSON.stringify({
        error: 'revision_conflict',
        saveJson: serverConflictSave,
        revision: 3,
        updatedAt: 1700000300,
      }), { status: 409, headers: { 'Content-Type': 'application/json' } })
    })

    await restoreCloudBackup('SUNSET-ABCD-EFGH', {
      apiBase: 'https://api.example.test',
      local,
      fetchImpl: fetchMock as unknown as typeof fetch,
      onConflict,
    })

    const { fishingStore } = await import('./fishingSave')
    fishingStore.update({ best: 2500 })
    await vi.waitFor(() => {
      expect(onConflict).toHaveBeenCalledTimes(1)
    })
    expect(onConflict).toHaveBeenCalledWith({
      serverSaveJson: serverConflictSave,
      serverRevision: 3,
      serverUpdatedAt: 1700000300,
    })
  })
})
