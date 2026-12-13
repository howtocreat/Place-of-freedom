# Starfall · 星陨

Starfall is a vertical arcade space shooter with three sectors, six formations per sector, and two phases per flagship. The playfield, sprites, effects, and synthesized audio are generated locally. The game uses native HTML, CSS, JavaScript, Canvas 2D, and Web Audio.

## Play offline

Double-click [index.html](index.html) in a modern desktop browser. The arcade home page and the task's **Play.html** shortcut also launch the game. It defaults to English. The **简体中文 / English** button changes language during the run and preserves your progress. The arcade launcher passes along its selected language.

双击 [index.html](index.html) 或任务目录的 **Play.html** 即可离线游玩。也可以从合集首页的「街机」区启动。默认英语，右上角可在对局中切换简体中文。

## Controls

- **WASD / arrow keys** move the ship in eight directions. Move the mouse inside the playfield or drag on a touchscreen to steer by following the pointer. Touch steering keeps the cockpit above the finger.
- **Space / Z** fires manually. **Auto fire** starts on and can be toggled below the playfield.
- **X / Shift / right click / Detonate** spends a bomb. The blast clears enemy projectiles and interrupts a boss beam. It deals 135 damage to each enemy ship and 260 to the boss, and grants about one second of immunity.
- **C** or the **Spread / Laser** buttons switch weapons. **P / Esc / Pause** pause the game. Leaving the tab pauses the game and resuming takes an explicit action.
- **Sound on / Sound off** enables or mutes Web Audio. Sound starts after you interact with the page.

## Flight and scoring

Start with three lives and two bombs. Only the lit radius-four cockpit core takes damage from enemy rounds or hulls. A shield blocks one hit and grants a short grace period. A life lost costs one level of firepower, breaks the kill chain, and grants two seconds of blinking immunity. Weapon power never falls below Level 1.

- **Red P · Spread** raises shared power and equips red rounds. Four levels go from one narrow lane through denser and wider patterns to five lanes.
- **Blue P · Laser** raises shared power and equips concentrated rounds. A blue bolt can pass through several targets and damages each once. Its width and damage increase with power.
- **W · Wingmen** sends up to two escorts to fire with the player. **S · Shield** arms a one-hit shield. **B · Bomb** fills one bomb slot.
- **★ · Star core** awards 1,300 base points and refreshes an active kill chain. Six chain kills advance the multiplier by one step, up to ×5, and another kill within 4.25 seconds keeps the chain active.

Marked units in some scripted formations carry capsules. Other units can drop a capsule at random, with better odds from heavier enemies. Records for score, total stages cleared in one run, and longest chain are kept in localStorage where the browser allows it. The game holds records in memory for the current page if storage is unavailable.

## Sectors and bosses

1. **Ember Belt · Gauntlet.** Arc-diving scouts, aimed snipers, interceptors that track and lunge, and armoured gunships enter in mixed formations. Gauntlet starts with aimed fans and switches to overlapping crossfire from both wings at half health.
2. **Violet Drift · Helix.** More overlapping formations combine radial spacing and aimed shots. Helix fires rotating rings before shifting to a continuous five-arm spiral.
3. **Night Meridian · Eclipse Crown.** Dense gunship groups and interceptor charges precede the flagship. Crown alternates aimed and broad fans, then adds a main beam. Its red lane locks onto your position roughly one second before firing.

Each flagship starts with a red **WARNING** and a synthesized siren. The health bar at the top shows the current phase. After the third clear, **Enter endless flight** continues with your loadout and remaining lives. Enemy bullets are 14% faster in the second loop and ramp up with later loops. Enemy hulls also scale. Every score award in endless flight is doubled.

## Test

Double-click [tests.html](tests.html), or open **Combat tests** in the game's footer. The tests exercise the same rules and simulation as the shipped game. The same suite runs in Node.js (from this directory) with:

~~~sh
node tests.js
~~~

`rules.js` contains input- and time-driven calculations for movement, collisions, weapons, damage, bombs, scoring, and progression. `campaign.js` defines waves and fire patterns. `battle.js` applies those rules in the fixed-step simulation. The remaining scripts handle the page, drawing, translation, and sound.

## Verified on 2026-12-11

- Windows Edge 158.0.4370.61 and Node.js 24.24.0 each passed **27/27** checks. Both languages displayed the browser results.
- Edge opened the root arcade, task quick launch, game, and test page via the file protocol with HTTP/HTTPS blocked. The audit observed zero remote requests and zero page exceptions.
- An automated browser pilot steered and fired through all **18 waves** and **three two-phase bosses**, observed the Crown telegraph and beam, and entered the second loop. The replay used the game's input handlers and left hit points, resources, scoring, and progression to the game. It also checked the initial resources, keyboard and mouse controls, manual and auto fire, the bomb input, pause on a visibility event, and language switching without resetting a run.
- A separate real-time Edge run cleared all three stages in **104.9 seconds** with **153,370 points**. At a 1440 × 900 viewport, 6,278 frame intervals averaged **16.66 ms** (60.0 fps), with a **16.90 ms** 95th percentile. The final boss averaged **16.66 ms** over 336 intervals. The final build also passed a complete accelerated replay, including the victory display and second-loop scoring.
- Edge verified the game-over and restart flow, records after reloading, launch with localStorage unavailable, Web Audio activation and mute, plus touch dragging at an emulated 390 × 844 viewport.

## Known limits

This is a single-player offline game. Records depend on how the browser handles file-origin storage and may reset when the game moves to another folder or browser profile. Physical touch hardware and browsers other than Windows Edge were outside this test run. Web Audio activation was observed in headless Edge, with speaker playback left unverified. Frame timing varies with device and browser load.
