import { friendshipActions } from '../../src/multiplayer/park/relationship.ts'
import type { D1Database } from '../../worker/fishingCloud.ts'
import { relationship, type Link, type ParkStore } from './relationships.ts'

function changed(result: { success: boolean; meta?: { changes?: number } }) {
  if (!result.success) throw new Error('Park database write failed')
  return (result.meta?.changes ?? 0) > 0
}

export function parkPersistence(db: D1Database): ParkStore {
  const query = (sql: string, ...values: unknown[]) => db.prepare(sql).bind(...values)
  async function links(profile: string) {
    return (await query('SELECT source, target, status FROM park_links WHERE source = ? OR target = ?', profile, profile).all<Link>()).results
  }
  return {
    async identify(token) {
      const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)))
      const hash = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
      return (await query('SELECT profile FROM arcade_devices WHERE hash = ?', hash).first<{profile: string}>())?.profile ?? null
    },
    links,
    async change(source, target, action) {
      if (source === target) return false
      if (action === 'report') {
        return changed(await query('INSERT OR IGNORE INTO park_reports VALUES (?, ?, ?)', source, target, Date.now()).run())
      }
      if (action === 'block') {
        const results = await db.batch([
          query("DELETE FROM park_links WHERE source = ? AND target = ? AND status != 'blocked'", target, source),
          query("INSERT INTO park_links VALUES (?, ?, 'blocked') ON CONFLICT(source, target) DO UPDATE SET status = 'blocked' WHERE status != 'blocked'", source, target),
        ]) as Awaited<ReturnType<ReturnType<typeof query>['run']>>[]
        return results.map(changed).some(Boolean)
      }
      const existing = await links(source)
      if (!friendshipActions(relationship(existing, source, target)).includes(action)) return false
      if (action === 'friend') {
        return changed(await query(`INSERT OR IGNORE INTO park_links SELECT ?, ?, 'pending'
          WHERE NOT EXISTS (SELECT 1 FROM park_links WHERE (source = ? AND target = ?) OR (source = ? AND target = ?))`,
        source, target, source, target, target, source).run())
      }
      if (action === 'accept') {
        return changed(await query("UPDATE park_links SET status = 'friends' WHERE source = ? AND target = ? AND status = 'pending'", target, source).run())
      }
      if (action === 'unfriend') {
        return changed(await query(`DELETE FROM park_links WHERE status = 'friends'
          AND ((source = ? AND target = ?) OR (source = ? AND target = ?))`, source, target, target, source).run())
      }
      return changed(await query("DELETE FROM park_links WHERE source = ? AND target = ? AND status = 'pending'",
        ...(action === 'cancel' ? [source, target] : [target, source])).run())
    },
  }
}
