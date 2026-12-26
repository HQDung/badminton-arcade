# Pictures taken from the models

Some menus show small pictures of things in the world. They are taken from the models the game itself loads, in the game's own light:

| Folder | Shown in | Size |
| --- | --- | --- |
| `src/assets/safari/album/` | the safari's album | 160 × 160 |
| `src/assets/safari/shop/` | the safari's ticket booth | 288 × 180 |
| `src/assets/cemetery/book/` | the cemetery's ghost book | 160 × 160 |
| `src/assets/door/map.webp`, `mapSpots.json` | the tall map of levels behind the door, and where each level lies on it (`door.html`) | 780 × 3180 |
| `src/assets/door/book/`, `src/assets/door/ui/` | the friends' book and the screens behind the door (`door.html`) | 96 to 384 square |
| `src/assets/studio/styles.webp` | the character settings, one cell for each style (`styles.html`) | 112 × 112 a cell |

Take them again whenever one of the models changes: run `npx vite`, open `/scripts/model-pictures/index.html`,
click a picture to save it, and put it in its folder. `?only=ho,sutu` takes just those.
The character settings' sheet is made whole: open `/scripts/model-pictures/styles.html` and click it to save it.
