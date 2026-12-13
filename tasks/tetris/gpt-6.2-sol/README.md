# Stackline

The game starts in English. Select **简体中文** or **English** in the header to switch languages during play.

Stackline is an offline falling-block arcade game with Marathon, Sprint, and Ultra. Open [index.html](index.html) in a JavaScript-enabled browser. Keep the files in this folder together. The game and its rule tests use local HTML, CSS, JavaScript, and synthesized sound.

## Play

| Mode | Goal | Personal best |
| --- | --- | --- |
| Marathon | Keep clearing lines. Every 10 lines increases the level and speeds up gravity. | Highest score at top-out |
| Sprint | Clear 40 lines at level 1. | Fastest completed run |
| Ultra | Score as much as possible at level 1 before 2:00 elapses or you top out. | Highest final score |

Select a mode and press **Space** or choose **Start run**. Completing a run updates that mode’s local best. Switching modes or restarting abandons the current run. If the browser blocks local storage, records and the sound setting remain available until the page is reloaded. Switching tabs or losing window focus pauses play. Resume manually when you return.

| Action | Desktop | Touch |
| --- | --- | --- |
| Start or resume | **Enter** or the overlay button | Overlay button |
| Start a new run from the start or result screen | **Space** | Overlay button |
| Move | **A / D** | Left / Right |
| Rotate clockwise | **W / X** | Rotate right |
| Rotate counterclockwise | **Z / Ctrl** | Rotate left |
| Soft drop | **S** | Soft drop |
| Hard drop | **Space** | Hard drop |
| Hold | **C / Shift** | Hold |
| Pause / resume | **P / Esc** | Pause / Resume |
| Restart | **R** or **Play again** after a run | Play again after a run |
| Toggle sound | **M** or the sound button | Sound button |

## Rules

- The board has 10 columns, 20 visible rows, and 4 hidden rows. A Fisher–Yates shuffle deals the seven shapes once per bag. The next five pieces and a ghost landing guide are always available during play.
- SRS tests five ordered positions for each clockwise or counterclockwise transition. I has its own kick table and O keeps the same footprint. Hold is available once per lock and returns its piece to spawn orientation when swapped back. The first Hold consumes the next piece.
- Grounded pieces lock after 500 ms. Successful movement or rotation after first ground contact can reset that timer up to 15 times per piece. Horizontal input moves immediately, waits 150 ms, and repeats every 40 ms. The latest held direction takes priority.
- A blocked spawn causes block-out. A placement with all four cells in the hidden rows causes lock-out. A partial placement above the visible grid can survive if the next spawn is clear.
- A T-Spin requires a T whose last successful movement was a rotation and whose pivot has at least three occupied diagonal corners. Both front corners filled or the fifth SRS test yield a full T-Spin. Other qualifying spins are Mini. A zero-distance hard drop can commit a T-Spin.

### Scoring

| Placement | Base points at level 1 |
| --- | --- |
| Single / Double / Triple / Tetris | 100 / 300 / 500 / 800 |
| Mini T-Spin with 0 / 1 / 2 lines | 100 / 200 / 400 |
| Full T-Spin with 0 / 1 / 2 / 3 lines | 400 / 800 / 1,200 / 1,600 |
| Perfect Clear bonus with 1 / 2 / 3 / 4 lines | 800 / 1,200 / 1,800 / 2,000 |

Placement awards, Combo, and Perfect Clear bonuses scale with the level before the clear. Four-line clears and T-Spin line clears qualify for Back-to-Back. Starting with the second qualifying clear, the base award is multiplied by 1.5. A lock without a clear preserves the chain. An ordinary single, double, or triple breaks it. Each consecutive clear after the first adds 50 points per Combo count at level 1. A Back-to-Back four-line Perfect Clear receives a 3,200-point Perfect Clear bonus at level 1. Manual drops add 1 point per soft-drop cell and 2 per hard-drop cell at every level.

The rotation, spin, and scoring rules follow the published tables. [Super Rotation System](https://tetris.wiki/Super_Rotation_System) · [T-Spin](https://tetris.wiki/T-Spin) · [Modern scoring](https://tetris.wiki/Scoring)

## Tests

Open [tests.html](tests.html) to see individual passes and failures. Run the same suite from this folder with Node.js.

~~~powershell
node rules-tests.js
~~~

The game and the tests both load the same dependency-free rules module. Test coverage includes sequential 7-Bags, collision with the hidden buffer, I and T kicks, Mini and full T-Spins, row compaction for one through four clears, scoring chains, the ghost, drop points, Hold, lock delay, both top-out conditions, leveling, Sprint completion, and the Ultra deadline.

### Verified on 2026-12-10

- Windows x64, Node.js 24.22.3 and Microsoft Edge 158.0.4370.61. All **31/31** rule tests passed in Node and again on the Edge test page over `file://`. The browser checks used blocked HTTP and HTTPS.
- Automated browser play took Marathon to **14 lines and level 2**, then forced a top-out and saved **4,488** points. Sprint finished at **40 lines** and saved a best time. The Sprint timing was generated by automated inputs.
- Ultra was played to a **120.000 s** finish with **69 lines and 15,082 points** using a controlled browser clock. The countdown, finish overlay, and Ultra record were verified. The background browser disconnected during the separate real-time run.
- Desktop checks exercised horizontal DAS/ARR, both rotation directions, Hold, drops, pause, and switching to another tab. The browser retained Marathon and Sprint records on reload and kept separate session bests when access to local storage threw a security error.
- Edge touch emulation verified the touch controls at **390×844**. All touch buttons fit in both **390×844** and **320×640** viewports.

### Verified on 2026-12-12

- Windows Edge over `file://` verified WASD, Space to start or play again, Space to hard drop during a run, and the English and Simplified Chinese key guides. Node.js 24.24.0 passed all **31/31** rule tests.

## Known limitations

- Browser policies determine whether local records survive reopening a file. Moving or renaming the game folder can change where the browser looks up its records.
- Compact or landscape viewports may require vertical scrolling. Touch behavior has been checked in browser emulation. Physical phones and tablets have yet to be tested.
- Sound starts after an interaction. Browser testing verified Web Audio playback state, oscillator creation, and mute behavior. Speaker output was not auditioned.
