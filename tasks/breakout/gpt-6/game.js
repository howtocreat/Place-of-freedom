(function () {
  "use strict";
  const { t, fromSource } = window.GameLanguage;


  const rules = globalThis.BreakoutRules;
  const { levels } = globalThis.BreakoutLevels;
  const audio = globalThis.BreakoutAudio.createAudio();
  const { WIDTH, HEIGHT, POWERUPS } = rules;
  const $ = id => document.getElementById(id);
  const canvas = $("field");
  const ctx = canvas.getContext("2d");
  const buttons = { sound: $("sound"), pause: $("pause"), action: $("action") };
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const STORAGE_KEY = "ember-breakout:gpt-6:v1";
  const STEP = 1 / 120;
  const digits = number => String(number).padStart(2, "0");
  const palette = {
    coral: ["#ea837e", "#a63d58", "#ffb4a3"],
    orange: ["#e99d71", "#a75149", "#ffc897"],
    gold: ["#e4c06d", "#9b7040", "#f9df96"],
    mint: ["#a8d989", "#547e5a", "#d8f3a8"],
    blue: ["#79c7d6", "#3d698d", "#a3e7ea"],
    purple: ["#ad91df", "#65508f", "#d4b8f8"],
    armor: ["#9a899f", "#554465", "#d9badf"],
    metal: ["#626481", "#35374e", "#898ca9"],
    bomb: ["#f58361", "#a43e53", "#ffba8e"],
  };

  function readRecord() {
    try {
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
      const safe = value => Number.isSafeInteger(value) && value >= 0 ? value : 0;
      return { score: safe(stored?.score), stage: safe(stored?.stage), muted: stored?.muted === true };
    } catch {
      return { score: 0, stage: 0, muted: false };
    }
  }

  const record = readRecord();
  let storageUsable = true;
  function saveRecord() {
    if (!storageUsable) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
    } catch {
      storageUsable = false;
    }
  }

  let state = rules.createGame();
  let paused = false;
  let pointer = null;
  let notice = null;
  let shake = 0;
  let lastOverlay = "";
  const keys = new Set();
  const trails = new Map();
  const particles = [];
  const rings = [];
  const levelButtons = [];
  const powerTiles = new Map();
  const moveKeys = ["ArrowLeft", "ArrowRight", "KeyA", "KeyD"];
  const gradientCache = new Map();
  const background = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  background.addColorStop(0, "#251c39");
  background.addColorStop(0.66, "#191629");
  background.addColorStop(1, "#1b1729");

  for (const [index, level] of levels.entries()) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "level";
    button.innerHTML = `<span class="number">${digits(index + 1)}</span><span>${fromSource(level.name)}</span><small aria-hidden="true">${t(level.label)}</small>`;
    button.addEventListener("click", () => {
      state = rules.createGame(index);
      paused = false;
      clearEffects();
      updateHud();
      canvas.focus({ preventScroll: true });
    });
    $("levels").append(button);
    levelButtons.push(button);
  }
  for (const [key, power] of Object.entries(POWERUPS)) {
    const tile = document.createElement("div");
    tile.className = "power";
    tile.style.setProperty("--power", power.color);
    tile.title = fromSource(power.title);
    tile.innerHTML = `<i aria-hidden="true">${power.icon}</i><span>${t(power.name)}</span>`;
    $("powers").append(tile);
    powerTiles.set(key, tile);
  }

  function setText(id, content) {
    const element = $(id);
    if (element.textContent !== content) element.textContent = content;
  }

  function updateSoundButton() {
    buttons.sound.setAttribute("aria-pressed", String(record.muted));
    buttons.sound.querySelector("b").textContent = record.muted ? t("Sound off") : t("Sound on");
  }

  function updateHud() {
    setText("score", String(state.score).padStart(6, "0"));
    setText("best", String(record.score).padStart(6, "0"));
    setText("lives", Array(state.lives).fill("◆").join(" ") || "—");
    if ($("lives").getAttribute("aria-label") !== t("Lives: {0}", state.lives)) {
      $("lives").setAttribute("aria-label", t("Lives: {0}", state.lives));
    }
    setText("stage-tag", t("Stage {0}", digits(state.level + 1)));
    setText("brick-count", t("Bricks {0} / {1}", state.remaining, state.total));
    setText("round", t("Loop {0}", state.round));
    const clearedStage = (record.stage - 1) % levels.length;
    const recordLabel = record.stage ? t("Loop {0} · {1}", Math.floor((record.stage - 1) / levels.length) + 1, digits(clearedStage + 1)) : "—";
    const recordValue = $("record").querySelector("strong");
    if (recordValue.textContent !== recordLabel) recordValue.textContent = recordLabel;
    $("combo").hidden = state.combo < 2;
    setText("combo", t("{0} hits · ×{1}", state.combo, rules.multiplier(state.combo)));
    for (const [index, button] of levelButtons.entries()) {
      const current = String(index === state.level);
      if (button.getAttribute("aria-current") !== current) button.setAttribute("aria-current", current);
    }
    const activeEffects = [];
    for (const [key, tile] of powerTiles) {
      const time = state.effects[key];
      tile.classList.toggle("active", time > 0);
      if (time > 0) activeEffects.push(t("{0} {1}s", fromSource(POWERUPS[key].title), Math.ceil(time)));
    }
    const aiming = state.balls.some(ball => ball.attached && ball.magnetic);
    setText("power-status", aiming ? t("Ball held by magnet · Click or press Space to launch") :
      activeEffects.join(" · ") || (notice ? notice.format() : t("Catch falling capsules with the paddle")));

    const phase = paused ? "paused" : state.phase;
    buttons.pause.disabled = phase === "cleared" || phase === "over";
    const pauseLabel = buttons.pause.querySelector("b");
    const pauseText = paused ? t("Resume") : t("Pause");
    if (pauseLabel.textContent !== pauseText) pauseLabel.textContent = pauseText;
    $("overlay").hidden = phase === "playing";
    const overlayKey = `${phase}/${state.level}/${state.round}/${state.lives}`;
    if (lastOverlay === overlayKey || phase === "playing") return;
    lastOverlay = overlayKey;
    const nextRound = state.level === levels.length - 1;
    const content = {
      serve: [fromSource(levels[state.level].name), t("Launch"), state.lives < 3 ? t("Lives left: {0}", state.lives) : ""],
      paused: [t("Paused"), t("Resume"), ""],
      cleared: [t("Stage cleared"), nextRound ? t("Start faster loop") : t("Next stage"), ""],
      over: [t("Game over"), t("Retry stage"), t("Score {0}", state.score.toLocaleString(window.GameLanguage.locale))],
    }[phase];
    setText("overlay-note", content[2] || t("Loop {0} · Stage {1}", state.round, digits(state.level + 1)));
    setText("overlay-title", content[0]);
    buttons.action.firstChild.textContent = `${content[1]} `;
  }

  function clearEffects() {
    trails.clear();
    particles.length = 0;
    rings.length = 0;
    notice = null;
    shake = 0;
  }

  function addSparks(event, amount, color) {
    const count = reducedMotion.matches ? Math.ceil(amount / 3) : amount;
    for (let index = 0; index < count; index++) {
      const angle = Math.random() * 2 * Math.PI;
      const speed = 28 + Math.random() * 155;
      const life = 0.18 + Math.random() * 0.35;
      particles.push({
        x: event.x, y: event.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        life, duration: life, size: 1.4 + Math.random() * 3.1, color,
      });
    }
    if (particles.length > 300) particles.splice(0, particles.length - 300);
  }

  function consumeEvents() {
    const sounded = new Set();
    let brickSound;
    for (const event of state.events) {
      if (event.type === "brick") {
        brickSound = event;
        const [color] = palette[event.kind] || palette[event.color];
        addSparks(event, event.broken ? 10 : 4, color);
      } else if (!sounded.has(event.type)) {
        audio.play(event);
        sounded.add(event.type);
      }
      if (event.type === "blast") {
        addSparks(event, 22, "#ffb676");
        rings.push({ x: event.x, y: event.y, life: 0.34 });
        if (!reducedMotion.matches) shake = 4.5;
      }
      if (event.type === "metal") addSparks(event, 5, "#babde7");
      if (event.type === "paddle") {
        addSparks(event, 5, "#edfc9d");
        if (event.magnetic) notice = { format: () => t("Ball caught"), time: 2 };
      }
      if (event.type === "pickup") notice = { format: () => t("Picked up {0}", t(POWERUPS[event.key].name)), time: 2.2 };
      if (event.type === "clear") {
        const cleared = (state.round - 1) * levels.length + state.level + 1;
        record.stage = Math.max(cleared, record.stage);
        saveRecord();
      }
      if (event.type === "loss") trails.clear();
    }
    if (brickSound) audio.play(brickSound);
    if (state.score > record.score) {
      record.score = state.score;
      saveRecord();
    }
    state.events.length = 0;
  }

  function updateEffects(dt) {
    shake = Math.max(0, shake - 18 * dt);
    if (notice) {
      notice.time -= dt;
      if (notice.time <= 0) notice = null;
    }
    for (let index = particles.length - 1; index >= 0; index--) {
      const particle = particles[index];
      particle.life -= dt;
      if (particle.life <= 0) {
        particles.splice(index, 1);
        continue;
      }
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 175 * dt;
    }
    for (let index = rings.length - 1; index >= 0; index--) {
      rings[index].life -= dt;
      if (rings[index].life <= 0) rings.splice(index, 1);
    }
    const ids = new Set();
    for (const ball of state.balls) {
      if (ball.attached) continue;
      ids.add(ball.id);
      const trail = trails.get(ball.id) || [];
      trail.push({ x: ball.x, y: ball.y });
      if (trail.length > (reducedMotion.matches ? 4 : 9)) trail.shift();
      trails.set(ball.id, trail);
    }
    for (const id of trails.keys()) if (!ids.has(id)) trails.delete(id);
  }

  function rounded(x, y, w, h, radius) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
  }

  function dot(x, y, radius) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawBoard() {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.strokeStyle = "#7e6e941d";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 23.5; x < WIDTH; x += 38) {
      ctx.moveTo(x, 43);
      ctx.lineTo(x, HEIGHT);
    }
    for (let y = 43.5; y < HEIGHT; y += 38) {
      ctx.moveTo(0, y);
      ctx.lineTo(WIDTH, y);
    }
    ctx.stroke();
    ctx.fillStyle = "#514464";
    ctx.fillRect(0, 42, WIDTH, 1);
    ctx.fillStyle = "#d8888528";
    ctx.fillRect(0, 551, WIDTH, 2);
    ctx.fillStyle = "#d8888563";
    for (let x = 12; x < WIDTH; x += 19) ctx.fillRect(x, 551, 8, 2);
  }

  function drawBrick(brick) {
    const { x, y, w, h, hp, maxHp, kind } = brick;
    const damaged = kind === "armor" && hp < maxHp;
    const colors = kind === "armor" && !damaged ? palette.armor : palette[kind] || palette[brick.color];
    const [light, shade, edge] = colors;
    const gradientKey = `${y}/${light}`;
    let fill = gradientCache.get(gradientKey);
    if (!fill) {
      fill = ctx.createLinearGradient(0, y, 0, y + h);
      fill.addColorStop(0, light);
      fill.addColorStop(0.78, light);
      fill.addColorStop(0.81, shade);
      fill.addColorStop(1, shade);
      gradientCache.set(gradientKey, fill);
    }
    rounded(x, y + 3, w, h, 4);
    ctx.fillStyle = "#100d1e";
    ctx.fill();
    rounded(x, y, w, h, 4);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.fillStyle = edge;
    ctx.fillRect(x + 5, y + 2, w - 10, 1.5);
    if (kind === "metal") {
      ctx.fillStyle = "#24263a";
      dot(x + 7, y + 10, 2.4);
      dot(x + w - 7, y + 10, 2.4);
      ctx.strokeStyle = edge;
      ctx.beginPath();
      for (let offset = 21; offset < 34; offset += 5) {
        ctx.moveTo(x + offset - 2, y + 13);
        ctx.lineTo(x + offset + 3, y + 7);
      }
      ctx.stroke();
    }
    if (kind === "armor") {
      ctx.fillStyle = "#2b2141";
      for (let pip = 0; pip < maxHp; pip++) {
        const at = x + w / 2 - (maxHp - 1) * 5 + pip * 10;
        ctx.globalAlpha = pip < hp ? 0.9 : 0.24;
        dot(at, y + 10, 2);
      }
      ctx.globalAlpha = 1;
      if (damaged) {
        ctx.strokeStyle = "#372544";
        ctx.lineWidth = maxHp - hp > 1 ? 2 : 1.2;
        ctx.beginPath();
        ctx.moveTo(x + 11, y + 1);
        ctx.lineTo(x + 16, y + 8);
        ctx.lineTo(x + 12, y + 13);
        ctx.lineTo(x + 19, y + h);
        if (maxHp - hp > 1) {
          ctx.moveTo(x + 40, y + 1);
          ctx.lineTo(x + 33, y + 10);
          ctx.lineTo(x + 41, y + h);
        }
        ctx.stroke();
      }
    }
    if (kind === "bomb") {
      ctx.fillStyle = "#4f223a";
      ctx.font = "bold 15px Segoe UI Symbol, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦", x + w / 2, y + h / 2);
    }
  }

  function drawPaddle() {
    const { x, y, w, h } = state.paddle;
    const left = x - w / 2;
    const laser = state.effects.laser > 0;
    const magnet = state.effects.magnet > 0;
    const fill = laser ? "#ff88c4" : magnet ? "#c3a7ff" : "#edf99e";
    ctx.fillStyle = "#100b1a";
    rounded(left, y + 4, w, h, 5);
    ctx.fill();
    ctx.fillStyle = fill;
    rounded(left, y, w, h, 5);
    ctx.fill();
    ctx.fillStyle = "#251f35";
    ctx.fillRect(left + 12, y + 8, w - 24, 3);
    ctx.fillRect(x - 2, y + 4, 4, 2);
    if (laser) {
      ctx.fillStyle = "#ffc2e2";
      for (const end of [left + 8, left + w - 8]) {
        rounded(end - 4, y - 8, 8, 13, 2);
        ctx.fill();
      }
    }
  }

  function drawBall(ball) {
    const fire = state.effects.fire > 0;
    const trail = trails.get(ball.id) || [];
    ctx.fillStyle = fire ? "#ff9160" : "#d9c2ff";
    for (const [index, point] of trail.entries()) {
      const fraction = (index + 1) / (trail.length + 1);
      ctx.globalAlpha = fraction * 0.31;
      dot(point.x, point.y, ball.r * (0.22 + fraction * 0.63));
    }
    ctx.globalAlpha = 1;
    if (ball.attached) {
      const aim = rules.launchVector(state, ball);
      ctx.fillStyle = "#f1fe9b";
      for (let index = 1; index <= 5; index++) {
        ctx.globalAlpha = 0.75 - index * 0.11;
        dot(ball.x + aim.vx * index * 0.024, ball.y + aim.vy * index * 0.024, 1.8);
      }
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = fire ? "#ff9a68" : "#ffecce";
    dot(ball.x, ball.y, ball.r);
    ctx.fillStyle = fire ? "#fff5bc" : "#fffaf0";
    dot(ball.x - 1.5, ball.y - 1.8, ball.r * 0.46);
  }

  function drawCapsule(capsule) {
    const { x, y, key } = capsule;
    const { color, icon, name } = POWERUPS[key];
    rounded(x - 36, y - 9, 72, 18, 9);
    ctx.fillStyle = "#292034";
    ctx.fill();
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.fillStyle = color;
    dot(x - 26, y, 5.8);
    ctx.fillStyle = "#24202e";
    ctx.font = "bold 9px Segoe UI Symbol, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(icon, x - 26, y);
    ctx.fillStyle = color;
    ctx.font = "bold 9.5px Segoe UI, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(t(name), x - 17, y, 49);
  }

  function render() {
    ctx.setTransform(canvas.width / WIDTH, 0, 0, canvas.height / HEIGHT, 0, 0);
    drawBoard();
    ctx.save();
    if (shake > 0) ctx.translate((Math.random() - 0.5) * shake * 2, (Math.random() - 0.5) * shake);
    for (const brick of state.bricks) if (brick.hp > 0) drawBrick(brick);
    for (const capsule of state.capsules) drawCapsule(capsule);
    ctx.fillStyle = "#ffb2d9";
    for (const shot of state.shots) ctx.fillRect(shot.x - 1.5, shot.y, 3, 13);
    drawPaddle();
    for (const ball of state.balls) drawBall(ball);
    for (const ring of rings) {
      ctx.globalAlpha = ring.life / 0.34;
      ctx.strokeStyle = "#ffb995";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, 8 + 110 * (0.34 - ring.life), 0, Math.PI * 2);
      ctx.stroke();
    }
    for (const spark of particles) {
      ctx.globalAlpha = spark.life / spark.duration;
      ctx.fillStyle = spark.color;
      ctx.fillRect(spark.x, spark.y, spark.size, spark.size);
    }
    ctx.restore();
  }

  function canMove() {
    return !paused && (state.phase === "serve" || state.phase === "playing");
  }

  function performAction() {
    if (document.hidden) return;
    audio.unlock();
    if (paused) {
      paused = false;
    } else {
      const phase = state.phase;
      rules.action(state);
      if (phase === "cleared" || phase === "over") clearEffects();
    }
    consumeEvents();
    updateHud();
  }

  function togglePause() {
    if (paused) return performAction();
    if (!canMove()) return;
    paused = true;
    keys.clear();
    pointer = null;
    updateHud();
  }

  function loseFocus() {
    if (state.phase === "playing" && !paused) togglePause();
    keys.clear();
    pointer = null;
  }

  buttons.action.addEventListener("click", performAction);
  buttons.pause.addEventListener("click", togglePause);
  buttons.sound.addEventListener("click", () => {
    record.muted = !record.muted;
    audio.setMuted(record.muted);
    saveRecord();
    updateSoundButton();
  });
  window.addEventListener("keydown", event => {
    if (moveKeys.includes(event.code)) {
      event.preventDefault();
      keys.add(event.code);
    } else if (event.code === "Space") {
      if (event.target instanceof HTMLButtonElement && event.target.matches(":focus-visible") &&
          event.target !== buttons.action) return;
      event.preventDefault();
      keys.add("Space");
      if (!event.repeat) performAction();
    } else if ((event.code === "KeyP" || event.code === "Escape") && !event.repeat) {
      event.preventDefault();
      togglePause();
    }
  });
  window.addEventListener("keyup", event => keys.delete(event.code));
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) loseFocus();
  });
  window.addEventListener("blur", loseFocus);

  function movePointer(event) {
    if (!canMove()) return;
    const rect = canvas.getBoundingClientRect();
    rules.setPaddle(state, (event.clientX - rect.left) * WIDTH / rect.width);
  }

  canvas.addEventListener("pointerdown", event => {
    if (event.button !== 0 || !event.isPrimary) return;
    event.preventDefault();
    canvas.focus({ preventScroll: true });
    audio.unlock();
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, dragged: false };
    canvas.setPointerCapture(event.pointerId);
    movePointer(event);
  });
  canvas.addEventListener("pointermove", event => {
    if (!event.isPrimary) return;
    if (pointer?.id === event.pointerId) {
      if (Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) > 9) pointer.dragged = true;
      movePointer(event);
    } else if (event.pointerType === "mouse") {
      movePointer(event);
    }
  });
  canvas.addEventListener("pointerup", event => {
    if (pointer?.id !== event.pointerId) return;
    const tapped = !pointer.dragged;
    pointer = null;
    if (tapped) performAction();
  });
  canvas.addEventListener("lostpointercapture", () => { pointer = null; });
  canvas.addEventListener("pointercancel", () => { pointer = null; });

  let previous = performance.now();
  let accumulator = 0;
  function frame(now) {
    const elapsed = Math.min(0.05, Math.max(0, (now - previous) / 1000));
    previous = now;
    if (!paused) {
      const direction = Number(keys.has("ArrowRight") || keys.has("KeyD")) -
        Number(keys.has("ArrowLeft") || keys.has("KeyA"));
      if (canMove() && direction) rules.setPaddle(state, state.paddle.x + direction * 780 * elapsed);
      accumulator += elapsed;
      while (accumulator >= STEP) {
        if (state.phase === "playing" && state.effects.laser > 0 && keys.has("Space")) rules.action(state);
        rules.step(state, STEP, Math.random);
        accumulator -= STEP;
      }
      consumeEvents();
      updateEffects(elapsed);
    } else {
      accumulator = 0;
    }
    updateHud();
    render();
    requestAnimationFrame(frame);
  }

  audio.setMuted(record.muted);
  updateSoundButton();
  updateHud();
  requestAnimationFrame(frame);
  document.addEventListener("game-language-change", () => {
    lastOverlay = "";
    for (const [index, button] of levelButtons.entries()) {
      button.children[1].textContent = fromSource(levels[index].name);
      button.lastElementChild.textContent = t(levels[index].label);
    }
    for (const [key, tile] of powerTiles) {
      tile.title = fromSource(POWERUPS[key].title);
      tile.lastElementChild.textContent = t(POWERUPS[key].name);
    }
    updateSoundButton();
    updateHud();
  });
})();
