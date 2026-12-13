# Boss Mind Arena

Boss Mind Arena is a 150-second tactical Canvas duel. The boss learns from your moves during each match. Open its X-Ray HUD to see the incoming prediction, and use the attack telegraph to decide whether to dodge, parry, or make a read miss.

## Play offline

Keep the folder intact and double-click `index.html` in Windows Edge or Chrome. Choose a rival and select **Start duel**. The game uses local scripts and synthesized audio, with no server, installation, or internet connection. The model starts fresh every match.

- **WASD / arrows** — Move. Attacks aim at the boss automatically.
- **Space** — Dash. Hold left or right to dodge that way, or release horizontal movement to dash toward the boss. The dash grants brief invulnerability.
- **J / left click in the arena** — Strike. Close the gap and chain hits during recovery.
- **K / right click in the arena** — Feint and briefly guard. Guard in the last 160 ms before impact to parry. Move clear of Guard Breaker.
- **Tab in the arena / X-Ray HUD button** — Toggle live predictions.
- **P** — Pause or resume. You can return to the boss lineup from the pause menu.
- **Sound on / Muted** — Toggle audio. Playback starts after an interaction.

Amber zones show where an attack will land. The Boss Exposed cue marks the recovery window. A knockout ends the duel immediately. At time limit, the larger fraction of health remaining wins, and equal fractions draw.

## Rivals

- **The Mirror** forgets old habits most quickly and acts on moderate confidence. Change your sequence once it starts cutting off your usual response.
- **The Gambler** waits for a stronger read, then attacks faster and hits harder. A close-range feint during the windup of an eligible counter baits it into an extended recovery.
- **The Sentinel** weights contextual habits more heavily and takes reduced damage outside recovery. Force it to commit before you move in.

## Boss brain

The boss observes five committed moves: left dodge, right dodge, dash in, strike, and feint/guard. It combines an unconditional prior, order-1 and order-2 Markov transition rows, and Bayesian habit rows for low health, recent unblocked hits, and recent telegraphs. Each row uses a symmetric Dirichlet prior and exponentially decayed counts. Half-lives are measured in observed moves. Effective row support determines how much influence each posterior gets. Telegraph choices consult the model with the telegraph context set, so the boss can anticipate a response before seeing your input. It commits to the marked attack area when the tell begins.

X-Ray shows the current next-move posterior, pre-update top-choice accuracy, Shannon entropy from 0 to about 2.32 bits, and a rolling 24-read accuracy timeline. Uniform forecasts and tied top choices are excluded from accuracy. The Habit Dossier reports mean forecast entropy. It counts an exploited habit when a committed counter lands an unblocked hit and its read matches the first move you used during that tell. It can also report a detected habit if none produced a confirmed punish.

## Verify

From this directory, run `py -3.13 verify.py`. The verifier looks for Node.js on PATH, then checks the Codex runtime cache on Windows. Use `python verify.py --node "C:\path\to\node.exe"` to select a specific executable. Play needs neither Python nor Node.

The verifier checks the file layout and offline references, then runs the production predictor and engine in Node. The seeded checks compare repetitive and random inputs, validate recency and all three context signals, exercise defensive timing and prediction-driven counters, and simulate complete matches against all three bosses. Predictor and engine logic are independent of the DOM.

### Verified for v0.1.0

- On Windows with Python 3.13.14 and Node 24.18.1, the seeded repetitive sequence rose from 41.7% early accuracy to 100.0% late accuracy. Late accuracy on independent random moves averaged 19.6% across 16 runs.
- The seeded combat policy completed all three full matches in roughly 103–120 seconds of duel time. Separate cases verified a knockout loss and a time-limit draw.
- Headless Microsoft Edge loaded the actual file URL with networking disabled. Tested boss selection, keyboard and mouse combat, X-Ray, WebAudio initialization and mute, pause, the Habit Dossier, and rematch. Chrome and audible playback through speakers remain unverified.
