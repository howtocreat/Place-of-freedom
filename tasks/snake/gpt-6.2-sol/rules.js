(() => {
  'use strict';

  const SIZE = 20;
  const DIRECTIONS = Object.freeze({
    up: Object.freeze({ row: -1, col: 0 }),
    down: Object.freeze({ row: 1, col: 0 }),
    left: Object.freeze({ row: 0, col: -1 }),
    right: Object.freeze({ row: 0, col: 1 }),
  });
  const MODES = Object.freeze({
    classic: Object.freeze({ interval: 180 }),
    challenge: Object.freeze({ interval: 130 }),
  });

  function createGame(mode = 'classic') {
    const obstacles = [];
    if (mode === 'challenge') {
      for (const row of [6, 15]) {
        for (let col = 8; col <= 13; col += 1) {
          obstacles.push({ row, col });
        }
      }
    }

    return {
      mode,
      obstacles,
      snake: [{ row: 10, col: 10 }, { row: 10, col: 9 }, { row: 10, col: 8 }],
      direction: 'right',
      pendingDirection: null,
      food: { row: 10, col: 13 },
      score: 0,
      interval: MODES[mode].interval,
      result: null,
    };
  }

  function queueTurn(game, direction) {
    if (game.result || game.pendingDirection || !Object.hasOwn(DIRECTIONS, direction)) {
      return game;
    }

    if (DIRECTIONS[game.direction].row === DIRECTIONS[direction].row ||
        DIRECTIONS[game.direction].col === DIRECTIONS[direction].col) {
      return game;
    }

    return { ...game, pendingDirection: direction };
  }

  function sameCell(first, second) {
    return first.row === second.row && first.col === second.col;
  }

  function cellIndex({ row, col }) {
    return (row - 1) * SIZE + col - 1;
  }

  function spawnFood(snake, obstacles, random = Math.random) {
    const occupied = new Set([...snake, ...obstacles].map(cellIndex));
    const empty = [];

    for (let row = 1; row <= SIZE; row += 1) {
      for (let col = 1; col <= SIZE; col += 1) {
        const cell = { row, col };
        if (!occupied.has(cellIndex(cell))) {
          empty.push(cell);
        }
      }
    }

    return empty.length ? empty[Math.floor(random() * empty.length)] : null;
  }

  function collision(head, snake, obstacles) {
    if (head.row < 1 || head.row > SIZE || head.col < 1 || head.col > SIZE) {
      return 'wall';
    }
    if (obstacles.some((cell) => sameCell(cell, head))) {
      return 'obstacle';
    }
    if (snake.some((cell) => sameCell(cell, head))) {
      return 'snake';
    }
    return null;
  }

  function step(game, random = Math.random) {
    if (game.result) {
      return game;
    }

    const direction = game.pendingDirection ?? game.direction;
    const delta = DIRECTIONS[direction];
    const head = {
      row: game.snake[0].row + delta.row,
      col: game.snake[0].col + delta.col,
    };
    const eating = game.food !== null && sameCell(head, game.food);
    // On a non-growing move the tail vacates its cell before the new head occupies it.
    const body = eating ? game.snake : game.snake.slice(0, -1);
    const result = collision(head, body, game.obstacles);
    if (result) {
      return { ...game, pendingDirection: null, result };
    }

    const snake = [head, ...body];
    if (!eating) {
      return { ...game, direction, pendingDirection: null, snake };
    }

    const score = game.score + 10;
    const interval = Math.max(70, MODES[game.mode].interval - Math.floor(score / 30) * 15);
    const food = spawnFood(snake, game.obstacles, random);
    return { ...game, direction, pendingDirection: null, snake, score, interval, food,
      result: food === null ? 'full' : null };
  }

  window.NeonSnake = Object.freeze({ SIZE, createGame, queueTurn, step, spawnFood, cellIndex });
})();
