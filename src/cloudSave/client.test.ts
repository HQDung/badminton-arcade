import { describe, expect, it } from 'vitest'
import { compare, readGroup } from './client'
import { profileName, validSnapshot } from './schema'

describe('arcade save selection', () => {
  it('keeps NFC Club names and rejects invalid names', () => {
    expect(profileName('  Du\u0303ng  ')).toBe('Dũng')
    expect(profileName('a')).toBeNull()
    expect(profileName('A'.repeat(17))).toBeNull()
  })

  it('uses the legacy keys and keeps settings and existing fishing metadata out', () => {
    const store = new Map([
      ['badminton-arcade.xu', '20'],
      ['badminton-arcade.owned', '["hat"]'],
      ['badminton-arcade.mute', 'true'],
      ['badminton-arcade.fishing-cloud', '{"code":"secret"}'],
    ])
    const storage = { getItem: (key: string) => store.get(key) ?? null } as Storage
    expect(readGroup(storage, 'park')).toEqual({ xu: '20', owned: '["hat"]' })
    expect(validSnapshot('park', { xu: '20', mute: 'true' })).toBe(false)
    expect(validSnapshot('park', { 'fishing-cloud': '{}' })).toBe(false)
  })

  it('uploads offline progress only when its baseline still matches and never sums versions', () => {
    const base = { group: 'park' as const, revision: 2, values: { xu: '20' } }
    const local = { xu: '25' }
    expect(compare('park', local, base, base)).toBe('write')
    expect(compare('park', local, base, { ...base, revision: 3, values: { xu: '30' } })).toBe('conflict')
    expect(compare('park', local, undefined, base)).toBe('conflict')
    expect(compare('park', local, base, { ...base, revision: 3, values: local })).toBe('equal')
  })
  it('downloads newer progress only when this device has no changes', () => {
    const base = { group: 'park' as const, revision: 2, values: { xu: '150' } }
    const remote = { ...base, revision: 3, values: { xu: '220' } }
    expect(compare('park', base.values, base, remote)).toBe('download')
    expect(compare('park', {}, undefined, remote)).toBe('download')
    expect(compare('park', { xu: '170' }, base, remote)).toBe('conflict')
    expect(compare('park', base.values, base, { ...base, revision: 1 })).toBe('unavailable')
  })
})
