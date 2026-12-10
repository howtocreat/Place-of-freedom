(() => {
  'use strict';
  const { t, fromSource } = window.GameLanguage;


  const { SIZE, createGame, queueTurn, step, cellIndex } = window.NeonSnake;
  const KEYS = new Map([
    ['arrowup', 'up'], ['w', 'up'], ['arrowdown', 'down'], ['s', 'down'],
    ['arrowleft', 'left'], ['a', 'left'], ['arrowright', 'right'], ['d', 'right'],
  ]);
  const STATUS = {
    ready: '待开始', running: '进行中', paused: '已暂停', lost: '游戏失败', won: '满盘胜利',
  };
  const RESULT_MESSAGES = {
    wall: '撞到边界了。', obstacle: '撞到障碍了。', snake: '撞到蛇身了。', full: '蛇占满了所有可用格。',
  };

  const board = document.querySelector('#board');
  const scoreDisplay = document.querySelector('#score');
  const bestDisplay = document.querySelector('#best-score');
  const statusDisplay = document.querySelector('#status');
  const messageDisplay = document.querySelector('#message');
  const obstacleLegend = document.querySelector('#obstacle-legend');
  const startButton = document.querySelector('#start');
  const pauseButton = document.querySelector('#pause');
  const resumeButton = document.querySelector('#resume');
  const restartButton = document.querySelector('#restart');
  const modeButtons = document.querySelectorAll('[data-mode]');

  function scoreKey(mode) {
    return `neon-snake.v1.best.${mode}`;
  }

  function loadBest(mode) {
    try {
      const score = Number(window.localStorage.getItem(scoreKey(mode)));
      return Number.isSafeInteger(score) && score > 0 ? score : 0;
    } catch {
      return 0;
    }
  }

  const bestScores = { classic: loadBest('classic'), challenge: loadBest('challenge') };

  function recordBest() {
    if (game.score <= bestScores[game.mode]) {
      return;
    }

    const score = Math.max(game.score, loadBest(game.mode));
    bestScores[game.mode] = score;
    try {
      window.localStorage.setItem(scoreKey(game.mode), String(score));
    } catch {
      // Keep the record in memory for this page even if browser storage is unavailable.
    }
  }

  const fragment = document.createDocumentFragment();
  const cells = Array.from({ length: SIZE * SIZE }, () => {
    const cell = document.createElement('span');
    cell.className = 'cell';
    fragment.append(cell);
    return cell;
  });
  board.append(fragment);

  const topCoordinates = document.querySelector('.coordinates-top');
  const leftCoordinates = document.querySelector('.coordinates-left');
  for (const number of [1, 5, 10, 15, 20]) {
    const label = document.createElement('span');
    label.textContent = number;
    label.style.setProperty('--index', number);
    topCoordinates.append(label);
    leftCoordinates.append(label.cloneNode(true));
  }

  let game = createGame();
  let phase = 'ready';
  let autoPaused = false;
  let timer = null;
  let previousTiles = new Map();

  function drawBoard() {
    const tiles = new Map();
    for (const cell of game.obstacles) {
      tiles.set(cellIndex(cell), 'obstacle');
    }
    for (const [index, cell] of game.snake.entries()) {
      tiles.set(cellIndex(cell), index === 0 ? 'head' : 'snake');
    }
    if (game.food) {
      tiles.set(cellIndex(game.food), 'food');
    }

    for (const index of previousTiles.keys()) {
      if (!tiles.has(index)) {
        delete cells[index].dataset.tile;
      }
    }
    for (const [index, tile] of tiles) {
      if (previousTiles.get(index) !== tile) {
        cells[index].dataset.tile = tile;
      }
    }

    previousTiles = tiles;
    board.dataset.direction = game.direction;
    const head = game.snake[0];
    const food = game.food ? t(" Food is at row {0}, column {1}.", game.food.row, game.food.col) : '';
    board.setAttribute('aria-label', t("20 × 20 board. Head at row {0}, column {1}.{2}", head.row, head.col, food));
  }

  function render() {
    drawBoard();
    scoreDisplay.textContent = game.score;
    bestDisplay.textContent = bestScores[game.mode];
    const label = fromSource(STATUS[phase]);
    if (statusDisplay.textContent !== label) statusDisplay.textContent = label;
    statusDisplay.dataset.phase = phase;
    const message = phase === 'lost' || phase === 'won' ? fromSource(RESULT_MESSAGES[game.result]) :
      phase === 'running' ? t("Earn 10 points per food and speed up after every three.") :
      phase === 'paused' ? (autoPaused ? t("Paused when you left the tab. Select Resume to continue.") : t("Select Resume to continue.")) :
      t("The snake moves right when the game starts.");
    if (messageDisplay.textContent !== message) messageDisplay.textContent = message;
    obstacleLegend.hidden = game.mode !== 'challenge';
    startButton.disabled = phase !== 'ready';
    pauseButton.disabled = phase !== 'running';
    resumeButton.disabled = phase !== 'paused';
    for (const button of modeButtons) {
      button.setAttribute('aria-pressed', String(button.dataset.mode === game.mode));
    }
  }

  function clearTimer() {
    window.clearTimeout(timer);
    timer = null;
  }

  function scheduleMove() {
    timer = window.setTimeout(move, game.interval);
  }

  function move() {
    timer = null;
    if (phase !== 'running') {
      return;
    }
    if (document.hidden) {
      pause(true);
      return;
    }

    game = step(game);
    recordBest();
    if (game.result) {
      phase = game.result === 'full' ? 'won' : 'lost';
    } else {
      scheduleMove();
    }
    render();
  }

  function play() {
    if (document.hidden || (phase !== 'ready' && phase !== 'paused')) {
      return;
    }

    phase = 'running';
    scheduleMove();
    render();
  }

  function pause(automatic) {
    if (phase !== 'running') {
      return;
    }

    clearTimer();
    phase = 'paused';
    autoPaused = automatic;
    render();
  }

  function reset(mode) {
    clearTimer();
    game = createGame(mode);
    bestScores[mode] = Math.max(bestScores[mode], loadBest(mode));
    phase = 'ready';
    render();
  }

  function turn(direction) {
    if (phase === 'running' && !document.hidden) {
      game = queueTurn(game, direction);
    }
  }

  startButton.addEventListener('click', play);
  pauseButton.addEventListener('click', () => pause(false));
  resumeButton.addEventListener('click', play);
  restartButton.addEventListener('click', () => {
    reset(game.mode);
    play();
  });

  for (const button of modeButtons) {
    button.addEventListener('click', () => {
      if (button.dataset.mode !== game.mode) {
        reset(button.dataset.mode);
      }
    });
  }

  for (const button of document.querySelectorAll('[data-turn]')) {
    button.addEventListener('click', () => turn(button.dataset.turn));
  }

  document.addEventListener('keydown', (event) => {
    const direction = KEYS.get(event.key.toLowerCase());
    if (phase !== 'running' || !direction || event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }
    event.preventDefault();
    if (!event.repeat) {
      turn(direction);
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      pause(true);
    }
  });

  render();
  document.addEventListener("game-language-change", () => {
    render();
  });
})();
