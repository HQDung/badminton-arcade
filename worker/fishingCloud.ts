export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>
  run(): Promise<{ success: boolean; meta?: { changes?: number } }>
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement
  batch(statements: D1PreparedStatement[]): Promise<unknown[]>
}

export interface FishingCloudEnv {
  FISHING_DB?: D1Database
  ALLOWED_ORIGINS?: string
}

export const MAX_PAYLOAD_BYTES = 256 * 1024
export const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000
export const MAX_FAILED_ATTEMPTS = 10

const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
const CODE_PATTERN = /^SUNSET-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/
const DEFAULT_ALLOWED_ORIGINS = new Set([
  'https://hqdung.github.io',
  'https://badminton-arcade.badminton-arcade.workers.dev',
])

const encoder = new TextEncoder()

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

export function isAllowedOrigin(origin: string | null, extraCsv?: string): boolean {
  if (!origin) return false
  if (DEFAULT_ALLOWED_ORIGINS.has(origin)) return true
  if (extraCsv) {
    for (const part of extraCsv.split(',')) {
      if (part.trim() === origin) return true
    }
  }
  try {
    const parsed = new URL(origin)
    return (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
  } catch {
    return false
  }
}

function corsHeaders(origin: string | null, extraCsv?: string): Record<string, string> {
  if (!origin || !isAllowedOrigin(origin, extraCsv)) return {}
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  }
}

function jsonResponse(
  body: unknown,
  status: number,
  origin: string | null,
  extraCsv?: string,
  extraHeaders?: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...corsHeaders(origin, extraCsv),
      ...extraHeaders,
    },
  })
}

export function normalizeRecoveryCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const compact = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '')
  const body = compact.startsWith('SUNSET') ? compact.slice(6) : compact
  if (body.length !== 8) return null
  const formatted = `SUNSET-${body.slice(0, 4)}-${body.slice(4, 8)}`
  return CODE_PATTERN.test(formatted) ? formatted : null
}

export function generateRecoveryCode(): string {
  const bytes = new Uint8Array(8)
  crypto.getRandomValues(bytes)
  let out = ''
  for (let i = 0; i < 8; i++) {
    out += CODE_ALPHABET[bytes[i] & 31]
  }
  return `SUNSET-${out.slice(0, 4)}-${out.slice(4, 8)}`
}

export async function hashRecoveryCode(normalizedCode: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(`sunset-catch:code:v1:${normalizedCode}`))
  const bytes = new Uint8Array(digest)
  let hex = ''
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0')
  }
  return hex
}

export function validateSaveJson(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  if (encoder.encode(raw).byteLength > MAX_PAYLOAD_BYTES) return null
  try {
    const parsed = JSON.parse(raw)
    if (!isPlainObject(parsed)) return null
    if (parsed.version !== 1 && parsed.version !== 2) return null
    if (!isPlainObject(parsed.fishing)) return null
    return raw
  } catch {
    return null
  }
}

async function readJsonBody(request: Request): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; status: number; error: string }> {
  const contentLength = Number(request.headers.get('Content-Length') ?? '0')
  if (Number.isFinite(contentLength) && contentLength > MAX_PAYLOAD_BYTES) {
    return { ok: false, status: 413, error: 'payload_too_large' }
  }
  const text = await request.text()
  if (encoder.encode(text).byteLength > MAX_PAYLOAD_BYTES) {
    return { ok: false, status: 413, error: 'payload_too_large' }
  }
  try {
    const parsed = JSON.parse(text)
    if (!isPlainObject(parsed)) return { ok: false, status: 400, error: 'invalid_request' }
    return { ok: true, data: parsed }
  } catch {
    return { ok: false, status: 400, error: 'invalid_request' }
  }
}

function clientRateKey(request: Request): string {
  const cfIp = request.headers.get('CF-Connecting-IP')?.trim()
  if (cfIp) return `ip:${cfIp}`
  const forwarded = request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim()
  if (forwarded) return `ip:${forwarded}`
  return 'ip:unknown'
}

async function checkRateLimit(db: D1Database, key: string, now: number): Promise<number> {
  const row = await db
    .prepare('SELECT attempts, window_start, blocked_until FROM rate_limits WHERE key = ?')
    .bind(key)
    .first<{ attempts: number; window_start: number; blocked_until: number }>()
  if (!row) return 0
  if (row.blocked_until > now) {
    return Math.max(1, Math.ceil((row.blocked_until - now) / 1000))
  }
  return 0
}

async function recordFailedAttempt(db: D1Database, key: string, now: number): Promise<number> {
  const row = await db
    .prepare('SELECT attempts, window_start, blocked_until FROM rate_limits WHERE key = ?')
    .bind(key)
    .first<{ attempts: number; window_start: number; blocked_until: number }>()
  const expired = !row || now - row.window_start >= RATE_LIMIT_WINDOW_MS
  const nextAttempts = expired ? 1 : row.attempts + 1
  const windowStart = expired ? now : row.window_start
  const blockedUntil = nextAttempts >= MAX_FAILED_ATTEMPTS ? now + RATE_LIMIT_WINDOW_MS : 0
  await db
    .prepare(
      'INSERT INTO rate_limits (key, attempts, window_start, blocked_until) VALUES (?, ?, ?, ?) ' +
      'ON CONFLICT(key) DO UPDATE SET attempts = excluded.attempts, window_start = excluded.window_start, blocked_until = excluded.blocked_until',
    )
    .bind(key, nextAttempts, windowStart, blockedUntil)
    .run()
  return blockedUntil > now ? Math.ceil((blockedUntil - now) / 1000) : 0
}

async function clearRateLimit(db: D1Database, key: string): Promise<void> {
  await db.prepare('DELETE FROM rate_limits WHERE key = ?').bind(key).run()
}

export async function handleFishingCloudRequest(
  request: Request,
  env: FishingCloudEnv,
  now = Date.now(),
): Promise<Response> {
  const url = new URL(request.url)
  const origin = request.headers.get('Origin')

  if (origin && !isAllowedOrigin(origin, env.ALLOWED_ORIGINS)) {
    return jsonResponse({ error: 'origin_not_allowed' }, 403, null)
  }

  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: corsHeaders(origin, env.ALLOWED_ORIGINS),
    })
  }

  const db = env.FISHING_DB
  if (!db) {
    return jsonResponse({ error: 'cloud_storage_unconfigured' }, 503, origin, env.ALLOWED_ORIGINS)
  }

  if (request.method === 'POST' && url.pathname === '/api/fishing/cloud/create') {
    const body = await readJsonBody(request)
    if (!body.ok) return jsonResponse({ error: body.error }, body.status, origin, env.ALLOWED_ORIGINS)
    const saveJson = validateSaveJson(body.data.saveJson)
    if (!saveJson) return jsonResponse({ error: 'invalid_save' }, 400, origin, env.ALLOWED_ORIGINS)

    const playerId = crypto.randomUUID()
    const identityId = crypto.randomUUID()
    for (let attempt = 0; attempt < 3; attempt++) {
      const code = generateRecoveryCode()
      const secretHash = await hashRecoveryCode(code)
      try {
        await db.batch([
          db.prepare('INSERT INTO players (id, save_json, revision, updated_at) VALUES (?, ?, 1, ?)').bind(playerId, saveJson, now),
          db.prepare('INSERT INTO identities (id, kind, secret_hash, player_id, created_at) VALUES (?, ?, ?, ?, ?)').bind(identityId, 'code', secretHash, playerId, now),
        ])
        return jsonResponse({ code, revision: 1, updatedAt: now }, 201, origin, env.ALLOWED_ORIGINS)
      } catch {
        // Retry if an astronomical hash collision occurs.
      }
    }
    return jsonResponse({ error: 'create_failed' }, 500, origin, env.ALLOWED_ORIGINS)
  }

  if (request.method === 'POST' && url.pathname === '/api/fishing/cloud/load') {
    const rateKey = clientRateKey(request)
    const retryAfterSec = await checkRateLimit(db, rateKey, now)
    if (retryAfterSec > 0) {
      return jsonResponse({ error: 'rate_limited', retryAfterSec }, 429, origin, env.ALLOWED_ORIGINS, {
        'Retry-After': String(retryAfterSec),
      })
    }

    const body = await readJsonBody(request)
    if (!body.ok) return jsonResponse({ error: body.error }, body.status, origin, env.ALLOWED_ORIGINS)
    const code = normalizeRecoveryCode(body.data.code)
    if (!code) return jsonResponse({ error: 'invalid_code' }, 400, origin, env.ALLOWED_ORIGINS)

    const secretHash = await hashRecoveryCode(code)
    const player = await db
      .prepare(
        'SELECT p.save_json, p.revision, p.updated_at FROM identities i ' +
        'JOIN players p ON p.id = i.player_id WHERE i.kind = ? AND i.secret_hash = ?',
      )
      .bind('code', secretHash)
      .first<{ save_json: string; revision: number; updated_at: number }>()

    if (!player) {
      const blockedSec = await recordFailedAttempt(db, rateKey, now)
      if (blockedSec > 0) {
        return jsonResponse({ error: 'rate_limited', retryAfterSec: blockedSec }, 429, origin, env.ALLOWED_ORIGINS, {
          'Retry-After': String(blockedSec),
        })
      }
      return jsonResponse({ error: 'code_not_found' }, 404, origin, env.ALLOWED_ORIGINS)
    }

    await clearRateLimit(db, rateKey)
    return jsonResponse({
      saveJson: player.save_json,
      revision: player.revision,
      updatedAt: player.updated_at,
    }, 200, origin, env.ALLOWED_ORIGINS)
  }

  if (request.method === 'PUT' && url.pathname === '/api/fishing/cloud/save') {
    const rateKey = clientRateKey(request)
    const retryAfterSec = await checkRateLimit(db, rateKey, now)
    if (retryAfterSec > 0) {
      return jsonResponse({ error: 'rate_limited', retryAfterSec }, 429, origin, env.ALLOWED_ORIGINS, {
        'Retry-After': String(retryAfterSec),
      })
    }

    const body = await readJsonBody(request)
    if (!body.ok) return jsonResponse({ error: body.error }, body.status, origin, env.ALLOWED_ORIGINS)

    const code = normalizeRecoveryCode(body.data.code)
    if (!code) return jsonResponse({ error: 'invalid_code' }, 400, origin, env.ALLOWED_ORIGINS)

    const saveJson = validateSaveJson(body.data.saveJson)
    if (!saveJson) return jsonResponse({ error: 'invalid_save' }, 400, origin, env.ALLOWED_ORIGINS)

    const expectedRevision = body.data.expectedRevision
    if (!Number.isInteger(expectedRevision) || (expectedRevision as number) < 1) {
      return jsonResponse({ error: 'invalid_revision' }, 400, origin, env.ALLOWED_ORIGINS)
    }

    const secretHash = await hashRecoveryCode(code)
    const identity = await db
      .prepare('SELECT player_id FROM identities WHERE kind = ? AND secret_hash = ?')
      .bind('code', secretHash)
      .first<{ player_id: string }>()

    if (!identity) {
      const blockedSec = await recordFailedAttempt(db, rateKey, now)
      if (blockedSec > 0) {
        return jsonResponse({ error: 'rate_limited', retryAfterSec: blockedSec }, 429, origin, env.ALLOWED_ORIGINS, {
          'Retry-After': String(blockedSec),
        })
      }
      return jsonResponse({ error: 'code_not_found' }, 404, origin, env.ALLOWED_ORIGINS)
    }

    await clearRateLimit(db, rateKey)
    const updated = await db
      .prepare('UPDATE players SET save_json = ?, revision = revision + 1, updated_at = ? WHERE id = ? AND revision = ?')
      .bind(saveJson, now, identity.player_id, expectedRevision)
      .run()

    if ((updated.meta?.changes ?? 0) === 0) {
      const current = await db
        .prepare('SELECT save_json, revision, updated_at FROM players WHERE id = ?')
        .bind(identity.player_id)
        .first<{ save_json: string; revision: number; updated_at: number }>()
      if (!current) {
        return jsonResponse({ error: 'code_not_found' }, 404, origin, env.ALLOWED_ORIGINS)
      }
      return jsonResponse({
        error: 'revision_conflict',
        saveJson: current.save_json,
        revision: current.revision,
        updatedAt: current.updated_at,
      }, 409, origin, env.ALLOWED_ORIGINS)
    }

    return jsonResponse({
      revision: (expectedRevision as number) + 1,
      updatedAt: now,
    }, 200, origin, env.ALLOWED_ORIGINS)
  }

  return jsonResponse({ error: 'not_found' }, 404, origin, env.ALLOWED_ORIGINS)
}
