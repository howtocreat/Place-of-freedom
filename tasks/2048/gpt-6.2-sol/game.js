(function () {
  "use strict";
  const { t } = window.GameLanguage;


  const rules = globalThis.TileRules;
  const byId = id => document.getElementById(id);
  const board = byId("board");
  const cells = byId("cells");
  const tiles = byId("tiles");
  const outcome = byId("outcome");
  const undoButton = byId("undo");
  const gains = byId("gains");
  const sizeButtons = [...document.querySelectorAll("button[data-size]")];
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const storageKey = "place-of-freedom.2048.gpt-6.2-sol.v1";
  const directions = new Map([
    ["arrowleft", "left"], ["a", "left"], ["arrowright", "right"], ["d", "right"],
    ["arrowup", "up"], ["w", "up"], ["arrowdown", "down"], ["s", "down"],
  ]);
  let storage;
  let saved = {};
  try {
    storage = window.localStorage;
    saved = JSON.parse(storage.getItem(storageKey)) || {};
  } catch {
    // The two in-memory sessions also serve browsers that block file storage.
  }

  function validState(state, size) {
    if (!state || state.size !== size || !Array.isArray(state.board) || state.board.length !== size ** 2) {
      return false;
    }
    const ids = new Set();
    let largest = 0;
    for (const tile of state.board) {
      if (tile === null) continue;
      if (!tile || !Number.isSafeInteger(tile.id) || tile.id < 1 || tile.id >= state.nextId ||
          ids.has(tile.id) || !Number.isSafeInteger(tile.value) || tile.value < 2 ||
          !Number.isInteger(Math.log2(tile.value))) return false;
      ids.add(tile.id);
      largest = Math.max(largest, tile.value);
    }
    const validPeak = state.peak === 0 || (Number.isSafeInteger(state.peak) &&
      state.peak >= 4 && state.peak <= largest && Number.isInteger(Math.log2(state.peak)));
    return ids.size >= 2 && validPeak &&
      [state.score, state.moves, state.nextId].every(value => Number.isSafeInteger(value) && value >= 0) &&
      ["playing", "won", "lost"].includes(state.phase) && typeof state.endless === "boolean";
  }

  function newSession(size) {
    return rules.newGame(size, Array.from({ length: 4 }, () => Math.random()));
  }

  function restoreSession(size) {
    const game = saved.sessions?.[size];
    if (!validState(game?.state, size)) return newSession(size);
    const history = Array.isArray(game.history) ? game.history.slice(-rules.HISTORY_LIMIT) : [];
    return { state: game.state, history: history.every(state => validState(state, size)) ? history : [] };
  }

  const sessions = { 4: restoreSession(4), 5: restoreSession(5) };
  const best = {};
  for (const size of [4, 5]) {
    const record = saved.best?.[size];
    best[size] = Math.max(Number.isSafeInteger(record) ? record : 0, sessions[size].state.score);
  }
  let size = saved.size === 5 ? 5 : 4;
  let theme = saved.theme === "night" ? "night" : "warm";
  let sound = saved.sound !== false;
  let running = null;
  let queuedDirection = null;
  let audio;
  let volume;
  let activeSwipe = null;
  const wheel = { x: 0, y: 0, last: -Infinity, fired: false };
  const tileNodes = new Map();

  function save() {
    const status = byId("storage-status");
    let savedLocally = false;
    try {
      storage.setItem(storageKey, JSON.stringify({ sessions, best, size, theme, sound }));
      savedLocally = true;
    } catch {
      // Gameplay and board switching can continue with the in-memory sessions.
    }
    status.toggleAttribute("data-volatile", !savedLocally);
    status.lastElementChild.textContent = savedLocally ? t("Saved locally") : t("Saved for this session only");
  }

  function showPreferences() {
    const night = theme === "night";
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]').content = night ? "#131021" : "#f7f2e9";
    byId("theme").setAttribute("aria-pressed", String(night));
    byId("theme-label").textContent = night ? t("Night") : t("Warm");
    byId("sound").setAttribute("aria-pressed", String(sound));
    byId("sound-label").textContent = sound ? t("Sound on") : t("Sound off");
  }

  function setTileValue(node, value) {
    node.dataset.level = Math.min(14, Math.log2(value));
    node.style.setProperty("--digits", String(value).length);
    node.textContent = value;
  }

  function renderTiles() {
    const { state } = sessions[size];
    const visible = new Set();
    state.board.forEach((tile, index) => {
      if (!tile) return;
      visible.add(tile.id);
      let node = tileNodes.get(tile.id);
      if (!node) {
        node = document.createElement("div");
        node.className = "tile";
        node.dataset.id = tile.id;
        setTileValue(node, tile.value);
        tileNodes.set(tile.id, node);
        tiles.append(node);
      }
      node.style.setProperty("--r", Math.floor(index / size));
      node.style.setProperty("--c", index % size);
    });
    for (const [id, node] of tileNodes) {
      if (visible.has(id)) continue;
      node.remove();
      tileNodes.delete(id);
    }
    describeBoard();
  }

  function describeBoard() {
    const { state } = sessions[size];
    const rows = Array.from({ length: size }, (_, row) =>
      state.board.slice(row * size, (row + 1) * size).map(tile => tile?.value ?? t("empty")).join(t(", "))
    );
    board.setAttribute("aria-label", t("{0} × {1} board. {2}", size, size, rows.map((row, i) => t("Row {0}: {1}", i + 1, row)).join(t("; "))));
  }

  function renderStats() {
    const { state, history } = sessions[size];
    byId("score").textContent = state.score;
    byId("best").textContent = best[size];
    byId("moves").textContent = state.moves;
    byId("peak").textContent = state.peak || "—";
    undoButton.disabled = !history.length;
  }

  function showOutcome() {
    const { state, history } = sessions[size];
    if (state.phase === "playing") {
      if (outcome.open) outcome.close();
      return;
    }
    const won = state.phase === "won";
    const continueButton = byId("continue");
    const dialogUndo = byId("dialog-undo");
    const displayValue = won ? 2048 : Math.max(...state.board.map(tile => tile?.value ?? 0));
    setTileValue(byId("outcome-tile"), displayValue);
    byId("outcome-title").textContent = won ? t("You reached 2048!") : t("No moves left");
    byId("outcome-detail").textContent = won
      ? t("Keep going for 4096, 8192, and beyond.")
      : t("You scored {0} in {1} moves.", state.score, state.moves);
    continueButton.hidden = !won;
    dialogUndo.hidden = won || !history.length;
    if (!outcome.open) outcome.showModal();
    const firstAction = won ? continueButton : outcome.querySelector("button:not([hidden])");
    firstAction.focus();
  }

  function resetView() {
    if (running) {
      const previous = running;
      running = null;
      for (const animation of previous.animations) animation.cancel();
    }
    queuedDirection = null;
    gains.replaceChildren();
    tileNodes.clear();
    tiles.replaceChildren();
    board.dataset.size = size;
    if (cells.childElementCount !== size ** 2) {
      cells.replaceChildren(...Array.from({ length: size ** 2 }, () => {
        const cell = document.createElement("div");
        cell.className = "cell";
        return cell;
      }));
    }
    for (const button of sizeButtons) button.setAttribute("aria-pressed", String(Number(button.dataset.size) === size));
    renderStats();
    renderTiles();
    showOutcome();
  }

  function floatScore(gain) {
    if (!gain) return;
    const node = document.createElement("span");
    node.className = "gain";
    node.textContent = `+${gain}`;
    node.addEventListener("animationend", () => node.remove(), { once: true });
    gains.append(node);
  }

  function unlockAudio() {
    if (!sound || navigator.userActivation?.hasBeenActive === false) return;
    try {
      if (!audio) {
        const Context = window.AudioContext || window.webkitAudioContext;
        audio = new Context();
        volume = audio.createGain();
        volume.connect(audio.destination);
      }
      if (audio.state === "suspended") audio.resume().catch(() => {});
    } catch {
      // Audio is optional when Web Audio is unavailable or blocked.
    }
  }

  function note(frequency, start, strength, decay) {
    for (const [ratio, level, duration] of [[1, strength, decay], [2.76, strength * .12, decay * .33]]) {
      const oscillator = audio.createOscillator();
      const envelope = audio.createGain();
      oscillator.frequency.value = frequency * ratio;
      envelope.gain.setValueAtTime(.0001, start);
      envelope.gain.exponentialRampToValueAtTime(level, start + .008);
      envelope.gain.exponentialRampToValueAtTime(.0001, start + duration);
      oscillator.connect(envelope).connect(volume);
      oscillator.start(start);
      oscillator.stop(start + duration + .01);
    }
  }

  function playSound(turn) {
    if (!sound || !audio || audio.state === "closed") return;
    const start = audio.currentTime + .008;
    if (turn.game.state.phase === "won") {
      [523.25, 659.25, 783.99, 1046.5].forEach((pitch, i) => note(pitch, start + .045 * i, .08, .44));
      return;
    }
    if (!turn.merges.length) {
      note(164.81, start, .033, .08);
      return;
    }
    const largest = Math.max(...turn.merges.map(tile => tile.value));
    const pitch = 220 * 2 ** ((Math.log2(largest) - 2) / 7);
    note(pitch, start, .12, .23);
  }

  function animateNode(run, node, frames, timing) {
    const animation = node.animate(frames, timing);
    run.animations.push(animation);
    return animation.finished;
  }

  async function animateTurn(turn) {
    if (reducedMotion.matches || typeof tiles.animate !== "function") {
      renderTiles();
      floatScore(turn.gain);
      playSound(turn);
      showOutcome();
      return;
    }

    const run = { animations: [] };
    running = run;
    const sliding = turn.motions.filter(({ from, to }) => from !== to).map(({ id, from, to }) => {
      const dx = to % size - from % size;
      const dy = Math.floor(to / size) - Math.floor(from / size);
      return animateNode(run, tileNodes.get(id), [
        { transform: "translate(0, 0)" },
        { transform: `translate(calc(${dx} * (100% + var(--gap))), calc(${dy} * (100% + var(--gap))))` },
      ], { duration: 116, easing: "cubic-bezier(.2, .7, .2, 1)", fill: "forwards" });
    });
    await Promise.allSettled(sliding);
    if (running !== run) return;
    renderTiles();
    for (const animation of run.animations) animation.cancel();
    run.animations.length = 0;

    const settling = turn.merges.map(({ id }) => animateNode(run, tileNodes.get(id), [
      { transform: "scale(.91)" },
      { transform: "scale(1.13)", offset: .44 },
      { transform: "scale(1)" },
    ], { duration: 165, easing: "ease-out" }));
    settling.push(animateNode(run, tileNodes.get(turn.spawned.id), [
      { opacity: 0, transform: "scale(.53)" },
      { opacity: 1, transform: "scale(1.035)", offset: .74 },
      { opacity: 1, transform: "scale(1)" },
    ], { duration: 126, delay: turn.merges.length ? 49 : 0, easing: "ease-out", fill: "backwards" }));
    floatScore(turn.gain);
    playSound(turn);
    await Promise.allSettled(settling);
    if (running !== run) return;
    for (const animation of run.animations) animation.cancel();
    running = null;
    const next = queuedDirection;
    queuedDirection = null;
    showOutcome();
    if (next) move(next);
  }

  function move(direction) {
    if (sessions[size].state.phase !== "playing") return;
    if (running) {
      queuedDirection = direction;
      return;
    }
    const turn = rules.playTurn(sessions[size], direction, Math.random(), Math.random());
    if (!turn) return;
    unlockAudio();
    sessions[size] = turn.game;
    best[size] = Math.max(best[size], turn.game.state.score);
    renderStats();
    save();
    void animateTurn(turn);
  }

  function undoMove() {
    if (!sessions[size].history.length) return;
    sessions[size] = rules.undo(sessions[size]);
    resetView();
    save();
  }

  function restart() {
    sessions[size] = newSession(size);
    resetView();
    save();
  }

  for (const button of sizeButtons) button.addEventListener("click", () => {
    const next = Number(button.dataset.size);
    if (next === size) return;
    size = next;
    resetView();
    save();
  });
  byId("restart").addEventListener("click", restart);
  undoButton.addEventListener("click", undoMove);
  byId("theme").addEventListener("click", () => {
    theme = theme === "night" ? "warm" : "night";
    showPreferences();
    save();
  });
  byId("sound").addEventListener("click", () => {
    sound = !sound;
    unlockAudio();
    if (volume) volume.gain.value = sound ? 1 : 0;
    showPreferences();
    save();
  });

  outcome.addEventListener("cancel", event => event.preventDefault());
  outcome.querySelector("form").addEventListener("submit", event => {
    event.preventDefault();
    switch (event.submitter.value) {
      case "continue":
        sessions[size] = rules.continueGame(sessions[size]);
        showOutcome();
        save();
        break;
      case "undo": undoMove(); break;
      case "restart": restart(); break;
    }
  });
  document.addEventListener("keydown", event => {
    if (event.altKey || event.metaKey || event.isComposing) return;
    const key = event.key.toLowerCase();
    if (key === "z" && !event.shiftKey) {
      event.preventDefault();
      undoMove();
    } else if (!event.ctrlKey && directions.has(key)) {
      event.preventDefault();
      move(directions.get(key));
    }
  });

  function swipeDirection(x, y, threshold) {
    const ax = Math.abs(x);
    const ay = Math.abs(y);
    if (Math.max(ax, ay) < threshold || Math.max(ax, ay) < 1.16 * Math.min(ax, ay)) return null;
    if (ax > ay) return x > 0 ? "right" : "left";
    return y > 0 ? "down" : "up";
  }

  board.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0) {
      activeSwipe = null;
      return;
    }
    activeSwipe = { id: event.pointerId, x: event.clientX, y: event.clientY };
    board.setPointerCapture(event.pointerId);
  });
  board.addEventListener("pointerup", event => {
    if (activeSwipe?.id !== event.pointerId) return;
    const direction = swipeDirection(event.clientX - activeSwipe.x, event.clientY - activeSwipe.y, 28);
    activeSwipe = null;
    if (direction) move(direction);
  });
  function clearSwipe(event) {
    if (activeSwipe?.id === event.pointerId) activeSwipe = null;
  }
  board.addEventListener("pointercancel", clearSwipe);
  board.addEventListener("lostpointercapture", clearSwipe);

  board.addEventListener("wheel", event => {
    if (event.ctrlKey) return;
    event.preventDefault();
    if (event.timeStamp - wheel.last > 160) Object.assign(wheel, { x: 0, y: 0, fired: false });
    wheel.last = event.timeStamp;
    if (wheel.fired) return;
    const unit = event.deltaMode === 0 ? 1 : event.deltaMode === 1 ? 16 : board.clientHeight;
    wheel.x += event.deltaX * unit;
    wheel.y += event.deltaY * unit;
    const direction = swipeDirection(wheel.x, wheel.y, 52);
    if (direction) {
      wheel.fired = true;
      move(direction);
    }
  }, { passive: false });

  showPreferences();
  resetView();
  save();
  document.addEventListener("game-language-change", () => {
    showPreferences();
    describeBoard();
    const status = byId("storage-status");
    status.lastElementChild.textContent = status.hasAttribute("data-volatile") ?
      t("Saved for this session only") : t("Saved locally");
    showOutcome();
  });
})();
