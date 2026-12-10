(function () {
  "use strict";
  const { t, fromSource } = window.GameLanguage;


  const rules = globalThis.SudokuRules;
  const generator = globalThis.SudokuGenerator;
  const logic = globalThis.SudokuLogic;
  const positionTools = globalThis.SudokuPosition;
  const historyTools = globalThis.SudokuHistory;
  const { CELL_COUNT, DIGITS, PEERS, rowOf, columnOf, bit } = rules;
  const { DIFFICULTIES } = generator;
  const levels = Object.keys(DIFFICULTIES);
  const storageKey = "place-of-freedom.sudoku.gpt-6.v1";
  const get = (id) => document.getElementById(id);
  const board = get("board");
  const keypad = get("keypad");
  const dialog = get("replace-dialog");
  const radios = [...document.querySelectorAll("input[name=difficulty]")];
  const cells = [];
  const keys = [];
  const statRows = new Map();
  const preferences = { dark: false, sound: true, mistakes: true, autoNotes: true };
  const records = Object.fromEntries(levels.map((level) => [level, { completed: 0, best: null }]));
  let storageAvailable = true;
  let game = null;
  let generating = false;
  let startedAt = null;
  let chosen = "easy";
  let hinted = -1;
  let audioContext;

  function makeBoard() {
    for (let row = 0; row < 9; row++) {
      const line = document.createElement("div");
      line.className = "board-row";
      line.setAttribute("role", "row");
      for (let column = 0; column < 9; column++) {
        const index = row * 9 + column;
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.cell = index;
        button.className = "cell";
        button.setAttribute("role", "gridcell");
        button.tabIndex = -1;
        const value = document.createElement("span");
        const notes = document.createElement("span");
        notes.className = "notes";
        notes.setAttribute("aria-hidden", "true");
        const digits = DIGITS.map(() => document.createElement("span"));
        notes.append(...digits);
        button.append(value, notes);
        line.append(button);
        cells.push({ button, value, notes, digits });
      }
      board.append(line);
    }
    for (const digit of DIGITS) {
      const button = document.createElement("button");
      const value = document.createElement("span");
      const count = document.createElement("small");
      button.type = "button";
      button.className = "key";
      button.dataset.digit = digit;
      value.textContent = digit;
      button.append(value, count);
      keypad.append(button);
      keys.push({ button, count });
    }
    for (const level of levels) {
      const row = get("record-rows").insertRow();
      const label = document.createElement("th");
      label.scope = "row";
      label.textContent = fromSource(DIFFICULTIES[level].label);
      row.append(label);
      statRows.set(level, { count: row.insertCell(), time: row.insertCell() });
    }
  }

  function hasMasks(notes) {
    return Array.isArray(notes) && notes.length === CELL_COUNT &&
      Array.from(notes).every((mask) => Number.isInteger(mask) && mask >= 0 && mask <= rules.FULL_MASK);
  }

  const validCell = (index) => Number.isInteger(index) && index >= 0 && index < CELL_COUNT;
  const validDigit = (digit) => Number.isInteger(digit) && digit >= 0 && digit <= 9;
  const validMask = (mask) => Number.isInteger(mask) && mask >= 0 && mask <= rules.FULL_MASK;

  function readMoves(moves, puzzle) {
    if (!Array.isArray(moves)) return [];
    return moves.every((move) => move && validCell(move.index) && Array.isArray(move.changes) &&
      move.changes.length && move.changes.every((change) => {
        if (!Array.isArray(change) || change.length !== 5) return false;
        const [cell, before, beforeNotes, after, afterNotes] = change;
        return validCell(cell) && !puzzle[cell] && validDigit(before) && validDigit(after) &&
          validMask(beforeNotes) && validMask(afterNotes);
      })) ? moves : [];
  }

  function hydrate(saved) {
    if (!saved || !Object.hasOwn(DIFFICULTIES, saved.difficulty) ||
        !rules.isBoard(saved.puzzle) || !rules.isComplete(saved.solution) ||
        !rules.isBoard(saved.position?.board) || !hasMasks(saved.position.notes)) return null;
    if (!saved.puzzle.every((digit, index) =>
      !digit || (digit === saved.solution[index] && digit === saved.position.board[index]))) return null;

    return {
      puzzle: saved.puzzle, solution: saved.solution, difficulty: saved.difficulty,
      clues: saved.puzzle.filter(Boolean).length,
      position: saved.position,
      history: {
        undo: readMoves(saved.history?.undo, saved.puzzle),
        redo: readMoves(saved.history?.redo, saved.puzzle)
      },
      selected: validCell(saved.selected) ? saved.selected : 0,
      pencil: saved.pencil === true,
      paused: saved.paused === true,
      elapsed: Number.isFinite(saved.elapsed) ? Math.max(0, saved.elapsed) : 0,
      errors: Number.isInteger(saved.errors) ? Math.max(0, saved.errors) : 0,
      recorded: saved.recorded === true,
      finished: rules.isComplete(saved.position.board)
    };
  }

  function restore() {
    let raw;
    try {
      raw = localStorage.getItem(storageKey);
    } catch {
      storageAvailable = false;
      return;
    }
    if (!raw) return;
    try {
      const saved = JSON.parse(raw);
      if (saved?.version !== 1) return;
      for (const key of Object.keys(preferences)) {
        if (typeof saved.preferences?.[key] === "boolean") preferences[key] = saved.preferences[key];
      }
      for (const level of levels) {
        const record = saved.records?.[level];
        if (Number.isInteger(record?.completed) && record.completed >= 0 &&
            (record.best === null || (Number.isFinite(record.best) && record.best >= 0))) {
          records[level] = record;
        }
      }
      game = hydrate(saved.game);
    } catch {
      // A malformed save can be replaced by a fresh game.
    }
  }

  function storageStatus() {
    get("storage-note").textContent = storageAvailable ?
      t("Progress is saved automatically.") : t("Storage is unavailable. Progress and records last until you close this page.");
  }

  function save() {
    if (!storageAvailable) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify({
        version: 1, preferences, records, game: game && { ...game, elapsed: elapsed() }
      }));
    } catch {
      storageAvailable = false;
      storageStatus();
    }
  }

  function elapsed() {
    return (game?.elapsed ?? 0) + (startedAt === null ? 0 : performance.now() - startedAt);
  }

  function stopClock() {
    if (game) game.elapsed = elapsed();
    startedAt = null;
  }

  function startClock() {
    if (game && !game.paused && !game.finished && !generating && startedAt === null) startedAt = performance.now();
  }

  function formatTime(milliseconds) {
    const total = Math.floor(milliseconds / 1000);
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor(total / 60) % 60;
    const seconds = total % 60;
    const pad = (value) => String(value).padStart(2, "0");
    return [hours ? pad(hours) : null, pad(minutes), pad(seconds)].filter(Boolean).join(":");
  }

  function updateClock() {
    const timer = get("timer");
    const value = formatTime(elapsed());
    if (timer.textContent !== value) timer.textContent = value;
  }

  let feedbackText = () => "";
  function message(format, tone = "") {
    feedbackText = typeof format === "function" ? format : () => format;
    const text = feedbackText();
    const node = get("message");
    if (node.textContent !== text) node.textContent = text;
    node.dataset.tone = tone;
  }

  function playSound(completed) {
    if (!preferences.sound || !window.AudioContext) return;
    try {
      audioContext ??= new AudioContext();
      if (audioContext.state === "suspended") audioContext.resume().catch(() => {});
      if (audioContext.state === "closed") return;
      const now = audioContext.currentTime + 0.008;
      const tones = completed ? [392, 494, 587, 784] : [440, 600];
      tones.forEach((frequency, index) => {
        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();
        const start = now + index * (completed ? 0.08 : 0.012);
        const length = completed ? 0.25 : 0.075;
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(0.045 / (index + 1), start + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, start + length);
        oscillator.connect(gain).connect(audioContext.destination);
        oscillator.start(start);
        oscillator.stop(start + length);
        oscillator.onended = () => {
          oscillator.disconnect();
          gain.disconnect();
        };
      });
    } catch {
      // Audio playback may be disabled by the browser.
    }
  }

  function renderPreferences() {
    document.documentElement.dataset.theme = preferences.dark ? "dark" : "light";
    get("theme").setAttribute("aria-pressed", preferences.dark);
    get("theme").innerHTML = preferences.dark ? t("<span aria-hidden=\"true\">☀</span> Light mode") : t("<span aria-hidden=\"true\">☾</span> Dark mode");
    get("sound").setAttribute("aria-pressed", preferences.sound);
    get("sound").innerHTML = preferences.sound ? t("<span aria-hidden=\"true\">♪</span> Sound on") : t("<span aria-hidden=\"true\">♪</span> Muted");
    get("mistakes").checked = preferences.mistakes;
    get("auto-notes").checked = preferences.autoNotes;
    storageStatus();
  }

  function renderRecords() {
    let total = 0;
    for (const [level, row] of statRows) {
      const { completed, best } = records[level];
      total += completed;
      row.count.previousElementSibling.textContent = fromSource(DIFFICULTIES[level].label);
      row.count.textContent = completed;
      row.time.textContent = best === null ? "—" : formatTime(best);
    }
    get("record-total").textContent = total + t(" games");
  }

  function renderBoard() {
    const { position, solution, puzzle, selected } = game;
    const conflicts = rules.conflicts(position.board);
    const selectedDigit = position.board[selected];
    const related = new Set(PEERS[selected]);
    const placed = Array(10).fill(0);
    for (let index = 0; index < CELL_COUNT; index++) {
      const { button, value, notes, digits } = cells[index];
      const digit = position.board[index];
      const mask = position.notes[index];
      const given = puzzle[index] !== 0;
      const conflict = conflicts.has(index);
      const mistake = preferences.mistakes && digit !== 0 && digit !== solution[index];
      if (digit && !conflict) placed[digit]++;
      button.classList.toggle("given", given);
      button.classList.toggle("selected", index === selected);
      button.classList.toggle("related", related.has(index));
      button.classList.toggle("match", selectedDigit !== 0 && digit === selectedDigit);
      button.classList.toggle("conflict", conflict);
      button.classList.toggle("mistake", mistake);
      button.classList.toggle("hinted", index === hinted);
      button.setAttribute("aria-selected", index === selected);
      button.setAttribute("aria-readonly", given);
      button.setAttribute("aria-invalid", conflict || mistake);
      button.tabIndex = index === selected ? 0 : -1;
      const noteDigits = mask ? DIGITS.filter((item) => mask & bit(item)) : [];
      const content = digit ? (given ? t("Given ") : "") + digit :
        noteDigits.length ? t("Notes: ") + noteDigits.join("、") : t("Empty");
      button.setAttribute("aria-label", t("Row {0}, column {1}: {2}", rowOf(index) + 1, columnOf(index) + 1, content));
      value.textContent = digit || "";
      notes.hidden = !mask || Boolean(digit);
      if (!notes.hidden) {
        digits.forEach((node, i) => { node.textContent = mask & bit(i + 1) ? i + 1 : ""; });
      }
    }
    keys.forEach(({ button, count }, index) => {
      const remaining = 9 - placed[index + 1];
      count.textContent = remaining + t(" left");
      button.setAttribute("aria-label", t("Digit {0}, {1} left", index + 1, remaining));
      button.classList.toggle("done", remaining === 0);
    });
  }

  function render() {
    const concealed = generating || !game || game.paused;
    const edit = !concealed && !game.finished;
    board.hidden = concealed;
    get("cover").hidden = !concealed;
    get("resume").hidden = generating || !game?.paused;
    get("cover-text").textContent = generating ? t("Generating puzzle") : t("Paused");
    get("input-controls").classList.toggle("concealed", concealed);
    get("puzzle-label").textContent = game && !generating ?
      t("{0} · {1} clues", fromSource(DIFFICULTIES[game.difficulty].label), game.clues) : t("Setting up the board");
    get("pause").disabled = generating || !game || game.finished;
    get("pause").textContent = game?.paused ? "▶" : "Ⅱ";
    const pauseLabel = game?.paused ? t("Resume") : t("Pause");
    get("pause").setAttribute("aria-label", pauseLabel);
    get("pause").title = t("{0} (P)", pauseLabel);
    get("new-game").disabled = generating;
    radios.forEach((radio) => {
      radio.checked = radio.value === chosen;
      radio.disabled = generating;
    });
    get("pen").setAttribute("aria-pressed", !game?.pencil);
    get("pencil").setAttribute("aria-pressed", game?.pencil === true);
    get("pen").disabled = get("pencil").disabled = !edit;
    get("hint").disabled = !edit;
    get("candidates").disabled = !edit || !preferences.autoNotes;
    get("undo").disabled = concealed || !game.history.undo.length;
    get("redo").disabled = concealed || !game.history.redo.length;
    const active = game?.selected;
    const editableCell = edit && !game.puzzle[active];
    const inputAllowed = editableCell && (!game.pencil || !game.position.board[active]);
    keys.forEach(({ button }) => { button.disabled = !inputAllowed; });
    get("erase").disabled = !editableCell || !(game.position.board[active] || game.position.notes[active]);
    get("error-readout").hidden = concealed || !preferences.mistakes;
    get("errors").textContent = game?.errors ?? 0;
    if (!concealed) renderBoard();
    updateClock();
  }

  function focusCell() {
    if (game && !board.hidden) cells[game.selected].button.focus({ preventScroll: true });
  }

  function select(index, focus = true) {
    if (!game || board.hidden || !validCell(index)) return;
    game.selected = index;
    render();
    if (focus) focusCell();
    save();
  }

  function setMode(pencil) {
    if (!game || board.hidden || game.finished) return;
    game.pencil = pencil;
    render();
    save();
  }

  function finish() {
    stopClock();
    if (!game.recorded) {
      const record = records[game.difficulty];
      record.completed++;
      record.best = record.best === null ? game.elapsed : Math.min(record.best, game.elapsed);
      game.recorded = true;
      renderRecords();
    }
    message(() => t("Puzzle solved! Time: {0}.", formatTime(game.elapsed)), "success");
    playSound(true);
  }

  function commit(next, feedback, options = {}) {
    const previous = game.position;
    const history = historyTools.record(game.history, previous, next, game.selected);
    if (history === game.history) return false;
    game.history = history;
    game.position = next;
    hinted = options.hint ? game.selected : -1;
    if (options.mistake) game.errors++;
    game.finished = rules.isComplete(next.board);
    if (game.finished) finish();
    else {
      message(feedback, options.mistake ? "error" : "");
      if (options.sound) playSound(false);
    }
    render();
    save();
    return true;
  }

  function input(digit) {
    if (!game || board.hidden || game.finished) return;
    const index = game.selected;
    const next = positionTools.enter(game.position, game.puzzle, index, digit, game.pencil);
    const mistake = preferences.mistakes && !game.pencil && digit !== 0 && digit !== game.solution[index];
    const feedback = mistake ? () => t("That digit doesn't match the solution.") : "";
    if (commit(next, feedback, { mistake, sound: Boolean(digit) && !game.pencil })) focusCell();
  }

  function travel(direction) {
    if (!game || board.hidden) return;
    const next = historyTools.travel(game.history, game.position, direction);
    if (!next) return;
    game.history = next.history;
    game.position = next.position;
    game.selected = next.index;
    hinted = -1;
    game.finished = rules.isComplete(game.position.board);
    if (game.finished) finish();
    else {
      startClock();
      message(() => direction === "undo" ? t("Last move undone.") : t("Move redone."));
    }
    render();
    focusCell();
    save();
  }

  function hint() {
    if (!game || board.hidden || game.finished) return;
    const digits = game.position.board;
    const incorrect = digits.findIndex((digit, index) => digit !== 0 && digit !== game.solution[index]);
    const easy = incorrect < 0 ? logic.findHint(digits) : null;
    const index = easy?.index ?? (incorrect >= 0 ? incorrect : digits.indexOf(0));
    if (index < 0) return;
    game.selected = index;
    const digit = game.solution[index];
    const technique = easy && ["", "Only candidate", "Only position in its row, column, or box", "Locked candidates", "Pair elimination"][easy.technique];
    const feedback = () => {
      const cell = t("Enter {2} in row {0}, column {1}.", rowOf(index) + 1, columnOf(index) + 1, digit);
      return technique ? t("{0}: {1}", t(technique), cell) : t("Hint: ") + cell;
    };
    commit(positionTools.enter(game.position, game.puzzle, index, digit), feedback, { hint: true, sound: true });
    focusCell();
  }

  function fillCandidates() {
    if (!game || board.hidden || game.finished || !preferences.autoNotes) return;
    if (!commit(positionTools.fillCandidates(game.position), () => t("Filled blank cells with their valid candidates."))) {
      message(() => t("Your notes already match the valid candidates."));
    }
  }

  function togglePause() {
    if (!game || generating || game.finished) return;
    game.paused = !game.paused;
    if (game.paused) stopClock();
    else startClock();
    message(() => game.paused ? t("Timer paused.") : t("Puzzle resumed."));
    render();
    if (game.paused) get("resume").focus({ preventScroll: true });
    else focusCell();
    save();
  }

  function newGame(difficulty, focus) {
    stopClock();
    save();
    generating = true;
    hinted = -1;
    message(() => t("Generating puzzle…"));
    render();
    const steps = generator.generateSteps(difficulty);

    function runBatch() {
      const deadline = performance.now() + 6;
      let step;
      do {
        step = steps.next();
        if (step.done) {
          const puzzle = step.value;
          game = {
            ...puzzle, position: positionTools.start(puzzle.puzzle), history: historyTools.empty(),
            selected: puzzle.puzzle.indexOf(0), pencil: false, paused: false, elapsed: 0,
            errors: 0, recorded: false, finished: false
          };
          generating = false;
          startClock();
          message(() => t("Select an empty square to begin."));
          render();
          if (focus) focusCell();
          save();
          return;
        }
      } while (performance.now() < deadline);
      setTimeout(runBatch, 0);
    }

    setTimeout(runBatch, 0);
  }

  function onKey(event) {
    if (!game || generating || dialog.open || event.altKey || event.metaKey ||
        event.isComposing || event.target.closest("input, select, textarea, [contenteditable]")) return;
    const key = event.key.toLowerCase();
    if (event.ctrlKey) {
      if (key !== "z" && key !== "y") return;
      event.preventDefault();
      travel(key === "y" || event.shiftKey ? "redo" : "undo");
      return;
    }
    if (key === "p" && !event.repeat) {
      event.preventDefault();
      togglePause();
      return;
    }
    if (board.hidden) return;
    if (key.startsWith("arrow")) {
      const row = rowOf(game.selected);
      const column = columnOf(game.selected);
      const nextRow = Math.min(8, Math.max(0, row + Number(key === "arrowdown") - Number(key === "arrowup")));
      const nextColumn = Math.min(8, Math.max(0, column + Number(key === "arrowright") - Number(key === "arrowleft")));
      event.preventDefault();
      select(nextRow * 9 + nextColumn);
    } else if (/^[1-9]$/.test(key)) {
      event.preventDefault();
      if (!event.repeat) input(Number(key));
    } else if (key === "n") {
      event.preventDefault();
      if (!event.repeat) setMode(!game.pencil);
    } else if (key === "backspace" || key === "delete") {
      event.preventDefault();
      input(0);
    }
  }

  makeBoard();
  restore();
  renderPreferences();
  renderRecords();
  if (game) {
    chosen = game.difficulty;
    startClock();
    if (game.finished) message(() => t("Solved · ") + formatTime(game.elapsed), "success");
    else message(() => game.paused ? t("Timer paused.") : t("Previous progress restored."));
    render();
  } else {
    newGame(chosen, false);
  }

  board.addEventListener("click", (event) => {
    const cell = event.target.closest("[data-cell]");
    if (cell) select(Number(cell.dataset.cell));
  });
  keypad.addEventListener("click", (event) => {
    const key = event.target.closest("[data-digit]");
    if (key) input(Number(key.dataset.digit));
  });
  document.addEventListener("keydown", onKey);
  radios.forEach((radio) => radio.addEventListener("change", () => { chosen = radio.value; }));
  get("new-game").addEventListener("click", () => {
    const hasMoves = game && (game.history.undo.length || game.history.redo.length);
    if (hasMoves && !game.finished) {
      dialog.showModal();
    } else newGame(chosen, true);
  });
  dialog.querySelector("form").addEventListener("submit", (event) => {
    event.preventDefault();
    dialog.close();
    if (event.submitter?.value === "new") newGame(chosen, true);
  });
  get("theme").addEventListener("click", () => {
    preferences.dark = !preferences.dark;
    renderPreferences();
    save();
  });
  get("sound").addEventListener("click", () => {
    preferences.sound = !preferences.sound;
    renderPreferences();
    if (preferences.sound) playSound(false);
    save();
  });
  get("mistakes").addEventListener("change", (event) => {
    preferences.mistakes = event.target.checked;
    if (get("message").dataset.tone === "error") message("");
    render();
    save();
  });
  get("auto-notes").addEventListener("change", (event) => {
    preferences.autoNotes = event.target.checked;
    render();
    save();
  });
  get("pen").addEventListener("click", () => setMode(false));
  get("pencil").addEventListener("click", () => setMode(true));
  get("undo").addEventListener("click", () => travel("undo"));
  get("redo").addEventListener("click", () => travel("redo"));
  get("erase").addEventListener("click", () => input(0));
  get("hint").addEventListener("click", hint);
  get("candidates").addEventListener("click", fillCandidates);
  get("pause").addEventListener("click", togglePause);
  get("resume").addEventListener("click", togglePause);
  setInterval(updateClock, 200);
  setInterval(() => { if (startedAt !== null) save(); }, 1000);
  window.addEventListener("pagehide", save);
  document.addEventListener("visibilitychange", () => { if (document.hidden) save(); });
  document.addEventListener("game-language-change", () => {
    message(feedbackText, get("message").dataset.tone);
    render();
  });
})();
