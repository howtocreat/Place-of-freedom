(() => {
  "use strict";
  const { t, fromSource } = window.GameLanguage;


  const { CELLS, BLACK, WHITE, EMPTY, other, label } = Gomoku.Board;
  const { Game, FREE, RESTRICTED, assess } = Gomoku.Rules;
  const { BoardView, stoneClass, forbiddenLabels } = Gomoku.View;
  const { choose } = Gomoku.Search;
  const audio = Gomoku.Audio;
  const $ = id => document.getElementById(id);
  const checked = name => document.querySelector(`input[name="${name}"]:checked`).value;
  const levelNames = { beginner: "入门", advanced: "进阶", master: "大师" };
  const rules = { [FREE]: "自由规则", [RESTRICTED]: "黑棋禁手" };
  const sideName = side => side === BLACK ? t("Black") : t("White");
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
  let message = null;
  let hoverMessage = null;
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
    $("rule-detail").textContent = setup.rule === FREE ? t("Either side wins with five or more in a row.") :
      t("Black wins with exactly five. Double threes, double fours, and overlines are forbidden for Black.");
    $("stats-level").textContent = fromSource(levelNames[setup.difficulty]);
    for (const [key, value] of Object.entries(records[setup.difficulty])) {
      $("stat-" + key).textContent = value;
    }
    $("storage-note").hidden = storageAvailable;
  }

  function updateDisplay() {
    document.documentElement.dataset.theme = display.theme;
    $("theme").textContent = display.theme === "wood" ? t("Dark stone theme") : t("Wood theme");
    $("theme").setAttribute("aria-pressed", String(display.theme === "stone"));
    $("sound").textContent = display.sound ? t("Sound on") : t("Sound off");
    $("sound").setAttribute("aria-pressed", String(display.sound));
    for (const key of ["numbers", "diagnostics", "forbidden"]) $(key).checked = display[key];
  }

  function reportText() {
    if (!report || !display.diagnostics) return "";
    const score = Math.abs(report.score) >= Gomoku.Candidates.WIN - 100 ? (report.score > 0 ? t("Winning") : t("Losing")) :
      (report.score > 0 ? "+" : "") + Math.round(report.score);
    const method = report.method === "vcf" ? t("Forced win in {0} (VCF)", report.mate) :
      report.method === "search" ? t("Depth {0} · Evaluation {1}", report.depth, score) :
      report.method === "defense" ? t("Block a four") : report.method === "five" ? t("Win in one") : t("Evaluation {0}", score);
    return `${Math.round(report.elapsed)} ms · ${method}`;
  }

  function status() {
    let side = game.turn;
    let title;
    let detail;
    if (replay !== null) {
      const move = game.history[replay - 1];
      title = t("Reviewing");
      side = move?.side || EMPTY;
      detail = move ? t("Move {0} · {1} {2}", replay, sideName(move.side), label(move.point)) : t("Start · Empty board");
    } else if (game.result) {
      side = game.result.winner;
      const human = config.mode === "pve";
      title = side === EMPTY ? t("Draw") : human ?
        side === config.side ? t("You win") : t("AI wins") : sideName(side) + t(" wins");
      detail = game.result.blocked ? t("Black has no legal move") : reportText() ||
        (side === EMPTY ? t("The board is full") : t("Five in a row"));
    } else if (task) {
      title = t("AI is thinking");
      detail = reportText() || fromSource(levelNames[config.difficulty]) + " · " + sideName(side);
    } else {
      title = config.mode === "pvp" ? sideName(side) + t(" to move") : t("Your turn · ") + sideName(side);
      detail = hoverMessage?.() || message?.() || reportText() || t("Click a board intersection to play");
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
      (config.mode === "pve" ? t("Vs. AI") : t("Local two-player")) + " · " + fromSource(rules[config.rule]);
    const last = moves.at(-1);
    $("move-count").textContent = last ? t("{0} moves · {1} {2}", moves.length, sideName(last.side), label(last.point)) :
      t("0 moves · Waiting for first move");
    $("undo").disabled = replay !== null || !undoCount();
    $("review").disabled = !game.history.length;
    $("review").textContent = replay === null ? t("Review") : t("Return to game");
    $("replay-bar").hidden = replay === null;
    if (replay !== null) {
      $("review-step").min = 0;
      $("review-step").max = game.history.length;
      $("review-step").value = replay;
      $("review-count").textContent = t("Move {0} / {1}", replay, game.history.length);
      $("review-prev").disabled = replay === 0;
      $("review-next").disabled = replay === game.history.length;
    }
    status();
    updateControls();
  }

  function observe(point) {
    hoverMessage = null;
    if (point === null || replay !== null || game.result || isAiTurn()) {
      view.preview(null);
    } else {
      const reason = game.board[point] ? "occupied" : forbidden.get(point) ||
        (config.rule === RESTRICTED && game.turn === BLACK ? assess(game.board, point, BLACK, RESTRICTED).reason : null);
      if (forbiddenLabels[reason]) hoverMessage = () => `${label(point)} · ${fromSource(forbiddenLabels[reason])}`;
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
        message = () => t("{0} · {1}. Choose a different intersection.", label(at), fromSource(forbiddenLabels[move.reason]));
        observe(at);
        hoverMessage = null;
        status();
      }
      return false;
    }

    message = null;
    hoverMessage = null;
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
      message = () => t("The AI has no legal move");
    } catch (error) {
      if (task !== controller) return;
      task = null;
      message = () => t("The AI search stopped. You can undo or start a new game.");
      console.error(error);
    }
    render();
  }

  function newGame() {
    audio.unlock(display.sound);
    stopAi();
    config = readSetup();
    game = new Game(config.rule);
    message = hoverMessage = null;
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
    message = hoverMessage = null;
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
  document.addEventListener("game-language-change", () => {
    updateDisplay();
    render();
  });
})();

