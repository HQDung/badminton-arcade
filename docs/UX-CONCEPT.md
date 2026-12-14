# Badminton Arcade — UX, Flow & Playground Concept

Status: design proposal for bot **Game** to implement.
Scope: player-facing flow, HUD, in-world feedback, camera/view, lobby navigation, practice. Not a gameplay-physics rewrite.
Target: mobile-first, one-hand, portrait 390×844 primary; desktop secondary.

---

## 1. Design intent

**One sentence:** a player who has never seen the game should be in a rally within 20 seconds, understand every input from the screen alone, and never need to read a paragraph mid-rally.

**Five rules**

1. **The court is the interface.** Lane, shuttle, landing point and timing are shown in the 3D world, not in a text banner.
2. **One thumb at a time.** Move with one thumb, tap with the other. Never require both simultaneously.
3. **Glanceable, not readable.** Max 3 pieces of text on screen during a rally, each ≤ 4 words.
4. **Progressive disclosure.** Settings, room codes, records and tutorial detail live in sheets. The rally screen stays clean.
5. **Forgiving first minute.** Assisted positioning for the first matches; no harsh fail state before the player has hit 10 shuttles.

**Emotional target:** warm arcade cabinet — lime scoreboard on deep teal, chunky numbers, soft glass panels, sunset court.

---

## 2. Experience flow

```
BOOT (0.6s splash + progress)
  └─ LOBBY / WALK  ── first run: 2 coach marks
        ├─ tap destination chip ──► auto-walk to court gate
        ├─ walk to gate ──► action pill "Vào sân"
        └─ practice sign ──► SÂN TẬP
              │
        MODE SHEET (bottom sheet)
          ├─ Đấu máy  ─┐
          ├─ Đấu bạn  ─┤
          └─ Sân tập  ─┘
              │
        MATCH INTRO (opponent card, 3-2-1, 1.2s)
              │
        RALLY ── pause (top-left) ──► PAUSE SHEET
              │
        RESULT (streak, chips, Chơi lại / Về sảnh)
              │
        LOBBY
```

First run: after load, show coach mark 1 on the joystick ("Kéo để đi"), coach mark 2 on the destination chip ("Đi tới sân đấu"). Both dismiss on tap or after 4s. Store `badminton-arcade.onboarded = 1`.

Practice is offered, not forced: the mode sheet puts **Sân tập** first for players with fewer than 3 completed matches.

---

## 3. Screen specs

### 3.1 Layout system

- **Full-bleed canvas.** Remove the boxed `.arena` frame and the persistent `.settings` footer during play. The 3D scene fills the viewport behind floating HUD; HUD content is inset by `env(safe-area-inset-*)`.
- HUD max-width 900px, centered on desktop.
- Portrait budget: top bar 44px, bottom control rail 96px, arena = the rest.
- Spacing scale 4 / 8 / 12 / 16 / 24. Radii 12 / 16 / 999.
- Touch targets ≥ 44×44. Primary actions sit in the bottom 25% of the screen.

### 3.2 Top bar

Left: one 44px glass circle — **pause** in play, **back** in lobby.
Center: score capsule — `12` (24px, tabular) + flame `×7`; a 11px line under it only when a record exists.
Right: 44px **sound** toggle during play; **settings** gear in lobby.

No brand/logo during play. Brand appears on boot, lobby, and result only.

```
┌───────────────────────────────┐
│ (⏸)      12  🔥×7        (🔊) │  44px
│                               │
│                               │
│           3D COURT            │
│                               │
│  ▲        ▲        ▲          │  lane chevrons 24px
│  ●        ●        ●          │  thumb pads 72px
└───────────────────────────────┘
```

### 3.3 Rally screen (must contain only these)

1. Top bar (pause, score, sound).
2. In-world: shuttle + shadow, landing ring, lane bands, player ring, target corner.
3. Lane chevrons above thumb pads (current lane = lime, target lane = amber pulse).
4. Thumb pads: two 72px translucent circles, bottom-left/bottom-right, labels `↖` `↗`.
5. One transient toast slot at top-center for Fire Smash / Perfect / streak — **one badge at a time**, 700ms.
6. Timing prompt only in the last 400ms before contact: small pill `ĐÁNH!` (not a permanent banner).

Ban during rally: settings footer, brand, room code, ping, "tap anywhere", paragraphs.

### 3.4 Lobby / walking

- Joystick: 96px, bottom-right, 18px inset, 0.75 opacity until touched.
- Bottom-center: **one contextual action pill** (56px) — `Vào sân`, `Nói chuyện`, `Đua xe lăn`, `Uống nước cam`. Shows only when near a station; replaces the stack of buttons.
- Top-center: **destination chip** — icon, `Sân đấu`, distance, chevron rotated toward the gate in screen space. Tap starts auto-walk (`Đang tới sân…`, cancel on joystick touch).
- Top-right: settings gear. Inside: movement mode, sound, motion, reset camera.
- Camera buttons: remove the `+ / −` pair from the play area; pinch zoom and mouse wheel remain; `Sau lưng` moves into the settings sheet.
- Coach mark on joystick and chip, first run only.

### 3.5 Mode sheet

Bottom sheet, drag handle, 3 stacked cards (72px each):

| Card | Title | Subtitle |
|---|---|---|
| 🏸 | Đấu máy | Kiki · vào trận ngay |
| 👥 | Đấu bạn | Phòng 4 ký tự |
| 🎯 | Sân tập | 3 bài tập 60 giây |

Primary card is filled lime; others are translucent. Close with X or swipe down; preserve last choice and highlight it next time.

Room code and ready state stay inside this sheet. Never show room code in the rally HUD.

### 3.6 Pause sheet

Opens from the top-left button, `Escape`, or app blur. Freezes rally clock and hides the shuttle. Sheet: `Tiếp tục` (primary), `Chơi lại`, `Cài đặt`, `Về sảnh`. Settings rows: Di chuyển (Vuốt/Kéo), Âm thanh, Hoạt cảnh, Trợ giúp căn làn. Leaving asks no confirmation; the round simply ends.

### 3.7 Result

Card 345px wide, bottom-anchored:
- Big streak `×12`, label `chuỗi lượt này`.
- Three stat chips: Perfect, Điểm, Kỷ lục.
- One miss line with a replay thumb only if relevant.
- `Chơi lại` (primary), `Về sảnh` (secondary).
- Remove "chạm bất kỳ đâu để chơi lại" — it conflicts with buttons and accidental taps.

### 3.8 Practice court (Sân tập)

Three 60-second drills, no death, no score pressure:

1. **Đỡ cầu** — shuttle always to the highlighted lane; lane band and chevron teach movement.
2. **Đánh góc** — one corner glows; hit it 5 times.
3. **Giữ nhịp** — contract ring; 5 clean hits.

HUD: progress dots `●●●○○`, one coach line (`Về làn sáng rồi chạm`), `Bỏ qua` always available. End card: `Vào trận` primary, `Tập lại` secondary. Reuse the rally engine with a practice config; do not fork it.

---

## 4. The playground (3D grammar)

### 4.1 Lobby

Keep the existing club, ship court, city and nursing home. Change only the **readability layer**:

- Ground path to the court gets a subtle lime waypoint trail (opacity 0.25) that brightens within 12m.
- Each interactable gets a floating 3D label at y≈1.6, max 3 visible, nearest-first, fading with distance. Labels face the camera.
- Gate gets a vertical light beam + `SÂN ĐẤU` sign visible from spawn.
- Player: ring under feet, soft contact shadow, no outline.
- At night/indoor, raise ambient floor light by 8% so labels and paths stay legible.

### 4.2 Court

- **Lane bands:** three floor strips behind the receiver, 1.7m wide, 10% white normally; target lane 24% lime; current lane 16% lime. Bands only inside the player's half.
- **Player ring:** 0.65m lime ring under the receiver; turns amber when out of position, red only at contact miss.
- **Tether:** a 2px dashed line from player to target lane when out of position, opacity ramps with urgency.
- **Landing ring:** a ring at the predicted landing point that contracts as the shuttle descends; outer = good window, inner = perfect, color lime → amber. This replaces the centered text banner during rallies.
- **Target corner:** existing corner markers stay; add a slow chevron pulse on the open corner, and a 0.4m corner glow when the aim is correct.
- **Contact flash:** 80ms ring + 2px screen shake (off with reduced motion, off on low quality).

Color semantics: lime = correct/active, amber = perfect/target, red = late/danger, cyan = clutch. Never color-only; pair with shape or a 3-letter label.

---

## 5. Camera & view

### 5.1 Walking camera

- Third-person over-shoulder; distance 5.2m default (range 3.2–8.0), height 1.9m, look-at player + 1.0m forward.
- Vertical FOV 55° portrait / 50° landscape, clamp 45–70°.
- Camera heading follows movement with 0.2s lag; drag-to-orbit unchanged; auto-recenter after 1.5s idle.
- Near the gate: ease back 1.0m and up 0.4m over 300ms so the gate and court read.
- When the mode sheet opens: freeze input, pull back 1.2m, tilt down 6°, dim world 35% behind the sheet.
- Keep wall clipping. Fade the avatar when distance < 1.6m.

### 5.2 Playing camera

- Base position `(0, 4.6, 9.6)`, look-at `(0, 1.15, -1.0)`, vertical FOV 58° portrait / 50° landscape, clamp 45–70°.
- **Framing contract:** player's feet at ≥ 88% of screen height, opponent baseline at ≤ 18% from top, net near 45%.
- **Lane follow:** camera X eases to `playerX × 0.10`, clamped ±0.30, 8/s. Never chase the shuttle laterally.
- **Serve:** 400ms ease to `(0, 5.0, 8.8)` look-at z +0.3, then back to rally framing at contact.
- **Entry:** 1.2s dolly from z 12.8 to 9.6; tap or reduced motion skips it.
- **Impact:** 80ms, 2px, decaying shake; disabled by reduced motion and quality level 3.
- **Portrait check:** if aspect < 0.55, raise to 5.2 and pull back 0.6 rather than widening FOV (avoid distortion).
- No roll. No FOV pumping during rally.

### 5.3 Landscape

- Camera distance +15%, height −0.2, FOV 50°.
- HUD collapses to: top bar, bottom chevrons, thumb pads at left/right edges; result card splits into two columns (existing pattern).
- Safe-area insets honored; no notch overlap.

---

## 6. HUD components & tokens

| Token | Value |
|---|---|
| `--bg` | `#101c1e` |
| `--panel` | `#132526f2` |
| `--lime` | `#d3f65a` |
| `--amber` | `#ffdc79` |
| `--danger` | `#ff5c52` |
| `--text` | `#f4f9e9` |
| `--muted` | `#a9bbb4` |
| Radius | 12 / 16 / 999 |
| Motion | 120ms micro, 240ms sheet, 400ms camera |
| Score type | `ui-monospace`, tabular |
| Label size | ≥ 11px, tracking 0.08em |

Components: `TopBar`, `ScoreCapsule`, `LaneChevrons`, `ThumbPads`, `ToastSlot`, `ActionPill`, `DestinationChip`, `BottomSheet`, `CoachMark`, `StatChip`.

DOM UI for text (crisp, accessible); 3D for spatial feedback. Do not draw HUD text into canvas.

---

## 7. Interaction model / easy-to-play

- **Move:** swipe left/right (default) or free drag; both mapped to 3 lanes. Add **Trợ giúp căn làn** (on by default for the first 3 matches): at contact, if exactly one lane off, snap to the target lane; show `Đã căn` once. Decays to off after 3 completed matches, still available in settings.
- **Hit:** tap left/right half. Thumb pads mirror the zones. One tap = one swing; no double-tap, no hold.
- **No simultaneous input.** Input is accepted during the whole approach; early/late feedback appears in-world.
- **Tutorial:** first 3 feeds keep the existing `lessonWindow`, plus the lane chevrons and landing ring. Coach line max 4 words; no modal.
- **Failure:** first miss shows a one-line tip and continues the drill; only the 3rd miss ends the run.

---

## 8. Accessibility & performance

- 44px targets, 4.5:1 text contrast, focus rings, `aria-live` for score/result only (not every rally).
- Respect `prefers-reduced-motion` and the in-app toggle: no shake, no pulsing, no dolly.
- Never signal only by color: pair lane/target/timing with chevrons and rings.
- Portrait/landscape, 360×640 to 900×1200, no page scroll, no clipped text.
- 60fps target on mid-range phones; no new per-frame allocations outside `*.hot.ts`; no post-processing.
- Haptics (`navigator.vibrate(8)`) on clean hit, only if the API exists and motion is on.

---

## 9. Implementation plan for bot Game

Work on a branch off the current merge once the index is clean. **Do not commit while `src/App.tsx`, `src/court.ts`, `src/lobby.ts`, `src/blockMaterial.ts` still show `UU`.**

### P0 — Shell & flow (1 day)
- Full-bleed canvas; remove arena frame and footer during play.
- `TopBar` with pause/score/sound; pause sheet; auto-pause on blur.
- Results cleanup (buttons only); remove tap-anywhere retry.
- Mode sheet: 3 cards, last choice remembered.

Files: `src/App.tsx`, `src/style.css`.
Accept: 390×844 shows no scroll, 44px targets, rally screen has ≤ 3 text elements.

### P1 — Court-as-interface + camera (2 days)
- Lane bands, player ring, tether, landing/timing ring, corner pulse.
- Camera framing contract + serve/entry easing + lane follow; FOV clamps.
- Lane chevrons and thumb pads replace the full-screen labels.

Files: `src/court.ts`, `src/App.tsx`, `src/style.css`, new `src/courtUi.ts` (pure: ring progress, band opacity, urgency) + tests.
Accept: screenshot at 390×844 and 844×390 passes the framing contract; no shot is hidden behind HUD; reduced motion removes shake.

### P2 — Lobby navigation (1 day)
- Destination chip + auto-walk, single action pill, 3D labels, gate beam, first-run coach marks, settings sheet.

Files: `src/App.tsx`, `src/lobby.ts`, `src/style.css`.
Accept: from spawn, a new player reaches the mode sheet in ≤ 3 taps and ≤ 20s.

### P3 — Practice & assist (1 day)
- `Sân tập` with 3 drills, progress dots, coach line.
- Lane assist default-on for 3 matches; settings toggle.
- Store onboarded/assist state in `badminton-arcade.*`.

Files: `src/App.tsx`, `src/rally.ts` (config only), new `src/practice.ts` + tests.
Accept: each drill completes without a modal; assist snaps exactly one lane off.

### P4 — Multiplayer & polish
- Compact PvP scoreline; ping as a dot; room code only in pause.
- Landscape pass, haptics, low-quality camera cut.

### Verification (required)
```bash
npm test
npm run build
git diff --check
```
Screenshots: 390×844, 360×640, 844×390, 1280×800. Report exact results.

---

## 10. Do not

- Do not change rally physics, timing windows, seed or scoring balance.
- Do not add post-processing, bloom or heavy shaders.
- Do not allocate per frame outside `*.hot.ts`.
- Do not move HUD text into canvas.
- Do not deploy, push, or resolve the merge with `--force`.
- Do not remove asset fallbacks, accessibility labels, or Vietnamese UI copy.
- Do not add a permanent settings footer back into the rally screen.

## 11. Risks

| Risk | Mitigation |
|---|---|
| Full-bleed breaks safe areas | Test with notch insets; HUD inset via `env()` |
| Wider FOV crops the court | Fixed framing contract + screenshot gate |
| In-world rings unreadable on low-end | Shape + text fallback; quality-level check |
| Camera changes cause motion sickness | No shuttle chase, no roll, reduced-motion off switch |
| Scope creep into gameplay | P0–P1 are UI/camera only; physics untouched |

---

*Sources: current `src/App.tsx` HUD, `src/style.css`, `src/court.ts` camera, `src/lobby.ts` walk camera, `README.md` product vision.*
