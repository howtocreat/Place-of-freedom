# Spider Solitaire

The game starts in English. Select **简体中文** or **English** in the header to switch languages during play.

Clear the table by collecting eight suited runs from King to Ace. Double-click `index.html` in a modern browser to play from `file://`. Keep the files in this folder together. The game uses native HTML, CSS and JavaScript and runs entirely offline.

## Play

- Choose **1 Suit**, **2 Suits** or **4 Suits** in the difficulty dialog. Each game uses 104 cards. The first deal lays out 54 cards in 10 columns and leaves five ten-card deals in the stock.
- Drag a face-up card or a descending same-suit run, or select it and click or tap the destination column. You can also double-click or double-tap the source to choose the best legal destination. To play with the keyboard, tab to a source or destination and press Enter or Space.
- An empty column accepts any movable run. On an occupied column, the receiving card must be one rank higher than the first card of the run. Its suit can differ. A newly exposed hidden card flips automatically, and a complete suited K–A run moves to the completed slots.
- Click the stock to deal one face-up card to each column. Fill all empty columns first. **Hint** or **H** marks a suggested run and destination, or explains whether to deal or undo. **Undo**, **Z** and **Ctrl+Z** return the cards to their preceding positions. **Esc** clears a selection.
- The toolbar switches between green and midnight blue felt, toggles sound, and opens the per-difficulty statistics. An exceptionally tall column scrolls inside the tableau when the rank and suit labels need more room than the visible table provides.

## Score and records

Each game starts at 500. A move, stock deal or undo costs one point and adds one to the move counter. A completed run adds 100 points. Undo reverses that run's bonus and restores all affected cards, flips, stock and slots. The timer starts with the first move or deal, stops on a win and resumes if the win is undone.

Win rate uses games in which the player made a move or dealt from the stock. The first win of each game contributes to the win count, high score and best time. Statistics and preferences use local storage when the browser grants access, with in-memory storage for the current page when access is blocked. Opening the game again starts a fresh deal.

## Test

Double-click `tests.html` to run and display the rules suite offline. With Node.js installed, run `node tests.js` from this folder to run the same assertions in a terminal. The game and both test entry points use `spider.js` for the rules. `game.js` handles rendering, input, audio and browser storage.

## Verification on 2026-12-10

- **Rules, 18/18 passed** in Node.js 24.22.3 and Windows Edge 158.0.4370.61. Coverage includes the three deck compositions, 54/50 split, legal runs and cross-suit landings, flipping, stock limits, collection and victory, chained undo, hint precedence, and card identity conservation.
- **Browser, 9 interaction groups passed** in headless Windows Edge via `file://`. Automation exercised all difficulties, all five stock deals, mouse dragging, click-to-move, double-click, keyboard input and hotkeys, emulated touch drag/tap/double-tap, score and timer, both themes, and sound controls. The 320 px and 390 px layouts fit all ten columns. A tall-column fixture confirmed corner clearance, adaptive spacing and internal scrolling.
- Scripted endgames verified the collection flight, eighth-run celebration, win undo, score and time records, per-difficulty win rate, local storage persistence, the in-memory fallback and reduced motion. Audio checks observed Web Audio source creation. The game page completed with HTTP(S) blocked and emitted zero HTTP(S) requests or uncaught JavaScript exceptions.

## Known limits

Touch was tested with browser emulation. Physical touch devices, Safari and speaker playback were outside the verified environments. Hints rank moves using the current layout.
