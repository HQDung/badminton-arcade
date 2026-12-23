import { describe, expect, it } from 'vitest'
import worker from './index'
import {
  MAX_FAILED_ATTEMPTS,
  MAX_PAYLOAD_BYTES,
  type D1Database,
  type D1PreparedStatement,
  type FishingCloudEnv,
} from './fishingCloud'

interface PlayerRow {
  id: string
  save_json: string
  revision: number
  updated_at: number
}

interface IdentityRow {
  id: string
  kind: string
  secret_hash: string
  player_id: string
  created_at: number
}

interface RateLimitRow {
  key: string
  attempts: number
  window_start: number
  blocked_until: number
}

function createMockD1(): D1Database & {
  players: Map<string, PlayerRow>
  identities: Map<string, IdentityRow>
  rateLimits: Map<string, RateLimitRow>
} {
  const players = new Map<string, PlayerRow>()
  const identities = new Map<string, IdentityRow>()
  const rateLimits = new Map<string, RateLimitRow>()

  function makeStmt(sql: string, bindings: unknown[] = []): D1PreparedStatement {
    return {
      bind(...values: unknown[]) {
        return makeStmt(sql, values)
      },
      async first<T>() {
        if (sql.includes('FROM rate_limits WHERE key = ?')) {
          return (rateLimits.get(String(bindings[0])) ?? null) as T | null
        }
        if (sql.includes('FROM identities i JOIN players p')) {
          const [kind, hash] = bindings as [string, string]
          const identity = identities.get(`${kind}:${hash}`)
          if (!identity) return null
          const player = players.get(identity.player_id)
          if (!player) return null
          return {
            save_json: player.save_json,
            revision: player.revision,
            updated_at: player.updated_at,
          } as T
        }
        if (sql.includes('SELECT player_id FROM identities')) {
          const [kind, hash] = bindings as [string, string]
          const identity = identities.get(`${kind}:${hash}`)
          return (identity ? { player_id: identity.player_id } : null) as T | null
        }
        if (sql.includes('SELECT save_json, revision, updated_at FROM players WHERE id = ?')) {
          const player = players.get(String(bindings[0]))
          return (player ? {
            save_json: player.save_json,
            revision: player.revision,
            updated_at: player.updated_at,
          } : null) as T | null
        }
        throw new Error(`Unhandled first SQL: ${sql}`)
      },
      async run() {
        if (sql.startsWith('INSERT INTO players')) {
          const [id, saveJson, updatedAt] = bindings as [string, string, number]
          players.set(id, { id, save_json: saveJson, revision: 1, updated_at: updatedAt })
          return { success: true, meta: { changes: 1 } }
        }
        if (sql.startsWith('INSERT INTO identities')) {
          const [id, kind, secretHash, playerId, createdAt] = bindings as [string, string, string, string, number]
          const key = `${kind}:${secretHash}`
          if (identities.has(key)) throw new Error('UNIQUE constraint failed')
          identities.set(key, { id, kind, secret_hash: secretHash, player_id: playerId, created_at: createdAt })
          return { success: true, meta: { changes: 1 } }
        }
        if (sql.startsWith('INSERT INTO rate_limits')) {
          const [key, attempts, windowStart, blockedUntil] = bindings as [string, number, number, number]
          rateLimits.set(key, { key, attempts, window_start: windowStart, blocked_until: blockedUntil })
          return { success: true, meta: { changes: 1 } }
        }
        if (sql.startsWith('DELETE FROM rate_limits WHERE key = ?')) {
          const existed = rateLimits.delete(String(bindings[0]))
          return { success: true, meta: { changes: existed ? 1 : 0 } }
        }
        if (sql.startsWith('UPDATE players SET save_json = ?')) {
          const [saveJson, updatedAt, id, expectedRev] = bindings as [string, number, string, number]
          const row = players.get(id)
          if (!row || row.revision !== expectedRev) {
            return { success: true, meta: { changes: 0 } }
          }
          players.set(id, { ...row, save_json: saveJson, revision: row.revision + 1, updated_at: updatedAt })
          return { success: true, meta: { changes: 1 } }
        }
        throw new Error(`Unhandled run SQL: ${sql}`)
      },
      async all<T>() {
        return { results: [] as T[] }
      },
    }
  }

  return {
    players,
    identities,
    rateLimits,
    prepare(query: string) {
      return makeStmt(query)
    },
    async batch(statements: D1PreparedStatement[]) {
      const results = []
      for (const stmt of statements) results.push(await stmt.run())
      return results
    },
  }
}

function makeEnv(db?: D1Database, allowedOrigins?: string) {
  return {
    ASSETS: { fetch: async () => new Response('ok') },
    PVP_LOBBY: {
      idFromName: (name: string) => name,
      get: () => ({ fetch: async () => new Response('ok') }),
    },
    ...(db ? { FISHING_DB: db } : {}),
    ...(allowedOrigins ? { ALLOWED_ORIGINS: allowedOrigins } : {}),
  } satisfies FishingCloudEnv & { ASSETS: unknown; PVP_LOBBY: unknown }
}

const validSave = JSON.stringify({
  version: 2,
  fishing: { best: 1200, pond: [3, 2, 0] },
})

describe('fishing cloud save worker API', () => {
  it('handles CORS allowlist for GitHub Pages, primary origin, localhost, and rejects unknown origins', async () => {
    const env = makeEnv(createMockD1())
    for (const origin of [
      'https://hqdung.github.io',
      'https://badminton-arcade.badminton-arcade.workers.dev',
      'http://localhost:5173',
    ]) {
      const res = await worker.fetch(new Request('https://example.test/api/fishing/cloud/load', {
        method: 'OPTIONS',
        headers: { Origin: origin },
      }), env as never)
      expect(res.status).toBe(204)
      expect(res.headers.get('Access-Control-Allow-Origin')).toBe(origin)
    }

    const blocked = await worker.fetch(new Request('https://example.test/api/fishing/cloud/load', {
      method: 'OPTIONS',
      headers: { Origin: 'https://evil.example' },
    }), env as never)
    expect(blocked.status).toBe(403)
  })

  it('creates a recovery code, stores only the hash, loads with normalization, and detects revision conflicts (409)', async () => {
    const db = createMockD1()
    const env = makeEnv(db)

    const createRes = await worker.fetch(new Request('https://example.test/api/fishing/cloud/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://hqdung.github.io' },
      body: JSON.stringify({ saveJson: validSave }),
    }), env as never)
    expect(createRes.status).toBe(201)
    expect(createRes.headers.get('Access-Control-Allow-Origin')).toBe('https://hqdung.github.io')
    const created = await createRes.json() as { code: string; revision: number; updatedAt: number }
    expect(created.code).toMatch(/^SUNSET-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/)
    expect(created.revision).toBe(1)

    // Ensure plaintext recovery code is never stored in DB.
    const storedIdentities = [...db.identities.values()]
    expect(storedIdentities).toHaveLength(1)
    expect(storedIdentities[0].kind).toBe('code')
    expect(storedIdentities[0].secret_hash).toMatch(/^[a-f0-9]{64}$/)
    expect(storedIdentities[0].secret_hash).not.toContain(created.code)

    // Load using lowercase & spaces.
    const normalizedInput = created.code.toLowerCase().replace(/-/g, ' ')
    const loadRes = await worker.fetch(new Request('https://example.test/api/fishing/cloud/load', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: normalizedInput }),
    }), env as never)
    expect(loadRes.status).toBe(200)
    const loaded = await loadRes.json() as { saveJson: string; revision: number }
    expect(loaded.saveJson).toBe(validSave)
    expect(loaded.revision).toBe(1)

    // Update with matching revision 1 -> 2.
    const updatedSave = JSON.stringify({ version: 2, fishing: { best: 2500, pond: [3, 3, 1] } })
    const saveRes = await worker.fetch(new Request('https://example.test/api/fishing/cloud/save', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: created.code, saveJson: updatedSave, expectedRevision: 1 }),
    }), env as never)
    expect(saveRes.status).toBe(200)
    const saved = await saveRes.json() as { revision: number }
    expect(saved.revision).toBe(2)

    // Stale expectedRevision 1 -> 409 with server state.
    const conflictSave = JSON.stringify({ version: 2, fishing: { best: 1800 } })
    const conflictRes = await worker.fetch(new Request('https://example.test/api/fishing/cloud/save', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: created.code, saveJson: conflictSave, expectedRevision: 1 }),
    }), env as never)
    expect(conflictRes.status).toBe(409)
    const conflict = await conflictRes.json() as { error: string; saveJson: string; revision: number }
    expect(conflict.error).toBe('revision_conflict')
    expect(conflict.revision).toBe(2)
    expect(conflict.saveJson).toBe(updatedSave)
  })

  it('validates JSON payload, enforces max payload size, and returns 503 when D1 binding is missing', async () => {
    const missingDbRes = await worker.fetch(new Request('https://example.test/api/fishing/cloud/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ saveJson: validSave }),
    }), makeEnv(undefined) as never)
    expect(missingDbRes.status).toBe(503)

    const env = makeEnv(createMockD1())
    const badSaveRes = await worker.fetch(new Request('https://example.test/api/fishing/cloud/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ saveJson: JSON.stringify({ version: 99, fishing: [] }) }),
    }), env as never)
    expect(badSaveRes.status).toBe(400)

    const oversized = 'x'.repeat(MAX_PAYLOAD_BYTES + 64)
    const largeRes = await worker.fetch(new Request('https://example.test/api/fishing/cloud/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ saveJson: oversized }),
    }), env as never)
    expect(largeRes.status).toBe(413)
  })

  it('rate limits repeated invalid recovery code attempts per client IP', async () => {
    const db = createMockD1()
    const env = makeEnv(db)
    const badCode = 'SUNSET-AAAA-BBBB'

    for (let i = 1; i < MAX_FAILED_ATTEMPTS; i++) {
      const res = await worker.fetch(new Request('https://example.test/api/fishing/cloud/load', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.9' },
        body: JSON.stringify({ code: badCode }),
      }), env as never)
      expect(res.status).toBe(404)
    }

    const blockedRes = await worker.fetch(new Request('https://example.test/api/fishing/cloud/load', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.9' },
      body: JSON.stringify({ code: badCode }),
    }), env as never)
    expect(blockedRes.status).toBe(429)
    expect(Number(blockedRes.headers.get('Retry-After'))).toBeGreaterThan(0)
  })
})
