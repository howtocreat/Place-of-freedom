(function (root) {
  "use strict";

  const { advanceBall } = root.BreakoutPhysics;
  const { clamp, setPaddle, launchVector, launch } = root.BreakoutPaddle;
  const { MAX_BALLS, POWERUPS, applyPowerup } = root.BreakoutPowerups;
  const { hitBrick, multiplier, emit } = root.BreakoutBricks;
  const { levels, buildBricks } = root.BreakoutLevels;
  const WIDTH = 800;
  const HEIGHT = 568;
  const NORMAL_PADDLE = 112;

  function newBall(state) {
    return {
      id: state.nextBallId++, r: 6.5, x: state.paddle.x, y: state.paddle.y - 7.5,
      vx: 0, vy: 0, offset: 0, combo: 0, attached: true, magnetic: false, hold: 0,
    };
  }

  function resetVolley(state) {
    state.effects = { expand: 0, fire: 0, laser: 0, magnet: 0 };
    state.capsules = [];
    state.shots = [];
    state.cooldown = 0;
    state.combo = 0;
    state.paddle.w = NORMAL_PADDLE;
    state.balls = [newBall(state)];
    setPaddle(state, state.paddle.x);
  }

  function stageSpeed(level, round) {
    return Math.min(740, 393 * 1.17 ** (round - 1) + level * 12);
  }

  function setupStage(state, level, round) {
    state.level = level;
    state.round = round;
    state.speed = stageSpeed(level, round);
    state.bricks = buildBricks(level);
    state.remaining = state.bricks.filter(brick => brick.kind !== "metal").length;
    state.total = state.remaining;
    state.phase = "serve";
    state.paddle = { x: WIDTH / 2, y: 523, w: NORMAL_PADDLE, h: 14 };
    resetVolley(state);
  }

  function createGame(level = 0) {
    const state = { width: WIDTH, score: 0, lives: 3, nextBallId: 1, events: [] };
    setupStage(state, level, 1);
    return state;
  }

  function nextStage(state) {
    const next = state.level + 1;
    setupStage(state, next % levels.length, state.round + (next === levels.length ? 1 : 0));
  }

  function action(state) {
    if (state.phase === "cleared") return nextStage(state);
    if (state.phase === "over") {
      state.score = 0;
      state.lives = 3;
      return setupStage(state, state.level, 1);
    }
    const attached = state.balls.filter(ball => ball.attached);
    if (attached.length) {
      for (const ball of attached) launch(state, ball);
      emit(state, "serve");
    }
    if (state.effects.laser > 0 && state.cooldown <= 0) {
      const { x, y, w } = state.paddle;
      const inset = w / 2 - 8;
      state.shots.push({ x: x - inset, y: y - 5 }, { x: x + inset, y: y - 5 });
      state.cooldown = 0.24;
      emit(state, "laser");
    }
  }

  function outcome(state) {
    if (state.remaining === 0) return "cleared";
    if (state.balls.length) return "playing";
    return state.lives > 1 ? "lost" : "over";
  }

  function finishStep(state) {
    const result = outcome(state);
    if (result === "playing") return;
    if (result === "cleared") {
      state.phase = "cleared";
      emit(state, "clear");
      return;
    }
    state.lives--;
    emit(state, "loss", { over: result === "over" });
    state.phase = result === "over" ? "over" : "serve";
    if (result === "lost") resetVolley(state);
  }

  function moveShots(state, dt, random) {
    state.shots = state.shots.filter(shot => {
      const nextY = shot.y - 870 * dt;
      let nearest = null;
      for (const brick of state.bricks) {
        const bottom = brick.y + brick.h;
        if (brick.hp > 0 && shot.x >= brick.x && shot.x <= brick.x + brick.w &&
            shot.y >= brick.y && nextY <= bottom && (!nearest || brick.y > nearest.y)) nearest = brick;
      }
      if (nearest) {
        hitBrick(state, nearest, null, random);
        return false;
      }
      shot.y = nextY;
      return nextY > -14;
    });
  }

  function moveCapsules(state, dt) {
    const { x, y, w } = state.paddle;
    state.capsules = state.capsules.filter(capsule => {
      const previous = capsule.y;
      capsule.y += 145 * dt;
      if (previous - 9 <= y + state.paddle.h && capsule.y + 9 >= y &&
          Math.abs(capsule.x - x) <= w / 2 + 38) {
        applyPowerup(state, capsule.key);
        return false;
      }
      return capsule.y < HEIGHT + 12;
    });
  }

  function step(state, dt, random) {
    if (state.phase !== "playing") return;
    for (const key of Object.keys(state.effects)) state.effects[key] = Math.max(0, state.effects[key] - dt);
    state.cooldown = Math.max(0, state.cooldown - dt);
    if (!state.effects.expand && state.paddle.w !== NORMAL_PADDLE) {
      state.paddle.w = NORMAL_PADDLE;
      setPaddle(state, state.paddle.x);
    }
    const world = { width: WIDTH, height: HEIGHT, paddle: state.paddle, bricks: state.bricks };
    const handlers = {
      brick(ball, brick) {
        const pierced = state.effects.fire > 0 && brick.kind === "normal";
        hitBrick(state, brick, ball, random);
        return !pierced;
      },
      paddle(ball) {
        ball.combo = 0;
        state.combo = 0;
        if (state.effects.magnet > 0) {
          ball.attached = true;
          ball.magnetic = true;
          ball.hold = 3;
          ball.offset = clamp(ball.x - state.paddle.x, -state.paddle.w / 2, state.paddle.w / 2);
          ball.y = state.paddle.y - ball.r - 1;
        }
        emit(state, "paddle", { x: ball.x, y: ball.y, magnetic: ball.magnetic });
      },
    };
    state.balls = state.balls.filter(ball => {
      if (!ball.attached) return advanceBall(ball, dt, world, handlers);
      ball.hold -= dt;
      if (ball.hold <= 0 || !state.effects.magnet) launch(state, ball);
      return true;
    });
    moveShots(state, dt, random);
    if (state.balls.length) moveCapsules(state, dt);
    finishStep(state);
  }

  root.BreakoutRules = {
    WIDTH, HEIGHT, MAX_BALLS, POWERUPS, createGame, setPaddle, launchVector, action, step,
    hitBrick, applyPowerup, multiplier, outcome, stageSpeed,
  };
})(globalThis);
