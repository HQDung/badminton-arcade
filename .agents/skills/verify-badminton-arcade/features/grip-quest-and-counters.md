# Grip quest and counters

Two lobby counters: Zinnia's stringing counter, which runs the two-corner grip quest, and the juice counter, which serves a drink.

## Sub-features

- Grip quest start: at the stringing counter the button `Nhận thử thách hai góc` accepts the quest; while active, the status line `Trúng cả hai góc để mở cán tím` (`role="status"`) shows instead.
- Quest progress: hitting both corners during a match advances the quest; the post-match summary shows `Nhiệm vụ hai góc` progress.
- Quest completion: when both corners are hit, the button `Gắn cán tím` appears (both at the counter and on the post-match overlay); after equipping, `Dùng cán gốc` switches back. State persists in `badminton-arcade.grip-quest`.
- Juice counter: button `Uống nước cam` at the juice stand plays the sip feedback.

## How to get to it (user POV)

Enter the lobby (`Về nhà thi đấu` after a match), walk to the stringing counter or the juice stand; the counter button appears when the avatar is close enough.

## Driving it with openbot_browser

1. Walk to the stringing counter; when `Nhận thử thách hai góc` appears, tap it. Confirm the status line `Trúng cả hai góc để mở cán tím` replaces the button and `badminton-arcade.grip-quest` records the active quest.
2. Enter a match (`Vào sân`) and hit both corners across the rally; finish the match and confirm the summary line `Nhiệm vụ hai góc` shows progress.
3. With both corners hit, confirm `Gắn cán tím` appears (post-match overlay or back at the counter); tap it and confirm the equipped state persists in `badminton-arcade.grip-quest` across a reload.
4. Tap `Dùng cán gốc`; confirm the grip switches back and persistence follows.
5. Walk to the juice stand; tap `Uống nước cam` and capture the resulting feedback (screenshot/ARIA plus zero console errors).

## Gotchas

- Counter buttons only render while the avatar is at the counter (`atStringCounter`/`atJuiceCounter`); walking away removes them — position the avatar first.
- Quest progress requires actually hitting both corners in a match; there is no legitimate shortcut — do not seed `localStorage` to fake it, and report the corner shots you drove as part of the evidence.
- The quest state machine (`available` → `active` → `ready` → equipped) is only observable through button labels and the status line; capture each transition.
