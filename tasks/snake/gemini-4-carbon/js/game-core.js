(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.NeonSnakeCore = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var BOARD_ROWS = 20;
  var BOARD_COLS = 20;
  var SCORE_PER_FOOD = 10;
  var FOODS_PER_SPEEDUP = 3;
  var SPEEDUP_STEP_MS = 15;
  var MIN_INTERVAL_MS = 70;

  var INITIAL_SNAKE = [
    { row: 10, col: 10 },
    { row: 10, col: 9 },
    { row: 10, col: 8 }
  ];

  var INITIAL_DIRECTION = 'RIGHT';
  var INITIAL_FOOD = { row: 10, col: 13 };

  var MODES = {
    classic: {
      id: 'classic',
      name: '经典模式',
      initialIntervalMs: 180
    },
    challenge: {
      id: 'challenge',
      name: '挑战模式',
      initialIntervalMs: 130
    }
  };

  var DIRECTIONS = {
    UP: { code: 'UP', dRow: -1, dCol: 0, axis: 'vertical' },
    DOWN: { code: 'DOWN', dRow: 1, dCol: 0, axis: 'vertical' },
    LEFT: { code: 'LEFT', dRow: 0, dCol: -1, axis: 'horizontal' },
    RIGHT: { code: 'RIGHT', dRow: 0, dCol: 1, axis: 'horizontal' }
  };

  var STORAGE_KEYS = {
    classic: 'neon_snake_highscore_classic_v1',
    challenge: 'neon_snake_highscore_challenge_v1'
  };

  function cellKey(cell) {
    return cell.row + ',' + cell.col;
  }

  function cloneCell(cell) {
    return cell ? { row: cell.row, col: cell.col } : null;
  }

  function cloneCells(cells) {
    return cells.map(cloneCell);
  }

  function normalizeMode(mode) {
    return mode === 'challenge' ? 'challenge' : 'classic';
  }

  function getObstaclesForMode(mode) {
    if (normalizeMode(mode) !== 'challenge') {
      return [];
    }
    var obstacles = [];
    var obstacleRows = [6, 15];
    for (var rIdx = 0; rIdx < obstacleRows.length; rIdx++) {
      var row = obstacleRows[rIdx];
      for (var col = 8; col <= 13; col++) {
        obstacles.push({ row: row, col: col });
      }
    }
    return obstacles;
  }

  function calculateIntervalMs(mode, foodsEaten) {
    var normalized = normalizeMode(mode);
    var base = MODES[normalized].initialIntervalMs;
    var safeEaten = Math.max(0, Math.floor(foodsEaten || 0));
    var reduction = Math.floor(safeEaten / FOODS_PER_SPEEDUP) * SPEEDUP_STEP_MS;
    return Math.max(MIN_INTERVAL_MS, base - reduction);
  }

  function isPerpendicularDirection(currentDirection, targetDirection) {
    var curr = DIRECTIONS[currentDirection];
    var next = DIRECTIONS[targetDirection];
    if (!curr || !next) {
      return false;
    }
    return curr.axis !== next.axis;
  }

  function generateRandomFood(rows, cols, snake, obstacles, rng) {
    var randomFn = typeof rng === 'function' ? rng : Math.random;
    var occupied = new Set();
    var i;

    for (i = 0; i < snake.length; i++) {
      occupied.add(cellKey(snake[i]));
    }
    if (obstacles) {
      for (i = 0; i < obstacles.length; i++) {
        occupied.add(cellKey(obstacles[i]));
      }
    }

    var emptyCells = [];
    for (var row = 1; row <= rows; row++) {
      for (var col = 1; col <= cols; col++) {
        var key = row + ',' + col;
        if (!occupied.has(key)) {
          emptyCells.push({ row: row, col: col });
        }
      }
    }

    if (emptyCells.length === 0) {
      return null;
    }

    var raw = randomFn();
    if (!Number.isFinite(raw) || raw < 0) {
      raw = 0;
    }
    var index = Math.min(emptyCells.length - 1, Math.floor(raw * emptyCells.length));
    return cloneCell(emptyCells[index]);
  }

  function createGameState(options) {
    var opts = options || {};
    var mode = normalizeMode(opts.mode);
    var rows = opts.rows || BOARD_ROWS;
    var cols = opts.cols || BOARD_COLS;
    var obstacles = opts.obstacles ? cloneCells(opts.obstacles) : getObstaclesForMode(mode);
    var snake = opts.snake ? cloneCells(opts.snake) : cloneCells(INITIAL_SNAKE);
    var direction = DIRECTIONS[opts.direction] ? opts.direction : INITIAL_DIRECTION;
    var foodsEaten = typeof opts.foodsEaten === 'number' ? opts.foodsEaten : 0;
    var score = typeof opts.score === 'number' ? opts.score : 0;
    var food = opts.food !== undefined ? cloneCell(opts.food) : cloneCell(INITIAL_FOOD);
    var status = opts.status || 'idle';

    var obstacleSet = new Set();
    for (var i = 0; i < obstacles.length; i++) {
      obstacleSet.add(cellKey(obstacles[i]));
    }

    var usableCells = rows * cols - obstacles.length;

    return {
      mode: mode,
      rows: rows,
      cols: cols,
      obstacles: obstacles,
      obstacleSet: obstacleSet,
      usableCells: usableCells,
      snake: snake,
      direction: direction,
      pendingDirection: null,
      turnAcceptedInBeat: false,
      food: food,
      score: score,
      foodsEaten: foodsEaten,
      intervalMs: calculateIntervalMs(mode, foodsEaten),
      status: status,
      pauseReason: null,
      failReason: null,
      collisionCell: null,
      ticks: 0
    };
  }

  function resetGameState(state, nextMode) {
    var fresh = createGameState({
      mode: nextMode !== undefined ? nextMode : state.mode,
      rows: state.rows,
      cols: state.cols
    });
    Object.assign(state, fresh);
    return state;
  }

  function startGame(state) {
    if (state.status !== 'idle') {
      return false;
    }
    state.status = 'running';
    state.pauseReason = null;
    return true;
  }

  function pauseGame(state, reason) {
    if (state.status !== 'running') {
      return false;
    }
    state.status = 'paused';
    state.pauseReason = reason || 'manual';
    return true;
  }

  function resumeGame(state) {
    if (state.status !== 'paused') {
      return false;
    }
    state.status = 'running';
    state.pauseReason = null;
    return true;
  }

  function restartGame(state, nextMode) {
    resetGameState(state, nextMode);
    state.status = 'running';
    return state;
  }

  function queueTurn(state, targetDirection) {
    if (!state || state.status !== 'running') {
      return false;
    }
    if (state.turnAcceptedInBeat || state.pendingDirection !== null) {
      return false;
    }
    if (!isPerpendicularDirection(state.direction, targetDirection)) {
      return false;
    }
    state.pendingDirection = targetDirection;
    state.turnAcceptedInBeat = true;
    return true;
  }

  function stepGame(state, rng) {
    if (!state || state.status !== 'running') {
      return { moved: false, event: 'ignored' };
    }

    var moveDir = state.pendingDirection || state.direction;
    state.direction = moveDir;
    state.pendingDirection = null;
    state.turnAcceptedInBeat = false;

    var dirSpec = DIRECTIONS[moveDir];
    var head = state.snake[0];
    var nextHead = {
      row: head.row + dirSpec.dRow,
      col: head.col + dirSpec.dCol
    };

    state.ticks += 1;

    // 1. Boundary check (1-based: 1..rows, 1..cols)
    if (
      nextHead.row < 1 ||
      nextHead.row > state.rows ||
      nextHead.col < 1 ||
      nextHead.col > state.cols
    ) {
      state.status = 'gameover';
      state.failReason = 'wall';
      state.collisionCell = nextHead;
      return { moved: false, event: 'gameover', failReason: 'wall', collisionCell: nextHead };
    }

    // 2. Obstacle check
    var nextKey = cellKey(nextHead);
    var hitObstacle = state.obstacleSet
      ? state.obstacleSet.has(nextKey)
      : state.obstacles.some(function (o) {
          return o.row === nextHead.row && o.col === nextHead.col;
        });

    if (hitObstacle) {
      state.status = 'gameover';
      state.failReason = 'obstacle';
      state.collisionCell = nextHead;
      return { moved: false, event: 'gameover', failReason: 'obstacle', collisionCell: nextHead };
    }

    // 3. Determine whether food is eaten on this step
    var ateFood = Boolean(
      state.food && nextHead.row === state.food.row && nextHead.col === state.food.col
    );

    // 4. Self-collision check:
    // If not eating, the current tail cell vacates on this step and IS allowed to be entered.
    var bodyStillOccupied = ateFood ? state.snake : state.snake.slice(0, -1);
    for (var i = 0; i < bodyStillOccupied.length; i++) {
      if (
        bodyStillOccupied[i].row === nextHead.row &&
        bodyStillOccupied[i].col === nextHead.col
      ) {
        state.status = 'gameover';
        state.failReason = 'self';
        state.collisionCell = nextHead;
        return { moved: false, event: 'gameover', failReason: 'self', collisionCell: nextHead };
      }
    }

    // 5. Move snake (grow if eating, shift otherwise)
    if (ateFood) {
      state.snake = [nextHead].concat(state.snake);
      state.foodsEaten += 1;
      state.score += SCORE_PER_FOOD;
      state.intervalMs = calculateIntervalMs(state.mode, state.foodsEaten);
    } else {
      state.snake = [nextHead].concat(state.snake.slice(0, -1));
    }

    // 6. Victory check: occupying all usable cells wins immediately
    if (state.snake.length >= state.usableCells) {
      state.food = null;
      state.status = 'won';
      return { moved: true, ateFood: ateFood, event: 'won' };
    }

    // 7. Spawn subsequent food randomly from empty cells
    if (ateFood) {
      state.food = generateRandomFood(
        state.rows,
        state.cols,
        state.snake,
        state.obstacles,
        rng
      );
      if (!state.food) {
        state.status = 'won';
        return { moved: true, ateFood: true, event: 'won' };
      }
      return { moved: true, ateFood: true, event: 'eat', food: cloneCell(state.food) };
    }

    return { moved: true, ateFood: false, event: 'move' };
  }

  function createHighScoreStore(customStorageGetter) {
    var memoryScores = {
      classic: 0,
      challenge: 0
    };
    var storageAvailable = true;

    function resolveStorage() {
      try {
        if (typeof customStorageGetter === 'function') {
          return customStorageGetter();
        }
        if (typeof window !== 'undefined' && window.localStorage) {
          return window.localStorage;
        }
      } catch (_err) {
        storageAvailable = false;
      }
      return null;
    }

    function readScore(mode) {
      var normalized = normalizeMode(mode);
      var key = STORAGE_KEYS[normalized];
      var persisted = 0;
      try {
        var store = resolveStorage();
        if (store && typeof store.getItem === 'function') {
          var raw = store.getItem(key);
          if (raw !== null && raw !== undefined) {
            var parsed = parseInt(raw, 10);
            if (Number.isFinite(parsed) && parsed >= 0) {
              persisted = parsed;
            }
          }
        } else {
          storageAvailable = false;
        }
      } catch (_err) {
        storageAvailable = false;
      }
      if (persisted > memoryScores[normalized]) {
        memoryScores[normalized] = persisted;
      }
      return memoryScores[normalized];
    }

    function recordScore(mode, score) {
      var normalized = normalizeMode(mode);
      var safeScore = Math.max(0, Math.floor(score || 0));
      var currentBest = readScore(normalized);
      var nextBest = Math.max(currentBest, safeScore);
      memoryScores[normalized] = nextBest;

      var persistedOk = false;
      try {
        var store = resolveStorage();
        if (store && typeof store.setItem === 'function') {
          store.setItem(STORAGE_KEYS[normalized], String(nextBest));
          persistedOk = true;
          storageAvailable = true;
        } else {
          storageAvailable = false;
        }
      } catch (_err) {
        storageAvailable = false;
      }

      return {
        highScore: nextBest,
        updated: nextBest > currentBest,
        persisted: persistedOk
      };
    }

    // Prime initial values safely
    readScore('classic');
    readScore('challenge');

    return {
      getHighScore: readScore,
      recordScore: recordScore,
      isStorageAvailable: function () {
        return storageAvailable;
      }
    };
  }

  function formatStatusLabel(state) {
    if (!state) {
      return '待开始';
    }
    switch (state.status) {
      case 'idle':
        return '待开始';
      case 'running':
        return '进行中';
      case 'paused':
        return state.pauseReason === 'visibility' ? '已暂停（切页）' : '已暂停';
      case 'gameover':
        if (state.failReason === 'wall') return '已失败（越界）';
        if (state.failReason === 'obstacle') return '已失败（撞障碍）';
        if (state.failReason === 'self') return '已失败（撞自身）';
        return '已失败';
      case 'won':
        return '满盘获胜';
      default:
        return '待开始';
    }
  }

  return {
    BOARD_ROWS: BOARD_ROWS,
    BOARD_COLS: BOARD_COLS,
    SCORE_PER_FOOD: SCORE_PER_FOOD,
    FOODS_PER_SPEEDUP: FOODS_PER_SPEEDUP,
    SPEEDUP_STEP_MS: SPEEDUP_STEP_MS,
    MIN_INTERVAL_MS: MIN_INTERVAL_MS,
    INITIAL_SNAKE: INITIAL_SNAKE,
    INITIAL_DIRECTION: INITIAL_DIRECTION,
    INITIAL_FOOD: INITIAL_FOOD,
    MODES: MODES,
    DIRECTIONS: DIRECTIONS,
    STORAGE_KEYS: STORAGE_KEYS,
    cellKey: cellKey,
    normalizeMode: normalizeMode,
    getObstaclesForMode: getObstaclesForMode,
    calculateIntervalMs: calculateIntervalMs,
    isPerpendicularDirection: isPerpendicularDirection,
    generateRandomFood: generateRandomFood,
    createGameState: createGameState,
    resetGameState: resetGameState,
    startGame: startGame,
    pauseGame: pauseGame,
    resumeGame: resumeGame,
    restartGame: restartGame,
    queueTurn: queueTurn,
    stepGame: stepGame,
    createHighScoreStore: createHighScoreStore,
    formatStatusLabel: formatStatusLabel
  };
});
