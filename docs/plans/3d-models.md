# 3D Models: Design Brief and Proposals

The first draft PR is documentation only. Keep each model in a private, isolated preview, not in gameplay. The owner makes two separate decisions in chat:

1. **Concept approval** permits static modeling only. It does not approve the finished model, animation or distribution.
2. **Model approval** permits animation of the exact revision reviewed. Show the working preview and all required views first. Tests, silence, approval of the plan or a PR review cannot substitute for an explicit decision on that revision.

If evidence is incomplete or the owner requests changes, keep review pending. Preserve the previous review record, assign the changed model a new revision and repeat the same captures. Reopen review for any visible model change needed during animation. While pending, do not animate, push model assets, mark the PR ready or merge. This is a manual review, not a GitHub branch rule.

## Proposed models

Other subjects remain open.

## Approved models

- [Goku R1](#goku) — Base and Super Saiyan, one shared rig. Static model approved by the owner in chat: “duyệt R1”. Animation may use this exact model revision; any visible model change reopens review.

## Proposal template

Copy this block for each subject. Add one review record per revision, not one approval for a batch of models.

- **Subject and scope:** Name, forms, preview entry point and exclusions.
- **Concept decision:** Pending / approved for modeling / changes requested; owner, date and chat decision.
- **Reference and rights:** Source, exact creator and contributor credits, license or permission, permitted uses and verification date. Keep private reference images out of Git.
- **Design:** Proportions, silhouettes, face, palette, costume, shared parts and form differences.
- **Static deliverables:** Editable Forma source, JSON spec, GLB, rigid joints and pivots, runtime mapping, fallback, tests and asset notes.
- **Inspection:** Static stance, lighting, framing, controls and model-specific details to compare against the reference.
- **Review record:** Revision and GLB identifier; working preview; proof of GLB load; four matched views per form; findings, requested changes, owner decision and date. Default: pending.
- **After approval only:** Motion, timing, controls, reduced motion and playback checks.

## Goku

**Concept decision:** Owner approved static modeling of Base and Super Saiyan in chat: “Tôi duyệt concept Goku Base và Super Saiyan để bắt đầu dựng model tĩnh”. This is not approval of a model revision.

**Reference:** Owner supplied the Goku / Ultimate LSW sheet and portrait in chat for private visual reference. The image is not in Git. The sheet does not establish redistribution rights for the adaptation; keep the preview private.

### Static design and viewer

Use the small sprites for a compact silhouette roughly three heads tall and the portrait for the costume. Check the orange gi over the blue undershirt, blue sash, wristbands and boots. Keep the body, stance and head pivot identical between forms. Switch between separate swept black hair and upright golden hair meshes; the golden form has teal eyes.

Build a jointed Forma model with rigid limb segments. Map named pivots and form parts from the exported GLB, without stretching the arms. Include the editable `.forma`, JSON spec, GLB, runtime mapping, procedural loading/error fallback and coverage tests together. Follow the [Forma checklist](../../src/assets/fishing/README.md) and record provenance, permissions, verification date and byte sizes in [ASSETS.md](../ASSETS.md).

Lazy-load the studio only for `?preview=goku`. Provide 360° drag, zoom, reset view and a Base / Super Saiyan toggle. Switching forms must preserve camera and pose. Keep lighting fixed, feet planted and the body still. No idle, aura or transformation during review. Localize controls in English and Vietnamese in `src/i18n.ts`.

### Goku review record

- **Revision / GLB identifier:** R1, SHA-256 `5264190c48ca169409fbb514a7e2822dc1f4768b78cd1a821290ade5e559cf95`. See [asset notes](../ASSETS.md#goku-r1).
- **Rotatable preview / load evidence:** Open `goku.html` on the private preview. The browser fetched the matching GLB and drew both forms with `data-source="glb"` after joint validation. Blocking the request separately produced the fallback badge and procedural geometry. Normal startup requested no viewer JS, CSS or Goku GLB.
- **Owner decision / date:** Owner approved R1 in chat on 2026-12-25 (“duyệt R1”). Animation uses this exact revision; any visible model change reopens review.
- **Findings / requested changes:** Approved with the observed details: compact chibi proportions with a large head; teal eyes appear only in Super Saiyan; the orange shoulder caps overlap the blue sleeves in front and back views; a collar flap projects slightly in the side view; the Base fringe covers the upper eyelids from the front. No open joint gaps or clipping seen.

Capture at **390 × 844** with the full silhouette visible. Use the same camera distance, target, elevation, lighting and stance for every pair. Record links to all eight captures below and show them to the owner with the rotatable preview.

| Form | Front (0°) | Three-quarter (45°) | Side (90°) | Back (180°) |
| --- | --- | --- | --- | --- |
| Base | `r1-final-base-front-2.jpg` | `r1-final-base-quarter-2.jpg` | `r1-final-base-side.jpg` | `r1-final-base-back.jpg` |
| Super Saiyan | `r1-final-gold-front.jpg` | `r1-final-gold-quarter.jpg` | `r1-final-gold-side.jpg` | `r1-final-gold-back.jpg` |

The captures are in the chat's private scratchpad, `/scratchpad/screenshots/`, and are not in Git.

**Stop here until the owner explicitly approves this revision in chat.** R1 was approved by the owner in chat; the animation above is implemented only in the private preview. Any later visible model change requires repeating the static review.

### Gameplay integration (owner request)

The owner asked for both approved Goku models in gameplay, with a Transform button that starts the transformation when the player chooses Goku. Goku is chosen in the game menu settings row “Play as Goku” / “Chơi Goku”; the choice is stored under `badminton-arcade.goku-character`. While active, the ordinary athlete body is hidden and the R1 Base model is mounted in the lobby and court, while the player's existing racket stays in the right hand. Goku is loaded on demand so a player who never picks him does not fetch the model.

When the Transform button is shown in the HUD (lobby walk and badminton play, hidden while Goku is already Super Saiyan), pressing it starts the same 2.2 s timeline from the approved motion record with the procedural gold aura. At the 1.6 s peak the hair and eyes switch and stay Super Saiyan for the session. Form state is shared when moving between lobby and court, resets to Base when Goku is deselected or the game is reloaded, and respects reduced-motion aura flicker. Gameplay pose uses a two-bone leg solve and arm IK in `src/gokuPlayer.hot.ts`, keeping per-frame joint work allocation-free.

### Motion implementation record — after R1 approval

The approved GLB stays unchanged: R1, 851,744 bytes, 7,336 triangles, 19 rigid joints, SHA-256 `5264190c48ca169409fbb514a7e2822dc1f4768b78cd1a821290ade5e559cf95`. Animation only rotates the existing joint pivots and translates the pelvis; arm scaling is never changed. A two-bone leg solve keeps both boot pivots at `(±0.26, 0.18, 0)` and boot world rotation at zero, so the soles stay planted. The gold aura is a separate procedural studio effect, not part of the GLB and not gameplay.

- **Deterministic timeline** (`src/gokuPose.ts`, `src/gokuPlayback.ts`): looping bent-knee idle; **Transform** = 0–1.2 s crouch with fists drawn toward the hips, 1.2–1.6 s rise with gold aura, hair and eyes switch at exactly 1.6 s, 1.6–2.2 s settle into golden idle; the 2.4 s idle loop continues after 2.2 s. Reset returns to Base idle; Replay restarts Transform from Base. Per-frame pose and aura work is allocation-free in `src/goku.hot.ts` (`src/hot.test.ts` passes).
- **Controls and localization:** Transform, Play/Pause, Replay, Reset, Base / Super Saiyan idle selection, view angles, zoom, Reset view and Reduce motion. English and Vietnamese copy live in `src/i18n.ts` and `src/i18n.vi.ts`. Reduce motion freezes idle bob/sway and aura flicker while keeping the user-triggered transform.
- **Automated checks:** After the final code edit, preview build lifecycle ran `npm test` and `node scripts/verify-forma-models.mjs` successfully, followed by `tsc --noEmit && vite build`; output reported build success with no failing test or Forma verification lines. `git diff --check` could not be run without a shell; changed Goku files were checked for conflict markers and trailing whitespace.
- **Rendered evidence (manual rAF stepping in a same-origin harness because the app browser was in background):** actual WebGL frames were rendered and saved in `/scratchpad/screenshots/`: `r1-animation-base-idle-paused.jpg` (Base idle paused), `r1-animation-crouch-at-0-6s.jpg` (crouch, hash `4193319864`), `r1-animation-rise-with-gold-aura-at-1-4s.jpg` (rise), `r1-animation-peak-1-6s-first-super-saiyan-frame-full-aura.jpg` (first Super Saiyan frame + full aura), `r1-animation-settle-at-1-9s-aura-fading.jpg`, `r1-animation-golden-idle-at-3-1s-aura-gone.jpg`, `r1-animation-after-reset-back-to-base-idle.jpg` (Reset returns to Base). Pause held the canvas hash `3182948412` across 20 frames; Play changed it to `3271920741`; Reduce motion held `114828301` across 20 frames. No console errors, `gl.getError() === 0`, status `data-source="glb"`, GLB chunk name `goku-CvyspTgG.glb`. Layout DOM check at 390×844, 360×640 and 844×390 reported no overflow and no clipped buttons. Real-device `requestAnimationFrame` p95 could not be sampled because the browser remained in static background mode; frames were advanced manually, so no real-device frame-time claim is made.

## Verification and handoff

- For the static model, regenerate with `python3 scripts/export-forma-models.py src/assets` and verify with `node scripts/verify-forma-models.mjs`. Test both forms, shared pivots, camera reset, failed and slow loading, and recovery from fallback. Confirm ordinary game startup requests neither the viewer chunk nor its assets.
- After model approval, test phase boundaries, planted feet, pause/resume, replay, reset to Base and reduced motion. Record results separately from visual approval.
- Before each push or PR, review the diff and run `npm test`, `npm run build` and `git diff --check`. Report actual outcomes. Stop if any required check fails or is unavailable. Keep the PR in draft; no public deployment or gameplay integration.
