# Neon Snake · Gemini

Version **1.0.0** is an offline browser game written in HTML, CSS, and JavaScript. It uses a shared rules engine, a responsive canvas, and synthesized sound.

## Play

The game starts in English. Select **简体中文** or **English** in the game header to switch languages during play.

1. Keep the game files together and open `index.html` in a browser.
2. Choose Classic or Challenge. Use the arrow keys, WASD, or on-screen direction buttons.
3. Use **Start**, **Pause**, **Resume**, and **Restart**. Switching tabs pauses the game until you resume.
4. Use the sound toggle to control effects. Web Audio starts after the first player interaction.

The 20 × 20 board starts with the snake head at row 10, column 10, moving right from a body that extends two spaces left. The first food is at row 10, column 13. Later food is placed uniformly in free squares.

Classic starts at 180 ms per move with 400 available squares. Challenge starts at 130 ms with twelve obstacles at columns 8–13 on rows 6 and 15, leaving 388 squares. Food adds 10 points and one segment. Every three pieces reduce the interval by 15 ms to a minimum of 70 ms.

The game accepts the first perpendicular turn per move. The snake loses when it leaves the board or hits an obstacle or an occupied body square. It can enter the square vacated by its tail on the same move. Filling the available squares wins. High scores are stored separately by mode, with an in-memory fallback when browser storage is unavailable.

## Source and tests

- `index.html` starts the game and `css/styles.css` provides the responsive layout.
- `js/game-core.js` implements the rules. `js/app.js` handles rendering, inputs, tab visibility, and sound.
- Open `tests.html` to run the 16 checks in `js/tests.js`. Use **重新运行测试** to run them again.

A static server is optional for testing on a second device over a local network.

## Changelog

**1.0.0 · 2026-11-27.** First release. The game and tests ran from local files in Microsoft Edge on Windows. All 16 checks passed across board setup, turning, collisions, food and speed, full-board wins, and score persistence. Manual checks confirmed the first food, score and length updates, pause, resume, restart, tab switching, and the twelve Challenge obstacles. Tests at 375 × 667 and 360 × 640 verified that the board and controls fit and that on-screen directions respond to touch.

Some browsers limit persistence from local files or in private browsing. Short landscape viewports below 420 pixels may need scrolling. If an embedded preview blocks local URLs, open the files in a regular browser.

Possible extensions include replay export or a map editor that preserves the existing rules interface.
