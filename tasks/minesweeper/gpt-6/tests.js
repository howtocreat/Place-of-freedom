(() => {
  "use strict";

  const inNode = typeof module === "object" && module.exports;
  const { Game, PRESETS, normalizeCustom, neighbors } = inNode
    ? require("./rules.js")
    : MinesweeperRules;
  const results = [];

  function equal(actual, expected, message) {
    if (actual !== expected) throw new Error(message + "（预期 " + expected + "，实际 " + actual + "）");
  }

  function test(name, run) {
    try {
      run();
      results.push({ name, error: "" });
    } catch (error) {
      results.push({ name, error: error.message });
    }
  }

  function seeded(seed) {
    return () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 0x100000000;
    };
  }

  function chordGame() {
    // Place two mines at indices 0 and 1. Keep safe index 9 covered during the initial flood.
    const game = new Game({ width: 9, height: 9, mines: 2 }, () => 0);
    game.mark(9);
    game.reveal(40);
    equal(game.cells[10].open, true, "快速扫雷的中心应已翻开");
    equal(game.cells[10].count, 2, "快速扫雷的中心应邻接两颗雷");
    return game;
  }

  test("未翻开前不布雷，点击有旗的格子也不启动", () => {
    const game = new Game();
    equal(game.cells.some((cell) => cell.mine), false, "初始盘面应无雷");
    game.mark(40);
    equal(game.reveal(40), "none", "旗子阻止翻开");
    equal(game.phase, "ready", "仍等待开局");
    equal(game.cells.some((cell) => cell.mine), false, "标记不触发布雷");
  });

  for (const [difficulty, config] of Object.entries(PRESETS)) {
    test(difficulty + " · 中心首击九宫格安全，尺寸和雷数准确", () => {
      const game = new Game(config, seeded(58));
      const { width, height, mines } = config;
      const center = Math.floor(height / 2) * width + Math.floor(width / 2);
      game.reveal(center);
      equal(game.cells.length, width * height, "棋盘尺寸");
      equal(game.cells.filter((cell) => cell.mine).length, mines, "布雷总数");
      equal(game.cells[center].count, 0, "首击为零格");
      for (const adjacent of game.cells[center].adjacent) {
        equal(game.cells[adjacent].mine, false, "首击周边无雷");
      }
    });
  }

  test("最密仍能保留九宫格的自定义布局", () => {
    const game = new Game({ width: 9, height: 9, mines: 72 }, seeded(19));
    equal(game.reveal(40), "win", "唯一的九格安全区展开后直接获胜");
    equal(game.cells[40].count, 0, "首击中心无邻雷");
    equal(game.openCount, 9, "翻开的安全格数");
  });

  test("密集自定义盘面仍尽可能保护角落四格", () => {
    const game = new Game({ width: 9, height: 9, mines: 77 }, seeded(19));
    equal(game.reveal(0), "win", "角落有足够空间保留实际安全区");
    equal(game.openCount, 4, "实际安全区包含四格");
  });

  test("最大自定义盘面退化到仅保护首击格", () => {
    const game = new Game({ width: 30, height: 24, mines: 719 }, seeded(19));
    equal(game.reveal(310), "win", "首击翻开唯一安全格");
    equal(game.cells[310].mine, false, "首击安全");
    equal(game.cells[310].count, 8, "唯一安全格的邻雷数");
    equal(game.cells.filter((cell) => cell.mine).length, 719, "布雷总数");
  });

  test("自定义输入限制宽、高、雷数及整数边界", () => {
    const upper = normalizeCustom({ width: "999", height: 99, mines: 1e6 });
    equal(upper.width, 30, "最大宽");
    equal(upper.height, 24, "最大高");
    equal(upper.mines, 719, "最大雷数");
    equal(upper.mines, upper.maxMines, "雷数上限随尺寸变化");
    const lower = normalizeCustom({ width: 1, height: -1, mines: -3 });
    equal(lower.width, 9, "最小宽");
    equal(lower.height, 9, "最小高");
    equal(lower.mines, 1, "最小雷数");
    const fractional = normalizeCustom({ width: 10.9, height: "20.8", mines: "2.9" });
    equal(fractional.width, 10, "宽按整数处理");
    equal(fractional.height, 20, "高按整数处理");
    equal(fractional.mines, 2, "雷数按整数处理");
    equal(normalizeCustom({ width: "", height: Infinity, mines: "?" }).mines, 10, "非法输入采用默认值");
  });

  test("角、边、中心邻接关系，禁止跨行相连", () => {
    equal(neighbors(0, 9, 9).join(), "1,9,10", "左上角邻接");
    equal(neighbors(8, 9, 9).join(), "7,16,17", "右上角邻接");
    equal(neighbors(9, 9, 9).join(), "0,1,10,18,19", "左侧邻接");
    equal(neighbors(40, 9, 9).length, 8, "中心邻接");
  });

  test("独立枚举核对全盘邻雷数字", () => {
    const game = new Game(PRESETS.expert, seeded(414));
    game.reveal(0);
    const mines = game.cells.flatMap((cell, index) => (cell.mine ? [index] : []));
    for (const [index, cell] of game.cells.entries()) {
      if (cell.mine) continue;
      const nearby = mines.filter((mine) => {
        const dx = Math.abs(mine % game.width - index % game.width);
        const dy = Math.abs(Math.floor(mine / game.width) - Math.floor(index / game.width));
        return dx <= 1 && dy <= 1;
      }).length;
      equal(cell.count, nearby, "格 " + index + " 的邻雷数");
    }
  });

  test("最大盘面的零格连锁及数字边界展开", () => {
    const game = new Game({ width: 30, height: 24, mines: 1 }, () => 0);
    game.mark(1);
    equal(game.reveal(400), "expand", "一次展开大量格");
    equal(game.openCount, 718, "只保留雷与被旗保护的安全格");
    equal(game.cells[30].count, 1, "边界数字正确");
    equal(game.cells[30].open, true, "数字边界已翻开");
    equal(game.cells[1].open, false, "旗子阻止连锁翻开");
    equal(game.cells[0].open, false, "不会展开地雷");
  });

  test("未标记、旗子、问号循环并实时计数", () => {
    const game = new Game();
    equal(game.mark(0), "mark", "可以插旗");
    equal(game.cells[0].mark, "flag", "插旗状态");
    equal(game.remainingMines, 9, "剩余雷数减一");
    game.mark(0);
    equal(game.cells[0].mark, "question", "变为问号");
    equal(game.remainingMines, 10, "问号不计作旗");
    game.mark(0);
    equal(game.cells[0].mark, "none", "恢复未标记");
  });

  test("关闭问号清除现有问号，并允许负雷数", () => {
    const game = new Game();
    for (let index = 0; index < 11; index++) game.mark(index, false);
    equal(game.remainingMines, -1, "可多插旗");
    game.mark(0, false);
    equal(game.cells[0].mark, "none", "关闭后跳过问号");
    game.mark(1);
    game.clearQuestions();
    equal(game.cells[1].mark, "none", "原问号清空");
    equal(game.flagCount, 9, "其它旗子保留");
  });

  test("问号可以直接翻开", () => {
    const game = new Game(PRESETS.beginner, seeded(55));
    game.mark(40);
    game.mark(40);
    game.reveal(40);
    equal(game.cells[40].mark, "none", "翻开后移除问号");
    equal(game.cells[40].open, true, "问号格已翻开");
  });

  test("快速扫雷预览排除已开和旗子，旗数不足时不翻开", () => {
    const game = chordGame();
    equal(game.chordTargets(10).join(), "0,1", "预览仅含未标旗的未开格");
    equal(game.chord(10), "none", "旗数不足");
    equal(game.phase, "playing", "盘面继续");
  });

  test("快速扫雷会翻开邻接问号格并判胜", () => {
    const game = chordGame();
    game.mark(0);
    game.mark(1);
    game.mark(9);
    equal(game.chordTargets(10).join(), "9", "问号格包含在预览");
    equal(game.chord(10), "win", "操作翻开最后一个安全格");
    equal(game.cells[9].open, true, "安全格翻开");
    equal(game.cells[9].mark, "none", "问号被清除");
  });

  test("错旗让快速扫雷踩雷，保留错旗以便结算展示", () => {
    const game = chordGame();
    game.mark(0);
    equal(game.chord(10), "loss", "旗数恰好但错位");
    equal(game.exploded, 1, "引爆的是未标记雷");
    equal(game.cells[9].mark, "flag", "错旗保留");
    equal(game.cells[9].mine, false, "错旗位置没有地雷");
    equal(game.mark(9), "none", "失败后不能更改标记");
  });

  test("直接点雷判负并区分触发的雷", () => {
    const game = chordGame();
    equal(game.reveal(0), "loss", "翻开雷格判负");
    equal(game.exploded, 0, "记录引爆位置");
    equal(game.cells[1].mine, true, "其余地雷信息仍在");
    equal(game.reveal(1), "none", "结算后停止翻格");
  });

  test("只需翻开全部非雷格，胜利自动为地雷插旗", () => {
    const game = chordGame();
    game.mark(9, false);
    equal(game.reveal(9), "win", "未手动标雷也能获胜");
    equal(game.openCount, 79, "只翻开所有安全格");
    equal(game.flagCount, 2, "补齐旗子");
    equal(game.remainingMines, 0, "剩余雷数归零");
    equal(game.cells.filter((cell) => cell.mine && cell.mark === "flag").length, 2, "自动标中的地雷");
    equal(game.mark(0), "none", "胜利后不能更改标记");
  });

  const passed = results.filter((result) => !result.error).length;
  const summary = passed + " / " + results.length + " 通过";
  if (inNode) {
    for (const { name, error } of results) console.log(error ? "FAIL " + name + " · " + error : "PASS " + name);
    console.log(summary);
    if (passed !== results.length) process.exitCode = 1;
  } else {
    const headline = document.getElementById("test-summary");
    headline.textContent = summary;
    headline.dataset.passed = passed;
    headline.dataset.total = results.length;
    const list = document.getElementById("test-results");
    for (const { name, error } of results) {
      const row = document.createElement("li");
      row.dataset.result = error ? "fail" : "pass";
      const badge = document.createElement("strong");
      badge.textContent = error ? "失败" : "通过";
      row.append(badge, " · " + name);
      if (error) row.append(" · " + error);
      list.append(row);
    }
  }
})();
