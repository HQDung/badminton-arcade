import { expect, it } from 'vitest'
import {
  isValidPlayerName, normalizePlayerName,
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

it('accepts park_enter without room codes and rejects legacy club_create/club_join or code fields', () => {
  const park = { token: 'a'.repeat(64), meet: true }
  expect(parseClubClientMessage(JSON.stringify({ type: 'park_enter', name: '  Alex  ', park })))
    .toEqual({ type: 'park_enter', name: 'Alex', park, reconnectToken: undefined })
  expect(parseClubClientMessage(JSON.stringify({ type: 'park_enter', name: 'Alex', park, code: 'ABCD' }))).toBeNull()
  expect(parseClubClientMessage(JSON.stringify({ type: 'club_create', name: 'Alex' }))).toBeNull()
  expect(parseClubClientMessage(JSON.stringify({ type: 'club_join', name: 'Alex', code: 'ABCD' }))).toBeNull()
  expect(parseClubClientMessage(JSON.stringify({ type: 'park_name', name: '  Linh  ' })))
    .toEqual({ type: 'park_name', name: 'Linh' })
})

it('trims names, normalizes accents and counts Unicode characters', () => {
  expect(normalizePlayerName('  Tu\u0303n ')).toBe('Tũn')
  expect(isValidPlayerName('🏸')).toBe(false)
  expect(isValidPlayerName('A'.repeat(16))).toBe(true)
  expect(isValidPlayerName('A'.repeat(17))).toBe(false)
  expect(isValidPlayerName('A\nB')).toBe(false)
})

it('carries optional Goku presence and drops malformed values', () => {
  const pose = { x: 1, z: 2, yaw: 0, moving: false, action: 'idle' as const }
  const goku = { form: 'gold' as const, transformSeq: 3, kamehamehaSeq: 7 }
  const state = { type: 'club_state' as const, ...pose }
  expect(parseClubClientMessage(JSON.stringify({ ...state, goku }))).toEqual({ ...state, goku })
  expect(parseClubServerMessage(JSON.stringify({ type: 'club_player_state', playerId: 'p', ...pose, goku })))
    .toMatchObject({ goku })
  expect(parseClubServerMessage(JSON.stringify({
    type: 'club_player_joined', player: { playerId: 'p', name: 'Player', ...pose, goku },
  }))).toMatchObject({ player: { goku } })
  expect(parseClubServerMessage(JSON.stringify({
    type: 'club_joined', selfId: 'p', reconnectToken: 't', players: [{ playerId: 'p', name: 'Player', ...pose, goku }],
  }))).toMatchObject({ players: [{ goku }] })
  for (const bad of [
    { ...goku, form: 'ultra' }, { ...goku, transformSeq: -1 }, { ...goku, kamehamehaSeq: 1.5 },
    { ...goku, transformSeq: '2' }, { ...goku, kamehamehaSeq: 1e20 }, null, 42,
  ]) {
    expect(parseClubClientMessage(JSON.stringify({ ...state, goku: bad }))).toEqual({ ...state, action: 'idle' })
  }
  // Older clients omit the field and remain valid both ways.
  expect(parseClubClientMessage(JSON.stringify(state))).toEqual({ ...state, action: 'idle' })
  expect(parseClubServerMessage(JSON.stringify({
    type: 'club_player_joined', player: { playerId: 'p', name: 'Player', ...pose },
  }))).not.toHaveProperty('player.goku')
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

it('carries the map beyond the gate, and says when one has left it', () => {
  const state = { type: 'club_state' as const, x: 400, z: -20, yaw: 0, moving: false, action: 'idle' as const }
  expect(parseClubClientMessage(JSON.stringify({ ...state, land: 3 }))).toMatchObject({ land: 3 })
  // The key is there without a value, so that the server's copy loses the old one.
  expect(Object.keys(parseClubClientMessage(JSON.stringify(state))!)).toContain('land')
  for (const land of [-1, 1.5, '3', 1e9]) expect(parseClubClientMessage(JSON.stringify({ ...state, land }))).toBeNull()
})
