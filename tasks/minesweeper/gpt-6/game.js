(() => {
  "use strict";
  const { t } = window.GameLanguage;


  const { Game, PRESETS, normalizeCustom } = MinesweeperRules;
  const byId = (id) => document.getElementById(id);
  const board = byId("board");
  const scroll = byId("board-scroll");
  const reset = byId("reset");
  const status = byId("status");
  const statusText = byId("status-text");
  const levelButtons = [...document.querySelectorAll("[data-level]")];
  const modeButtons = [...document.querySelectorAll("[data-mode]")];
  const customForm = byId("custom-form");
  const customFields = ["width", "height", "mines"].map((name) => byId("custom-" + name));
  const customHint = byId("custom-hint");
  const questions = byId("questions");
  const theme = byId("theme");
  const sound = byId("sound");
  const prefix = "place-of-freedom.gpt-6.minesweeper.";
  const levels = Object.keys(PRESETS);

  function readPreference(key) {
    try {
      return localStorage.getItem(prefix + key);
    } catch {
      return null;
    }
  }

  function savePreference(key, value) {
    try {
      localStorage.setItem(prefix + key, String(value));
    } catch {
      // The in-page state remains usable when file storage is denied.
    }
  }

  const best = {};
  for (const name of levels) {
    const stored = readPreference("best." + name);
    const seconds = Number(stored);
    if (stored !== null && Number.isInteger(seconds) && seconds >= 0 && seconds <= 999) {
      best[name] = seconds;
    }
  }

  const segments = {
    "0": "abcdef", "1": "bc", "2": "abdeg", "3": "abcdg", "4": "bcfg",
    "5": "acdfg", "6": "acdefg", "7": "abc", "8": "abcdefg", "9": "abcdfg", "-": "g",
  };

  function display(element, text, accessibleName) {
    if (element.dataset.value === text) return;
    element.dataset.value = text;
    element.setAttribute("aria-label", accessibleName);
    const digits = [...text].map((character) => {
      const digit = document.createElement("span");
      digit.className = "digit";
      digit.setAttribute("aria-hidden", "true");
      for (const name of "abcdefg") {
        const segment = document.createElement("span");
        segment.className = segments[character].includes(name) ? "segment is-on" : "segment";
        digit.append(segment);
      }
      return digit;
    });
    element.replaceChildren(...digits);
  }

  let level = "beginner";
  let custom = normalizeCustom();
  let mode = "reveal";
  let modern = readPreference("theme") === "modern";
  let muted = readPreference("muted") === "true";
  let audioContext;
  let game;
  let buttons = [];
  let focusIndex = 0;
  let startedAt = null;
  let seconds = 0;
  let ticker;
  let pointerType = "";
  let mousePress = null;
  let touchPress = -1;
  let ignoreMouseClick = false;
  let preview = [];
  let depressed = -1;
  let newBest = false;

  function renderPreferences() {
    document.documentElement.dataset.theme = modern ? "modern" : "retro";
    theme.setAttribute("aria-pressed", String(modern));
    theme.title = modern ? t("Switch to retro theme") : t("Switch to modern theme");
    byId("theme-label").textContent = modern ? t("Modern") : t("Retro");
    sound.setAttribute("aria-pressed", String(muted));
    sound.title = muted ? t("Unmute") : t("Mute");
    byId("sound-label").textContent = muted ? t("Muted") : t("Sound on");
  }

  function renderBest() {
    for (const name of levels) {
      byId("best-" + name).textContent = best[name] === undefined ? "—" : best[name] + t("s");
    }
  }

  function renderClock() {
    display(byId("time-display"), String(seconds).padStart(3, "0"), t("Elapsed time: ") + seconds + t("s"));
  }

  function updateClock() {
    seconds = Math.min(999, Math.floor((performance.now() - startedAt) / 1000));
    if (seconds === 999) clearInterval(ticker);
    renderClock();
  }

  function paintFace(pressed = false) {
    reset.dataset.face = game.finished ? game.phase : pressed ? "pressed" : "ready";
  }

  function cellState(cell, index) {
    if (game.phase === "lost") {
      if (index === game.exploded) return "blast";
      if (cell.mine) return cell.mark === "flag" ? "marked-mine" : "mine";
      if (cell.mark === "flag") return "wrong";
    }
    if (cell.open) return "open";
    return cell.mark === "none" ? "covered" : cell.mark;
  }

  const cellLabels = {
    covered: "Unrevealed", flag: "Flagged", question: "Question mark", blast: "Detonated mine",
    mine: "Mine", "marked-mine": "Correctly flagged mine", wrong: "Incorrect flag",
  };

  function render() {
    const locale = window.GameLanguage.locale;
    const relabel = board.dataset.locale !== locale;
    board.dataset.locale = locale;
    for (let index = 0; index < buttons.length; index++) {
      const cell = game.cells[index];
      const button = buttons[index];
      const state = cellState(cell, index);
      const number = state === "open" && cell.count > 0 ? String(cell.count) : "";
      const unchanged = button.dataset.state === state && (button.dataset.number || "") === number;
      if (unchanged && !relabel) continue;

      button.dataset.state = state;
      if (number) button.dataset.number = number;
      else delete button.dataset.number;
      const row = Math.floor(index / game.width) + 1;
      const column = index % game.width + 1;
      const label = state === "open" ? (number ? t("Adjacent mines: ") + number : t("Blank")) : t(cellLabels[state]);
      button.setAttribute("aria-label", t("Row {0}, column {1}: {2}", row, column, label));

      if (unchanged) continue;
      const flag = state === "flag" || state === "wrong";
      const mine = state === "mine" || state === "blast" || state === "marked-mine";
      if (flag || mine) {
        const glyph = document.createElement("span");
        glyph.className = flag ? "glyph glyph-flag" : "glyph glyph-mine";
        glyph.setAttribute("aria-hidden", "true");
        button.replaceChildren(glyph);
      } else {
        button.textContent = state === "question" ? "?" : number;
      }
    }

    const remaining = game.remainingMines;
    const counter = remaining < 0 ? "-" + String(-remaining).padStart(2, "0") : String(remaining).padStart(3, "0");
    display(byId("mine-display"), counter, t("Mines left: ") + remaining);
    status.dataset.phase = game.phase;
    status.closest(".machine").dataset.phase = game.phase;
    const messages = {
      ready: t("Reveal any cell to start"),
      playing: t("Safe cells revealed: {0} / {1}", game.openCount, game.cells.length - game.mineCount),
      won: t("Minefield cleared · ") + seconds + t("s") + (newBest ? t(" · New best") : ""),
      lost: t("You hit a mine. Click the face to restart."),
    };
    if (statusText.textContent !== messages[game.phase]) statusText.textContent = messages[game.phase];
    paintFace();
  }

  function play(effect) {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (muted || !Audio) return;

    try {
      audioContext ||= new Audio();
      if (audioContext.state === "suspended") audioContext.resume().catch(() => {});
      const time = audioContext.currentTime;
      const tone = (frequency, delay, duration, volume = 0.055) => {
        const start = time + delay;
        const oscillator = audioContext.createOscillator();
        const envelope = audioContext.createGain();
        oscillator.type = "triangle";
        oscillator.frequency.value = frequency;
        envelope.gain.setValueAtTime(0.001, start);
        envelope.gain.linearRampToValueAtTime(volume, start + 0.009);
        envelope.gain.exponentialRampToValueAtTime(0.001, start + duration);
        oscillator.connect(envelope).connect(audioContext.destination);
        oscillator.start(start);
        oscillator.stop(start + duration);
      };

      if (effect === "loss") {
        const length = Math.round(audioContext.sampleRate * 0.22);
        const buffer = audioContext.createBuffer(1, length, audioContext.sampleRate);
        const samples = buffer.getChannelData(0);
        for (let i = 0; i < length; i++) samples[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 2;
        const noise = audioContext.createBufferSource();
        const filter = audioContext.createBiquadFilter();
        const volume = audioContext.createGain();
        noise.buffer = buffer;
        filter.type = "lowpass";
        filter.frequency.value = 580;
        volume.gain.value = 0.24;
        noise.connect(filter).connect(volume).connect(audioContext.destination);
        noise.start(time);
        tone(72, 0, 0.19, 0.08);
      } else if (effect === "win") {
        [523, 659, 784, 1047].forEach((frequency, index) => tone(frequency, index * 0.068, 0.16));
      } else if (effect === "expand") {
        [392, 523, 659].forEach((frequency, index) => tone(frequency, index * 0.027, 0.07, 0.033));
      } else {
        tone(effect === "mark" ? 325 : 610, 0, 0.065);
      }
    } catch {
      // A missing or restricted audio device does not interrupt play.
    }
  }

  function act(action, index) {
    const before = game.phase;
    const now = performance.now();
    const result = game[action](index, questions.checked);
    if (result === "none") return;

    if (before === "ready" && game.phase !== "ready") {
      startedAt = now;
      ticker = setInterval(updateClock, 125);
    }
    if (game.finished) {
      updateClock();
      clearInterval(ticker);
      if (game.phase === "won" && level !== "custom" && (best[level] === undefined || seconds < best[level])) {
        best[level] = seconds;
        newBest = true;
        savePreference("best." + level, seconds);
        renderBest();
      }
    }
    render();
    play(result);
  }

  function paintPress(index = -1, chord = false) {
    for (const old of preview) buttons[old].classList.remove("is-preview");
    if (depressed !== -1) buttons[depressed].classList.remove("is-pressed");
    preview = [];
    depressed = -1;
    if (index !== -1 && !game.finished) {
      if (chord) {
        preview = game.chordTargets(index);
        for (const target of preview) buttons[target].classList.add("is-preview");
      } else if (mode === "reveal" && !game.cells[index].open && game.cells[index].mark !== "flag") {
        depressed = index;
        buttons[index].classList.add("is-pressed");
      }
    }
    paintFace(preview.length > 0 || depressed !== -1);
  }

  function start() {
    clearInterval(ticker);
    startedAt = null;
    seconds = 0;
    newBest = false;
    mousePress = null;
    touchPress = -1;
    ignoreMouseClick = false;
    preview = [];
    depressed = -1;
    focusIndex = 0;
    game = new Game(level === "custom" ? custom : PRESETS[level]);
    buttons = game.cells.map((_, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "cell";
      button.dataset.index = index;
      button.tabIndex = index === 0 ? 0 : -1;
      return button;
    });
    board.style.setProperty("--columns", game.width);
    board.dataset.density = game.width <= 10 ? "narrow" : game.width <= 20 ? "medium" : "wide";
    board.replaceChildren(...buttons);
    scroll.scrollLeft = 0;
    byId("dimensions").textContent = t("{0} × {1} · {2} mines", game.width, game.height, game.mineCount);
    customForm.hidden = level !== "custom";
    for (const button of levelButtons) button.setAttribute("aria-pressed", String(button.dataset.level === level));
    renderClock();
    render();
  }

  function readCustom() {
    const [width, height, mines] = customFields.map((input) => input.value);
    return normalizeCustom({ width, height, mines });
  }

  function describeCustom(config) {
    customFields[2].max = config.maxMines;
    const safeLimit = config.width * config.height - 9;
    customHint.textContent = t("Mine count: 1–{0}. ", config.maxMines)
      + (config.mines <= safeLimit ? t("Your first click and its neighbors are safe.") : t("Only the first cell is safe if there are too many mines to protect its neighbors."));
  }

  function indexAt(event) {
    const button = event.target.closest?.(".cell");
    return button && board.contains(button) ? Number(button.dataset.index) : -1;
  }

  function setFocusIndex(index) {
    buttons[focusIndex].tabIndex = -1;
    buttons[index].tabIndex = 0;
    focusIndex = index;
  }

  board.addEventListener("contextmenu", (event) => event.preventDefault());
  board.addEventListener("focusin", (event) => {
    const index = indexAt(event);
    if (index !== -1) setFocusIndex(index);
  });
  board.addEventListener("pointerdown", (event) => {
    pointerType = event.pointerType;
    if (pointerType === "touch" || pointerType === "pen") {
      touchPress = indexAt(event);
      paintPress(touchPress, game.cells[touchPress]?.open);
    }
  });
  for (const type of ["pointerup", "pointercancel"]) {
    window.addEventListener(type, () => {
      if (touchPress === -1) return;
      touchPress = -1;
      paintPress();
    });
  }

  // Mouse events report both buttons of a chord, including the second press.
  board.addEventListener("mousedown", (event) => {
    const index = indexAt(event);
    if (index === -1 || event.button > 2) return;

    if (event.button === 1 || (event.buttons & 3) === 3) {
      event.preventDefault();
      ignoreMouseClick = true;
      mousePress = { index, chord: true, applied: false };
      paintPress(index, true);
    } else {
      ignoreMouseClick = false;
      mousePress = { index, chord: false, button: event.button, double: event.detail > 1 };
      if (event.button === 0) paintPress(index, mousePress.double);
    }
  });
  window.addEventListener("mousemove", (event) => {
    if (!mousePress || mousePress.applied || mousePress.button === 2) return;
    const index = indexAt(event);
    paintPress(index === mousePress.index ? index : -1, mousePress.chord || mousePress.double);
  });
  window.addEventListener("mouseup", (event) => {
    if (!mousePress) return;
    const index = indexAt(event);
    const press = mousePress;
    if (press.chord) {
      if (!press.applied && index === press.index) act("chord", index);
      press.applied = true;
      if (event.buttons === 0) mousePress = null;
    } else if (event.button === press.button) {
      mousePress = null;
      if (event.button === 2 && index === press.index) act("mark", index);
    }
    paintPress();
  });
  window.addEventListener("blur", () => {
    mousePress = null;
    touchPress = -1;
    paintPress();
  });
  board.addEventListener("click", (event) => {
    const index = indexAt(event);
    const direct = event.pointerType || pointerType;
    const nonMouse = event.detail === 0 || direct === "touch" || direct === "pen";
    if (index === -1 || (ignoreMouseClick && !nonMouse)) return;
    if (game.cells[index].open && nonMouse) {
      act("chord", index);
    } else if (!game.cells[index].open) {
      act(mode === "flag" ? "mark" : "reveal", index);
    }
  });
  board.addEventListener("dblclick", (event) => {
    const index = indexAt(event);
    if (index !== -1 && !ignoreMouseClick) act("chord", index);
  });
  board.addEventListener("keydown", (event) => {
    const index = indexAt(event);
    if (index === -1) return;
    if (event.key.toLowerCase() === "f") {
      event.preventDefault();
      if (!event.repeat) act("mark", index);
      return;
    }

    const directions = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -game.width, ArrowDown: game.width };
    if (!Object.hasOwn(directions, event.key)) return;
    event.preventDefault();
    const column = index % game.width;
    if ((event.key === "ArrowLeft" && column === 0) || (event.key === "ArrowRight" && column === game.width - 1)) return;
    buttons[index + directions[event.key]]?.focus();
  });

  for (const button of levelButtons) {
    button.addEventListener("click", () => {
      if (level === button.dataset.level) return;
      level = button.dataset.level;
      start();
    });
  }
  for (const button of modeButtons) {
    button.addEventListener("click", () => {
      mode = button.dataset.mode;
      for (const option of modeButtons) option.setAttribute("aria-pressed", String(option === button));
    });
  }
  customForm.addEventListener("input", () => describeCustom(readCustom()));
  customForm.addEventListener("submit", (event) => {
    event.preventDefault();
    custom = readCustom();
    [custom.width, custom.height, custom.mines].forEach((value, index) => { customFields[index].value = value; });
    describeCustom(custom);
    start();
  });
  reset.addEventListener("click", start);
  questions.addEventListener("change", () => {
    if (!questions.checked) game.clearQuestions();
    render();
  });
  theme.addEventListener("click", () => {
    modern = !modern;
    savePreference("theme", modern ? "modern" : "retro");
    renderPreferences();
  });
  sound.addEventListener("click", () => {
    muted = !muted;
    savePreference("muted", muted);
    renderPreferences();
  });

  renderPreferences();
  renderBest();
  describeCustom(custom);
  start();
  document.addEventListener("game-language-change", () => {
    renderPreferences();
    renderBest();
    renderClock();
    byId("dimensions").textContent = t("{0} × {1} · {2} mines", game.width, game.height, game.mineCount);
    if (!customForm.hidden) describeCustom(readCustom());
    render();
  });
})();
