import { isGroup, validSnapshot } from '../src/cloudSave/schema.ts'
import type { D1Database, D1PreparedStatement } from './fishingCloud.ts'

const tokenPattern = /^[a-f0-9]{64}$/
const codePattern = /^\d{6}$/
const pairLifetime = 5 * 60_000
const limitWindow = 15 * 60_000
const encoder = new TextEncoder()

function secret(value: unknown): value is string {
  return typeof value === 'string' && tokenPattern.test(value)
}

async function hash(value: string) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(value))
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
}

type Session = { profile: string; writer: string; epoch: number }
type Pair = { profile: string; source: string; target: string | null }
const respond = (data: object, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
const fail = (error: string, status: number) => respond({ error }, status)

export async function handleArcadeCloud(request: Request, db: D1Database | undefined, now = Date.now()) {
  if (!db) return fail('unavailable', 503)
  if (request.method !== 'POST') return fail('method', 405)
  if (request.headers.get('Origin') !== new URL(request.url).origin) return fail('origin', 403)
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) return fail('invalid', 400)

  // Bound both counted and chunked request bodies before parsing.
  const reader = request.body?.getReader()
  if (!reader) return fail('invalid', 400)
  const decoder = new TextDecoder()
  let raw = ''
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > 1024 * 1024) {
      await reader.cancel()
      return fail('size', 413)
    }
    raw += decoder.decode(value, { stream: true })
  }
  let body: Record<string, unknown>
  try {
    const value = JSON.parse(raw + decoder.decode())
    if (!value || typeof value !== 'object' || Array.isArray(value)) return fail('invalid', 400)
    body = value
  } catch { return fail('invalid', 400) }

  const q = (sql: string, ...params: unknown[]) => db.prepare(sql).bind(...params)
  const credential = request.headers.get('Authorization')?.slice(7)
  if (!request.headers.get('Authorization')?.startsWith('Bearer ') || !secret(credential)) return fail('session', 401)
  const device = await hash(credential)
  const getSession = () => q(
    'SELECT profile, writer, epoch FROM arcade_devices JOIN arcade_profiles ON id = profile WHERE hash = ?', device,
  ).first<Session>()
  const session = await getSession()
  const action = new URL(request.url).pathname.split('/').at(-1)

  async function rate(kind: string, limit: number) {
    const window = Math.floor(now / limitWindow)
    const address = request.headers.get('CF-Connecting-IP') ?? 'local'
    const bucket = await hash(kind + ':' + address + ':' + window)
    const row = await q(`INSERT INTO arcade_attempts VALUES (?, 1, ?)
      ON CONFLICT(bucket) DO UPDATE SET attempts = attempts + 1 RETURNING attempts`,
    bucket, (window + 1) * limitWindow).first<{ attempts: number }>()
    await q('DELETE FROM arcade_attempts WHERE expires <= ?', now).run()
    return !!row && row.attempts <= limit
  }

  if (action === 'register' && !session) {
    if (!secret(body.recovery) || body.recovery === credential) return fail('invalid', 400)
    if (!await rate('register', 30)) return fail('rate', 429)
    const profile = crypto.randomUUID()
    await db.batch([
      q('INSERT INTO arcade_profiles (id, recovery_hash, writer) VALUES (?, ?, ?)', profile, await hash(body.recovery), device),
      q('INSERT INTO arcade_devices VALUES (?, ?, ?)', device, profile, now),
    ])
    return respond({ profile, epoch: 1, writable: true })
  }
  if (action === 'recover' && !session) {
    if (!secret(body.recovery) || !await rate('recover', 10)) return fail('recovery', 429)
    const added = await q(`INSERT INTO arcade_devices SELECT ?, id, ? FROM arcade_profiles WHERE recovery_hash = ?`,
      device, now, await hash(body.recovery)).run()
    return added.meta?.changes ? respond({ ok: true }) : fail('recovery', 404)
  }
  if (action === 'claim' && !session) {
    if (typeof body.code !== 'string' || !codePattern.test(body.code)) return fail('invalid', 400)
    if (!await rate('claim', 10)) return fail('rate', 429)
    const claimed = await q('UPDATE arcade_pairs SET target = ? WHERE code = ? AND expires > ? AND target IS NULL AND EXISTS (SELECT 1 FROM arcade_profiles p WHERE p.id = arcade_pairs.profile AND p.writer = arcade_pairs.source AND p.epoch = arcade_pairs.epoch)',
      device, body.code, now).run()
    return claimed.meta?.changes ? respond({ ok: true }) : fail('pair', 404)
  }
  if (action === 'join-state') return respond({ approved: !!session })
  if (!session) return fail('session', 401)

  switch (action) {
    case 'register':
    case 'state': {
      const saves = await q('SELECT game, revision, payload FROM arcade_saves WHERE profile = ?', session.profile)
        .all<{ game: string; revision: number; payload: string }>()
      return respond({
        profile: session.profile, epoch: session.epoch, writable: session.writer === device, device,
        saves: saves.results.map(row => ({ group: row.game, revision: row.revision, values: JSON.parse(row.payload) })),
      })
    }
    case 'write': {
      if (!isGroup(body.group) || !validSnapshot(body.group, body.values)
        || !Number.isSafeInteger(body.revision) || Number(body.revision) < 0 || !Number.isSafeInteger(body.epoch)) return fail('invalid', 400)
      const written = await q(`INSERT INTO arcade_saves (profile, game, revision, payload)
        SELECT p.id, ?, 1, ? FROM arcade_profiles p
        WHERE p.id = ? AND p.writer = ? AND p.epoch = ?
          AND EXISTS (SELECT 1 FROM arcade_devices WHERE hash = ? AND profile = p.id)
          AND (? = 0 OR EXISTS (SELECT 1 FROM arcade_saves WHERE profile = p.id AND game = ?))
        ON CONFLICT(profile, game) DO UPDATE SET revision = arcade_saves.revision + 1, payload = excluded.payload
        WHERE arcade_saves.revision = ?`,
      body.group, JSON.stringify(body.values), session.profile, device, body.epoch, device, body.revision, body.group, body.revision).run()
      return written.meta?.changes ? respond({ revision: Number(body.revision) + 1 }) : fail('stale', 409)
    }
    case 'takeover': {
      if (!Number.isSafeInteger(body.epoch)) return fail('invalid', 400)
      const changed = await q(`UPDATE arcade_profiles SET writer = ?, epoch = epoch + 1 WHERE id = ? AND epoch = ?
        AND EXISTS (SELECT 1 FROM arcade_devices WHERE hash = ? AND profile = arcade_profiles.id)`,
      device, session.profile, body.epoch, device).run()
      return changed.meta?.changes ? respond({ ok: true }) : fail('stale', 409)
    }
    case 'devices': {
      const { results } = await q('SELECT hash, created FROM arcade_devices WHERE profile = ? ORDER BY created', session.profile)
        .all<{ hash: string; created: number }>()
      return respond({ devices: results.map(row => ({ id: row.hash, created: row.created, current: row.hash === device, writer: row.hash === session.writer })) })
    }
    case 'revoke': {
      if (!secret(body.device) || body.device === device) return fail('invalid', 400)
      await db.batch([
        q(`UPDATE arcade_profiles SET writer = '', epoch = epoch + 1 WHERE id = ? AND writer = ?
          AND EXISTS (SELECT 1 FROM arcade_devices WHERE hash = ? AND profile = arcade_profiles.id)`,
        session.profile, body.device, device),
        q(`DELETE FROM arcade_devices WHERE profile = ? AND hash = ?
          AND EXISTS (SELECT 1 FROM arcade_devices AS caller WHERE caller.hash = ? AND caller.profile = arcade_devices.profile)`,
        session.profile, body.device, device),
        q('DELETE FROM arcade_pairs WHERE profile = ? AND source = ?', session.profile, body.device),
      ])
      return respond({ ok: true })
    }
    case 'pair': {
      if (session.writer !== device || body.epoch !== session.epoch) return fail('stale', 409)
      if (!await rate('pair', 30)) return fail('rate', 429)
      await q('DELETE FROM arcade_pairs WHERE expires <= ? OR source = ?', now, device).run()
      for (let i = 0; i < 5; i++) {
        const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, '0')
        const inserted = await q(`INSERT OR IGNORE INTO arcade_pairs (code, profile, source, expires, target, epoch)
          SELECT ?, id, writer, ?, NULL, epoch FROM arcade_profiles WHERE id = ? AND writer = ? AND epoch = ?`,
          code, now + pairLifetime, session.profile, device, body.epoch).run()
        if (inserted.meta?.changes) return respond({ code, expires: now + pairLifetime })
      }
      return fail('unavailable', 503)
    }
    case 'pair-state':
    case 'approve': {
      if (session.writer !== device || body.epoch !== session.epoch) return fail('stale', 409)
      if (typeof body.code !== 'string' || !codePattern.test(body.code)) return fail('invalid', 400)
      const pair = await q('SELECT profile, source, target FROM arcade_pairs WHERE code = ? AND source = ? AND expires > ? AND epoch = ?',
        body.code, device, now, body.epoch).first<Pair>()
      if (!pair) return fail('pair', 404)
      if (action === 'pair-state') return respond({ fingerprint: pair.target?.slice(0, 8) ?? null })
      if (!pair.target || pair.target.slice(0, 8) !== body.fingerprint) return fail('pair', 409)
      const [added] = await db.batch([
        q(`INSERT OR IGNORE INTO arcade_devices SELECT target, profile, ? FROM arcade_pairs
          WHERE code = ? AND source = ? AND target = ? AND expires > ?
            AND EXISTS (SELECT 1 FROM arcade_profiles p WHERE p.id = arcade_pairs.profile AND p.writer = arcade_pairs.source AND p.epoch = arcade_pairs.epoch)`,
        now, body.code, device, pair.target, now),
        q('DELETE FROM arcade_pairs WHERE code = ? AND source = ? AND target = ?', body.code, device, pair.target),
      ])
      return (added as Awaited<ReturnType<D1PreparedStatement['run']>>).meta?.changes
        ? respond({ ok: true }) : fail('stale', 409)
    }
    default: return fail('route', 404)
  }
}
