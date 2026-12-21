# PR 2 Plan: Character Play Music Action & Spatial Multi-DJ Audio

> **Scope:** Plan document only (no runtime implementation in this PR). Implementation follows this spec on a feature branch after PR 1 ([`docs/plans/shared-club-multiplayer.md`](./shared-club-multiplayer.md)) merges.

## 1. Goal & Product Behavior

- **New character action (`Phát nhạc`):** Available in the club HUD in both solo and shared club sessions.
- **Music modal workflow:**
  1. Player pastes a **YouTube link** (`youtube.com/watch?v=...`, `youtu.be/...`, `youtube.com/shorts/...`).
  2. App fetches the song's title and duration (via YouTube oEmbed + YouTube IFrame Player API—no audio scraping or backend proxy).
  3. Player selects a **trim range** (`Bắt đầu` – `Kết thúc`, e.g. `1:10 - 1:20`) and loops that segment continuously until they stop.
  4. Modal provides **Play (`Phát`)**, **Stop (`Dừng`)**, and **Volume (`Âm lượng`)** controls.
- **Spatial distance-based audio & Multi-DJ:**
  - **Multiple DJs allowed at once** in the same club room.
  - Volume scales smoothly from loud (close) to quiet/silent (far) based on 3D Euclidean distance between the DJ and each listener.
  - Client caps active remote YouTube players at the **2 nearest audible DJs** to keep mobile `390×844` performance smooth, and includes a **Tắt nhạc người khác** (Mute others) toggle.

---

## 2. Architecture

```mermaid
flowchart LR
  subgraph UI["React UI (src/App.tsx)"]
    Action["Phát nhạc Action Button"]
    Modal["Music Modal\nYouTube URL · Fetch · Trim · Play/Stop · Volume"]
    Mute["Tắt nhạc người khác Toggle"]
  end

  subgraph Audio["Spatial Audio Engine"]
    Math["src/musicMath.ts\nURL parse, trim, distance gain, sync offset"]
    Pool["src/multiplayer/clubMusic.ts\nYouTube IFrame Pool (max 2 remote DJs)"]
  end

  subgraph Sync["Club Session (from PR 1)"]
    Client["src/multiplayer/clubClient.ts"]
    Core["server/clubCore.ts\nBroadcast ClubMusicState + server startedAtMs"]
    Lobby["src/lobby.ts\n3D 🎵 DJ badge + player positions (10Hz)"]
  end

  Action --> Modal
  Modal --> Math
  Modal --> Pool
  Modal --> Client
  Mute --> Pool
  Client <--> Core
  Lobby -->|"distances (100ms)"| Pool
```

---

## 3. File-by-File Implementation Plan

### A. Pure Music Parsing & Distance Math (`src/musicMath.ts` + `src/musicMath.test.ts`)
- Pure TypeScript module (no Babylon or DOM imports).
- `extractYouTubeVideoId(url: string): string | null` (supports `watch?v=`, `youtu.be/`, `shorts/`, `embed/`, or raw 11-char ID).
- `parseTimestampSec(input: string): number | null` and `formatTimestampSec(sec: number): string` (`1:10` <-> `70`).
- `validateTrimRange(startSec, endSec, durationSec)`: enforces `0 <= start < end <= duration` and minimum 2s clip.
- `computeSpatialVolume(distanceMeters: number, djVolume01: number, listenerMaster01: number): number`:
  - Full volume within `nearRadius = 2.0 m`.
  - Silent beyond `maxRadius = 18.0 m`.
  - Smooth rolloff: `gain = Math.pow(clamp(1 - (d - 2) / (18 - 2), 0, 1), 1.6)`.
  - Returns integer `0..100` for YouTube IFrame `setVolume`.
- `computeLoopOffsetSec(startSec, endSec, startedAtMs, nowMs)`: deterministic beat-synced offset across all room clients.
- `selectAudibleDjs(listenerPos, djs, maxActive = 2)`: filters within `maxRadius`, sorts nearest-first, returns top `maxActive`.

### B. Club Protocol & Server Extension (`src/multiplayer/clubProtocol.ts`, `server/clubCore.ts`)
- Extend `ClubPlayerSnapshot` with `music: ClubMusicState | null`:
  ```ts
  export type ClubMusicState = {
    videoId: string
    title: string
    startSec: number
    endSec: number
    volume: number // 0..100
    startedAtMs: number // stamped by server for synced looping
    playing: boolean
  }
  ```
- New WebSocket messages:
  - Client -> Server: `club_music_set` (`{ type, videoId, title, startSec, endSec, volume, playing }`), `club_music_stop` (`{ type }`).
  - Server -> Client: `club_player_music` (`{ type, playerId, music: ClubMusicState | null }`).
- Server validates `videoId` (`^[A-Za-z0-9_-]{11}$`), trim bounds, and `volume` (`0..100`), stamps `startedAtMs = now()`, and automatically stops/clears music on disconnect.

### C. YouTube IFrame Spatial Audio Manager (`src/multiplayer/clubMusic.ts`)
- Lazy-loads `https://www.youtube.com/iframe_api` only when the user opens the music modal or enters a room with an active DJ.
- Uses YouTube oEmbed (`https://www.youtube.com/oembed?url=...&format=json`) for instant title display, and `YT.Player.getDuration()` for exact clip length.
- Maintains a hidden `1×1px` (`pointer-events: none`, `aria-hidden="true"`) player pool for up to **2 nearest remote DJs** (plus local player's own track if playing).
- Runs two intervals **outside** Babylon's `runRenderLoop` (preserving zero-allocation hot-path rules):
  - **Loop watchdog (`250 ms`):** seeks back to `startSec` when `getCurrentTime() >= endSec - 0.15`.
  - **Spatial volume tick (`100 ms`):** reads `lobby.getPlayerPositions()` and updates `setVolume(computeSpatialVolume(...))`.
- **Mobile & iOS Safari handling:**
  - If browser autoplay blocks remote audio on join, show a 1-tap HUD toast (`Chạm để bật nhạc phòng`) to unlock playback.
  - Because iOS Safari ignores programmatic `YT.Player.setVolume()`, fall back on iOS to `mute()` beyond `maxRadius * 0.75` and `unMute()` when closer, and display a short note inside the modal.

### D. 3D Visual DJ Indicator (`src/lobby.ts`)
- Display a `🎵` badge on a player's floating nametag whenever `music?.playing` is true (local and remote) so other players can spot DJs and walk closer.
- Expose `getPlayerPositions()` returning `{ self: { x, z }, remotes: Map<string, { x, z }> }` for the 100 ms spatial audio tick.

### E. Vietnamese React UI (`src/App.tsx`, `src/style.css`)
- **Lobby HUD:**
  - `🎵 Phát nhạc` action button (shows active lime indicator dot when playing).
  - Compact `Tắt nhạc người khác` speaker toggle when in a club room with remote DJs.
- **Play Music Modal (`Phát nhạc`):**
  - `Link YouTube` input + `Tải bài` button + fetched song card (title & total duration, with friendly error if invalid or embed-disabled).
  - Trim inputs: `Bắt đầu (mm:ss)` and `Kết thúc (mm:ss)` + loop duration badge.
  - Controls: `Phát`, `Dừng`, and `Âm lượng` slider (`0–100%`).

---

## 4. Verification Checklist (For Implementation PR)

- [ ] Unit tests: `src/musicMath.test.ts` (YouTube URL formats, `mm:ss` parsing, trim bounds, distance rolloff at `0m / 2m / 10m / 18m / 25m`, synced loop offset, nearest-2 DJ selection).
- [ ] Server tests: `server/clubCore.test.ts` extended for `club_music_set` / `club_music_stop`, validation, and disconnect cleanup.
- [ ] `npm test`, `npm run build`, and `git diff --check` pass.
- [ ] Manual 2-tab test (mobile `390×844` + desktop):
  - Tab A pastes YouTube link -> fetches title -> trims `1:10 - 1:20` -> clicks `Phát` -> loops continuously until `Dừng`.
  - Tab B joins room -> walks away (audio fades to silent) -> walks close (audio grows louder) -> starts a 2nd song simultaneously (multi-DJ works) -> toggles `Tắt nhạc người khác`.
