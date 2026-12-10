(function (root) {
  "use strict";

  const { setPaddle, launch, limitVertical } = root.BreakoutPaddle;
  const MAX_BALLS = 9;
  const POWERUPS = {
    expand: { icon: "↔", name: "Expand", title: "加长", color: "#b6f66a", duration: 16 },
    multi: { icon: "✣", name: "Multi-ball", title: "三球", color: "#81edff", duration: 0 },
    fire: { icon: "▲", name: "Fireball", title: "火球", color: "#ff9c62", duration: 9 },
    laser: { icon: "Ⅱ", name: "Laser", title: "激光", color: "#ff88c4", duration: 12 },
    magnet: { icon: "∩", name: "Magnet", title: "磁力", color: "#c3a7ff", duration: 14 },
    life: { icon: "+", name: "+1 Life", title: "生命", color: "#ffb3a3", duration: 0 },
  };
  const dropChoices = ["expand", "multi", "multi", "fire", "laser", "magnet", "life"];

  function splitBalls(state) {
    for (const original of state.balls.slice()) {
      if (state.balls.length >= MAX_BALLS) break;
      if (original.attached) {
        launch(state, original);
        state.events.push({ type: "serve" });
      }
      const angle = Math.atan2(original.vy, original.vx);
      const speed = Math.hypot(original.vx, original.vy);
      for (const spread of [-0.38, 0.38]) {
        if (state.balls.length >= MAX_BALLS) break;
        const direction = angle + spread;
        const vector = limitVertical(speed * Math.cos(direction), speed * Math.sin(direction), speed);
        state.balls.push({ ...original, ...vector, id: state.nextBallId++, combo: 0 });
      }
    }
  }

  function applyPowerup(state, key) {
    const power = POWERUPS[key];
    if (power.duration) state.effects[key] = power.duration;
    if (key === "expand") {
      state.paddle.w = 164;
      setPaddle(state, state.paddle.x);
    }
    if (key === "multi") splitBalls(state);
    if (key === "life") state.lives = Math.min(9, state.lives + 1);
    state.events.push({ type: "pickup", key });
  }

  root.BreakoutPowerups = { MAX_BALLS, POWERUPS, dropChoices, applyPowerup };
})(globalThis);
