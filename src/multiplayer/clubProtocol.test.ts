import { expect, it } from 'vitest'
import {
  isValidClubCode, isValidPlayerName, normalizeClubCode, normalizePlayerName,
  parseClubClientMessage, parseClubServerMessage,
} from './clubProtocol'

it('validates music both ways and strips sender-supplied clocks and player IDs', () => {
  const track = { videoId: 'abcdefghijk', title: 'Club', startSec: 70, endSec: 80, playing: true, volume: 50 }
  const set = { type: 'club_music_set', ...track }
  expect(parseClubClientMessage(JSON.stringify({ ...set, startedAtMs: 42, playerId: 'other' }))).toEqual(set)
  expect(parseClubClientMessage(JSON.stringify({ ...set, title: '  Club\n Live  ' })))
    .toEqual({ ...set, title: 'Club Live' })
  expect(parseClubClientMessage('{"type":"club_music_stop"}')).toEqual({ type: 'club_music_stop' })
  const event = { type: 'club_player_music', playerId: 'dj', music: { ...track, startedAtMs: 1234 } }
  expect(parseClubServerMessage(JSON.stringify(event))).toEqual(event)
  expect(parseClubServerMessage(JSON.stringify({ ...event, music: track }))).toBeNull()
  for (const bad of [{ videoId: 'short' }, { videoId: 'abcdefghij!' }, { title: '' }, { playing: 1 },
    { volume: -1 }, { volume: 101 }, { endSec: 71 }, { startSec: -1 }, { endSec: 1e10 }]) {
    expect(parseClubClientMessage(JSON.stringify({ ...set, ...bad }))).toBeNull()
    expect(parseClubServerMessage(JSON.stringify({ ...event, music: { ...event.music, ...bad } }))).toBeNull()
  }
})

it('accepts only whole 4 to 6 character codes from the shared alphabet', () => {
  expect(normalizeClubCode(' ab2c ')).toBe('AB2C')
  expect(['ABCD', 'AB2CD', 'ABCD89'].every(isValidClubCode)).toBe(true)
  expect(['ABC', 'ABCDEFG', 'I0O1', 'AA-B'].some(isValidClubCode)).toBe(false)
})

it('trims names, normalizes accents and counts Unicode characters', () => {
  expect(normalizePlayerName('  Tu\u0303n ')).toBe('Tũn')
  expect(isValidPlayerName('🏸')).toBe(false)
  expect(isValidPlayerName('A'.repeat(16))).toBe(true)
  expect(isValidPlayerName('A'.repeat(17))).toBe(false)
  expect(isValidPlayerName('A\nB')).toBe(false)
})

it('rejects malformed snapshots, pose values and actions and drops spoofed identity', () => {
  const state = { type: 'club_state', x: 2, z: 3, yaw: 0, moving: true }
  expect(parseClubClientMessage(JSON.stringify({ ...state, playerId: 'other' }))).toEqual({ ...state, action: 'idle' })
  for (const bad of [{ x: null }, { yaw: '0' }, { action: 'race' }, { moving: 1 }, { z: 1e20 }]) {
    expect(parseClubClientMessage(JSON.stringify({ ...state, ...bad }))).toBeNull()
  }
  expect(parseClubServerMessage('null')).toBeNull()
  expect(parseClubServerMessage('{"type":"club_player_joined","player":{}}')).toBeNull()
  expect(parseClubClientMessage('{')).toBeNull()
})
