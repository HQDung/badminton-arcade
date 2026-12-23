# Đêm Nghĩa Trang — Design (Cemetery Night)

> **Đã thay thế (22/12/2026).** Nghĩa trang hiện là đảo Đông Dương với sáu con ma đi theo và trêu người chơi; không còn hù toàn màn hình. Mẫu đã duyệt: `2026-12-22-dong-duong-island-prototype.html` và `2026-12-22-ghost-cast-prototype.html`.

> **Đã thay thế ngày 22/12/2026.** Nghĩa trang giờ chỉ để đi dạo, chạm và bị hù, không còn nhiệm vụ. Xem bản mẫu `docs/superpowers/specs/2026-12-22-dem-nghia-trang-prototype.html`.

Status: approved by owner 2026-12-17 · Branch: `feat/cemetery-area` (PR 48) · Date: 2026-12-17

## 1. Intent

Turn the cemetery island from PR 48 into a real **Eastern-spiritual horror mini-game**:
lively, genuinely frightening, "wow" on a phone. The player releases restless souls
(siêu độ vong hồn) before the night burns out, while ghosts roam, hide, reappear and
chase. It stays inside the walkable city (same HUD, same controls), adding only rules
and a clock once the player accepts the job at the gate.

## 2. Decided by the owner

- **Camera:** chase camera behind the walker, like the wheelchair race (not true first-person).
- **Goal = both:** release souls (main goal) **and** survive the night (pressure via a clock).
- **Separate round, city UI:** the night is its own round with start/win/lose, but it
  keeps the city HUD and controls; it only adds rules and time.
- **Escape item:** the player is given an item that lets them leave early.
- **Gatekeeper:** talking to the gatekeeper shows how to play, with exactly two buttons:
  **"Để lần sau"** (decline) and **"Vào siêu độ"** (accept the job).
- **Actions:** thắp nhang (light incense), lau mộ (wipe the grave), each grave has a
  portrait (ảnh người đã khuất).
- **Gate jump scare:** full-frame, much stronger than today.
- **Ghosts:** appear/disappear and move; passing or approaching a grave triggers its
  ghost (rise, bite at the camera, chase…).
- **No big popups/modals:** state is shown in the scene and in the slim city UI.

## 3. Goals · Non-goals · Anti-goals

Goals
- One night lasts a few minutes, is readable one-handed at 390×844 portrait.
- Every grave feels like a person (portrait + its own reaction).
- Scares are earned: the world gets visibly worse as the night burns.

Non-goals
- No new scene/engine mode; no online/multiplayer night; no inventory system beyond the one talisman.
- No gore. Eastern-folk eeriness (khói nhang, vàng mã, đèn lồng, chuông, bùa), not blood.

Anti-goals (failure even if it works)
- Popups/modals that cover the play area during the night.
- Rapid repeated flashing (photosensitivity). Scares use one hard cut + fade, never strobe.
- A scare that steals control for long: any scare returns control within ~0.6 s.
- Disrespect of real people: portraits are stylised, fictional faces, never photos.

## 4. The round

### 4.1 Before the gate — gatekeeper (Ông Từ Giữ Mộ)
- Stands at the bridge-head side of the gate. The city action pill reads **"Nói chuyện"**.
- Uses the existing `city-dialogue` card (bottom card, `aria-modal="false"`), not a Sheet/modal.
  Content: 3–4 short lines on how to play (lau mộ → ảnh rõ → thắp nhang → khấn; nén nhang
  lớn là thời gian; khói nhang che chở; bùa để thoát).
- Buttons: **Để lần sau** (close, nothing happens) · **Vào siêu độ** (gives one talisman, arms the night).
- Walking through the gate without accepting = today's free stroll (no clock, no fail), so the
  island stays visitable. Owner may tighten this later.

### 4.2 Entering — the gate scare
- On first gate crossing after accepting: full-frame jump scare (face fills the viewport,
  hard cut in, ~0.6 s hold, fade out), with a sound sting if audio is on. Replaces/extends the
  existing `cemeteryScare*` path in `src/city.ts`.
- Then a **giant incense stick** lights above the gate: this is the night clock, visible in-world
  from most of the plot; its ember also shows as a thin burning line in the slim HUD.

### 4.3 Releasing a soul (per grave, 5–7 graves)
1. **Lau mộ:** hold/tap the action; the headstone de-mosses and the portrait sharpens.
2. **Thắp nhang:** take incense (from the bowl, as today) and plant it at that grave.
3. **Khấn:** short hold; the soul rises as a light mote and drifts to the sky. Grave lights up.
- Reward: the big clock stick **slows** briefly.
- The single bottom action pill changes verb with what is near (Lau bia mộ / Lấy nhang / Cắm nhang lên mộ / Khấn vái / Nói chuyện với ông Từ); the talisman icon is labelled "Đốt bùa để thoát" (and "Đốt bùa thoát ma" during a bite).

### 4.4 Ghosts and graves
- **Wanderers:** shades that fade in/out between rows and drift; extend `CemeteryGhost`.
- **Grave reactions** (each grave has one type, chosen per grave):
  - *Watcher:* portrait eyes follow the player once wiped (and unwiped portraits turn to look after half-night).
  - *Riser:* soul rises from the mound as the player passes.
  - *Biter:* "dữ" grave; the portrait swaps to another face or goes blank, then the ghost lunges at the camera.
  - *Chaser:* follows the player until they reach smoke of a released grave.
- **Wrong rite** (incense at the wrong grave, leaving mid-prayer): smoke twists backwards, that grave's ghost chases.
- **Being touched:** no instant death. Screen edge darkens/colds one notch and the clock burns faster.
- **Safe zones:** standing inside the smoke of a released grave pauses ghost contact.
- **Escalation:** after half the stick, ghosts move faster and biter graves wake.

### 4.5 Talisman (bùa hộ mệnh)
- One per night, given by "Vào siêu độ"; shown as a small icon beside the action pill.
- Use it to **leave**: it burns, gold flash, player is placed at the bridge-head; progress kept.
- Or burn it to **break one bite** and stay; then there is no escape left.

Talisman input (builder's call, owner may change):
- During a biter lunge the icon pulses; a tap in that window breaks the bite.
- Outside a lunge, a **hold** (~0.6 s, ring fills) on the icon leaves the night, so it is never burned by accident.
- Leaving is a neutral exit: no final scare, the clock resets, the round ends. The player may
  talk to the gatekeeper again at once and take a new talisman.

Free stroll (no job accepted) keeps today's lighter behaviour (existing shades and gate fright);
the new grave reactions, wanderers, stronger gate scare and clock run only during the night.

### 4.6 End
- **Win:** all target souls released before the stick burns out → dawn light sweeps the plot,
  lanterns light, xu reward + ghost stamp (existing `onStamp('ghost')`).
- **Lose:** stick burns out → final scare, player pushed to the bridge-head. Released graves stay released
  for the next night.

### 4.7 Old rite and progress (owner decided)
- The night **replaces** today's 3-grave incense rite: the old take/plant flow, its 15 Xu and the ghost
  stamp move into the night. Reward and stamp are never earned twice for the same thing.
- Released graves are kept **only for the current session** (in memory, no new storage key).
  A lost or abandoned night keeps them; a **won night resets the plot**. Replaying a win pays Xu again;
  the ghost stamp is granted once (the stamp book already dedupes).

## 5. UI rules (no popups)
- In-scene first: big incense stick = time; edge vignette/cold = danger; lit graves = progress;
  portrait clarity = wipe progress.
- Slim HUD only: thin ember line + talisman icon + the one action pill. Uses the city HUD.
- Only the gatekeeper card and the existing city cards may appear, and never mid-night except a
  tiny result line at the end (toast style, existing `city-toast`).
- All copy in `src/i18n.ts` (English default + Vietnamese).

## 6. Approaches considered
- **Chosen: extend the cemetery in the city.** New pure rules module (e.g. `src/cemeteryNight.ts`,
  tested) for clock, grave states, ghost states, talisman, win/lose; `city.ts` renders; `cityUi.tsx`
  keeps the one pill + gatekeeper card + talisman icon; the walk camera uses race-like distance/height
  inside the plot.
- Rejected: separate scene like the race — the owner wants the city UI and the walk over the bridge,
  so it would rebuild what exists.
- Rejected: just patch more scares onto today's code — no clock/win/lose, so not a round.

## 7. Constraints (repo rules)
- Pure rules have no Babylon/DOM imports and are deterministic/seeded; tests in Vitest.
- Per-frame code lives in `*.hot.ts` with zero in-function allocations (`src/hot.test.ts`).
- New creatures/items (ghosts, gatekeeper, giant incense stick, portrait headstones, talisman) use
  **Forma 3D** as primary model (`.forma`, spec, `.glb`, mapping, coverage test) with a procedural fallback.
- Mobile-first 390×844; jump scares must not tank frame time (measure p95 before/after).
- Verify with `npm test`, `npm run build`, `git diff --check` (+ `node scripts/verify-forma-models.mjs`).

## 8. Left to the builder
- Exact counts and timings (grave count 5–7, night length ~4–5 min, slow-down/speed-up amounts),
  tuned by playtest.
- Which graves get which reaction type; ghost count by perf level.
- Portrait art style within "stylised, fictional, Eastern-folk".
- Whether the round splits into several PRs (recommended: rules+gatekeeper → graves/actions → ghosts/scares → Forma models).

## 9. Owner changes after approval (2026-12-17)
- **Keeper Từ stands on the footbridge** (east rail, `cemeteryKeeper` in `src/walkmap.ts`), not inside the gate. The cemetery stop zone now covers the bridge (`cemeteryStopZone`), so he can be talked to before the gate. A lost or abandoned night puts the visitor back beside him (`cemeteryKeeperSpot`); Quick Play ends there too.
- **His card opens by itself** when the visitor steps within reach, at the bottom of the screen (not a modal), once per approach. It shows the three how-to lines, a small shop, and exactly two decision buttons: *Để lần sau* / *Vào siêu độ*.
- **Shop** (Xu, persisted in `badminton-arcade.owned`; one of each owned item is used up when a night begins) — prices and effects are the builder's calls, easy to tune in `keeperItems`: *Nhang trầm* 4 Xu (start holding a lit stick), *Dầu đèn* 7 Xu (+45 s on the great incense), *Bùa dự phòng* 10 Xu (a second charm: break one bite, keep one).
- **Prayer is a hold** (~1.1 s). Letting go early or stepping >3.4 m away is a wrong rite: the same sting as a ghost touch and the chaser is sent to that grave. Keyboard activation completes it at once.
- **Late night:** past half the incense the chaser is 25% faster and the two biter graves wake.
- **Dawn** also lights every oil lantern in the plot.
