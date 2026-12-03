(() => {
  'use strict';

  const summary = document.querySelector('#test-summary');
  const results = document.querySelector('#test-results');
  if (!window.NeonSnake) {
    summary.dataset.result = 'failed';
    summary.textContent = '规则脚本加载失败，请确认 rules.js 与本页在同一目录。';
    return;
  }

  const { SIZE, createGame, queueTurn, step, spawnFood, cellIndex } = window.NeonSnake;
  const tests = [];
  const cell = (row, col) => ({ row, col });
  const test = (name, run) => tests.push({ name, run });

  function equal(actual, expected, message) {
    if (JSON.stringify(actual) !== JSON.stringify(expected)) {
      throw new Error(`${message}。预期 ${JSON.stringify(expected)}，实际 ${JSON.stringify(actual)}。`);
    }
  }

  function tailLoop() {
    return {
      ...createGame(),
      snake: [cell(10, 10), cell(10, 9), cell(11, 9), cell(11, 10)],
    };
  }

  function boardCells() {
    const cells = [];
    for (let row = 1; row <= SIZE; row += 1) {
      for (let col = 1; col <= SIZE; col += 1) {
        cells.push(cell(row, row % 2 ? col : SIZE + 1 - col));
      }
    }
    return cells;
  }

  test('经典模式开局的坐标、方向和间隔', () => {
    const game = createGame();
    equal(SIZE, 20, '棋盘边长');
    equal(game.snake, [cell(10, 10), cell(10, 9), cell(10, 8)], '蛇的初始坐标');
    equal(game.direction, 'right', '初始方向');
    equal(game.food, cell(10, 13), '首个食物的坐标');
    equal([game.score, game.interval, game.obstacles.length], [0, 180, 0], '分数、节拍与障碍数');
    equal(step(game).snake[0], cell(10, 11), '第一拍向右');
  });

  test('挑战模式以 130 毫秒开局，并放置指定障碍', () => {
    const game = createGame('challenge');
    const expected = [6, 15].flatMap((row) => Array.from({ length: 6 }, (_, col) => cell(row, col + 8)));
    equal(game.obstacles, expected, '障碍坐标');
    equal(game.interval, 130, '挑战模式初始节拍');
    equal(game.food, cell(10, 13), '挑战模式首个食物');
  });

  test('同一节拍中的第二次有效转向被忽略', () => {
    const game = queueTurn(queueTurn(createGame(), 'up'), 'left');
    const moved = step(game);
    equal(moved.snake[0], cell(9, 10), '第一次转向生效');
    equal(moved.pendingDirection, null, '落步后释放转向名额');
    equal(step(queueTurn(moved, 'left')).snake[0], cell(9, 9), '下一拍可以左转');
  });

  test('同向和反向输入均不占用当拍转向机会', () => {
    let game = queueTurn(createGame(), 'right');
    equal(game.pendingDirection, null, '同向未记录');
    game = queueTurn(game, 'left');
    equal(game.pendingDirection, null, '反向未记录');
    equal(step(queueTurn(game, 'down')).snake[0], cell(11, 10), '垂直方向有效');
  });

  test('允许进入本步腾出的蛇尾格', () => {
    const moved = step(queueTurn(tailLoop(), 'down'));
    equal(moved.result, null, '本步成功');
    equal(moved.snake, [cell(11, 10), cell(10, 10), cell(10, 9), cell(11, 9)], '蛇尾腾空后的坐标');
  });

  test('撞到仍然被占据的倒数第二格即失败', () => {
    const game = tailLoop();
    game.snake.push(cell(11, 11));
    equal(step(queueTurn(game, 'down')).result, 'snake', '身体碰撞');
  });

  test('增长时蛇尾仍有占用，碰撞判定为失败', () => {
    const game = { ...tailLoop(), food: cell(11, 10) };
    equal(step(queueTurn(game, 'down')).result, 'snake', '构造增长状态下的蛇尾碰撞');
  });

  test('越界和撞障碍都会结束游戏', () => {
    const wall = { ...createGame(), snake: [cell(1, 10), cell(1, 9), cell(1, 8)] };
    const obstacle = { ...createGame('challenge'), snake: [cell(7, 8), cell(7, 7), cell(7, 6)] };
    const lost = step(queueTurn(wall, 'up'));
    equal(lost.result, 'wall', '越出第 1 行');
    equal(step(lost).snake, lost.snake, '终局后蛇停止');
    equal(step(queueTurn(obstacle, 'up')).result, 'obstacle', '撞到第 6 行的障碍');
  });

  test('吃到首个食物加 10 分、增长一格并生成新食物', () => {
    const game = createGame();
    const eaten = step(step(step(game)), () => 0);
    equal([eaten.score, eaten.snake.length, eaten.interval], [10, 4, 180], '吃到首个食物后的状态');
    equal(eaten.food, cell(1, 1), '新食物位于第一个空格');
  });

  test('食物随机下标可选中每一个空格，并避开蛇和障碍', () => {
    const game = createGame('challenge');
    const occupied = new Set([...game.snake, ...game.obstacles].map(cellIndex));
    const free = SIZE * SIZE - occupied.size;
    const generated = new Set();
    for (let i = 0; i < free; i += 1) {
      const food = spawnFood(game.snake, game.obstacles, () => (i + 0.5) / free);
      equal(occupied.has(cellIndex(food)), false, '新食物落在空格');
      generated.add(cellIndex(food));
    }
    equal(generated.size, free, '所有空格都可生成食物');
  });

  test('只剩一个空格时必定生成食物，占满后返回空', () => {
    const [lastFree, ...occupied] = boardCells();
    equal(spawnFood(occupied, [], () => 0.999), lastFree, '唯一可生成食物的空格');
    equal(spawnFood([lastFree, ...occupied], []), null, '棋盘上没有空格');
  });

  for (const [mode, name, base] of [['classic', '经典', 180], ['challenge', '挑战', 130]]) {
    test(`${name}模式每三个食物加速 15 毫秒，最低 70 毫秒`, () => {
      let game = createGame(mode);
      const edibleRoute = [
        ...Array.from({ length: 10 }, (_, col) => cell(10, col + 11)),
        cell(11, 20),
        ...Array.from({ length: 16 }, (_, col) => cell(11, 19 - col)),
      ];
      for (const [index, food] of edibleRoute.entries()) {
        if (index === 10) game = queueTurn(game, 'down');
        if (index === 11) game = queueTurn(game, 'left');
        game = step({ ...game, food }, () => 0);
        const eaten = index + 1;
        equal(game.score, eaten * 10, `第 ${eaten} 个食物后的分数`);
        equal(game.interval, Math.max(70, base - Math.floor(eaten / 3) * 15), `第 ${eaten} 个食物后的节拍`);
      }
    });

    test(`${name}模式吃掉最后一格食物后满盘获胜`, () => {
      const game = createGame(mode);
      const blocked = new Set(game.obstacles.map(cellIndex));
      const [food, ...snake] = boardCells().filter((position) => !blocked.has(cellIndex(position))).reverse();
      const beforeWin = { ...game, snake, direction: 'left', food, score: (snake.length - 3) * 10 };
      const won = step(beforeWin);
      equal(won.result, 'full', '结束原因为满盘');
      equal(won.snake.length, SIZE * SIZE - blocked.size, '蛇占满全部可用格');
      equal(won.score, beforeWin.score + 10, '最后一个食物仍然计分');
      equal(won.food, null, '获胜后不再生成食物');
      equal(step(won).result, 'full', '下一拍保持胜利状态');
    });
  }

  let passed = 0;
  for (const { name, run } of tests) {
    const item = document.createElement('li');
    try {
      run();
      passed += 1;
      item.dataset.result = 'passed';
      item.textContent = `通过 · ${name}`;
    } catch (error) {
      item.dataset.result = 'failed';
      item.textContent = `失败 · ${name} · ${error.message}`;
    }
    results.append(item);
  }

  summary.dataset.result = passed === tests.length ? 'passed' : 'failed';
  summary.textContent = `${passed} / ${tests.length} 项测试通过`;
})();
