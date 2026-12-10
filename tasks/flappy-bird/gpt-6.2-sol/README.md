# DUSKWING · 暮色飞行

游戏默认使用英语。点击游戏界面上方的「简体中文」或「English」可随时切换语言。

**Version 1.0.0**

DUSKWING is a Chinese-language pixel arcade game. Keep the bird in flight and earn one point for each pair of pipes you clear. The pipes gradually move faster and leave narrower gaps as your score rises.

## Play

Open `index.html` in a browser. The game is self-contained and works offline. There is no installation step.

- Press **Space** or **↑**, click the playfield, or tap it to flap.
- Press **P** or **Esc**, or use the pause button on the top bar to pause or resume.
- Use the sound button on the top bar to mute or unmute the game. Your browser saves your high score and sound preference when local storage is available.

## Project files and verification

- `index.html` contains the interface, canvas artwork, game logic, and synthesized sound effects.
- To smoke test a change, open `index.html`, clear a pipe, pause and resume, then let the bird collide. Restart to check the score resets and reload the page to check your high score persists.
- Version 1.0.0 was tested from the local HTML file in Microsoft Edge. Checks covered keyboard and mouse controls, simulated touch, portrait and landscape layouts, scoring, collisions, restart, pause, audio, and saved preferences.
