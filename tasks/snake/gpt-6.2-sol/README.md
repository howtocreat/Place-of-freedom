# Neon Snake · GPT

Version **1.0.0** is an offline browser game written in HTML, CSS, and JavaScript.

## Play

1. Keep the game files together and open `index.html` in a browser.
2. Choose Classic or Challenge and select **开始** (Start). Turn with the arrow keys, WASD, or the on-screen directions. The first valid perpendicular turn takes effect each tick.
3. Use **暂停** (Pause) and **继续** (Resume). Switching tabs pauses the round until you resume.
4. **重开** (Restart) starts a new round in the selected mode. Changing the mode ends the current round and returns it to the start screen.

## Rules

- On the 20 × 20 board, the snake starts at row 10, column 10 with two segments extending left. The first food is at row 10, column 13. Later food spawns in free spaces.
- Classic starts at 180 ms per move. Challenge starts at 130 ms with obstacles at columns 8–13 on rows 6 and 15.
- Food adds 10 points and one segment. Every three pieces reduce the interval by 15 ms to a minimum of 70 ms.
- Hitting a wall, obstacle, or occupied body space ends the round. The snake can enter the space vacated by its tail on that move. Fill all playable spaces to win.
- Both modes keep independent best scores. When browser storage is blocked, scores last for the current page session.

## Source and tests

- `index.html` and `styles.css` define the interface.
- `rules.js` implements the game rules shared by the game and tests. `game.js` handles input, timing, rendering, visibility, and high scores.
- Open `tests.html` to run the tests in `tests.js`.

## Changelog

**1.0.0 · 2026-11-27.** First release with both modes, keyboard and touch controls, pause, restart, and persistent scores. Verified from local files in Microsoft Edge 158 on Windows. All 15 rules tests passed, including turn limits, tail and body collisions, food placement, the speed floor, and full-board wins. Manual checks covered controls, scoring, growth, obstacles, tab switching, and storage fallback. Emulated 375 × 667 and 320 × 568 viewports showed the board and all controls above the fold. Both pages ran without HTTP requests or uncaught script errors.

Persistence across sessions depends on the browser's local-file storage settings. The mobile checks used Edge emulation.
