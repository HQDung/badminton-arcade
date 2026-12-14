# Sunset Catch

The club and standalone game share the Fishing component, gameplay, model assets and save format. The standalone entry skips the club and multiplayer. Browser progress is scoped to the current origin. YouTube progress uses Playables cloud storage.

Run from the repository root.

| Command | Output |
| --- | --- |
| `npm run build` | Badminton Arcade in `dist/` |
| `npm run build:fishing` | Standalone web game in `sunset-catch/dist/web/` |
| `npm run preview:fishing` | Local HTTP preview of the web build |
| `npm run build:youtube` | Playables candidate in `sunset-catch/dist/youtube/` |

For hosting, serve the contents of the web output over HTTPS. For Playables, package the contents of the YouTube output with `index.html` at the archive root. Use the [Playables SDK test suite](https://developers.google.com/youtube/gaming/playables/reference/getting_started) to validate readiness, audio, pause, resume and saved progress before submission. A local preview cannot verify the host integration.

## Regression checks

- Start a new save, play First cast, land three striped fish, inspect earned stars and unlock Puff patrol.
- Reload, continue into Puff patrol and verify the first stage remains replayable from Map.
- In Arcade, pause during a cast, resume, finish the round and open Journal. Check Daily and the best score.
- Rotate a small display with the map open and verify all four nodes remain reachable.
- In the club, return Home and use Dock to resume walking.

## Device checks

In the standalone web build, append `?frames` to the URL. Cast once and stay in the round for 120 frames. The bottom readout shows median, p95 and maximum browser frame intervals in milliseconds. The next cast starts another sample. Record the device, OS, viewport, stage and motion settings alongside the result. This opt-in overlay is excluded from the Playables build.

Adventure has 25 areas and 100 stages. Completing the original 68 stages unlocks Bamboo Marsh. Test a save upgrade before release and confirm the original stars remain intact. The last area ends with a six-pull Golden Leviathan fight with a rehook after two successful pulls.
