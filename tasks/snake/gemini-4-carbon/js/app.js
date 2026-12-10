(function () {
  'use strict';
  const { t, fromSource } = window.GameLanguage;


  var Core = window.NeonSnakeCore;
  if (!Core) {
    throw new Error(t("NeonSnakeCore failed to load. Check the path to js/game-core.js."));
  }

  // DOM Elements
  var boardFrame = document.getElementById('board-frame');
  var canvas = document.getElementById('game-canvas');
  var ctx = canvas.getContext('2d');
  var statusToast = document.getElementById('status-toast');

  var hudMode = document.getElementById('hud-mode');
  var hudScore = document.getElementById('hud-score');
  var hudHighScore = document.getElementById('hud-high-score');
  var hudStatus = document.getElementById('hud-status');
  var hudInterval = document.getElementById('hud-interval');
  var hudLength = document.getElementById('hud-length');
  var storageNote = document.getElementById('storage-note');

  var btnStart = document.getElementById('btn-start');
  var btnPause = document.getElementById('btn-pause');
  var btnResume = document.getElementById('btn-resume');
  var btnRestart = document.getElementById('btn-restart');
  var btnSound = document.getElementById('btn-sound');

  var modeClassicBtn = document.getElementById('mode-classic');
  var modeChallengeBtn = document.getElementById('mode-challenge');
  var dpadButtons = Array.prototype.slice.call(document.querySelectorAll('.dpad-btn'));

  // Synthesized Retro Neon Audio (100% native Web Audio API, optional & safe)
  var soundEnabled = true;
  var audioCtx = null;

  function playTone(freq, durationSec, type, endFreq) {
    if (!soundEnabled) return;
    try {
      var AudioContextCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextCtor) return;
      if (!audioCtx) {
        audioCtx = new AudioContextCtor();
      }
      if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(function () {});
      }
      var now = audioCtx.currentTime;
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq) {
        osc.frequency.exponentialRampToValueAtTime(endFreq, now + durationSec);
      }
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + durationSec);
    } catch (_err) {
      // Ignore audio errors so gameplay is never affected
    }
  }

  function playEatSfx() {
    playTone(520, 0.11, 'triangle', 880);
  }

  function playTurnSfx() {
    playTone(300, 0.04, 'sine', 380);
  }

  function playFailSfx() {
    playTone(220, 0.28, 'sawtooth', 75);
  }

  function playWinSfx() {
    playTone(523.25, 0.14, 'triangle', 659.25);
    setTimeout(function () {
      playTone(659.25, 0.22, 'triangle', 1046.5);
    }, 120);
  }

  // Game & High Score State
  var highScoreStore = Core.createHighScoreStore();
  var state = Core.createGameState({ mode: 'classic' });
  var tickTimer = null;
  var rafId = null;
  var particles = [];
  var boardPixelSize = 480;

  function clearTickTimer() {
    if (tickTimer !== null) {
      clearTimeout(tickTimer);
      tickTimer = null;
    }
  }

  function scheduleNextTick() {
    clearTickTimer();
    if (state.status !== 'running') {
      return;
    }
    tickTimer = setTimeout(onGameTick, state.intervalMs);
  }

  function spawnParticles(cell, color, count) {
    if (!cell) return;
    var cellSize = boardPixelSize / state.cols;
    var cx = (cell.col - 0.5) * cellSize;
    var cy = (cell.row - 0.5) * cellSize;
    for (var i = 0; i < count; i++) {
      var angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      var speed = 1.2 + Math.random() * 2.6;
      particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1,
        decay: 0.045 + Math.random() * 0.03,
        color: color,
        radius: 2 + Math.random() * 2.2
      });
    }
  }

  function onGameTick() {
    tickTimer = null;
    if (state.status !== 'running') {
      return;
    }

    var previousFood = state.food ? { row: state.food.row, col: state.food.col } : null;
    var result = Core.stepGame(state);

    if (result.ateFood) {
      highScoreStore.recordScore(state.mode, state.score);
      spawnParticles(previousFood, '#ff2a85', 14);
      if (result.event !== 'won') {
        playEatSfx();
      }
    }

    if (result.event === 'gameover') {
      highScoreStore.recordScore(state.mode, state.score);
      spawnParticles(state.snake[0], '#ff3864', 18);
      playFailSfx();
      syncUI();
      renderBoard(performance.now());
      return;
    }

    if (result.event === 'won') {
      highScoreStore.recordScore(state.mode, state.score);
      spawnParticles(state.snake[0], '#00ff87', 24);
      playWinSfx();
      syncUI();
      renderBoard(performance.now());
      return;
    }

    syncUI();
    renderBoard(performance.now());
    scheduleNextTick();
  }

  // Toast & HUD Sync
  function getToastSpec() {
    switch (state.status) {
      case 'idle':
        return { text: t("Select Start to play"), tone: 'info', visible: true };
      case 'running':
        return { text: '', tone: 'info', visible: false };
      case 'paused':
        if (state.pauseReason === 'visibility') {
          return { text: t("Paused when you left the tab. Select Resume to continue."), tone: 'warn', visible: true };
        }
        return { text: t("Paused · Select Resume to continue"), tone: 'warn', visible: true };
      case 'gameover':
        if (state.failReason === 'wall') {
          return { text: t("You hit the wall! Select Restart to try again."), tone: 'danger', visible: true };
        }
        if (state.failReason === 'obstacle') {
          return { text: t("You hit an obstacle! Select Restart to try again."), tone: 'danger', visible: true };
        }
        return { text: t("You hit the snake's body! Select Restart to try again."), tone: 'danger', visible: true };
      case 'won':
        return { text: t("You win! The snake filled every available square."), tone: 'win', visible: true };
      default:
        return { text: '', tone: 'info', visible: false };
    }
  }

  function syncUI() {
    var modeInfo = Core.MODES[state.mode];
    var bestScore = highScoreStore.getHighScore(state.mode);
    if (state.score > bestScore) {
      bestScore = highScoreStore.recordScore(state.mode, state.score).highScore;
    }

    boardFrame.setAttribute('data-mode', state.mode);
    boardFrame.setAttribute('data-status', state.status);

    modeClassicBtn.classList.toggle('is-active', state.mode === 'classic');
    modeChallengeBtn.classList.toggle('is-active', state.mode === 'challenge');

    hudMode.textContent = fromSource(modeInfo.name);
    hudScore.textContent = String(state.score);
    hudHighScore.textContent = String(bestScore);
    hudStatus.textContent = fromSource(Core.formatStatusLabel(state));
    hudStatus.setAttribute('data-status', state.status);

    hudInterval.textContent = state.intervalMs + 'ms';
    hudLength.textContent = state.snake.length + ' / ' + state.usableCells;

    storageNote.hidden = highScoreStore.isStorageAvailable();

    // Button enabled/disabled states
    btnStart.disabled = state.status !== 'idle';
    btnPause.disabled = state.status !== 'running';
    btnResume.disabled = state.status !== 'paused';
    btnRestart.disabled = false;

    var toast = getToastSpec();
    if (toast.visible) {
      statusToast.textContent = toast.text;
      statusToast.setAttribute('data-tone', toast.tone);
      statusToast.hidden = false;
    } else {
      statusToast.hidden = true;
    }

    ensureAnimationLoop();
  }

  // Canvas Sizing & Rendering
  function resizeCanvas() {
    var rect = canvas.getBoundingClientRect();
    var cssSize = Math.max(180, Math.floor(Math.min(rect.width, rect.height || rect.width)));
    var dpr = Math.min(window.devicePixelRatio || 1, 3);
    boardPixelSize = cssSize;

    var targetWidth = Math.round(cssSize * dpr);
    var targetHeight = Math.round(cssSize * dpr);
    if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
      canvas.width = targetWidth;
      canvas.height = targetHeight;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    renderBoard(performance.now());
  }

  function drawRoundedRect(x, y, w, h, r) {
    var radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function lerpChannel(a, b, t) {
    return Math.round(a + (b - a) * t);
  }

  function getSnakeSegmentColor(index, total, isWon) {
    if (isWon) {
      var wt = total > 1 ? index / (total - 1) : 0;
      return (
        'rgb(' +
        lerpChannel(0, 0, wt) +
        ',' +
        lerpChannel(255, 220, wt) +
        ',' +
        lerpChannel(135, 212, wt) +
        ')'
      );
    }
    var t = total > 1 ? index / (total - 1) : 0;
    if (t < 0.5) {
      var t1 = t * 2;
      return (
        'rgb(' +
        lerpChannel(0, 58, t1) +
        ',' +
        lerpChannel(245, 168, t1) +
        ',' +
        lerpChannel(212, 255, t1) +
        ')'
      );
    }
    var t2 = (t - 0.5) * 2;
    return (
      'rgb(' +
      lerpChannel(58, 157, t2) +
      ',' +
      lerpChannel(168, 78, t2) +
      ',' +
      lerpChannel(255, 221, t2) +
      ')'
    );
  }

  function renderBoard(timestamp) {
    var size = boardPixelSize;
    var rows = state.rows;
    var cols = state.cols;
    var cellW = size / cols;
    var cellH = size / rows;
    var pulse = 0.5 + 0.5 * Math.sin((timestamp || 0) * 0.006);

    // 1. Clear background
    ctx.fillStyle = '#070b19';
    ctx.fillRect(0, 0, size, size);

    // 2. Subtle 20x20 Neon Grid
    ctx.lineWidth = 1;
    for (var r = 1; r < rows; r++) {
      var y = r * cellH;
      ctx.strokeStyle = r % 5 === 0 ? 'rgba(0, 245, 212, 0.13)' : 'rgba(116, 162, 232, 0.06)';
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }
    for (var c = 1; c < cols; c++) {
      var x = c * cellW;
      ctx.strokeStyle = c % 5 === 0 ? 'rgba(0, 245, 212, 0.13)' : 'rgba(116, 162, 232, 0.06)';
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, size);
      ctx.stroke();
    }

    // 3. Challenge Mode Obstacles (Rows 6 & 15, Cols 8..13)
    if (state.obstacles && state.obstacles.length > 0) {
      for (var oi = 0; oi < state.obstacles.length; oi++) {
        var obs = state.obstacles[oi];
        var ox = (obs.col - 1) * cellW + 1.5;
        var oy = (obs.row - 1) * cellH + 1.5;
        var ow = cellW - 3;
        var oh = cellH - 3;

        ctx.save();
        drawRoundedRect(ox, oy, ow, oh, 4);
        ctx.fillStyle = 'rgba(255, 42, 133, 0.22)';
        ctx.fill();
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = 'rgba(255, 92, 161, 0.88)';
        ctx.stroke();

        // Diagonal laser stripes inside obstacle cell
        ctx.clip();
        ctx.strokeStyle = 'rgba(255, 190, 11, 0.42)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(ox - 4, oy + oh);
        ctx.lineTo(ox + ow * 0.65, oy - 2);
        ctx.moveTo(ox + ow * 0.35, oy + oh + 2);
        ctx.lineTo(ox + ow + 4, oy);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 4. Food Orb
    if (state.food) {
      var fx = (state.food.col - 0.5) * cellW;
      var fy = (state.food.row - 0.5) * cellH;
      var baseRadius = Math.min(cellW, cellH) * 0.32;
      var haloRadius = baseRadius * (1.28 + pulse * 0.28);

      ctx.save();
      ctx.beginPath();
      ctx.arc(fx, fy, haloRadius, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 42, 133, ' + (0.35 + pulse * 0.35).toFixed(2) + ')';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.shadowColor = '#ff2a85';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(fx, fy, baseRadius, 0, Math.PI * 2);
      ctx.fillStyle = '#ff2a85';
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.arc(fx - baseRadius * 0.25, fy - baseRadius * 0.25, baseRadius * 0.38, 0, Math.PI * 2);
      ctx.fillStyle = '#ffc2dd';
      ctx.fill();
      ctx.restore();
    }

    // 5. Snake Body & Head
    var snakeLen = state.snake.length;
    var isWon = state.status === 'won';

    // Draw connectors between adjacent segments so body flow is unmistakable
    for (var si = snakeLen - 1; si >= 1; si--) {
      var currSeg = state.snake[si];
      var prevSeg = state.snake[si - 1];
      if (
        Math.abs(currSeg.row - prevSeg.row) + Math.abs(currSeg.col - prevSeg.col) === 1
      ) {
        var cx1 = (currSeg.col - 0.5) * cellW;
        var cy1 = (currSeg.row - 0.5) * cellH;
        var cx2 = (prevSeg.col - 0.5) * cellW;
        var cy2 = (prevSeg.row - 0.5) * cellH;
        ctx.strokeStyle = getSnakeSegmentColor(si, snakeLen, isWon);
        ctx.lineWidth = Math.min(cellW, cellH) * 0.58;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx1, cy1);
        ctx.lineTo(cx2, cy2);
        ctx.stroke();
      }
    }

    // Draw individual segments from tail to head
    for (var idx = snakeLen - 1; idx >= 0; idx--) {
      var seg = state.snake[idx];
      var isHead = idx === 0;
      var pad = isHead ? 1.4 : 2.3;
      var sx = (seg.col - 1) * cellW + pad;
      var sy = (seg.row - 1) * cellH + pad;
      var sw = cellW - pad * 2;
      var sh = cellH - pad * 2;

      ctx.save();
      if (isHead) {
        ctx.shadowColor = isWon ? '#00ff87' : '#00f5d4';
        ctx.shadowBlur = 12;
        ctx.fillStyle = isWon ? '#80ffdb' : '#7bfbe8';
      } else {
        ctx.fillStyle = getSnakeSegmentColor(idx, snakeLen, isWon);
      }

      drawRoundedRect(sx, sy, sw, sh, isHead ? 6 : 4.5);
      ctx.fill();

      // Directional Neon Visor Eyes on Head
      if (isHead) {
        ctx.shadowBlur = 0;
        var hcx = (seg.col - 0.5) * cellW;
        var hcy = (seg.row - 0.5) * cellH;
        var eyeOffsetFwd = cellW * 0.18;
        var eyeOffsetSide = cellW * 0.18;
        var eyeR = Math.max(1.6, cellW * 0.085);
        var e1x = hcx;
        var e1y = hcy;
        var e2x = hcx;
        var e2y = hcy;

        if (state.direction === 'RIGHT') {
          e1x = hcx + eyeOffsetFwd;
          e2x = hcx + eyeOffsetFwd;
          e1y = hcy - eyeOffsetSide;
          e2y = hcy + eyeOffsetSide;
        } else if (state.direction === 'LEFT') {
          e1x = hcx - eyeOffsetFwd;
          e2x = hcx - eyeOffsetFwd;
          e1y = hcy - eyeOffsetSide;
          e2y = hcy + eyeOffsetSide;
        } else if (state.direction === 'UP') {
          e1y = hcy - eyeOffsetFwd;
          e2y = hcy - eyeOffsetFwd;
          e1x = hcx - eyeOffsetSide;
          e2x = hcx + eyeOffsetSide;
        } else {
          e1y = hcy + eyeOffsetFwd;
          e2y = hcy + eyeOffsetFwd;
          e1x = hcx - eyeOffsetSide;
          e2x = hcx + eyeOffsetSide;
        }

        ctx.fillStyle = '#04121f';
        ctx.beginPath();
        ctx.arc(e1x, e1y, eyeR, 0, Math.PI * 2);
        ctx.arc(e2x, e2y, eyeR, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 6. Collision Highlight when Game Over
    if (state.status === 'gameover' && state.collisionCell) {
      var cc = state.collisionCell;
      var clampedCol = Math.min(cols, Math.max(1, cc.col));
      var clampedRow = Math.min(rows, Math.max(1, cc.row));
      var ix = (clampedCol - 0.5) * cellW;
      var iy = (clampedRow - 0.5) * cellH;
      var markR = Math.min(cellW, cellH) * 0.34;

      ctx.save();
      ctx.strokeStyle = '#ff3864';
      ctx.shadowColor = '#ff3864';
      ctx.shadowBlur = 10;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(ix - markR, iy - markR);
      ctx.lineTo(ix + markR, iy + markR);
      ctx.moveTo(ix + markR, iy - markR);
      ctx.lineTo(ix - markR, iy + markR);
      ctx.stroke();
      ctx.restore();
    }

    // 7. Particles
    if (particles.length > 0) {
      ctx.save();
      for (var pi = particles.length - 1; pi >= 0; pi--) {
        var p = particles[pi];
        p.x += p.vx;
        p.y += p.vy;
        p.life -= p.decay;
        if (p.life <= 0) {
          particles.splice(pi, 1);
          continue;
        }
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * p.life, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function animationFrameStep(timestamp) {
    rafId = null;
    renderBoard(timestamp);
    if (state.status === 'running' || particles.length > 0) {
      rafId = requestAnimationFrame(animationFrameStep);
    }
  }

  function ensureAnimationLoop() {
    if (rafId === null && (state.status === 'running' || particles.length > 0)) {
      rafId = requestAnimationFrame(animationFrameStep);
    }
  }

  // Direction Input Handling
  function flashDpadButton(dir) {
    for (var i = 0; i < dpadButtons.length; i++) {
      var btn = dpadButtons[i];
      if (btn.getAttribute('data-dir') === dir) {
        btn.classList.add('is-pressed');
        (function (targetBtn) {
          setTimeout(function () {
            targetBtn.classList.remove('is-pressed');
          }, 110);
        })(btn);
      }
    }
  }

  function handleDirectionInput(dir) {
    flashDpadButton(dir);
    var accepted = Core.queueTurn(state, dir);
    if (accepted) {
      playTurnSfx();
    }
    return accepted;
  }

  var KEY_TO_DIRECTION = {
    ArrowUp: 'UP',
    ArrowDown: 'DOWN',
    ArrowLeft: 'LEFT',
    ArrowRight: 'RIGHT',
    w: 'UP',
    W: 'UP',
    s: 'DOWN',
    S: 'DOWN',
    a: 'LEFT',
    A: 'LEFT',
    d: 'RIGHT',
    D: 'RIGHT'
  };

  var CODE_TO_DIRECTION = {
    KeyW: 'UP',
    KeyS: 'DOWN',
    KeyA: 'LEFT',
    KeyD: 'RIGHT'
  };

  window.addEventListener('keydown', function (event) {
    var dir = KEY_TO_DIRECTION[event.key] || CODE_TO_DIRECTION[event.code];
    if (!dir) {
      return;
    }
    if (event.key && event.key.indexOf('Arrow') === 0) {
      event.preventDefault();
    }
    if (event.repeat) {
      return;
    }
    handleDirectionInput(dir);
  });

  dpadButtons.forEach(function (btn) {
    var dir = btn.getAttribute('data-dir');
    btn.addEventListener('pointerdown', function (event) {
      event.preventDefault();
      handleDirectionInput(dir);
    });
    btn.addEventListener('click', function (event) {
      // Keyboard accessibility (Enter / Space triggers click with detail === 0)
      if (event.detail === 0) {
        handleDirectionInput(dir);
      }
    });
  });

  // Control Actions
  function doStart() {
    if (Core.startGame(state)) {
      syncUI();
      renderBoard(performance.now());
      scheduleNextTick();
    }
  }

  function doPause(reason) {
    if (Core.pauseGame(state, reason || 'manual')) {
      clearTickTimer();
      syncUI();
      renderBoard(performance.now());
    }
  }

  function doResume() {
    if (Core.resumeGame(state)) {
      syncUI();
      renderBoard(performance.now());
      scheduleNextTick();
    }
  }

  function doRestart() {
    clearTickTimer();
    particles = [];
    Core.restartGame(state, state.mode);
    syncUI();
    renderBoard(performance.now());
    scheduleNextTick();
  }

  function switchMode(targetMode) {
    var normalized = Core.normalizeMode(targetMode);
    clearTickTimer();
    particles = [];
    Core.resetGameState(state, normalized);
    syncUI();
    renderBoard(performance.now());
  }

  btnStart.addEventListener('click', doStart);
  btnPause.addEventListener('click', function () {
    doPause('manual');
  });
  btnResume.addEventListener('click', doResume);
  btnRestart.addEventListener('click', doRestart);

  modeClassicBtn.addEventListener('click', function () {
    if (state.mode !== 'classic') {
      switchMode('classic');
    }
  });

  modeChallengeBtn.addEventListener('click', function () {
    if (state.mode !== 'challenge') {
      switchMode('challenge');
    }
  });

  function updateSoundLabel() {
    btnSound.textContent = soundEnabled ? t("Sound: On") : t("Sound: Off");
  }

  btnSound.addEventListener('click', function () {
    soundEnabled = !soundEnabled;
    btnSound.setAttribute('aria-pressed', String(soundEnabled));
    updateSoundLabel();
  });

  // Auto-pause when tab becomes hidden; require manual resume when returning
  function handleTabHidden() {
    if (state.status === 'running') {
      doPause('visibility');
    }
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden || document.visibilityState === 'hidden') {
      handleTabHidden();
    }
  });

  window.addEventListener('pagehide', handleTabHidden);

  // Responsive Canvas Observation
  if (typeof ResizeObserver !== 'undefined') {
    var ro = new ResizeObserver(function () {
      resizeCanvas();
    });
    ro.observe(boardFrame);
  }
  window.addEventListener('resize', resizeCanvas);

  // Expose controlled handle for diagnostics
  window.neonSnakeApp = {
    getState: function () {
      return state;
    },
    start: doStart,
    pause: doPause,
    resume: doResume,
    restart: doRestart,
    switchMode: switchMode,
    inputDirection: handleDirectionInput
  };

  // Boot
  updateSoundLabel();
  syncUI();
  resizeCanvas();
  document.addEventListener("game-language-change", () => {
    updateSoundLabel();
    syncUI();
  });
})();
