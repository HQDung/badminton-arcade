# Zombie first steps: plan

Spec: `docs/superpowers/specs/2026-12-28-zombie-first-steps-design.md`. Done inline in one session, tests with each step.

- [ ] **Rules** (`gameplay/guard.ts`, `guard.hot.ts`): `Guard.through` is the index of the last foe through the gate; `needsFriend(g)`; `goodSpot(g)`; tests in `gameplay/firstSteps.test.ts`.
- [ ] **Look** (`app/houseLook.hot.ts`): `startLook`, `stepLook`, no allocation. Owned by `houseGuard.ts`, which holds the fight still meanwhile. View gains `needs`, `hit`, `look`. `begin()` does nothing while a friend is needed.
- [ ] **HUD** (`ui/GuardHud.tsx`, css, i18n en and vi): the button, the line, the edge.
- [ ] **World** (`guardArt`): ring and arrow at the good spot, arrows to the bitten place.
- [ ] **Camera** (`lobby.ts`, `App.tsx`): blend to the look; walker stands still; the film starts as the look ends.
- [ ] **Film** (`RaidScreen.tsx`): no way past it.
- [ ] Rules written into `AGENTS.md`; `npm test`, `npm run build`, `git diff --check`; seen in the running game.

Review focus: nobody can get stuck without Start; reload or a menu during a look; the last wave ending in the same frame; portrait and reduced motion; levels on other maps.
