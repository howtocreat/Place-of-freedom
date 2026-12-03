# Snake

## Brief

The original prompt was unavailable when this comparison was recorded. The points below summarize the rules shared by both submissions.

- Build an offline game in HTML, CSS, and JavaScript. It should run by opening `index.html`.
- Use a 20 × 20 board with one-based coordinates. Start at row 10, column 10 with two body segments to the left, moving right. Place the first food at row 10, column 13.
- Start Classic mode at 180 ms per move and Challenge mode at 130 ms. Challenge has obstacles at columns 8–13 on rows 6 and 15.
- Food adds 10 points and one segment. Reduce the interval by 15 ms for every three pieces of food, down to 70 ms.
- End the round when the snake hits a wall, an obstacle, or its body. The snake can enter the space its tail vacates on the same move. Fill all playable spaces to win.
- Accept the first valid turn per tick. Pause when the tab is hidden, and provide pause, restart, and mode controls.
- Keep separate high scores for each mode, with an in-page fallback when storage is unavailable.
- Support arrow keys, WASD, and on-screen controls. Fit the board and controls on a narrow phone screen.
- Include a `tests.html` page that uses the same rules code as the game.

## Submissions

- **[Gemini 4 Carbon](gemini-4-carbon/)**. Submitted November 27, 2026. Tool recorded as Antigravity, pending confirmation. Includes separate CSS and JS directories and Web Audio sound. Passed 16 rule checks. [Play](gemini-4-carbon/index.html) · [Tests](gemini-4-carbon/tests.html)
- **[GPT 6.2 Sol](gpt-6.2-sol/)**. Submitted November 27, 2026. Tool recorded as Codex, pending confirmation. Uses a flat project structure and roughly half the amount of code. Passed 15/15 rule checks. [Play](gpt-6.2-sol/index.html) · [Tests](gpt-6.2-sol/tests.html)

Further comparison notes are pending.
