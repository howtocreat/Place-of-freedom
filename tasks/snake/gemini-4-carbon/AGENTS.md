# Neon Snake maintenance

Version **1.0.0** uses HTML, CSS, and JavaScript without dependencies or a build step. Both `index.html` and `tests.html` must open from local files on Windows. Keep scripts compatible with `file://`, and avoid ES modules and CDN dependencies.

- `index.html` is the game entry point. `tests.html` is the rules test entry point.
- Keep gameplay changes in `js/game-core.js`, which is shared by the game and tests. Its UMD export supports `window.NeonSnakeCore` and CommonJS.
- `js/app.js` renders the board and handles input, tab visibility, sound, and interface state. `css/styles.css` implements the desktop layout and the compact layout at widths of 850 pixels or less.
- `js/tests.js` contains 16 checks in six groups.

Before editing, read the README and check for existing changes. After editing rules or layout, run all rules tests in a browser and verify the 20 × 20 board and controls on desktop and in a narrow viewport such as 375 × 667 or 360 × 640. Update the README version and verification record when releasing a new build.
