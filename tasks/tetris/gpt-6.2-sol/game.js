(function () {
  "use strict";
  const { t } = window.GameLanguage;


  const R = window.StacklineRules;
  const DAS = 150;
  const ARR = 40;
  const MODES = {
    marathon: { name: "Marathon", intro: "Clear 10 lines to reach the next level." },
    sprint: { name: "Sprint", intro: "Clear 40 lines as fast as you can." },
    ultra: { name: "Ultra", intro: "Score as many points as you can in 2 minutes." },
  };
  const LIMITS = { marathon: 10, sprint: R.SPRINT_LINES, ultra: R.ULTRA_TIME };
  const COLORS = {
    I: ["#40d7ed", "#9ef5ff", "#167caa"],
    O: ["#f7d44f", "#fff1a0", "#b47719"],
    T: ["#be79f7", "#eed0ff", "#7339b1"],
    S: ["#86dc56", "#c3ff9c", "#3a8f43"],
    Z: ["#f76b7c", "#ffadb7", "#ad334f"],
    J: ["#608ff4", "#a6ccff", "#344fbc"],
    L: ["#ff9c4d", "#fdd2a0", "#bc5024"],
  };
  const KEYS = {
    KeyA: "left", KeyD: "right", KeyS: "soft",
    KeyW: "cw", KeyX: "cw", KeyZ: "ccw", ControlLeft: "ccw", ControlRight: "ccw",
    Space: "drop", KeyC: "hold", ShiftLeft: "hold", ShiftRight: "hold",
    KeyM: "sound", KeyP: "pause", Escape: "pause", KeyR: "restart", Enter: "play",
  };
  const STATUS = { ready: "Ready", playing: "Playing", paused: "Paused", finished: "Finished" };
  const SOUNDS = {
    move: [245], turn: [410, 525], hold: [475, 340], drop: [170, 75],
    clear: [440, 590, 740], tetris: [440, 587, 740, 880, 1175],
    spin: [620, 790, 920, 1140], level: [523, 659, 784, 1047],
    finish: [440, 349, 262, 175], complete: [523, 784, 988, 1175],
  };
  const READY_STACK = [
    "...I......",
    "...I......",
    "...I..T.J.",
    "ZZ.ITTTSJJ",
    ".ZZLOOSS.J",
    "LLLLOOS...",
  ];

  const byId = (id) => document.getElementById(id);
  const ui = Object.fromEntries([
    "sound", "pause", "score", "lines", "level", "time-label", "time", "best-label", "best",
    "mode-label", "status", "board", "overlay", "overlay-title", "overlay-detail", "play",
    "progress", "callout", "hold-panel", "hold-piece", "queue", "announcer",
  ].map((id) => [id, byId(id)]));
  const modeButtons = Array.from(document.querySelectorAll("[data-mode]"));
  const touchButtons = Array.from(document.querySelectorAll("[data-action]"));
  const previews = [ui["hold-piece"], ...ui.queue.querySelectorAll("canvas")];
  const context = ui.board.getContext("2d", { alpha: false });
  const grid = document.createElement("canvas");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const number = new Intl.NumberFormat("en");
  const memory = new Map();
  const Audio = window.AudioContext || window.webkitAudioContext;
  const pressed = new Map();

  let mode = "marathon";
  let phase = "ready";
  let game = null;
  let previousTime = 0;
  let nextRepeat = Infinity;
  let horizontal = null;
  let muted = read("mute") === true;
  let audio;
  let master;
  let audioFailed = false;
  let dirty = true;
  let cellSize = 32;
  let lastPreviews = "";
  let effect = null;
  let trail = null;
  let message = null;
  let newRecord = false;

  function read(key) {
    if (memory.has(key)) return memory.get(key);
    let value = null;
    try {
      value = JSON.parse(window.localStorage.getItem("stackline.v1." + key));
    } catch {
      // Keep the in-memory value when storage is unavailable.
    }
    memory.set(key, value);
    return value;
  }

  function write(key, value) {
    memory.set(key, value);
    try {
      window.localStorage.setItem("stackline.v1." + key, JSON.stringify(value));
    } catch {
      // Session records remain available when file storage is blocked.
    }
  }

  function timeText(milliseconds) {
    const hundredths = Math.floor(milliseconds / 10);
    const seconds = Math.floor(hundredths / 100);
    const pad = (value) => String(value).padStart(2, "0");
    return Math.floor(seconds / 60) + ":" + pad(seconds % 60) + "." + pad(hundredths % 100);
  }

  function text(element, value) {
    const content = String(value);
    if (element.textContent !== content) element.textContent = content;
  }

  function record() {
    const value = read(mode);
    return Number.isFinite(value) && value >= 0 ? value : null;
  }

  function updateRun() {
    const elapsed = game?.elapsed ?? 0;
    const lines = game?.lines ?? 0;
    const best = record();
    const goal = mode === "ultra" ? elapsed : mode === "sprint" ? lines : lines % 10;
    const ratio = Math.min(1, goal / LIMITS[mode]);
    text(ui.score, number.format(game?.score ?? 0));
    text(ui.lines, lines);
    text(ui.level, game?.level ?? 1);
    text(ui["time-label"], mode === "ultra" ? t("Time left") : t("Time"));
    text(ui.time, timeText(mode === "ultra" ? R.ULTRA_TIME - elapsed : elapsed));
    text(ui["best-label"], mode === "sprint" ? t("Best time") : t("Best score"));
    text(ui.best, best === null ? "—" : mode === "sprint" ? timeText(best) : number.format(best));
    ui.progress.firstElementChild.style.transform = "scaleX(" + ratio + ")";
    ui.progress.setAttribute("aria-valuenow", Math.round(100 * ratio));
  }

  function updatePanel() {
    const ready = phase === "ready";
    const paused = phase === "paused";
    const finished = phase === "finished";
    const sprintComplete = game?.over === "sprint";
    text(ui["mode-label"], t(MODES[mode].name));
    text(ui.status, t(STATUS[phase]));
    ui.status.dataset.state = phase;
    text(ui.pause, paused ? t("Resume") : t("Pause"));
    ui.pause.disabled = ready || finished;
    ui.overlay.hidden = phase === "playing";
    modeButtons.forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.mode === mode));
    });
    ui.progress.setAttribute("aria-label", {
      marathon: t("Progress toward the next level"), sprint: t("Progress toward 40 lines"), ultra: t("Time elapsed"),
    }[mode]);
    if (ready) {
      text(ui["overlay-title"], t(MODES[mode].name));
      text(ui["overlay-detail"], t(MODES[mode].intro));
      text(ui.play.firstChild, t("Start run "));
    } else if (paused) {
      text(ui["overlay-title"], t("Paused"));
      text(ui["overlay-detail"], t("Resume when you’re ready."));
      text(ui.play.firstChild, t("Resume "));
    } else if (finished) {
      const title = { sprint: t("Sprint complete"), time: t("Time’s up"), "block-out": t("Top out"), "lock-out": t("Top out") };
      const result = sprintComplete ? timeText(game.elapsed) : number.format(game.score) + t(" points");
      text(ui["overlay-title"], title[game.over]);
      text(ui["overlay-detail"], result + (newRecord ? t(" · New best") : ""));
      text(ui.play.firstChild, t("Play again "));
    }
    if (phase !== "playing") text(ui.announcer, ui["overlay-title"].textContent);
    updateRun();
    updatePreviews();
    dirty = true;
  }

  function updateSound() {
    text(ui.sound, muted ? t("Sound off") : t("Sound on"));
    ui.sound.setAttribute("aria-pressed", String(!muted));
    if (!Audio || audioFailed) {
      text(ui.sound, t("Sound unavailable"));
      ui.sound.disabled = true;
    }
  }

  function unlockAudio() {
    if (!Audio || muted || audioFailed) return;
    try {
      if (!audio) {
        audio = new Audio();
        master = audio.createGain();
        master.gain.value = 0.45;
        master.connect(audio.destination);
      }
      if (audio.state === "suspended") audio.resume().catch(() => {});
    } catch {
      audioFailed = true;
      updateSound();
    }
  }

  function playSound(name, delay = 0) {
    if (!audio || muted || audio.state !== "running") return;
    const notes = SOUNDS[name];
    const quick = name === "move" || name === "turn" || name === "drop";
    notes.forEach((pitch, index) => {
      const now = audio.currentTime + delay + index * (quick ? 0.037 : 0.064);
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = quick ? "triangle" : "sine";
      oscillator.frequency.setValueAtTime(pitch, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(name === "move" ? 0.055 : 0.22, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (quick ? 0.061 : 0.125));
      oscillator.connect(gain);
      gain.connect(master);
      oscillator.start(now);
      oscillator.stop(now + (quick ? 0.07 : 0.14));
    });
  }

  function toggleSound() {
    muted = !muted;
    write("mute", muted);
    if (master) master.gain.value = muted ? 0 : 0.45;
    unlockAudio();
    updateSound();
    playSound("hold");
    if (phase === "playing" && document.activeElement === ui.sound) ui.board.focus({ preventScroll: true });
  }

  function tile(ctx, type, x, y, size, ghost = false) {
    const [main, light, shade] = COLORS[type];
    const inset = Math.max(0.8, size * 0.055);
    const side = size - inset * 2;
    x += inset;
    y += inset;
    if (ghost) {
      ctx.fillStyle = main + "20";
      ctx.strokeStyle = main + "b0";
      ctx.lineWidth = Math.max(1, size * 0.06);
      ctx.fillRect(x, y, side, side);
      ctx.strokeRect(x + 1, y + 1, side - 2, side - 2);
      return;
    }
    const bevel = Math.max(1, size * 0.09);
    ctx.fillStyle = shade;
    ctx.fillRect(x, y, side, side);
    ctx.fillStyle = main;
    ctx.fillRect(x + bevel, y + bevel, side - bevel * 2, side - bevel * 2);
    ctx.fillStyle = light;
    ctx.fillRect(x + bevel, y, side - bevel, bevel);
    ctx.fillRect(x, y, bevel, side - bevel);
  }

  function preview(canvas, type, label) {
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    canvas.setAttribute("aria-label", label + (type ? " " + type : t(" empty")));
    if (!type) {
      ctx.fillStyle = "#465660";
      ctx.fillRect(canvas.width / 2 - 7, canvas.height / 2, 14, 2);
      return;
    }
    const points = R.cells({ type, rotation: 0, x: 0, y: 0 });
    const minY = Math.min(...points.map(([, y]) => y));
    const wide = 1 + Math.max(...points.map(([x]) => x)) - Math.min(...points.map(([x]) => x));
    const high = 1 + Math.max(...points.map(([, y]) => y)) - minY;
    const minX = Math.min(...points.map(([x]) => x));
    const size = 18;
    const x0 = (canvas.width - wide * size) / 2;
    const y0 = (canvas.height - high * size) / 2;
    points.forEach(([x, y]) => tile(ctx, type, x0 + (x - minX) * size, y0 + (y - minY) * size, size));
  }

  function updatePreviews() {
    const types = [game?.held, ...(game?.next ?? [])];
    const signature = types.join(",");
    if (signature !== lastPreviews) {
      previews.forEach((canvas, i) => preview(canvas, types[i], i ? t("Next ") + i : t("Hold")));
      lastPreviews = signature;
    }
    ui["hold-panel"].dataset.used = String(game?.holdUsed ?? false);
  }

  function sizeBoard() {
    cellSize = Math.max(12, Math.round(ui.board.clientWidth * (window.devicePixelRatio || 1) / R.WIDTH));
    grid.width = ui.board.width = cellSize * R.WIDTH;
    grid.height = ui.board.height = cellSize * R.VISIBLE_ROWS;
    const bg = grid.getContext("2d");
    const gradient = bg.createLinearGradient(0, 0, 0, grid.height);
    gradient.addColorStop(0, "#0e1924");
    gradient.addColorStop(1, "#0a121b");
    bg.fillStyle = gradient;
    bg.fillRect(0, 0, grid.width, grid.height);
    bg.strokeStyle = "#233343";
    bg.lineWidth = Math.max(1, Math.round(cellSize * 0.033));
    bg.beginPath();
    for (let x = 1; x < R.WIDTH; x++) {
      bg.moveTo(x * cellSize + 0.5, 0);
      bg.lineTo(x * cellSize + 0.5, grid.height);
    }
    for (let y = 1; y < R.VISIBLE_ROWS; y++) {
      bg.moveTo(0, y * cellSize + 0.5);
      bg.lineTo(grid.width, y * cellSize + 0.5);
    }
    bg.stroke();
    dirty = true;
  }

  function drawCell(type, x, y, ghost) {
    if (y >= R.HIDDEN_ROWS) tile(context, type, x * cellSize, (y - R.HIDDEN_ROWS) * cellSize, cellSize, ghost);
  }

  function draw() {
    context.drawImage(grid, 0, 0);
    if (!game) {
      context.globalAlpha = 0.67;
      READY_STACK.forEach((row, i) => {
        for (const [x, type] of Array.from(row).entries()) {
          if (type !== ".") drawCell(type, x, R.HEIGHT - READY_STACK.length + i);
        }
      });
      context.globalAlpha = 1;
      return;
    }
    for (let y = R.HIDDEN_ROWS; y < R.HEIGHT; y++) {
      game.board[y].forEach((type, x) => { if (type) drawCell(type, x, y); });
    }
    const age = trail && game.elapsed - trail.time;
    if (trail && age < 130 && !reducedMotion.matches) {
      context.fillStyle = COLORS[trail.piece.type][0];
      context.globalAlpha = 0.20 * (1 - age / 130);
      for (const [x, y] of R.cells(trail.piece)) {
        const bottom = (y - R.HIDDEN_ROWS + 1) * cellSize;
        const height = trail.distance * cellSize;
        context.fillRect((x + 0.25) * cellSize, bottom - height, cellSize * 0.5, height);
      }
      context.globalAlpha = 1;
    }
    if (game.piece) {
      const target = R.landing(game.board, game.piece);
      if (target.y > game.piece.y) {
        R.cells(target).forEach(([x, y]) => drawCell(target.type, x, y, true));
      }
      R.cells(game.piece).forEach(([x, y]) => drawCell(game.piece.type, x, y));
    }
    if (effect && !reducedMotion.matches) {
      const age = game.elapsed - effect.time;
      if (age < 160) {
        context.fillStyle = "#edffbd";
        context.globalAlpha = 0.8 * (1 - age / 160);
        effect.cleared.forEach(({ y }) => context.fillRect(0, (y - R.HIDDEN_ROWS) * cellSize, grid.width, cellSize));
      }
      const progress = Math.min(1, age / 460);
      context.globalAlpha = (1 - progress) * 0.9;
      for (const part of effect.particles) {
        context.fillStyle = part.color;
        context.fillRect(
          (part.x + part.dx * progress) * cellSize,
          (part.y + part.dy * progress + 3 * progress ** 2) * cellSize,
          part.size * cellSize, part.size * cellSize,
        );
      }
      context.globalAlpha = 1;
    }
  }

  function showPlacement(event) {
    const { lines, spin, levelUp } = event;
    if (lines) {
      const particles = [];
      for (const { y, row } of event.cleared) {
        if (y < R.HIDDEN_ROWS) continue;
        row.forEach((type, x) => {
          for (let i = 0; i < 3; i++) {
            particles.push({
              x: x + Math.random(), y: y - R.HIDDEN_ROWS + Math.random(), color: COLORS[type][1],
              dx: (Math.random() - 0.5) * 4, dy: -Math.random() * 4, size: 0.07 + Math.random() * 0.09,
            });
          }
        });
      }
      effect = { time: game.elapsed, cleared: event.cleared, particles };
    }
    if (lines || spin) renderCallout(event, game.elapsed);
    if (spin) playSound("spin", 0.05);
    else if (lines) playSound(lines === 4 ? "tetris" : "clear", 0.05);
    if (levelUp) playSound("level", 0.27);
  }

  function renderCallout(event, time) {
    const { lines, spin, perfect, award, levelUp } = event;
    const lineName = ["", t("Single"), t("Double"), t("Triple"), t("Tetris")][lines];
    const name = spin ? (spin === "mini" ? t("Mini T-Spin") : t("T-Spin")) + (lines ? " " + lineName : "") : lineName;
    const detail = [];
    if (perfect) detail.push(t("Perfect clear"));
    if (award.boosted) detail.push(t("Back-to-back"));
    if (award.combo > 0) detail.push(t("Combo ×") + award.combo);
    if (levelUp) detail.push(t("Level ") + game.level);
    const title = document.createElement("b");
    const subtitle = document.createElement("span");
    title.textContent = name;
    subtitle.textContent = detail.join(" · ");
    ui.callout.replaceChildren(title, subtitle);
    text(ui.announcer, [name, ...detail].join(". "));
    message = { time, event };
  }

  function endRun() {
    phase = "finished";
    clearInputs();
    const old = record();
    if (mode === "sprint") {
      newRecord = game.over === "sprint" && (old === null || game.elapsed < old);
      if (newRecord) write(mode, game.elapsed);
    } else {
      newRecord = old === null || game.score > old;
      if (newRecord) write(mode, game.score);
    }
    playSound(game.over === "sprint" || game.over === "time" ? "complete" : "finish", 0.05);
    updatePanel();
    if (!document.hidden && document.hasFocus() && document.activeElement === ui.board) ui.play.focus();
  }

  function drainEvents() {
    for (const event of game.events.splice(0)) {
      if (event.type === "drop") {
        trail = { ...event, time: game.elapsed };
        playSound("drop");
      } else if (event.type === "lock") {
        showPlacement(event);
        updatePreviews();
      } else if (event.type === "finish") endRun();
      dirty = true;
    }
  }

  function resetEffects() {
    lastPreviews = "pending";
    effect = trail = message = null;
    ui.callout.replaceChildren();
    ui.callout.style.opacity = "1";
  }

  function start() {
    clearInputs();
    unlockAudio();
    game = new R.Game(mode);
    phase = "playing";
    previousTime = performance.now();
    newRecord = false;
    resetEffects();
    updatePanel();
    ui.board.focus({ preventScroll: true });
  }

  function pause() {
    if (phase === "playing") {
      phase = "paused";
      clearInputs();
      updatePanel();
    } else if (phase === "paused") {
      phase = "playing";
      previousTime = performance.now();
      updatePanel();
      ui.board.focus({ preventScroll: true });
    }
  }

  function selectMode(selected) {
    if (selected === mode) return;
    clearInputs();
    mode = selected;
    phase = "ready";
    game = null;
    newRecord = false;
    resetEffects();
    updatePanel();
  }

  function shift(action) {
    if (game.move(action === "left" ? -1 : 1)) {
      dirty = true;
      playSound("move");
    }
  }

  function advanceTo(now) {
    if (phase !== "playing") return;
    const target = game.elapsed + Math.max(0, now - previousTime);
    const oldPiece = game.piece;
    previousTime = Math.max(previousTime, now);
    while (!game.over && horizontal && nextRepeat <= target) {
      game.advance(Math.max(0, nextRepeat - game.elapsed));
      if (!game.over) shift(horizontal);
      nextRepeat += ARR;
    }
    if (!game.over) game.advance(Math.max(0, target - game.elapsed));
    if (oldPiece !== game.piece) dirty = true;
    drainEvents();
    updateRun();
  }

  function playOrResume() {
    if (phase === "paused") pause();
    else if (phase !== "playing") start();
  }

  function perform(action) {
    if (action === "play") playOrResume();
    else if (action === "sound") toggleSound();
    else if (action === "pause") pause();
    else if (action === "restart") start();
    else if (phase === "playing") {
      if (action === "drop") game.hardDrop();
      else if (action === "cw" || action === "ccw") {
        if (game.turn(action === "cw" ? 1 : -1)) playSound("turn");
      } else if (action === "hold" && game.hold()) {
        playSound("hold");
        updatePreviews();
      }
      dirty = true;
      drainEvents();
      updateRun();
    }
  }

  function updateDirections() {
    const actions = Array.from(pressed.values());
    const newest = actions.reverse().find((action) => action === "left" || action === "right") ?? null;
    if (newest !== horizontal) {
      horizontal = newest;
      nextRepeat = horizontal ? game.elapsed + DAS : Infinity;
      if (horizontal) shift(horizontal);
    }
    const wasSoft = game.soft;
    game.setSoftDrop(actions.includes("soft"));
    if (game.soft !== wasSoft) dirty = true;
  }

  function press(source, action) {
    if (pressed.has(source)) return;
    unlockAudio();
    advanceTo(performance.now());
    if (action === "left" || action === "right" || action === "soft") {
      if (phase === "playing") {
        pressed.set(source, action);
        updateDirections();
      }
    } else perform(action);
  }

  function release(source) {
    if (!pressed.has(source)) return;
    advanceTo(performance.now());
    pressed.delete(source);
    if (phase === "playing") updateDirections();
  }

  function clearInputs() {
    pressed.clear();
    horizontal = null;
    nextRepeat = Infinity;
    game?.setSoftDrop(false);
    touchButtons.forEach((button) => button.classList.remove("pressed"));
  }

  document.addEventListener("keydown", (event) => {
    if (event.metaKey || event.altKey || (event.ctrlKey && event.key !== "Control")) return;
    const startsRun = event.code === "Space" && (phase === "ready" || phase === "finished");
    const action = startsRun ? "play" : KEYS[event.code];
    if (!action) {
      if (event.code.startsWith("Arrow")) event.preventDefault();
      return;
    }
    if (event.code === "Space" || event.code === "Enter") {
      const control = event.target.closest?.("button, a");
      if (control && !(startsRun && control === ui.play)) return;
    }
    event.preventDefault();
    if (event.repeat) return;
    press(event.code, action);
  });
  document.addEventListener("keyup", (event) => release(event.code));
  ui.sound.addEventListener("click", toggleSound);
  ui.pause.addEventListener("click", () => {
    advanceTo(performance.now());
    if (phase === "playing" || phase === "paused") pause();
  });
  ui.play.addEventListener("click", playOrResume);
  modeButtons.forEach((button) => button.addEventListener("click", (event) => {
    selectMode(button.dataset.mode);
    if (event.detail > 0 && phase === "ready") ui.play.focus({ preventScroll: true });
  }));
  touchButtons.forEach((button) => {
    button.addEventListener("pointerdown", (event) => {
      if (event.button !== 0 || phase !== "playing") return;
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      button.classList.add("pressed");
      press("pointer:" + event.pointerId, button.dataset.action);
    });
    for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) {
      button.addEventListener(name, (event) => {
        button.classList.remove("pressed");
        release("pointer:" + event.pointerId);
      });
    }
    button.addEventListener("click", (event) => {
      if (event.detail !== 0 || phase !== "playing") return;
      const source = "button:" + button.dataset.action;
      press(source, button.dataset.action);
      release(source);
    });
  });
  function autoPause() {
    if (phase === "playing") pause();
  }
  window.addEventListener("blur", autoPause);
  document.addEventListener("visibilitychange", () => { if (document.hidden) autoPause(); });
  new ResizeObserver(sizeBoard).observe(ui.board);

  function frame() {
    advanceTo(performance.now());
    if (phase === "playing") {
      if (effect && game.elapsed - effect.time >= 460) {
        effect = null;
        dirty = true;
      }
      if (trail && game.elapsed - trail.time >= 130) {
        trail = null;
        dirty = true;
      }
      if (message) {
        const age = game.elapsed - message.time;
        if (age >= 1400) {
          message = null;
          ui.callout.replaceChildren();
        } else if (!reducedMotion.matches) {
          ui.callout.style.opacity = String(Math.min(1, (1400 - age) / 260));
          ui.callout.style.transform = "translateY(" + (-age * 0.015) + "px)";
        }
      }
    }
    if (dirty || (phase === "playing" && (effect || trail))) {
      draw();
      dirty = false;
    }
    requestAnimationFrame(frame);
  }

  resetEffects();
  updateSound();
  updatePanel();
  sizeBoard();
  requestAnimationFrame(frame);
  document.addEventListener("game-language-change", () => {
    updateSound();
    updatePanel();
    if (message) renderCallout(message.event, message.time);
  });
}());
