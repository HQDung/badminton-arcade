import { readFileSync } from 'node:fs'
import { DatabaseSync, type SQLInputValue } from 'node:sqlite'
import { afterEach, describe, expect, it } from 'vitest'
import { handleArcadeCloud } from './arcadeCloud'
import type { D1Database, D1PreparedStatement } from './fishingCloud'

class Statement implements D1PreparedStatement {
  constructor(readonly sqlite: DatabaseSync, readonly query: string, readonly params: SQLInputValue[] = []) {}
  bind(...values: SQLInputValue[]) { return new Statement(this.sqlite, this.query, values) }
  async first<T>() { return (this.sqlite.prepare(this.query).get(...this.params) ?? null) as T | null }
  async all<T>() { return { results: this.sqlite.prepare(this.query).all(...this.params) as T[] } }
  async run() {
    const { changes } = this.sqlite.prepare(this.query).run(...this.params)
    return { success: true, meta: { changes: Number(changes) } }
  }
}

const origin = 'https://arcade.test'
const source = '1'.repeat(64)
const destination = '2'.repeat(64)
const recovery = '3'.repeat(64)
const recovered = '4'.repeat(64)
const time = 1_000_000
let sqlite: DatabaseSync

function setup() {
  sqlite = new DatabaseSync(':memory:')
  const migrate = (file: string) => sqlite.exec(readFileSync(new URL('../migrations/' + file, import.meta.url), 'utf8'))
  migrate('0001_fishing_cloud_save.sql')
  sqlite.exec("INSERT INTO players VALUES ('fishing', '{}', 7, 1)")
  migrate('0002_arcade_cloud_save.sql')
  migrate('0003_arcade_pair_epoch.sql')
  const db: D1Database = {
    prepare: query => new Statement(sqlite, query),
    async batch(statements) {
      sqlite.exec('BEGIN')
      try {
        const results = []
        for (const statement of statements) results.push(await statement.run())
        sqlite.exec('COMMIT')
        return results
      } catch (error) {
        sqlite.exec('ROLLBACK')
        throw error
      }
    },
  }
  return async (token: string, action: string, data: object = {}, now = time, site = origin) => {
    const response = await handleArcadeCloud(new Request(origin + '/api/arcade/cloud/' + action, {
      method: 'POST', headers: { Origin: site, 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify(data),
    }), db, now)
    return { status: response.status, body: await response.json() }
  }
}

afterEach(() => sqlite?.close())

describe('Arcade cloud on the migrated SQLite schema', () => {
  it('pairs two distinct credentials, consumes the code and fences stale writes', async () => {
    const post = setup()
    const registration = await post(source, 'register', { recovery })
    expect(registration).toMatchObject({ status: 200, body: { writable: true, epoch: 1 } })
    const park = { epoch: 1, group: 'park', revision: 0, values: { xu: '20', owned: '[]' } }
    expect(await post(source, 'write', park)).toMatchObject({ status: 200, body: { revision: 1 } })
    expect((await post(source, 'write', park)).status).toBe(409)
    expect((await post(source, 'write', { ...park, group: 'circus', values: { circus: '{}' } })).status).toBe(200)
    expect((await post(source, 'write', { ...park, values: { mute: 'true' } })).status).toBe(400)
    const { body: { code } } = await post(source, 'pair', { epoch: 1 })
    expect((await post(destination, 'claim', { code })).status).toBe(200)
    expect((await post(destination, 'state')).status).toBe(401)
    const { body: { fingerprint } } = await post(source, 'pair-state', { code, epoch: 1 })
    expect((await post(source, 'approve', { code, epoch: 1, fingerprint: 'incorrect' })).status).toBe(409)
    expect((await post(source, 'approve', { code, epoch: 1, fingerprint })).status).toBe(200)
    expect((await post(recovered, 'claim', { code })).status).toBe(404)
    const joined = await post(destination, 'state')
    expect(joined.body).toMatchObject({ profile: registration.body.profile, writable: false, epoch: 1 })
    expect(joined.body.saves).toContainEqual({ group: 'park', revision: 1, values: park.values })
    expect((await post(destination, 'write', { ...park, revision: 1 })).status).toBe(409)
    expect((await post(destination, 'takeover', { epoch: 1 })).status).toBe(200)
    expect((await post(source, 'takeover', { epoch: 1 })).status).toBe(409)
    expect((await post(source, 'write', { ...park, revision: 1, epoch: 2 })).status).toBe(409)
    expect((await post(destination, 'write', { ...park, revision: 1, epoch: 1 })).status).toBe(409)
    const changed = { ...park, revision: 1, epoch: 2, values: { xu: '22', owned: '[]' } }
    const writes = await Promise.all([post(destination, 'write', changed), post(destination, 'write', changed)])
    expect(writes.map(write => write.status).sort()).toEqual([200, 409])
    expect((await post(source, 'state')).body.saves).toContainEqual({ group: 'park', revision: 2, values: changed.values })
    expect(sqlite.prepare("SELECT revision FROM players WHERE id = 'fishing'").get()?.revision).toBe(7)
  })

  it('invalidates outstanding pairs across takeover and polls without unauthorized responses', async () => {
    const post = setup()
    await post(source, 'register', { recovery })
    await post(recovered, 'recover', { recovery })
    expect((await post(recovered, 'pair', { epoch: 1 })).status).toBe(409)
    const { body: { code } } = await post(source, 'pair', { epoch: 1 })
    await post(destination, 'claim', { code })
    expect(await post(destination, 'join-state')).toMatchObject({ status: 200, body: { approved: false } })
    const { body: { fingerprint } } = await post(source, 'pair-state', { code, epoch: 1 })
    await post(recovered, 'takeover', { epoch: 1 })
    await post(source, 'takeover', { epoch: 2 })
    expect((await post(source, 'approve', { code, fingerprint, epoch: 3 })).status).toBe(404)
    expect((await post(destination, 'join-state')).body.approved).toBe(false)
  })

  it('rejects expired codes and repeated claims, limits guesses and supports recovery and revocation', async () => {
    const post = setup()
    await post(source, 'register', { recovery })
    const { body: { code } } = await post(source, 'pair', { epoch: 1 })
    expect((await post(destination, 'claim', { code }, time + 300_001)).status).toBe(404)
    const active = (await post(source, 'pair', { epoch: 1 })).body.code
    expect((await post(destination, 'claim', { code: active })).status).toBe(200)
    expect((await post(recovered, 'claim', { code: active })).status).toBe(404)
    for (let i = 0; i < 7; i++) expect((await post(recovered, 'claim', { code: active })).status).toBe(404)
    expect((await post(recovered, 'claim', { code: active })).status).toBe(429)
    expect((await post(recovered, 'recover', { recovery })).status).toBe(200)
    const { body: { device } } = await post(recovered, 'state')
    expect((await post(source, 'revoke', { device })).status).toBe(200)
    expect((await post(recovered, 'state')).status).toBe(401)
    expect((await post(source, 'state', {}, time, 'https://other.test')).status).toBe(403)
  })
})
