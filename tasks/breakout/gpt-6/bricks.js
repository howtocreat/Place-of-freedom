(function (root) {
  "use strict";

  const { dropChoices } = root.BreakoutPowerups;

  function emit(state, type, detail = {}) {
    state.events.push({ type, ...detail });
  }

  function multiplier(combo) {
    return Math.min(5, 1 + Math.floor(Math.max(0, combo - 1) / 3));
  }

  function hitBrick(state, initial, ball, random) {
    if (initial.hp === 0) return;
    if (initial.kind === "metal") {
      emit(state, "metal", { x: initial.x + initial.w / 2, y: initial.y + initial.h / 2 });
      return;
    }
    const pending = [initial];
    for (let index = 0; index < pending.length; index++) {
      const brick = pending[index];
      if (brick.hp === 0 || brick.kind === "metal") continue;
      brick.hp--;
      if (ball) {
        ball.combo++;
        state.combo = ball.combo;
      }
      const value = brick.hp > 0 ? 35 : { normal: 100, armor: 150, bomb: 180 }[brick.kind];
      const points = value * multiplier(ball ? ball.combo : 0);
      state.score += points;
      const x = brick.x + brick.w / 2;
      const y = brick.y + brick.h / 2;
      emit(state, "brick", { x, y, color: brick.color, kind: brick.kind, combo: ball?.combo || 0,
        broken: brick.hp === 0, points });
      if (brick.hp > 0) continue;
      state.remaining--;
      if (random() < 0.24) {
        const key = dropChoices[Math.floor(random() * dropChoices.length)];
        state.capsules.push({ x, y, key });
      }
      if (brick.kind !== "bomb") continue;
      emit(state, "blast", { x, y });
      for (const neighbor of state.bricks) {
        if (neighbor !== brick && neighbor.hp > 0 && neighbor.kind !== "metal" &&
            Math.abs(neighbor.row - brick.row) <= 1 && Math.abs(neighbor.col - brick.col) <= 1) {
          pending.push(neighbor);
        }
      }
    }
  }

  root.BreakoutBricks = { hitBrick, multiplier, emit };
})(globalThis);
