# Đêm Nghĩa Trang Implementation Plan

> **Đã thay thế ngày 22/12/2026.** Nghĩa trang giờ chỉ để đi dạo, chạm và bị hù, không còn nhiệm vụ. Xem bản mẫu `docs/superpowers/specs/2026-12-22-dem-nghia-trang-prototype.html`.

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox syntax.

**Goal:** Turn the PR 48 cemetery into a timed "siêu độ vong hồn" night round with a gatekeeper, talisman, grave reactions and full-frame scares.

**Architecture:** A pure, tested rules module `src/cemeteryNight.ts` owns clock, grave states, ghost contact, talisman and win/lose. `cityUi.tsx` drives it (one action pill, gatekeeper card, talisman icon, ember line). `city.ts` renders from primitives it is given.

**Tech Stack:** TypeScript, Babylon.js (tree-shaken), React, Vitest, Forma 3D.

**Spec:** docs/superpowers/specs/2026-12-17-cemetery-night-design.md

## Global Constraints
- Pure rules: no Babylon/DOM imports; copy in `src/i18n.ts` (en + vi).
- Per-frame code only in `*.hot.ts`, zero in-function allocations.
- Every Forma asset keeps a procedural fallback.
- No popups during the night; scare returns control within ~0.6 s; no strobing.
- Verify: `npm test`, `npm run build`, `git diff --check`.

## Review Focus
- Accepting twice / re-entering mid-night must not double-grant a talisman or reward.
- Tapping the talisman outside a lunge must not burn it by accident (hold to leave).
- Win resets the plot; lose or leave keeps released graves (session only).

---
### Task 1: Night rules (pure) — `src/cemeteryNight.ts`, `src/cemeteryNight.test.ts`
- Produces: `newNight()`, `acceptJob`, `tickNight(state, dtSec)`, `wipeGrave`, `lightGrave`, `prayGrave`, `touchByGhost`, `useTalisman(state, 'leave'|'break')`, `nightOutcome`, `nightProgress`.
- Tests: clock burns out → `lost`; all released → `won` and plot resets; talisman single-use; leave is neutral; ghost touch burns faster; release slows clock.

### Task 2: Gatekeeper + action pill + talisman icon + ember line (`cityUi.tsx`, `i18n.ts`, `cityGame.ts`, `walkmap.ts`)
- Buttons "Để lần sau" / "Vào siêu độ"; pill verbs Lau bia mộ / Lấy nhang / Cắm nhang lên mộ / Khấn vái.

### Task 3: Scene (`city.ts`): giant incense clock, portraits on headstones, wanderers, grave reactions, full-frame gate scare, race-like follow camera inside the plot.

### Task 4: Forma models (ghost, gatekeeper, giant incense, talisman) with fallbacks; run verify-forma-models.

### Task 5: Verify, browser check at 390×844, push to PR 48.
