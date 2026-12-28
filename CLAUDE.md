# CLAUDE.md

Read and follow [AGENTS.md](./AGENTS.md) before making any changes in this repository.

@AGENTS.md

Quick reminders:
- **User-facing language:** UI copy (`src/App.tsx`, `src/ShotReview.tsx`, `index.html`) and owner updates are concise Vietnamese.
- **The look:** anything visible in 3D follows [docs/LOOK.md](./docs/LOOK.md): real smooth shapes down to the smallest item, people as square joined blocks, one flat light, original colours, checked close up in the running game. New rules from the owner go into that file in the same change.
- **Before any visible change:** start with the table in section 0 of [docs/LOOK.md](./docs/LOOK.md). `src/look.test.ts` and `src/lookRules.test.ts` hold the rules; never raise their counts.
- **Hot-path rule:** Any code run per frame in `engine.runRenderLoop` belongs in `*.hot.ts` with zero in-function allocations (enforced by `src/hot.test.ts`).
- **Missing `.generated.ts` is expected:** Do not commit `src/*.generated.ts`; the game falls back to procedural Babylon geometry automatically.
- **Verify before handoff:** Always run `npm test`, `npm run build`, and `git diff --check` after your final edit.
