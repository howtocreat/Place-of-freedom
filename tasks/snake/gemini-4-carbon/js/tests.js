(function () {
  'use strict';

  var Core = window.NeonSnakeCore;
  var summaryBanner = document.getElementById('summary-banner');
  var suiteListEl = document.getElementById('suite-list');
  var btnRerun = document.getElementById('btn-rerun');

  function assert(condition, message) {
    if (!condition) {
      throw new Error('断言失败: ' + (message || '未满足预期条件'));
    }
  }

  function assertEqual(actual, expected, message) {
    if (actual !== expected) {
      throw new Error(
        (message ? message + ' — ' : '') +
          '期望值: ' +
          JSON.stringify(expected) +
          '，实际值: ' +
          JSON.stringify(actual)
      );
    }
  }

  function assertCellEqual(actual, expected, message) {
    assert(Boolean(actual && expected), (message || '坐标比较') + ' 存在空坐标');
    if (actual.row !== expected.row || actual.col !== expected.col) {
      throw new Error(
        (message ? message + ' — ' : '') +
          '期望坐标 (' +
          expected.row +
          ',' +
          expected.col +
          ')，实际坐标 (' +
          actual.row +
          ',' +
          actual.col +
          ')'
      );
    }
  }

  // Helper: Build a continuous serpentine snake covering all usable cells EXCEPT (1,1)
  // with head at (1,2) facing LEFT so stepping once enters (1,1) and fills the entire board!
  function buildNearFullSnakeForMode(mode) {
    var obstacles = Core.getObstaclesForMode(mode);
    var obsSet = new Set(obstacles.map(Core.cellKey));
    var ordered = [];

    // Ensure (1,2) is index 0 (head) and (1,1) is excluded (reserved for the final food)
    ordered.push({ row: 1, col: 2 });
    for (var col = 3; col <= 20; col++) {
      ordered.push({ row: 1, col: col });
    }
    for (var row = 2; row <= 20; row++) {
      if (row % 2 === 0) {
        for (var cEven = 20; cEven >= 1; cEven--) {
          var keyEven = row + ',' + cEven;
          if (!obsSet.has(keyEven)) {
            ordered.push({ row: row, col: cEven });
          }
        }
      } else {
        for (var cOdd = 1; cOdd <= 20; cOdd++) {
          var keyOdd = row + ',' + cOdd;
          if (!obsSet.has(keyOdd)) {
            ordered.push({ row: row, col: cOdd });
          }
        }
      }
    }
    return ordered;
  }

  function buildSuites() {
    var suites = [];

    // Suite 1: Initial State, Modes & Obstacles
    suites.push({
      name: '1. 棋盘规格、初始位置与双模式参数',
      cases: [
        {
          title: '20×20 棋盘，开局蛇头在 (10,10)、向左延伸两格至 (10,9),(10,8)，初始向右，首食物在 (10,13)',
          fn: function () {
            var state = Core.createGameState({ mode: 'classic' });
            assertEqual(state.rows, 20, '棋盘行数');
            assertEqual(state.cols, 20, '棋盘列数');
            assertEqual(state.snake.length, 3, '初始蛇长');
            assertCellEqual(state.snake[0], { row: 10, col: 10 }, '初始蛇头');
            assertCellEqual(state.snake[1], { row: 10, col: 9 }, '初始第二节');
            assertCellEqual(state.snake[2], { row: 10, col: 8 }, '初始蛇尾');
            assertEqual(state.direction, 'RIGHT', '初始方向向右');
            assertCellEqual(state.food, { row: 10, col: 13 }, '首个食物坐标');
            assertEqual(state.intervalMs, 180, '经典模式初始间隔 180ms');
            assertEqual(state.obstacles.length, 0, '经典模式无障碍');
            assertEqual(state.usableCells, 400, '经典模式可用格数 400');
          }
        },
        {
          title: '挑战模式初始间隔 130ms，且在第 6 行和第 15 行的第 8 至 13 列设置共 12 个障碍',
          fn: function () {
            var state = Core.createGameState({ mode: 'challenge' });
            assertEqual(state.intervalMs, 130, '挑战模式初始间隔 130ms');
            assertEqual(state.obstacles.length, 12, '挑战模式障碍总数');
            assertEqual(state.usableCells, 388, '挑战模式可用格数 388');

            for (var col = 8; col <= 13; col++) {
              assert(state.obstacleSet.has('6,' + col), '包含障碍 (6,' + col + ')');
              assert(state.obstacleSet.has('15,' + col), '包含障碍 (15,' + col + ')');
            }
            assert(!state.obstacleSet.has('6,7'), '第 7 列无障碍');
            assert(!state.obstacleSet.has('6,14'), '第 14 列无障碍');
          }
        }
      ]
    });

    // Suite 2: Rapid Turns & Perpendicular Turn Constraint
    suites.push({
      name: '2. 快速转向与垂直转向限制（每节拍最多一次有效转向）',
      cases: [
        {
          title: '同节拍快速输入 UP -> LEFT：拒绝第二次反向输入，防止原地 180° 自撞脖子',
          fn: function () {
            var state = Core.createGameState({ mode: 'classic', status: 'running' });
            var firstAccepted = Core.queueTurn(state, 'UP');
            var secondAccepted = Core.queueTurn(state, 'LEFT');

            assertEqual(firstAccepted, true, '第一次垂直转向 UP 应被接受');
            assertEqual(secondAccepted, false, '同节拍第二次输入 LEFT 应被拒绝');

            var res = Core.stepGame(state);
            assertEqual(res.moved, true, '正常移动一步');
            assertEqual(state.status, 'running', '不应自撞失败');
            assertEqual(state.direction, 'UP', '实际移动方向为 UP');
            assertCellEqual(state.snake[0], { row: 9, col: 10 }, '蛇头移动到 (9,10)');
          }
        },
        {
          title: '同节拍快速输入 UP -> DOWN：每节拍最多接受一次有效转向，第二次垂直输入被忽略',
          fn: function () {
            var state = Core.createGameState({ mode: 'classic', status: 'running' });
            assertEqual(Core.queueTurn(state, 'UP'), true, '首次 UP 有效');
            assertEqual(Core.queueTurn(state, 'DOWN'), false, '同节拍再按 DOWN 被忽略');

            Core.stepGame(state);
            assertCellEqual(state.snake[0], { row: 9, col: 10 }, '按首次有效转向 UP 前进');
          }
        },
        {
          title: '非垂直方向（同向或反向）不算有效转向，不占用本节拍的唯一转向名额',
          fn: function () {
            var state = Core.createGameState({ mode: 'classic', status: 'running' });
            assertEqual(Core.queueTurn(state, 'LEFT'), false, '向右时直接按 LEFT 无效');
            assertEqual(Core.queueTurn(state, 'RIGHT'), false, '向右时再按 RIGHT 无效');
            assertEqual(Core.queueTurn(state, 'DOWN'), true, '随后按垂直方向 DOWN 仍可生效');

            Core.stepGame(state);
            assertEqual(state.direction, 'DOWN', '移动方向变为 DOWN');
            assertCellEqual(state.snake[0], { row: 11, col: 10 }, '蛇头移动到 (11,10)');
          }
        },
        {
          title: '推进到下一节拍后转向锁重置，且暂停/未开始状态下拒绝提前改向',
          fn: function () {
            var state = Core.createGameState({ mode: 'classic' });
            assertEqual(Core.queueTurn(state, 'UP'), false, '待开始状态不接受转向');
            Core.startGame(state);
            assertEqual(Core.queueTurn(state, 'UP'), true, '第 1 节拍转向 UP');
            Core.stepGame(state);

            // Next beat unlocked
            assertEqual(Core.queueTurn(state, 'LEFT'), true, '第 2 节拍可继续转向 LEFT');
            Core.pauseGame(state, 'manual');
            assertEqual(Core.queueTurn(state, 'DOWN'), false, '暂停状态拒绝转向');
          }
        }
      ]
    });

    // Suite 3: Tail Collision & Obstacle/Boundary Collisions
    suites.push({
      name: '3. 蛇尾碰撞、自身碰撞、越界与障碍判定',
      cases: [
        {
          title: '允许进入本步腾出的蛇尾格（长度为 4 的环形追尾连续移动不失败）',
          fn: function () {
            var state = Core.createGameState({
              mode: 'classic',
              status: 'running',
              direction: 'RIGHT',
              food: { row: 1, col: 1 },
              snake: [
                { row: 10, col: 10 },
                { row: 10, col: 11 },
                { row: 11, col: 11 },
                { row: 11, col: 10 }
              ]
            });

            // Turn DOWN directly into current tail (11,10)
            assertEqual(Core.queueTurn(state, 'DOWN'), true, '转向下方蛇尾格');
            var step1 = Core.stepGame(state);
            assertEqual(step1.moved, true, '成功进入本步腾出的蛇尾格');
            assertEqual(state.status, 'running', '状态保持进行中');
            assertCellEqual(state.snake[0], { row: 11, col: 10 }, '新蛇头位于原蛇尾 (11,10)');
            assertCellEqual(state.snake[3], { row: 11, col: 11 }, '新蛇尾位于 (11,11)');

            // Continue chasing tail around the 2x2 loop
            assertEqual(Core.queueTurn(state, 'RIGHT'), true);
            Core.stepGame(state);
            assertEqual(state.status, 'running', '第 2 次追尾仍存活');
            assertCellEqual(state.snake[0], { row: 11, col: 11 }, '蛇头到达 (11,11)');
          }
        },
        {
          title: '撞到本步仍被蛇身占据的非蛇尾格即失败',
          fn: function () {
            var state = Core.createGameState({
              mode: 'classic',
              status: 'running',
              direction: 'RIGHT',
              food: { row: 1, col: 1 },
              snake: [
                { row: 10, col: 10 },
                { row: 10, col: 11 },
                { row: 11, col: 11 },
                { row: 11, col: 10 },
                { row: 11, col: 9 }
              ]
            });

            // (11,9) vacates, so (11,10) remains occupied on this step!
            assertEqual(Core.queueTurn(state, 'DOWN'), true);
            var res = Core.stepGame(state);
            assertEqual(res.event, 'gameover', '撞击未腾出的蛇身应失败');
            assertEqual(state.status, 'gameover', '状态为已失败');
            assertEqual(state.failReason, 'self', '失败原因为撞自身');
          }
        },
        {
          title: '越界（行列超出 1..20）与挑战模式撞障碍（第 6/15 行 8..13 列）即失败',
          fn: function () {
            var wallState = Core.createGameState({
              mode: 'classic',
              status: 'running',
              direction: 'UP',
              snake: [
                { row: 1, col: 10 },
                { row: 2, col: 10 },
                { row: 3, col: 10 }
              ]
            });
            var wallRes = Core.stepGame(wallState);
            assertEqual(wallRes.failReason, 'wall', '越上边界失败');
            assertEqual(wallState.status, 'gameover', '越界状态为 gameover');

            var obsState = Core.createGameState({
              mode: 'challenge',
              status: 'running',
              direction: 'DOWN',
              snake: [
                { row: 5, col: 8 },
                { row: 4, col: 8 },
                { row: 3, col: 8 }
              ]
            });
            var obsRes = Core.stepGame(obsState);
            assertEqual(obsRes.failReason, 'obstacle', '撞击 (6,8) 障碍失败');
            assertEqual(obsState.status, 'gameover', '撞障碍状态为 gameover');
          }
        }
      ]
    });

    // Suite 4: Food Generation, Scoring & Speed Curve
    suites.push({
      name: '4. 食物生成、计分增长与移动间隔加速曲线',
      cases: [
        {
          title: '开局向右移动 3 步吃到 (10,13) 首个食物：加 10 分、蛇长变为 4，并生成新食物',
          fn: function () {
            var state = Core.createGameState({ mode: 'classic', status: 'running' });
            Core.stepGame(state); // (10,11)
            Core.stepGame(state); // (10,12)
            var eatRes = Core.stepGame(state); // (10,13)

            assertEqual(eatRes.ateFood, true, '第 3 步吃到首个食物');
            assertEqual(state.score, 10, '分数加 10');
            assertEqual(state.snake.length, 4, '蛇长增长一格为 4');
            assertCellEqual(state.snake[0], { row: 10, col: 13 }, '新蛇头在 (10,13)');
            assertCellEqual(state.snake[3], { row: 10, col: 10 }, '蛇尾保留在 (10,10)');
            assert(state.food !== null, '生成后续食物');
          }
        },
        {
          title: '随机食物生成绝不落在蛇身或挑战模式障碍格内，且仅剩单空格时精确命中该格',
          fn: function () {
            var challengeObstacles = Core.getObstaclesForMode('challenge');
            var obsKeys = new Set(challengeObstacles.map(Core.cellKey));
            var snake = [
              { row: 10, col: 13 },
              { row: 10, col: 12 },
              { row: 10, col: 11 },
              { row: 10, col: 10 }
            ];
            var snakeKeys = new Set(snake.map(Core.cellKey));

            for (var i = 0; i < 200; i++) {
              var f = Core.generateRandomFood(20, 20, snake, challengeObstacles, function () {
                return i / 200;
              });
              assert(f.row >= 1 && f.row <= 20 && f.col >= 1 && f.col <= 20, '食物在 1..20 棋盘内');
              var key = Core.cellKey(f);
              assert(!snakeKeys.has(key), '食物不与蛇身重叠: ' + key);
              assert(!obsKeys.has(key), '食物不与障碍重叠: ' + key);
            }

            // Leave only (1,1) empty
            var almostAll = buildNearFullSnakeForMode('challenge');
            var singleFood = Core.generateRandomFood(20, 20, almostAll, challengeObstacles, Math.random);
            assertCellEqual(singleFood, { row: 1, col: 1 }, '唯一空格 (1,1) 必被选中');
          }
        },
        {
          title: '每吃 3 个食物缩短 15ms，且最低不低于 70ms（经典 180ms 起，挑战 130ms 起）',
          fn: function () {
            assertEqual(Core.calculateIntervalMs('classic', 0), 180, '经典 0 食物 -> 180ms');
            assertEqual(Core.calculateIntervalMs('classic', 2), 180, '经典 2 食物 -> 180ms');
            assertEqual(Core.calculateIntervalMs('classic', 3), 165, '经典 3 食物 -> 165ms');
            assertEqual(Core.calculateIntervalMs('classic', 6), 150, '经典 6 食物 -> 150ms');
            assertEqual(Core.calculateIntervalMs('classic', 21), 75, '经典 21 食物 -> 75ms');
            assertEqual(Core.calculateIntervalMs('classic', 24), 70, '经典 24 食物 -> 70ms 下限');
            assertEqual(Core.calculateIntervalMs('classic', 40), 70, '经典超量食物仍锁死 70ms');

            assertEqual(Core.calculateIntervalMs('challenge', 0), 130, '挑战 0 食物 -> 130ms');
            assertEqual(Core.calculateIntervalMs('challenge', 3), 115, '挑战 3 食物 -> 115ms');
            assertEqual(Core.calculateIntervalMs('challenge', 9), 85, '挑战 9 食物 -> 85ms');
            assertEqual(Core.calculateIntervalMs('challenge', 12), 70, '挑战 12 食物 -> 70ms 下限');
            assertEqual(Core.calculateIntervalMs('challenge', 20), 70, '挑战超量食物仍锁死 70ms');
          }
        }
      ]
    });

    // Suite 5: Full-Board Victory
    suites.push({
      name: '5. 满盘胜利判定（经典 400 格 / 挑战 388 可用格）',
      cases: [
        {
          title: '经典模式：399 格蛇身吃下最后一个食物 (1,1) 占满 400 格即获胜',
          fn: function () {
            var snake399 = buildNearFullSnakeForMode('classic');
            assertEqual(snake399.length, 399, '构造 399 格蛇身');

            var state = Core.createGameState({
              mode: 'classic',
              status: 'running',
              direction: 'LEFT',
              snake: snake399,
              food: { row: 1, col: 1 },
              score: 3960,
              foodsEaten: 396
            });

            var res = Core.stepGame(state);
            assertEqual(res.event, 'won', '触发获胜事件');
            assertEqual(state.status, 'won', '状态变为 won');
            assertEqual(state.snake.length, 400, '蛇长占满全部 400 格');
            assertEqual(state.food, null, '满盘后不再生成新食物');
            assertEqual(state.score, 3970, '最后一口同样加 10 分');
          }
        },
        {
          title: '挑战模式：387 格蛇身吃下最后一个可用格食物 (1,1) 占满 388 可用格即获胜',
          fn: function () {
            var snake387 = buildNearFullSnakeForMode('challenge');
            assertEqual(snake387.length, 387, '构造排除 12 障碍后的 387 格蛇身');

            var state = Core.createGameState({
              mode: 'challenge',
              status: 'running',
              direction: 'LEFT',
              snake: snake387,
              food: { row: 1, col: 1 },
              score: 3840,
              foodsEaten: 384
            });

            var res = Core.stepGame(state);
            assertEqual(res.event, 'won', '挑战模式触发获胜事件');
            assertEqual(state.status, 'won', '挑战模式状态变为 won');
            assertEqual(state.snake.length, 388, '蛇长占满全部 388 可用格');
            assertEqual(state.food, null, '满盘后食物置空');
            assertEqual(state.score, 3850, '计分正确累加');
          }
        }
      ]
    });

    // Suite 6: High Score Isolation & Broken Storage Fallback
    suites.push({
      name: '6. 双模式最高分独立保存与存储不可用容错',
      cases: [
        {
          title: '经典模式与挑战模式分别保存最高分，互不干扰',
          fn: function () {
            var backing = {};
            var mockStorage = {
              getItem: function (k) {
                return Object.prototype.hasOwnProperty.call(backing, k) ? backing[k] : null;
              },
              setItem: function (k, v) {
                backing[k] = String(v);
              }
            };
            var store = Core.createHighScoreStore(function () {
              return mockStorage;
            });

            store.recordScore('classic', 120);
            store.recordScore('challenge', 80);
            store.recordScore('classic', 90); // lower than 120, shouldn't overwrite

            assertEqual(store.getHighScore('classic'), 120, '经典模式最高分保持 120');
            assertEqual(store.getHighScore('challenge'), 80, '挑战模式最高分独立为 80');
            assertEqual(store.isStorageAvailable(), true, '模拟存储可用');
          }
        },
        {
          title: '当 localStorage 抛出异常不可用时，不报错且会话内仍正常记录双模式最高分',
          fn: function () {
            var brokenStore = Core.createHighScoreStore(function () {
              throw new Error('SecurityError: Storage is disabled');
            });

            assertEqual(brokenStore.isStorageAvailable(), false, '检测到存储不可用');
            var resClassic = brokenStore.recordScore('classic', 50);
            var resChallenge = brokenStore.recordScore('challenge', 110);

            assertEqual(resClassic.persisted, false, '持久化标记为 false');
            assertEqual(brokenStore.getHighScore('classic'), 50, '内存回退正常读取经典最高分');
            assertEqual(brokenStore.getHighScore('challenge'), 110, '内存回退正常读取挑战最高分');
          }
        }
      ]
    });

    return suites;
  }

  function runAllSuites() {
    var startTime = performance.now();
    var suites = buildSuites();
    var totalCases = 0;
    var passedCases = 0;
    var failedCases = 0;

    suiteListEl.innerHTML = '';

    suites.forEach(function (suite) {
      var card = document.createElement('section');
      card.className = 'suite-card';

      var h2 = document.createElement('h2');
      h2.className = 'suite-title';
      h2.textContent = suite.name;
      card.appendChild(h2);

      suite.cases.forEach(function (testCase) {
        totalCases += 1;
        var row = document.createElement('div');
        row.className = 'case-row';

        var head = document.createElement('div');
        head.className = 'case-head';

        var titleSpan = document.createElement('span');
        titleSpan.textContent = testCase.title;

        var badge = document.createElement('span');

        try {
          testCase.fn();
          passedCases += 1;
          badge.className = 'badge pass';
          badge.textContent = 'PASS';
          head.appendChild(titleSpan);
          head.appendChild(badge);
          row.appendChild(head);
        } catch (err) {
          failedCases += 1;
          badge.className = 'badge fail';
          badge.textContent = 'FAIL';
          head.appendChild(titleSpan);
          head.appendChild(badge);
          row.appendChild(head);

          var errPre = document.createElement('div');
          errPre.className = 'error-detail';
          errPre.textContent = err && err.message ? err.message : String(err);
          row.appendChild(errPre);
        }

        card.appendChild(row);
      });

      suiteListEl.appendChild(card);
    });

    var elapsed = (performance.now() - startTime).toFixed(2);
    var allPass = failedCases === 0;
    summaryBanner.setAttribute('data-pass', String(allPass));
    summaryBanner.textContent = allPass
      ? '全部通过：' + passedCases + ' / ' + totalCases + ' 项测试通过（耗时 ' + elapsed + ' ms）'
      : '存在失败：通过 ' + passedCases + ' 项，失败 ' + failedCases + ' 项（共 ' + totalCases + ' 项）';

    window.__NEON_SNAKE_TEST_RESULTS__ = {
      allPass: allPass,
      total: totalCases,
      passed: passedCases,
      failed: failedCases,
      elapsedMs: Number(elapsed)
    };
  }

  btnRerun.addEventListener('click', runAllSuites);
  runAllSuites();
})();
