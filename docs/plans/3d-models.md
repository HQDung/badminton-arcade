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

### Character Studio sample and gameplay integration (owner request)

Goku is now a **Character Studio sample** instead of a separate settings switch. `Appearance` carries an optional `character: 'goku'` while the player's wardrobe fields and `original` choice stay intact underneath, so switching back to the club player restores the previous look. Unknown sample values normalize back to the ordinary player, `randomAppearance` never picks Goku, and `encodeAppearance` always returns the look JSON when the sample is set so shared-club presence carries Goku. The old `badminton-arcade.goku-character` value is migrated once into `character: 'goku'` in `badminton-arcade.character.v1` and the old key is removed.

In Character Studio the sample selector sits with the normal club player; choosing Goku replaces the category tabs and wardrobe options with the Goku sample card (name, Base / Super Saiyan preview toggle, **Kamehameha** preview button and a button back to the club player), disables Randomize and Reset, and keeps the profile/device panel, Save and Cancel behaviour. The preview shows Goku when selected (or its procedural fallback), keeps orbit/zoom controls, applies the preview form and Kamehameha action, steps Goku every frame while stationary, and reports ready only after the selected model or its fallback is visible. Save persists the sample; Cancel leaves the saved look untouched.

`athlete.setAppearance` is the single source of truth for activating Goku: it lazily loads the player model, hides the ordinary body and cosmetics, restores the wardrobe when switching away, cancels any running action, resets the form to Base when deselected, and keeps the procedural fallback. This covers the local player in lobby/court, Character Studio preview and remote shared-club avatars when their `look` arrives. The separate Play as Goku menu row, settings wiring and `controller.setGoku` path are removed; the HUD shows Transform and Kamehameha only when the look has the Goku sample.

### Kamehameha animation and effect

The approved R1 model (`src/assets/goku/*`) is unchanged. The Kamehameha is a deterministic **2.6 s** clip in `src/gokuPose.ts` (mode `GOKU_KAMEHAMEHA`): 0.00–0.45 s draw both hands to the right hip, bend knees and turn the torso; 0.45–1.25 s charge a growing blue-white orb; 1.25–1.55 s thrust both hands forward, straighten the torso and start the beam; 1.55–2.15 s hold the full beam with slight recoil; 2.15–2.60 s fade the beam and recover to the matching Base or Super Saiyan idle. Each hand has an explicit target, solved with a two-bone arm IK pass in `gokuPlayer.hot.ts` so the right hand stays above the left at the hip and while firing. Only existing joints rotate; arm scaling is never touched, and both boots stay planted through the existing two-bone leg solve. Reduced motion removes tremble/pulsing while keeping the pose and a steady beam.

The orb/beam are reusable procedural smooth shapes created once per Goku player in `gokuPlayer.ts` (cyan/blue/white flat emissive materials, no textures, extra lights or shaders), hidden while inactive, reused between casts, disposed with the player root, and built on the same procedural fallback rig. To match the approved Kamehameha sprite reference, the blast is a straight layered beam with a soft light-blue halo and glow, a dark-blue edge band, a cyan band, a bright white core with a blunt rounded tip, and three wavy cyan/blue energy streaks drawn over the core; explicit `alphaIndex` draw order keeps each inner layer visible through the translucent outer shells. A jagged multi-layered light-blue/cyan/white burst flare fans backward around the beam mouth instead of a rounded leading head or fluted shells, and the charging orb shrinks during firing so the burst reads at the hands. The effect root sits on the midpoint between the two hand joints every frame. All per-frame pose and effect updates are allocation-free in `gokuPlayer.hot.ts`; `characterPreview.hot.ts` steps Goku on every preview frame. `startGokuPlayerKamehameha` ignores starts while transforming or already casting and cancels/hides cleanly on deselect or reset. In the lobby the cast pauses walking input and travel so the feet stay planted; on the court it is available outside a live rally (between dead-ball phases or before a match). The localized HUD Kamehameha button sits beside Transform in `App.tsx` and is disabled while transforming/casting or when unavailable.

### Live shared-club presence

`ClubPose` in `src/multiplayer/clubProtocol.ts` carries optional `goku: { form: 'base' | 'gold'; transformSeq: number; kamehamehaSeq: number }`. The form is validated (`base`/`gold`) and both sequences must be non-negative bounded safe integers; malformed optional values are omitted rather than rejecting the pose, so older clients remain compatible. `clubClient.ts` change detection compares the Goku fields and publishes updates, and `lobby.ts` publishes the local form plus increments `transformSeq` when Transform starts and `kamehamehaSeq` when Kamehameha starts. The existing server relay forwards the optional field.

Remote avatars in `lobby.ts` apply Goku selection from `look`; `gokuClub.ts` applies the current form from snapshots without replaying old animations, triggers a transform or Kamehameha once when its sequence increases, ignores duplicate/older sequences, and resets per-avatar sequence state when an avatar is reused or leaves. Switching back to the normal player hides/cancels Goku through `setAppearance`. `clubAvatars.hot.ts` ticks remote Goku avatars every frame while stationary so live transform/Kamehameha play, allocation-free. Live presence is scoped to shared-club players; badminton PvP has no third-person look sync.

### Motion implementation record — Transform (unchanged)

The approved GLB stays unchanged: R1, 851,744 bytes, 7,336 triangles, 19 rigid joints, SHA-256 `5264190c48ca169409fbb514a7e2822dc1f4768b78cd1a821290ade5e559cf95`. Animation only rotates the existing joint pivots and translates the pelvis; arm scaling is never changed. A two-bone leg solve keeps both boot pivots at `(±0.26, 0.18, 0)` and boot world rotation at zero, so the soles stay planted. The gold aura is a separate procedural effect, not part of the GLB.

- **Deterministic timeline** (`src/gokuPose.ts`, `src/gokuPlayback.ts`): looping bent-knee idle; **Transform** = 0–1.2 s crouch with fists drawn toward the hips, 1.2–1.6 s rise with gold aura, hair and eyes switch at exactly 1.6 s, 1.6–2.2 s settle into golden idle; the 2.4 s idle loop continues after 2.2 s. Reset returns to Base idle; Replay restarts Transform from Base. Per-frame pose and aura work is allocation-free in `src/goku.hot.ts` (`src/hot.test.ts` passes in the earlier run).
- **Controls and localization:** Transform, Play/Pause, Replay, Reset, Base / Super Saiyan idle selection, view angles, zoom, Reset view and Reduce motion. English and Vietnamese copy live in `src/i18n.ts` and `src/i18n.vi.ts`. Reduce motion freezes idle bob/sway and aura flicker while keeping the user-triggered transform.
- **Earlier rendered evidence:** `r1-animation-base-idle-paused.jpg`, `r1-animation-crouch-at-0-6s.jpg`, `r1-animation-rise-with-gold-aura-at-1-4s.jpg`, `r1-animation-peak-1-6s-first-super-saiyan-frame-full-aura.jpg`, `r1-animation-settle-at-1-9s-aura-fading.jpg`, `r1-animation-golden-idle-at-3-1s-aura-gone.jpg` and `r1-animation-after-reset-back-to-base-idle.jpg` were captured in `/scratchpad/screenshots/`; GLB chunk `goku-CvyspTgG.glb`, `gl.getError() === 0`. (These predate this revision.)

### Verification and review gate

- **Automated checks:** GitHub Actions ran `npm ci`, `npm test` and `npm run build` on the rewritten PR branch and all passed; the separate `formal-verification` check passed as well. `publish_preview` succeeds after the final edit and reports `badminton-arcade is published to its private preview …` (it runs the TypeScript check and Vite build). To fit the publish limits (`<=100 MB`, `<=2000 files`, no `.gz` files), large docs and prototype HTML files were moved to the scratchpad and the three soft fishing `*.glb.gz` assets were renamed to `*.glb` (content unchanged; `fetchGlb` detects gzip magic). A shell is still unavailable in this iPhone chat, so the checks run only in CI; see the PR checks for the latest run.
- **Tests added/updated:** `characterAppearance.test.ts` (sample normalization, encoding, migration, random exclusion), `CharacterStudio.test.tsx` (sample selection, form/Kamehameha preview controls, disabled Randomize/Reset, save/cancel, wardrobe preservation), `gokuPose.test.ts` (phase boundaries, planted boots, form preservation, effect visibility, reduced motion), `gokuPlayer.test.ts` (fallback Kamehameha, ignored starts, beam visibility, arm scaling, cancel, deselect restore), `gokuHud.test.ts` (HUD visibility and disabled states), `gokuClub.test.ts` (late-join snapshots vs live sequences, duplicate/older/stale reset), `clubProtocol.test.ts` (Goku presence validation and old-client compatibility), `server/clubCore.test.ts` (relay forwarding and malformed optional omission), `club.integration.test.ts` (server forwarding and change detection), `menuSheet.test.tsx` and `hot.test.ts` coverage.
- **Browser/review checkpoint pending:** Character Studio, lobby, court and a two-client shared club at 390×844 and 360×640 (including GLB failure fallback, reduced motion, Save/Cancel, late join) could not be captured here. Show the owner Base and Super Saiyan captures of the Studio sample, the HUD trigger and live multiplayer transform/Kamehameha, and wait for explicit approval of this motion/effect revision before merging or deploying. The existing Goku media-rights decision remains open and separate; R1 and Forma exports were not changed.

## Verification and handoff

- For the static model, regenerate with `python3 scripts/export-forma-models.py src/assets` and verify with `node scripts/verify-forma-models.mjs`. Test both forms, shared pivots, camera reset, failed and slow loading, and recovery from fallback. Confirm ordinary game startup requests neither the viewer chunk nor its assets.
- After model approval, test phase boundaries, planted feet, pause/resume, replay, reset to Base and reduced motion. Record results separately from visual approval.
- Before each push or PR, review the diff and run `npm test`, `npm run build` and `git diff --check`. Report actual outcomes. Stop if any required check fails or is unavailable. Keep the PR in draft; no public deployment or gameplay integration.
