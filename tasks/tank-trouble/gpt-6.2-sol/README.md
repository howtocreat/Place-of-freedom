# Shell Circuit

The game starts in English. Select **简体中文** or **English** in the header to switch languages during play.

An original top-down maze tank game built with Canvas 2D for the `tank-trouble` task. Each round generates a connected 7×5 to 11×7 maze with loops and randomly places the tanks in separated cells.

## Run

Open [index.html](index.html) in a desktop browser. Keep the entire folder together. The game works from a local file with networking disabled. The sound synthesizer starts after a button press.

Choose Solo, 2P or 3P, or set each slot to Player, AI or Off. Enable at least two slots. Each AI slot has its own Easy, Normal or Hard setting. Free Play keeps going until you leave. First to 5 and First to 10 end the match at the selected score.

## Controls

The movement keys drive forward, reverse, turn left and turn right. Reverse is slower. Hold the fire key for normal shells and tap it for equipped weapons.

- **Solo P1** uses **W / S / A / D** or **↑ / ↓ / ← / →**, and **Space** to fire.
- **Multiplayer P1 (red)** uses **W / S / A / D** and **Q**.
- **Multiplayer P2 (green)** uses **↑ / ↓ / ← / →** and **M** or **Enter**.
- **Multiplayer P3 (blue)** uses **I / K / J / L** and **U**.
- **Esc** and **Pause** stop the simulation. **Restart** clears the scores and starts a new match with the selected settings. **Setup** returns to the driver selection. The top bar switches the theme and mutes sound.

Each tank may have up to five normal shells in flight. A shell ricochets until it hits a tank or expires after nine seconds. A spent shell immediately frees its slot. The shell flashes in its last second. Hits destroy a tank in one shot. The firing tank is vulnerable to its own shell after 90 ms.

When one or zero tanks remain, a 2.5-second aftermath begins. The last tank can still move while deployed projectiles and mines stay live. A survivor earns one point at the end. If every tank is destroyed before the deadline, the round is a draw and nobody scores.

## Pickups

Drive over an icon to equip it. The turret and scoreboard show the equipped weapon. A tank can carry one upgrade at a time.

- **Laser** draws a red dotted guide with up to four reflections. Fire to hit every tank along the guide instantly.
- **Homing** launches a seeker that starts tracking after 0.48 seconds. It ranks living tanks by reachable distance and can follow the route back to its owner.
- **Frag Bomb** fires a slow shell. Tap fire again once the bomb has left the barrel, or wait three seconds for it to split into 14 ricocheting shards.
- **Gatling** automatically fires 13 small ricocheting rounds when triggered.
- **Mine** places a charge under the tank. It hides and arms after about 0.72 seconds. A nearby tank, including the one that placed it, can trigger the blast. Walls block the blast.

AI drivers use breadth-first search to reach opponents and pickups. They verify both direct and one-bounce shots against the maze collision geometry. Hard AI also checks incoming trajectories and tries to drive out of their path.

## Test

Open [tests.html](tests.html) for the offline test page. With Node installed, run the same checks from this folder.

```sh
node -e "for (const f of ['maze','pathfinding','physics','rules','combat','ai','tests']) require('./'+f+'.js')"
```

`maze.js`, `pathfinding.js`, `physics.js` and `rules.js` are shared by the game and the test page. They cover maze generation and spawn placement, breadth-first search, swept-circle wall and target collisions, and shell and round rules. `combat.js` combines these modules into a match.

## Verification

- Windows, Node.js 24.22.3. All 26 tests passed, including connectivity across 150 generated mazes, spawn separation, wall and corner reflections, tunneling prevention, shell lifetime, self-hits, residual-fire draws and all five weapons.
- Windows, Microsoft Edge 158.0.4370.61. With networking disabled, `tests.html` passed 26/26 and `index.html` ran without HTTP(S) requests or JavaScript exceptions. Browser-driven keyboard input verified Solo movement and fire, AI traversal and round settlement, simultaneous 2P movement and fire including Enter, and the independent P3 controls. The same run checked pause, resume, restart, both themes, the mute control, and Web Audio oscillator creation.
- Inspected the light and tactical themes at 1440 pixels and checked the 390-pixel layout for horizontal overflow.
- A separate simulation ran 18 seeded three-AI matches for 45 simulated seconds each. It settled 85 rounds, including 24 draws, recorded all five pickup types and kept tracked tanks and projectiles inside the arena.

## Known limitations

- Local multiplayer shares one keyboard. Some keyboards may drop simultaneous key combinations.
- The responsive layout is viewable on narrow screens. Driving requires a keyboard.
- Physical keyboard rollover and speaker playback remain untested.
