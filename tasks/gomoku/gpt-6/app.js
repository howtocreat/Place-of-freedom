(() => {
  "use strict";

  const { CELLS, BLACK, WHITE, EMPTY, other, label } = Gomoku.Board;
  const { Game, FREE, RESTRICTED, assess } = Gomoku.Rules;
  const { BoardView, stoneClass, forbiddenLabels } = Gomoku.View;
  const { choose } = Gomoku.Search;
  const audio = Gomoku.Audio;
  const $ = id => document.getElementById(id);
  const checked = name => document.querySelector(`input[name="${name}"]:checked`).value;
  const levelNames = { beginner: "入门", advanced: "进阶", master: "大师" };
  const rules = { [FREE]: "自由规则", [RESTRICTED]: "黑棋禁手" };
  const sideName = side => side === BLACK ? "黑棋" : "白棋";
  const storageKey = "shiwu-gomoku-v1";
  const defaults = { theme: "wood", sound: true, numbers: false, diagnostics: true, forbidden: true };
  const freshStats = () => ({ win: 0, loss: 0, draw: 0 });
  const records = Object.fromEntries(Object.keys(levelNames).map(level => [level, freshStats()]));
  let storageAvailable = true;
  const display = { ...defaults };

  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || "null");
    if (saved?.display) {
      for (const [key, value] of Object.entries(defaults)) {
        if (key !== "theme" && typeof saved.display[key] === typeof value) display[key] = saved.display[key];
      }
      if (saved.display.theme === "stone") display.theme = "stone";
    }
    for (const [level, stats] of Object.entries(records)) {
      for (const key of Object.keys(stats)) {
        const value = saved?.records?.[level]?.[key];
        if (Number.isSafeInteger(value) && value >= 0) stats[key] = value;
      }
    }
  } catch {
    storageAvailable = false;
  }

  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ display, records }));
      storageAvailable = true;
    } catch {
      storageAvailable = false;
    }
    $("storage-note").hidden = storageAvailable;
  }

  function readSetup() {
    return { mode: checked("mode"), side: Number(checked("side")),
      difficulty: checked("difficulty"), rule: $("rule").value };
  }

  let config = readSetup();
  let game = new Game(config.rule);
  let task = null;
  let replay = null;
  let activeResult = null;
  let report = null;
  let message = "";
  let hoverMessage = "";
  const view = new BoardView({ activate, observe });
  let forbidden = new Map();

  function isAiTurn() {
    return !game.result && config.mode === "pve" && game.turn !== config.side;
  }

  function updateControls() {
    const setup = readSetup();
    const pve = setup.mode === "pve";
    $("pve-options").hidden = !pve;
    $("stats-panel").hidden = !pve;
    $("setup-note").hidden = setup.mode === config.mode && setup.rule === config.rule &&
      (!pve || (setup.side === config.side && setup.difficulty === config.difficulty));
    $("rule-detail").textContent = setup.rule === FREE ? "双方连成五子及以上即胜。" :
      "黑方恰好五子为胜。三三、四四和长连拒绝落子。";
    $("stats-level").textContent = levelNames[setup.difficulty];
    for (const [key, value] of Object.entries(records[setup.difficulty])) {
      $("stat-" + key).textContent = value;
    }
    $("storage-note").hidden = storageAvailable;
  }

  function updateDisplay() {
    document.documentElement.dataset.theme = display.theme;
    $("theme").textContent = display.theme === "wood" ? "深石主题" : "木纹主题";
    $("theme").setAttribute("aria-pressed", String(display.theme === "stone"));
    $("sound").textContent = display.sound ? "声音开启" : "声音静音";
    $("sound").setAttribute("aria-pressed", String(display.sound));
    for (const key of ["numbers", "diagnostics", "forbidden"]) $(key).checked = display[key];
  }

  function reportText() {
    if (!report || !display.diagnostics) return "";
    const score = Math.abs(report.score) >= Gomoku.Candidates.WIN - 100 ? (report.score > 0 ? "杀势" : "败势") :
      (report.score > 0 ? "+" : "") + Math.round(report.score);
    const method = report.method === "vcf" ? `VCF ${report.mate} 手杀` :
      report.method === "search" ? `深度 ${report.depth} · 评估 ${score}` :
      report.method === "defense" ? "应对冲四" : report.method === "five" ? "一步成五" : `评估 ${score}`;
    return `${Math.round(report.elapsed)} ms · ${method}`;
  }

  function status() {
    let side = game.turn;
    let title;
    let detail;
    if (replay !== null) {
      const move = game.history[replay - 1];
      title = "复盘中";
      side = move?.side || EMPTY;
      detail = move ? `第 ${replay} 手 · ${sideName(move.side)} ${label(move.point)}` : "开局 · 空棋盘";
    } else if (game.result) {
      side = game.result.winner;
      const human = config.mode === "pve";
      title = side === EMPTY ? "棋局和局" : human ?
        side === config.side ? "你赢了" : "AI 获胜" : sideName(side) + "获胜";
      detail = game.result.blocked ? "黑方无合法落点" : reportText() ||
        (side === EMPTY ? "棋盘已满" : sideName(side) + "连成五子");
    } else if (task) {
      title = "AI 思考中";
      detail = reportText() || levelNames[config.difficulty] + " · " + sideName(side);
    } else {
      title = config.mode === "pvp" ? sideName(side) + "回合" : "你的回合 · " + sideName(side);
      detail = hoverMessage || message || reportText() || "点击棋盘交叉点落子";
    }
    if ($("current-turn").textContent !== title) $("current-turn").textContent = title;
    $("turn-detail").textContent = detail;
    $("turn-detail").classList.toggle("warning", Boolean(message || hoverMessage));
    $("turn-token").className = "turn-token " + stoneClass(side) + (task ? " thinking" : "");
  }

  function undoCount() {
    const total = game.history.length;
    if (config.mode === "pvp") return Math.min(1, total);
    if (config.side === WHITE && total < 2) return 0;
    if (!total) return 0;
    return game.history.at(-1).side === config.side ? 1 : 2;
  }

  function render() {
    const moves = replay === null ? game.history : game.history.slice(0, replay);
    const canPlay = replay === null && !game.result && !isAiTurn();
    forbidden = new Map();
    if (canPlay && config.rule === RESTRICTED && game.turn === BLACK && display.forbidden) {
      for (let point = 0; point < CELLS; point++) {
        if (game.board[point] !== EMPTY) continue;
        const reason = assess(game.board, point, BLACK, RESTRICTED).reason;
        if (reason) forbidden.set(point, reason);
      }
    }
    view.render({ moves, numbers: display.numbers, forbidden, locked: !canPlay,
      chains: replay === null || replay === game.history.length ? (game.result?.chains || []) : [] });
    $("game-caption").textContent =
      (config.mode === "pve" ? "人机对战" : "本地双人") + " · " + rules[config.rule];
    const last = moves.at(-1);
    $("move-count").textContent = last ? `${moves.length} 手 · ${sideName(last.side)} ${label(last.point)}` :
      "0 手 · 等待落子";
    $("undo").disabled = replay !== null || !undoCount();
    $("review").disabled = !game.history.length;
    $("review").textContent = replay === null ? "复盘" : "返回对局";
    $("replay-bar").hidden = replay === null;
    if (replay !== null) {
      $("review-step").min = 0;
      $("review-step").max = game.history.length;
      $("review-step").value = replay;
      $("review-count").textContent = `第 ${replay} / ${game.history.length} 手`;
      $("review-prev").disabled = replay === 0;
      $("review-next").disabled = replay === game.history.length;
    }
    status();
    updateControls();
  }

  function observe(point) {
    hoverMessage = "";
    if (point === null || replay !== null || game.result || isAiTurn()) {
      view.preview(null);
    } else {
      const reason = game.board[point] ? "occupied" : forbidden.get(point) ||
        (config.rule === RESTRICTED && game.turn === BLACK ? assess(game.board, point, BLACK, RESTRICTED).reason : null);
      if (forbiddenLabels[reason]) hoverMessage = `${label(point)} · ${forbiddenLabels[reason]}`;
      view.preview(point, game.turn, reason);
    }
    status();
  }

  function record(result) {
    if (config.mode !== "pve") return;
    const key = !result.winner ? "draw" : result.winner === config.side ? "win" : "loss";
    records[config.difficulty][key]++;
    activeResult = { key, difficulty: config.difficulty };
    save();
  }

  function play(at) {
    const move = game.playAt(at);
    if (move.reason) {
      if (forbiddenLabels[move.reason]) {
        message = `${label(at)} · ${forbiddenLabels[move.reason]}，请另选落点`;
        observe(at);
        hoverMessage = "";
        status();
      }
      return false;
    }

    message = "";
    hoverMessage = "";
    audio.play("place", display.sound);
    if (move.result) {
      record(move.result);
      const winner = move.result.winner;
      audio.play(!winner ? "draw" : config.mode === "pve" && winner !== config.side ? "loss" : "win",
        display.sound);
    }
    render();
    return true;
  }

  function activate(point) {
    if (replay !== null || game.result || isAiTurn()) return;
    audio.unlock(display.sound);
    if (play(point)) startAi();
  }

  function stopAi() {
    task?.abort();
    task = null;
  }

  async function startAi() {
    if (!isAiTurn() || replay !== null || task) return;
    const controller = new AbortController();
    task = controller;
    report = null;
    status();
    await new Promise(resolve => setTimeout(resolve, 55));
    if (controller.signal.aborted) return;
    try {
      const side = other(config.side);
      const move = await choose(game.board, side, config.rule, config.difficulty, {
        signal: controller.signal,
        progress(result) {
          if (task !== controller) return;
          report = result;
          if (display.diagnostics) status();
        }
      });
      if (task !== controller || !move) return;
      task = null;
      report = move;
      if (move.at !== null && play(move.at)) return;
      message = "AI 无合法落点";
    } catch (error) {
      if (task !== controller) return;
      task = null;
      message = "AI 搜索中断，可悔棋或重新开局";
      console.error(error);
    }
    render();
  }

  function newGame() {
    audio.unlock(display.sound);
    stopAi();
    config = readSetup();
    game = new Game(config.rule);
    message = hoverMessage = "";
    activeResult = report = replay = null;
    render();
    startAi();
  }

  function setReplay(step) {
    replay = Math.max(0, Math.min(game.history.length, step));
    render();
  }

  $("new-game").addEventListener("click", newGame);
  $("undo").addEventListener("click", () => {
    const count = undoCount();
    if (!count || replay !== null) return;
    audio.unlock(display.sound);
    stopAi();
    if (activeResult) {
      const { difficulty, key } = activeResult;
      records[difficulty][key] = Math.max(0, records[difficulty][key] - 1);
      activeResult = null;
      save();
    }
    game.undo(count);
    report = null;
    message = hoverMessage = "";
    audio.play("undo", display.sound);
    render();
    startAi();
  });
  $("review").addEventListener("click", () => {
    if (replay === null) {
      stopAi();
      setReplay(game.history.length);
    } else {
      replay = null;
      render();
      startAi();
    }
    $("review").focus();
  });
  $("review-prev").addEventListener("click", () => setReplay(replay - 1));
  $("review-next").addEventListener("click", () => setReplay(replay + 1));
  $("review-step").addEventListener("input", event => setReplay(Number(event.target.value)));
  $("theme").addEventListener("click", () => {
    display.theme = display.theme === "wood" ? "stone" : "wood";
    updateDisplay();
    view.paint();
    save();
  });
  $("sound").addEventListener("click", () => {
    display.sound = !display.sound;
    audio.unlock(display.sound);
    updateDisplay();
    save();
  });
  for (const key of ["numbers", "diagnostics", "forbidden"]) {
    $(key).addEventListener("change", () => {
      display[key] = $(key).checked;
      save();
      render();
    });
  }
  document.querySelector(".setup-panel").addEventListener("change", () => {
    if (!game.history.length && !task) newGame();
    else updateControls();
  });

  updateDisplay();
  save();
  render();
})();

