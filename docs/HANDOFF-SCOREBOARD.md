# Handoff: In-Game Scoreboard and Run-End Panel

Status: proposal, not implemented. Needs the owner's sign-off on the open decisions at the end.

## Problem

1. **In-game score is hard to read.** The solo score is a thin strip in the masthead, above the 3D court. Its labels are 9px muted text. The most important number, POINTS, is the smallest and dimmest value (`.solo-points`, 13px muted), while STREAK and BEST STREAK get the visual weight. Players cannot tell their score at a glance during a rally.
2. **Run-end panel is cluttered.** `phase === 'finished'` with a solo run (`src/App.tsx`, around lines 1080–1117) shows, all at once:
   - a title, plus a "vs Kiki/Bruno" line
   - a big "×N best streak this run" number, then a "Best streak ×N" line that repeats the same value
   - a Bruno unlock badge
   - five stat boxes: Perfect, Points, High score, Returns, Lives
   - three run goals, each with a progress fraction
   - a miss reason with its own explanation
   - two buttons, plus a "Tap anywhere" hint

   That is about 15 data points on a 345px panel. Several are duplicates: the streak appears twice, and High score is repeated in the stat boxes and the title area.

The 1v1 match-end panel (`pvp.active`, lines 1059–1078) is already short. Leave it alone apart from shared styles.

## Current code map

| Area | Where |
|---|---|
| Masthead score strip (solo and 1v1) | `src/App.tsx` ~829–843; CSS `.score`, `.score-col`, `.solo-points`, `.point-pop` in `src/style.css` ~68–96, ~666 |
| Arena top bar (lives, tier, fire/clutch/perfect/charge badges) | `src/App.tsx` ~854–877; CSS `.arena-header`, `.life-badge`, `.tier-badge`, `.arena-badges` ~159–237 |
| Run-end panel | `src/App.tsx` ~1080–1117; CSS `.results`, `.round-stats`, `.run-goals`, `.result-summary` ~404–475; landscape overrides ~547–570 |
| Values | `shownPoints`, `shownStreak`, `shownBestStreak`, `shownLives`, `shownMultiplier`, `pointPop` (App.tsx ~176–183); `MatchReview` and `runGoals()` in `src/rally.ts` ~140–173 |
| Multiplier and tier labels | `scoreMultiplier`, `streakTierLabel` in `src/feel.ts` ~46–53 |

No new game data is needed. Every value used below is already in `MatchReview` or the HUD state. This is a presentation change. No hot-path code (`*.hot.ts`) is touched.

## Proposal A: In-game scoreboard

Make points the hero number. Keep the existing strip position, so layout risk stays low.

- **Solo masthead strip becomes three items:**
  - POINTS as the large value (lime, about 26–30px on mobile), with a `×2` or `×3` multiplier chip beside it when active.
  - STREAK as the second value, colored by tier (`streakTierLabel`: Warm-up, Flow, Pressure).
  - Lives as hearts (`♥♥♡`), moved from the arena top bar to here, so the arena keeps only transient badges.
- **Remove BEST STREAK from the in-game strip.** It moves to the run-end panel and the menu. It is not useful during a rally.
- **Keep the `+N` point pop** at the points value. It already gives feedback on each point.
- **Tier text** stays in the arena top bar as it is now. The color on the streak number carries the same meaning there.
- **Labels:** raise labels from 9px to at least 11px, with the same muted colour and letter-spacing. Keep the 340px media query working (values shrink first, labels stay legible).
- **Accessibility:** keep `aria-label` on the points and streak values. Do not use `aria-live` on every point. Announce the result only once, on the run-end panel.

Alternative (B, not recommended first): move the whole score into the arena as one "scorecard" pill at the top-left and drop the masthead strip in solo. Stronger "in the action" feel, but it competes with the arena badges (`.arena-badges` already has `max-width: 76%`), so it needs more layout testing on 390×844 and in landscape.

## Proposal B: Run-end panel

Show one headline, one row of key stats, and one action area.

Proposed structure (solo run):

1. **Headline:** "Run over!", or "New high score!" when `newScoreRecord` is true. "New streak record!" becomes a small badge, not the headline.
2. **Big number:** the run's points (`review.points`), with the "High score N" line directly under it. Mark it "New" when it is a record.
3. **Stat row (3 items max):** Best streak ×N, Returns N, Perfect N. Drop Lives (it is only meaningful during play) and the duplicate High score box.
4. **Run goals:** keep the three goals (they are a progression hook), shown as three compact check chips ("✓ ×5 streak", "○ 3 open corners", "○ Fire Smash") with no progress fractions. The fractions can go into the chip's `title`/`aria-label`.
5. **Unlock:** the Bruno unlock badge stays as it is when `newBruno` is true.
6. **Miss:** one line only: reason label plus the existing `MissFeedback` or tip (the miss replay component is rendered there today; keep it, just make it the only detail line).
7. **Actions:** "Play Again" (primary) and "Back to Club/Deck". Keep "Tap anywhere to play again" as a small hint, or remove it if the owner finds it noisy.
8. Drop "vs Kiki/Bruno" from the panel. The opponent is already shown in the court menu.

Landscape (`max-height: 500px`): keep the two-column grid. The left column holds the headline, points and high score. The right column holds stats, goals and actions.

## Implementation steps (once approved)

1. `src/App.tsx`: change the masthead solo block (~837–842) to points, streak and lives. Remove BEST STREAK from it. Remove the lives badge from the arena header in solo mode only (keep it in 1v1, which has no lives).
2. `src/App.tsx`: restructure the solo branch of the run-end panel (~1080–1117) per Proposal B. Reuse `runGoals`, `breakReason`, `MissFeedback`, `newBruno`, `newScoreRecord`, `newStreakRecord`. Remove the now-unused `solo-result-*` class names from JSX and CSS.
3. `src/style.css`: adjust `.score`, `.solo-points`, `.result-*`, `.round-stats`, `.run-goals` and the landscape block (~547–570). Add small rules for the goal chips and the record badge.
4. Do not change `src/rally.ts`, `src/feel.ts` or any `*.hot.ts` file. No new state is needed. If the record flags are not all wired up, check `onFinish` (~257–271) first.
5. Check the 1v1 path still renders its strip and result panel unchanged.

## How to verify

Run after the final edit, and report exact results:

- `npm test`
- `npm run build`
- `git diff --check`
- Visual check at 390×844 (DPR 2), mobile first, and at a landscape phone size (about 844×390), in solo play: during a rally with a ×2 and a ×3 multiplier, with 1 and 3 lives, and on the run-end panel with a new record and without one. Check that nothing overlaps the arena badges or the court controls.
- The `.score` strip must not wrap or overflow at 340px wide.
- If you want the "feels cleaner" claim measured rather than judged, count the visible data points on the run-end panel before and after. (AGENTS.md: a static check is not proof of performance, but this change has no frame-time impact.)

## Risks

- The masthead strip height may change. Check that the arena still gets its minimum height (`.arcade` `minmax(300px, 1fr)`).
- Removing the lives badge from the arena changes how a low-lives state is seen. Keep the `data-low` pulse on the new hearts in the strip.
- The landscape two-column panel depends on the element order. Keep the headline first.

## Open decisions for the owner

1. Run-end headline: points (recommended) or best streak (the current headline)?
2. Lives: move to the in-game strip (recommended) or keep them in the arena?
3. In-game layout: Proposal A (recommended) or Proposal B (scorecard in the arena)?
4. Keep "Tap anywhere to play again", or remove it?
5. Goals: three compact chips (recommended), or keep the current list with progress fractions?

Assumption: the 1v1 score strip stays as it is in this change. 1v1 has no points, only the rally streak, so its strip is already minimal.
