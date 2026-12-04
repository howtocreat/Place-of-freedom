(function (globalScope) {
  'use strict';

  var WORLD = {
    WIDTH: 400,
    HEIGHT: 640,
    GROUND_HEIGHT: 112,
    PLAY_HEIGHT: 528, // HEIGHT - GROUND_HEIGHT
    BIRD_X: 114,
    BIRD_START_Y: 256,
    BIRD_RADIUS: 12,
    PIPE_WIDTH: 64,
    PIPE_CAP_OVERHANG: 4,
    PIPE_CAP_HEIGHT: 26,
    FIXED_DT: 1 / 120,
    MAX_FRAME_DT: 0.05,
    GAME_OVER_RESTART_COOLDOWN: 0.42
  };

  var STATES = {
    MENU: 'menu',
    READY: 'ready',
    PLAYING: 'playing',
    PAUSED: 'paused',
    DYING: 'dying',
    GAME_OVER: 'game_over'
  };

  var MODES = {
    relax: {
      id: 'relax',
      label: '休闲',
      subtitle: '宽通道 · 节奏舒缓',
      gravity: 1320,
      flapVelocity: -405,
      maxFallSpeed: 500,
      pipeSpeed: 136,
      pipeGap: 158,
      pipeSpacing: 232,
      minGapTop: 68,
      minGapBottom: 74,
      maxGapDelta: 155,
      movingPipesFrom: Infinity,
      movingAmp: 0,
      movingSpeed: 0
    },
    classic: {
      id: 'classic',
      label: '经典',
      subtitle: '原味手感 · 黄金比例',
      gravity: 1450,
      flapVelocity: -425,
      maxFallSpeed: 560,
      pipeSpeed: 152,
      pipeGap: 136,
      pipeSpacing: 216,
      minGapTop: 64,
      minGapBottom: 70,
      maxGapDelta: 175,
      movingPipesFrom: Infinity,
      movingAmp: 0,
      movingSpeed: 0
    },
    master: {
      id: 'master',
      label: '大师',
      subtitle: '极速穿梭 · 10分起浮动管',
      gravity: 1580,
      flapVelocity: -446,
      maxFallSpeed: 610,
      pipeSpeed: 172,
      pipeGap: 122,
      pipeSpacing: 204,
      minGapTop: 62,
      minGapBottom: 68,
      maxGapDelta: 185,
      movingPipesFrom: 10,
      movingAmp: 22,
      movingSpeed: 1.85
    }
  };

  var SKINS = [
    {
      id: 'canary',
      name: '晨光金雀',
      bodyTop: '#FFE96B',
      bodyMid: '#F8BE24',
      bodyDark: '#D8860B',
      belly: '#FFF6CF',
      wingTop: '#FFF7D6',
      wingBot: '#F2C94C',
      beakTop: '#FF7D3B',
      beakBot: '#E64C1E',
      cheek: 'rgba(255, 110, 96, 0.55)',
      outline: '#3D2614',
      featherColor: '#FFE159'
    },
    {
      id: 'robin',
      name: '晴空蓝鸲',
      bodyTop: '#7EE2FF',
      bodyMid: '#2D9EE0',
      bodyDark: '#1664A8',
      belly: '#EAF9FF',
      wingTop: '#DDF6FF',
      wingBot: '#6AC4F2',
      beakTop: '#FF9E3D',
      beakBot: '#E86A17',
      cheek: 'rgba(255, 130, 145, 0.5)',
      outline: '#162A42',
      featherColor: '#72D6FF'
    },
    {
      id: 'finch',
      name: '绯红朱雀',
      bodyTop: '#FF857D',
      bodyMid: '#E64646',
      bodyDark: '#A8202A',
      belly: '#FFEAE3',
      wingTop: '#FFD4C9',
      wingBot: '#F06A63',
      beakTop: '#FFC947',
      beakBot: '#E59516',
      cheek: 'rgba(255, 224, 130, 0.52)',
      outline: '#3D151B',
      featherColor: '#FF7B73'
    },
    {
      id: 'sakura',
      name: '樱粉云雀',
      bodyTop: '#FFC2DC',
      bodyMid: '#F27EB1',
      bodyDark: '#BD467E',
      belly: '#FFF2F8',
      wingTop: '#FFE5F0',
      wingBot: '#F59CC4',
      beakTop: '#FFB24A',
      beakBot: '#E07B1F',
      cheek: 'rgba(255, 92, 138, 0.45)',
      outline: '#421A30',
      featherColor: '#FFB5D5'
    }
  ];

  var MEDALS = [
    { id: 'platinum', name: '铂金飞翼', minScore: 40 },
    { id: 'gold', name: '黄金飞翼', minScore: 30 },
    { id: 'silver', name: '白银飞翼', minScore: 20 },
    { id: 'bronze', name: '青铜飞翼', minScore: 10 }
  ];

  function clamp(val, min, max) {
    return val < min ? min : (val > max ? max : val);
  }

  function getMedalForScore(score) {
    for (var i = 0; i < MEDALS.length; i++) {
      if (score >= MEDALS[i].minScore) {
        return MEDALS[i];
      }
    }
    return null;
  }

  function circleRectIntersects(cx, cy, radius, rx, ry, rw, rh) {
    var closestX = clamp(cx, rx, rx + rw);
    var closestY = clamp(cy, ry, ry + rh);
    var dx = cx - closestX;
    var dy = cy - closestY;
    return (dx * dx + dy * dy) < (radius * radius);
  }

  function getPipeRects(pipe) {
    var gapTop = pipe.gapY - pipe.gapHeight / 2;
    var gapBottom = pipe.gapY + pipe.gapHeight / 2;
    var capOver = WORLD.PIPE_CAP_OVERHANG;
    var capH = WORLD.PIPE_CAP_HEIGHT;

    // Top pipe extends well above sky (y = -600) so the bird can never cheat over pipes
    var topShaftHeight = Math.max(0, gapTop - capH + 600);
    var topShaft = {
      x: pipe.x,
      y: -600,
      w: pipe.width,
      h: topShaftHeight
    };
    var topCap = {
      x: pipe.x - capOver,
      y: gapTop - capH,
      w: pipe.width + capOver * 2,
      h: capH
    };

    var bottomCap = {
      x: pipe.x - capOver,
      y: gapBottom,
      w: pipe.width + capOver * 2,
      h: capH
    };
    var bottomShaft = {
      x: pipe.x,
      y: gapBottom + capH,
      w: pipe.width,
      h: Math.max(0, WORLD.PLAY_HEIGHT - (gapBottom + capH))
    };

    return {
      gapTop: gapTop,
      gapBottom: gapBottom,
      topShaft: topShaft,
      topCap: topCap,
      bottomCap: bottomCap,
      bottomShaft: bottomShaft
    };
  }

  function checkPipeCollision(bird, pipe) {
    // Quick horizontal AABB reject
    var capOver = WORLD.PIPE_CAP_OVERHANG;
    if (
      bird.x + bird.radius <= pipe.x - capOver ||
      bird.x - bird.radius >= pipe.x + pipe.width + capOver
    ) {
      return false;
    }

    var rects = getPipeRects(pipe);
    return (
      circleRectIntersects(bird.x, bird.y, bird.radius, rects.topCap.x, rects.topCap.y, rects.topCap.w, rects.topCap.h) ||
      circleRectIntersects(bird.x, bird.y, bird.radius, rects.topShaft.x, rects.topShaft.y, rects.topShaft.w, rects.topShaft.h) ||
      circleRectIntersects(bird.x, bird.y, bird.radius, rects.bottomCap.x, rects.bottomCap.y, rects.bottomCap.w, rects.bottomCap.h) ||
      circleRectIntersects(bird.x, bird.y, bird.radius, rects.bottomShaft.x, rects.bottomShaft.y, rects.bottomShaft.w, rects.bottomShaft.h)
    );
  }

  function createEngine(options) {
    options = options || {};
    var rng = typeof options.rng === 'function' ? options.rng : Math.random;
    var modeId = MODES[options.mode] ? options.mode : 'classic';
    var bestScores = {
      relax: 0,
      classic: 0,
      master: 0
    };
    if (options.bestScores) {
      Object.keys(bestScores).forEach(function (k) {
        var v = Number(options.bestScores[k]);
        if (Number.isFinite(v) && v >= 0) {
          bestScores[k] = Math.floor(v);
        }
      });
    }

    var state = {
      phase: STATES.MENU,
      modeId: modeId,
      score: 0,
      bestScores: bestScores,
      isNewBest: false,
      pipes: [],
      nextPipeId: 1,
      lastGapY: WORLD.PLAY_HEIGHT * 0.46,
      distanceTraveled: 0,
      distanceSinceLastPipe: 0,
      groundOffset: 0,
      ambientTime: 0,
      runTime: 0,
      gameOverTimer: 0,
      hitFlash: 0,
      shakeTime: 0,
      shakeIntensity: 0,
      scorePop: 0,
      bird: {
        x: WORLD.BIRD_X,
        y: WORLD.BIRD_START_Y,
        vy: 0,
        radius: WORLD.BIRD_RADIUS,
        rotation: 0,
        wingPhase: 0,
        flapBoost: 0,
        alive: true
      }
    };

    function getModeConfig() {
      return MODES[state.modeId];
    }

    function resetBirdToStart() {
      state.bird.x = WORLD.BIRD_X;
      state.bird.y = WORLD.BIRD_START_Y;
      state.bird.vy = 0;
      state.bird.rotation = 0;
      state.bird.wingPhase = 0;
      state.bird.flapBoost = 0;
      state.bird.alive = true;
    }

    function computeNextGapY(cfg) {
      var minCenter = cfg.minGapTop + cfg.pipeGap / 2;
      var maxCenter = WORLD.PLAY_HEIGHT - cfg.minGapBottom - cfg.pipeGap / 2;

      // Constrain consecutive pipe delta so transitions are always playable and rhythmic
      var low = Math.max(minCenter, state.lastGapY - cfg.maxGapDelta);
      var high = Math.min(maxCenter, state.lastGapY + cfg.maxGapDelta);
      var raw = low + rng() * (high - low);
      var gapY = Math.round(clamp(raw, minCenter, maxCenter));
      state.lastGapY = gapY;
      return gapY;
    }

    function spawnPipe(xPos) {
      var cfg = getModeConfig();
      var baseGapY = computeNextGapY(cfg);
      var pipeIndex = state.nextPipeId++;
      var moves = pipeIndex > cfg.movingPipesFrom && cfg.movingAmp > 0;
      var minCenter = cfg.minGapTop + cfg.pipeGap / 2 + (moves ? cfg.movingAmp : 0);
      var maxCenter = WORLD.PLAY_HEIGHT - cfg.minGapBottom - cfg.pipeGap / 2 - (moves ? cfg.movingAmp : 0);
      var clampedBase = clamp(baseGapY, minCenter, maxCenter);

      var pipe = {
        id: pipeIndex,
        x: xPos,
        width: WORLD.PIPE_WIDTH,
        baseGapY: clampedBase,
        gapY: clampedBase,
        gapHeight: cfg.pipeGap,
        passed: false,
        scoreGlow: 0,
        moves: moves,
        moveAmp: moves ? cfg.movingAmp : 0,
        moveSpeed: moves ? cfg.movingSpeed : 0,
        movePhase: rng() * Math.PI * 2
      };
      state.pipes.push(pipe);
      return pipe;
    }

    function enterMenu() {
      state.phase = STATES.MENU;
      state.score = 0;
      state.isNewBest = false;
      state.pipes = [];
      state.nextPipeId = 1;
      state.lastGapY = WORLD.PLAY_HEIGHT * 0.46;
      state.distanceTraveled = 0;
      state.distanceSinceLastPipe = 0;
      state.runTime = 0;
      state.gameOverTimer = 0;
      state.hitFlash = 0;
      state.shakeTime = 0;
      state.shakeIntensity = 0;
      state.scorePop = 0;
      resetBirdToStart();
    }

    function enterReady() {
      state.phase = STATES.READY;
      state.score = 0;
      state.isNewBest = false;
      state.pipes = [];
      state.nextPipeId = 1;
      state.lastGapY = WORLD.PLAY_HEIGHT * 0.46;
      state.distanceTraveled = 0;
      state.distanceSinceLastPipe = 0;
      state.runTime = 0;
      state.gameOverTimer = 0;
      state.hitFlash = 0;
      state.shakeTime = 0;
      state.shakeIntensity = 0;
      state.scorePop = 0;
      resetBirdToStart();
    }

    function setMode(newModeId) {
      if (!MODES[newModeId]) return false;
      state.modeId = newModeId;
      if (state.phase === STATES.PLAYING || state.phase === STATES.PAUSED || state.phase === STATES.DYING || state.phase === STATES.GAME_OVER) {
        enterReady();
      }
      return true;
    }

    function finalizeGameOver(events) {
      state.phase = STATES.GAME_OVER;
      state.gameOverTimer = 0;
      var prevBest = state.bestScores[state.modeId] || 0;
      if (state.score > prevBest) {
        state.bestScores[state.modeId] = state.score;
        state.isNewBest = true;
      }
      events.push({
        type: 'gameover',
        score: state.score,
        best: state.bestScores[state.modeId],
        isNewBest: state.isNewBest,
        medal: getMedalForScore(state.score)
      });
    }

    function triggerCrash(hitGroundDirectly, events) {
      state.bird.alive = false;
      state.hitFlash = 1.0;
      state.shakeTime = 0.28;
      state.shakeIntensity = hitGroundDirectly ? 6.5 : 8.0;

      events.push({
        type: 'hit',
        x: state.bird.x,
        y: state.bird.y,
        hitGround: hitGroundDirectly
      });

      if (hitGroundDirectly) {
        state.bird.y = WORLD.PLAY_HEIGHT - state.bird.radius;
        state.bird.vy = 0;
        finalizeGameOver(events);
      } else {
        state.phase = STATES.DYING;
        // Slight upward pop before tumbling down (classic Flappy feel)
        state.bird.vy = -190;
        events.push({ type: 'tumble' });
      }
    }

    function flap() {
      var events = [];
      var cfg = getModeConfig();

      if (state.phase === STATES.MENU) {
        enterReady();
      }

      if (state.phase === STATES.READY) {
        state.phase = STATES.PLAYING;
        // Spawn first pipe comfortably offscreen to give a clean rhythm lead-in
        spawnPipe(WORLD.WIDTH + 96);
        state.distanceSinceLastPipe = 0;
        events.push({ type: 'start' });
      }

      if (state.phase === STATES.PLAYING) {
        state.bird.vy = cfg.flapVelocity;
        state.bird.flapBoost = 1.0;
        state.bird.wingPhase = 0;
        events.push({
          type: 'flap',
          x: state.bird.x,
          y: state.bird.y
        });
      }

      return events;
    }

    function pause() {
      if (state.phase === STATES.PLAYING) {
        state.phase = STATES.PAUSED;
        return true;
      }
      return false;
    }

    function resume() {
      if (state.phase === STATES.PAUSED) {
        state.phase = STATES.PLAYING;
        return true;
      }
      return false;
    }

    function togglePause() {
      if (state.phase === STATES.PLAYING) {
        return pause();
      }
      if (state.phase === STATES.PAUSED) {
        return resume();
      }
      return false;
    }

    function canRestartFromGameOver() {
      return state.phase === STATES.GAME_OVER && state.gameOverTimer >= WORLD.GAME_OVER_RESTART_COOLDOWN;
    }

    function updateBirdRotation(dt) {
      var bird = state.bird;
      var targetAngle;
      if (bird.vy < 110) {
        // Snappy tilt upward on flap & near apex
        targetAngle = -0.44; // ~ -25 deg
        var riseSpeed = 16;
        bird.rotation += (targetAngle - bird.rotation) * Math.min(1, dt * riseSpeed);
      } else {
        // Smooth progressive nose-dive as downward speed builds
        var fallRatio = clamp((bird.vy - 110) / 360, 0, 1);
        targetAngle = -0.44 + fallRatio * (Math.PI / 2 + 0.44);
        var diveSpeed = 7.5 + fallRatio * 8;
        bird.rotation += (targetAngle - bird.rotation) * Math.min(1, dt * diveSpeed);
      }
    }

    function step(dt) {
      var events = [];
      if (!Number.isFinite(dt) || dt <= 0) return events;

      var cfg = getModeConfig();
      state.ambientTime += dt;

      // Decay visual timers
      if (state.hitFlash > 0) {
        state.hitFlash = Math.max(0, state.hitFlash - dt * 3.6);
      }
      if (state.shakeTime > 0) {
        state.shakeTime = Math.max(0, state.shakeTime - dt);
      }
      if (state.scorePop > 0) {
        state.scorePop = Math.max(0, state.scorePop - dt * 4.5);
      }

      if (state.phase === STATES.PAUSED) {
        return events;
      }

      if (state.phase === STATES.MENU || state.phase === STATES.READY) {
        var idleSpeed = cfg.pipeSpeed * (state.phase === STATES.MENU ? 0.55 : 1.0);
        state.groundOffset = (state.groundOffset + idleSpeed * dt) % 96;
        state.bird.y = WORLD.BIRD_START_Y + Math.sin(state.ambientTime * 5.2) * 8.5;
        state.bird.rotation = Math.cos(state.ambientTime * 5.2) * 0.08;
        state.bird.wingPhase += dt * 10.5;
        return events;
      }

      if (state.phase === STATES.GAME_OVER) {
        state.gameOverTimer += dt;
        return events;
      }

      if (state.phase === STATES.DYING) {
        state.bird.vy = Math.min(cfg.maxFallSpeed * 1.25, state.bird.vy + cfg.gravity * 1.15 * dt);
        state.bird.y += state.bird.vy * dt;
        state.bird.rotation = Math.min(Math.PI / 2, state.bird.rotation + dt * 7.2);

        if (state.bird.y + state.bird.radius >= WORLD.PLAY_HEIGHT) {
          state.bird.y = WORLD.PLAY_HEIGHT - state.bird.radius;
          state.bird.vy = 0;
          state.bird.rotation = Math.PI / 2;
          finalizeGameOver(events);
        }
        return events;
      }

      // STATES.PLAYING
      state.runTime += dt;
      var dx = cfg.pipeSpeed * dt;
      state.distanceTraveled += dx;
      state.distanceSinceLastPipe += dx;
      state.groundOffset = (state.groundOffset + dx) % 96;

      // Update bird physics
      state.bird.vy = Math.min(cfg.maxFallSpeed, state.bird.vy + cfg.gravity * dt);
      state.bird.y += state.bird.vy * dt;

      // Ceiling clamp (classic behavior: gentle bump, cannot fly above pipes)
      if (state.bird.y - state.bird.radius < 0) {
        state.bird.y = state.bird.radius;
        if (state.bird.vy < 0) {
          state.bird.vy = 0;
        }
      }

      // Wing animation responds to flap impulse and gliding
      if (state.bird.flapBoost > 0) {
        state.bird.flapBoost = Math.max(0, state.bird.flapBoost - dt * 3.4);
      }
      var wingRate = state.bird.vy < 180 ? (15 + state.bird.flapBoost * 10) : 5;
      state.bird.wingPhase += dt * wingRate;

      updateBirdRotation(dt);

      // Spawn new pipes based on horizontal spacing
      var lastPipe = state.pipes.length > 0 ? state.pipes[state.pipes.length - 1] : null;
      if (!lastPipe || (WORLD.WIDTH + 32 - lastPipe.x) >= cfg.pipeSpacing) {
        var spawnX = lastPipe ? lastPipe.x + cfg.pipeSpacing : WORLD.WIDTH + 32;
        if (spawnX < WORLD.WIDTH + 16) spawnX = WORLD.WIDTH + 16;
        spawnPipe(spawnX);
        state.distanceSinceLastPipe = 0;
      }

      // Move pipes, update moving pipes, check scoring & collisions
      for (var i = state.pipes.length - 1; i >= 0; i--) {
        var pipe = state.pipes[i];
        pipe.x -= dx;

        if (pipe.moves) {
          pipe.movePhase += pipe.moveSpeed * dt;
          pipe.gapY = pipe.baseGapY + Math.sin(pipe.movePhase) * pipe.moveAmp;
        }

        if (pipe.scoreGlow > 0) {
          pipe.scoreGlow = Math.max(0, pipe.scoreGlow - dt * 2.2);
        }

        // Check pipe collision first so crashing never awards a phantom point
        if (checkPipeCollision(state.bird, pipe)) {
          triggerCrash(false, events);
          return events;
        }

        // Check score crossing
        var pipeCenterX = pipe.x + pipe.width / 2;
        if (!pipe.passed && state.bird.x >= pipeCenterX) {
          pipe.passed = true;
          pipe.scoreGlow = 1.0;
          state.score += 1;
          state.scorePop = 1.0;
          events.push({
            type: 'score',
            score: state.score,
            x: pipeCenterX,
            y: pipe.gapY
          });
        }

        // Prune off-screen pipes
        if (pipe.x + pipe.width + WORLD.PIPE_CAP_OVERHANG < -20) {
          state.pipes.splice(i, 1);
        }
      }

      // Ground collision
      if (state.bird.y + state.bird.radius >= WORLD.PLAY_HEIGHT) {
        triggerCrash(true, events);
        return events;
      }

      return events;
    }

    return {
      state: state,
      getModeConfig: getModeConfig,
      enterMenu: enterMenu,
      enterReady: enterReady,
      setMode: setMode,
      flap: flap,
      pause: pause,
      resume: resume,
      togglePause: togglePause,
      canRestartFromGameOver: canRestartFromGameOver,
      step: step
    };
  }

  var api = {
    WORLD: WORLD,
    STATES: STATES,
    MODES: MODES,
    SKINS: SKINS,
    MEDALS: MEDALS,
    clamp: clamp,
    getMedalForScore: getMedalForScore,
    circleRectIntersects: circleRectIntersects,
    getPipeRects: getPipeRects,
    checkPipeCollision: checkPipeCollision,
    createEngine: createEngine
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    globalScope.FlappyNeon = globalScope.FlappyNeon || {};
    globalScope.FlappyNeon.Engine = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
