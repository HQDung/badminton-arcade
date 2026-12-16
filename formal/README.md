# Formal model: PvP room lifecycle

`PvpRoom.tla` is a bounded TLA+ model of the room state machine in
`server/roomCore.ts` (`PvpRoomEngine`: `create_room`, `join_room`, `ready`,
`rematch`, `swing`, `handleClose`, reconnect, leave/timeout, `startMatch`,
`endMatch`). TLC checks every reachable state up to the constant bounds.

## Run

```sh
bash formal/check.sh   # every invariant in PvpRoom.cfg must hold
```

The script uses Java and downloads TLA+ tools v1.8.0 (`tla2tools.jar`, SHA-256
checked) into `formal/.tla/` when `TLA2TOOLS_JAR` is not set. The jar is not
committed.

Result on the C19 fix branch based on `7d337d3`:

- Config `PvpRoom.cfg` (MaxShot = 3): 330 distinct states (1600 generated),
  depth 16, no error for `TypeOK`, `ConnectedExists`, `SlotFlagsPresent`,
  `ShotLifecycle`, `FlagDiscipline`, `Alternation`, `ReadyStartsMatch`,
  `RematchStartsMatch`.
- `ReadyStartsMatch` and `RematchStartsMatch` were the C9/C10 counterexamples
  before the reconnect branch called the shared `maybeStartMatch` check; they
  now hold because `Reconnect` runs the same `ReadyToStart`/`StartMatchNext`
  step as `SetReady` and `Rematch`.
- Both properties are also checked against the real engine in
  `src/invariants.test.ts` (search for `C9` and `C10`). `Join` resets a
  `Finished` room with a survivor to `Ready` and clears both slots' ready and
  rematch flags (C19), matching `server/roomCore.ts`; there is no distinct named
  TLC invariant for C19 because `Finished` with both slots present is also a
  legitimate post-match state, so the seeded engine property for C19 is the
  check. Self-join ghost room (`C18`, socket membership/map cleanup) is outside
  this one-room model and resolved by the engine membership guard with its
  seeded property test.

## What the model covers

- One room with `host` and `guest` slots; `present`, `connected`, `ready`,
  `rematch`, and a grace-timer flag per slot.
- `NewRoom`, `Join`, `Disconnect`, `Reconnect`, `Leave`, `Timeout`, `SetReady`,
  `SwingGood`, `SwingBad`, `TimeoutShot`, `Rematch`. `SetReady`, `Rematch` and
  `Reconnect` all use `ReadyToStart` before starting the next match; `Join`
  resets a finished room with a survivor to ready for the newcomer.
- `shotId` is bounded by `MaxShot = 3`; streak is bounded by the same shot cap.
  The invariants do not depend on the exact value of `MaxShot`; 3 keeps the
  state graph small. Re-run with a larger `MaxShot` if a change touches shot
  numbering.
- Reconnect tokens are assumed valid when `Reconnect` fires; token secrecy and
  network timing are outside this model. The actual engine tests cover the
  matching reconnect-token path.

## Source map

| Model action | Code in `server/roomCore.ts` |
|---|---|
| `NewRoom` | `handleMessage` `create_room` |
| `Join` | `handleMessage` `join_room` open-role branch (resets a finished room to ready) |
| `Reconnect` | `handleMessage` `join_room` reconnect-token branch + `maybeStartMatch` |
| `Disconnect` | `handleClose` |
| `Timeout` | `handleClose` disconnect timer / `removePlayerFromRoom` |
| `Leave` | `handleMessage` `leave` / `detachSocketIfPresent` |
| `SetReady` | `handleMessage` `ready` |
| `SwingGood`, `SwingBad` | `handleMessage` `swing` quality branches |
| `TimeoutShot` | `expireShot` |
| `Rematch` | `handleMessage` `rematch` |
| `StartMatch` | `startMatch` |

## Sync

Confirmed against `7d337d3` plus the C19 fix (2026-12-15). If
`server/roomCore.ts` or the room protocol changes, update the model table above
and move this commit forward only after re-running `bash formal/check.sh`. `HandleClose` is also expected to be
idempotent because `worker/index.ts` calls it from both `close` and `error`
listeners; the model treats each disconnect/timeout transition once, which
matches the guard in `handleClose`, `Pairs.close`, and `ClubRoomEngine.handleClose`.
