# PR 1 Plan: Shared Club Multiplayer Session

> **Scope:** Plan document only (no runtime implementation in this PR). Implementation follows this spec on a feature branch.
> **Follow-up:** PR 2 ([`docs/plans/play-music-spatial-audio.md`](./play-music-spatial-audio.md)) builds on top of the club session protocol introduced here.

## 1. Goal & Product Behavior

- **Solo by default:** Opening the app lands the player in their own solo club world, identical to the current experience.
- **Create a club session:** Any player can open **Phòng CLB**, enter a required display name, and create a session with a **4 to 6 character room code** (plus a 1-tap `?club=CODE` invite link).
- **Join a club session:** Another player enters the room code and a required display name to join the same walkable club world.
- **Room limits & identity:**
  - Maximum **8 players** per room.
  - Display name is required (`2..16` trimmed characters) and must be **unique within the room** (case-insensitive check).
  - All players share the same duplicated character rig and actions (`walk`, `idle`, `sipJuice`); character customization is deferred to a later phase. Floating nametags distinguish players.
- **No database required:** Sessions stay ephemeral in memory inside the existing Node.js `ws` server (`server/`) and Cloudflare Durable Object (`worker/index.ts`).

---

## 2. Architecture

```mermaid
flowchart LR
  subgraph Client["Browser Client"]
    UI["src/App.tsx\nPhòng CLB Modal + HUD Pill"]
    CC["src/multiplayer/clubClient.ts\nWS client, reconnect & 12Hz pose throttle"]
    Lobby["src/lobby.ts + src/clubAvatars.hot.ts\nRemote avatars, mirrored actions & nametags"]
  end

  subgraph Server["WebSocket Server (/ws/club)"]
    Route["server/roomManager.ts & worker/index.ts"]
    Core["server/clubCore.ts\nClubRoomEngine (max 8, unique names)"]
  end

  UI <--> CC
  Lobby <--> CC
  CC <-->|"JSON over WebSocket"| Route
  Route <--> Core
```

---

## 3. File-by-File Implementation Plan

### A. Pure Protocol & Validation (`src/multiplayer/clubProtocol.ts` + `src/multiplayer/clubProtocol.test.ts`)
- Pure TypeScript module (no Babylon or DOM imports).
- Constants:
  - `CLUB_MAX_PLAYERS = 8`
  - `CLUB_CODE_MIN = 4`, `CLUB_CODE_MAX = 6` (reuse `ROOM_CODE_ALPHABET` from `src/multiplayer/protocol.ts`)
  - `CLUB_NAME_MIN = 2`, `CLUB_NAME_MAX = 16`
- Helpers: `normalizeClubCode(raw)`, `isValidClubCode(code)`, `normalizePlayerName(raw)`, `parseClubClientMessage(raw)`, `parseClubServerMessage(raw)`.
- **Client -> Server messages:**
  - `club_create`: `{ type, name }`
  - `club_join`: `{ type, code, name, reconnectToken? }`
  - `club_leave`: `{ type }`
  - `club_state`: `{ type, x, z, yaw, moving, action?: 'idle' | 'sipJuice' }`
- **Server -> Client messages:**
  - `club_joined`: `{ type, code, selfId, reconnectToken, players: ClubPlayerSnapshot[] }`
  - `club_player_joined`: `{ type, player: ClubPlayerSnapshot }`
  - `club_player_left`: `{ type, playerId }`
  - `club_player_state`: `{ type, playerId, x, z, yaw, moving, action }`
  - `club_error`: `{ type, code: 'ROOM_NOT_FOUND' | 'ROOM_FULL' | 'NAME_TAKEN' | 'INVALID_NAME' | 'INVALID_CODE' | 'RATE_LIMITED', message }`

### B. Server Engine & Routing (`server/clubCore.ts`, `server/roomManager.ts`, `worker/index.ts`)
- **`server/clubCore.ts` (`ClubRoomEngine`):**
  - Reuses the `PvpSocket` abstraction from `server/roomCore.ts`.
  - Enforces max `8` players, case-insensitive unique display names, per-socket rate limiting (~25 msg/s), reconnect grace period (~15s), and hostless room persistence (room stays alive until the last player leaves).
- **`server/roomManager.ts`:**
  - Route WebSocket connections on `/ws/club` to `ClubRoomEngine` while keeping `/ws` for 1v1 PvP untouched.
- **`worker/index.ts`:**
  - Route `/ws/club` into the existing `PvpLobbyDO` (backed by a dedicated `private readonly clubEngine = new ClubRoomEngine()` instance) so no `wrangler.jsonc` migration is required.

### C. Client WebSocket Controller (`src/multiplayer/clubClient.ts`)
- Connects to `/ws/club` using the same host resolution as `src/multiplayer/client.ts`.
- Throttles outbound `club_state` messages to ~12 Hz (~80 ms) and only emits when position, yaw, moving flag, or action changes.
- Reads `?club=CODE` on page load to open the Join modal with the room code prefilled.

### D. 3D Remote Avatars, Mirrored Actions & Nametags (`src/lobby.ts` + `src/clubAvatars.hot.ts`)
- Expose `syncRemotePlayers(players)`, `getLocalPlayerPose()`, and `setLocalAction(action)` on `makeLobby`'s return object.
- Spawn remote players using the existing avatar loader (`makeWalker()` with procedural `makeAthlete()` fallback).
- Attach a `DynamicTexture` billboard plane (`CreatePlane` + `Mesh.BILLBOARDMODE_ALL`) above each remote avatar's head showing their unique name.
- Mirror `sipJuice()` actions across clients.
- **Zero-allocation hot-path compliance (`docs/HOT-PATH.md`):** Place per-frame remote position/yaw interpolation inside `src/clubAvatars.hot.ts` with pre-allocated module-scope scratch values (no `new`, object/array literals, closures, or template strings inside functions; enforced by `src/hot.test.ts`).

### E. Vietnamese React UI (`src/App.tsx`, `src/style.css`)
- **Lobby HUD pill:**
  - Solo mode: compact `Phòng CLB` button.
  - Joined mode: `Phòng <CODE> · <N>/8` pill + 1-tap `Sao chép link` button + `Rời phòng` button.
- **Club Session Modal (`Phòng CLB`):**
  - Two tabs: `Tạo phòng` and `Tham gia`.
  - Required `Tên hiển thị` input (`2..16` chars, convenience default stored in `localStorage` under `badminton-arcade.clubName`).
  - `Mã phòng (4–6 ký tự)` input on the Join tab.
  - Inline Vietnamese error states (`Tên đã có người dùng`, `Phòng đã đầy (8/8)`, `Không tìm thấy phòng`).

---

## 4. Verification Checklist (For Implementation PR)

- [ ] Unit tests: `src/multiplayer/clubProtocol.test.ts` and `server/clubCore.test.ts` (create/join, 8-player cap, case-insensitive duplicate name rejection, reconnect grace, hostless leave).
- [ ] `npm test` passes (including `src/hot.test.ts` AST check on `src/clubAvatars.hot.ts`).
- [ ] `npm run build` (`tsc --noEmit && vite build`) passes.
- [ ] `git diff --check` is clean.
- [ ] Manual 2-tab verification on mobile `390×844` and desktop: solo default -> create room -> duplicate name rejected -> join with unique name -> walking and `sipJuice` mirrored smoothly with floating nametags.
