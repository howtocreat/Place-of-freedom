(function (root) {
  "use strict";

  const MIN_VERTICAL = 0.24;
  const MAX_PADDLE_ANGLE = 66 * Math.PI / 180;
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

  function limitVertical(vx, vy, speed = Math.hypot(vx, vy)) {
    if (Math.abs(vy) >= speed * MIN_VERTICAL) return { vx, vy };
    return {
      vx: Math.sign(vx) * speed * Math.sqrt(1 - MIN_VERTICAL ** 2),
      vy: (vy > 0 ? 1 : -1) * speed * MIN_VERTICAL,
    };
  }

  function paddleBounce(ballX, paddleX, paddleWidth, speed) {
    const offset = clamp((ballX - paddleX) / (paddleWidth / 2), -1, 1);
    const angle = offset * MAX_PADDLE_ANGLE;
    return limitVertical(speed * Math.sin(angle), -speed * Math.cos(angle), speed);
  }

  function setPaddle(state, x) {
    const paddle = state.paddle;
    paddle.x = clamp(x, paddle.w / 2 + 4, state.width - paddle.w / 2 - 4);
    for (const ball of state.balls) {
      if (ball.attached) {
        ball.x = clamp(paddle.x + ball.offset, ball.r, state.width - ball.r);
        ball.y = paddle.y - ball.r - 1;
      }
    }
  }

  function launchVector(state, ball) {
    if (ball.magnetic && Math.abs(ball.offset) > 1) {
      return paddleBounce(ball.x, state.paddle.x, state.paddle.w, state.speed);
    }
    const angle = ball.magnetic ? 0.23 : 0.29;
    const direction = state.paddle.x > state.width / 2 ? -1 : 1;
    return { vx: direction * state.speed * Math.sin(angle), vy: -state.speed * Math.cos(angle) };
  }

  function launch(state, ball) {
    Object.assign(ball, launchVector(state, ball));
    ball.attached = false;
    ball.magnetic = false;
    ball.hold = 0;
    state.phase = "playing";
  }

  root.BreakoutPaddle = { clamp, MIN_VERTICAL, limitVertical, paddleBounce, setPaddle, launchVector, launch };
})(globalThis);
