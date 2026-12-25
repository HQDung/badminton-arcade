# 3D Models: Design Brief and Proposals

The first draft PR is documentation only. Keep each model in a private, isolated preview, not in gameplay. The owner makes two separate decisions in chat:

1. **Concept approval** permits static modeling only. It does not approve the finished model, animation or distribution.
2. **Model approval** permits animation of the exact revision reviewed. Show the working preview and all required views first. Tests, silence, approval of the plan or a PR review cannot substitute for an explicit decision on that revision.

If evidence is incomplete or the owner requests changes, keep review pending. Preserve the previous review record, assign the changed model a new revision and repeat the same captures. Reopen review for any visible model change needed during animation. While pending, do not animate, push model assets, mark the PR ready or merge. This is a manual review, not a GitHub branch rule.

## Proposed models

- [Goku](#goku) — Base and Super Saiyan, one shared rig. First proposal; other subjects remain open.

## Approved models

None. Move a proposal here only after visual approval, with a link to its approved revision and decision. Keep earlier reviews for comparison.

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

**Concept decision:** Pending separate confirmation for static modeling. The approved workflow does not record a visual decision.

**Reference:** Owner-supplied sprite sheet and portrait described in the proposal. The sheet is unavailable in this checkout. Sheet title, artist, sprite and portrait credits, and any usage notice are unverified. Transcribe the original credit lines here from the supplied sheet; do not commit the image. Confirm adaptation and distribution rights separately before sharing any adapted files. Credit alone is not permission.

### Static design and viewer

Use the small sprites for a compact silhouette roughly three heads tall and the portrait for the costume. Check the orange gi over the blue undershirt, blue sash, wristbands and boots. Keep the body, stance and head pivot identical between forms. Switch between separate swept black hair and upright golden hair meshes; the golden form has teal eyes.

Build a jointed Forma model with rigid limb segments. Map named pivots and form parts from the exported GLB, without stretching the arms. Include the editable `.forma`, JSON spec, GLB, runtime mapping, procedural loading/error fallback and coverage tests together. Follow the [Forma checklist](../../src/assets/fishing/README.md) and record provenance, permissions, verification date and byte sizes in [ASSETS.md](../ASSETS.md).

Lazy-load the studio only for `?preview=goku`. Provide 360° drag, zoom, reset view and a Base / Super Saiyan toggle. Switching forms must preserve camera and pose. Keep lighting fixed, feet planted and the body still. No idle, aura or transformation during review. Localize controls in English and Vietnamese in `src/i18n.ts`.

### Goku review record

- **Revision / GLB identifier:** Not built.
- **Rotatable preview / load evidence:** Not available. Verify the exported GLB loads and its mapped meshes are visible, not just that a request succeeded. Fallback captures are invalid.
- **Owner decision / date:** Pending; no revision approved for animation.
- **Findings / requested changes:** Not assessed. Compare proportions, face, hair silhouettes, costume colors, joint gaps and clipping against the sheet in both forms.

Capture at **390 × 844** with the full silhouette visible. Use the same camera distance, target, elevation, lighting and stance for every pair. Record links to all eight captures below and show them to the owner with the rotatable preview.

| Form | Front (0°) | Three-quarter (45°) | Side (90°) | Back (180°) |
| --- | --- | --- | --- | --- |
| Base | Pending | Pending | Pending | Pending |
| Super Saiyan | Pending | Pending | Pending | Pending |

**Stop here until the owner explicitly approves this revision in chat.**

### Motion specification — only after model approval

Begin in a looping bent-knee idle. On Transform, crouch and pull both fists toward the hips for 1.2 s, rise into a gold aura for 0.4 s, switch hair and eyes together at the peak (1.6 s), then settle for 0.6 s into golden idle (2.2 s). Keep both feet planted. Provide play/pause, replay, reset and reduced motion. Drive the pose from deterministic elapsed time with allocation-free per-frame work in `*.hot.ts`.

## Verification and handoff

- For the static model, regenerate with `python3 scripts/export-forma-models.py src/assets` and verify with `node scripts/verify-forma-models.mjs`. Test both forms, shared pivots, camera reset, failed and slow loading, and recovery from fallback. Confirm ordinary game startup requests neither the viewer chunk nor its assets.
- After model approval, test phase boundaries, planted feet, pause/resume, replay, reset to Base and reduced motion. Record results separately from visual approval.
- Before each push or PR, review the diff and run `npm test`, `npm run build` and `git diff --check`. Report actual outcomes. Stop if any required check fails or is unavailable. Keep the PR in draft; no public deployment or gameplay integration.
