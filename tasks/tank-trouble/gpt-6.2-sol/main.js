(() => {
  "use strict";
  const { t } = window.GameLanguage;

  const { AI, Audio, Combat, Maze, Rules, View } = globalThis.ShellCircuit;
  const byId = id => document.getElementById(id);
  const PRESETS = { solo: ["human", "ai", "off"], duel: ["human", "human", "off"], trio: ["human", "human", "human"] };
  const CONTROLS = [
    { forward: ["KeyW"], back: ["KeyS"], left: ["KeyA"], right: ["KeyD"], shot: ["KeyQ"], label: ["W A S D", "Q"] },
    { forward: ["ArrowUp"], back: ["ArrowDown"], left: ["ArrowLeft"], right: ["ArrowRight"], shot: ["KeyM", "Enter"], label: ["↑ ← ↓ →", "M / Enter"] },
    { forward: ["KeyI"], back: ["KeyK"], left: ["KeyJ"], right: ["KeyL"], shot: ["KeyU"], label: ["I J K L", "U"] }
  ];
  const SOLO = { forward: ["KeyW", "ArrowUp"], back: ["KeyS", "ArrowDown"],
    left: ["KeyA", "ArrowLeft"], right: ["KeyD", "ArrowRight"], shot: ["Space"], label: ["W A S D / ↑ ← ↓ →", "Space"] };
  const BINDS = new Set([...CONTROLS, SOLO].flatMap(control =>
    [...control.forward, ...control.back, ...control.left, ...control.right, ...control.shot]));
  const CHIPS = ["red", "green", "blue"];
  const MODE_NAMES = { 0: "Free play", 5: "First to 5", 10: "First to 10" };
  const STEP = 1 / 120;
  const view = new View.ArenaView(byId("arena"));
  const audio = new Audio();
  const held = new Set();
  const pressed = new Set();
  let match = null;
  let preview = null;
  let paused = false;
  let hud = "";
  let accumulator = 0;
  let last = performance.now();

  function options() {
    return CHIPS.map((_, id) => ({ id, kind: byId(`slot-${id}`).value, skill: byId(`skill-${id}`).value }));
  }

  function bindings(tank, slots) {
    const humans = slots.filter(slot => slot.kind === "human");
    return tank.id === 0 && humans.length === 1 && slots.some(slot => slot.kind === "ai") ? SOLO : CONTROLS[tank.id];
  }

  function controlsMarkup(slots) {
    return slots.filter(slot => slot.kind === "human").map(slot => {
      const [drive, fire] = bindings(slot, slots).label;
      return `<div class="control-line"><i class="chip ${CHIPS[slot.id]}"></i>P${slot.id + 1} <kbd>${drive}</kbd><kbd>${t(fire)}</kbd></div>`;
    }).join("") || `<div class="control-line">${t("AI-only match")}</div>`;
  }

  function makePreview(slots) {
    const rng = seeded(1513);
    const maze = Maze.generate(9, 6, rng);
    const starts = Maze.spawns(maze, 3, rng);
    const active = slots.filter(slot => slot.kind !== "off");
    const tanks = active.map((slot, index) => ({
      ...starts[index], id: slot.id, angle: [0.18, 3.34, 4.69][index], alive: true, color: Combat.COLORS[slot.id]
    }));
    const pickups = [Maze.center(maze, 31), Maze.center(maze, 13)]
      .filter(point => tanks.every(tank => Math.hypot(point.x - tank.x, point.y - tank.y) > 80))
      .map((point, i) => ({ ...point, kind: i ? "homing" : "laser" }));
    return { maze, tanks, pickups, projectiles: [], time: 0, round: { phase: "preview" } };
  }

  function seeded(initial) {
    let state = initial;
    return () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
  }

  function updateSetup() {
    const slots = options();
    for (const slot of slots) byId(`skill-${slot.id}`).hidden = slot.kind !== "ai";
    for (const button of document.querySelectorAll("[data-preset]")) {
      button.setAttribute("aria-pressed", PRESETS[button.dataset.preset].every((kind, i) => kind === slots[i].kind));
    }
    const valid = slots.filter(slot => slot.kind !== "off").length >= 2;
    byId("start").disabled = !valid;
    byId("lobby-error").hidden = valid;
    byId("keys").innerHTML = controlsMarkup(slots);
    preview = makePreview(slots);
    hud = "";
  }

  function clearKeys() {
    held.clear();
    pressed.clear();
  }

  function startMatch() {
    const slots = options();
    if (slots.filter(slot => slot.kind !== "off").length < 2) return;
    audio.unlock();
    clearKeys();
    match = new Combat.Match(slots, Number(byId("format").value));
    paused = false;
    accumulator = 0;
    byId("lobby").hidden = true;
    byId("scoreboard").hidden = false;
    byId("match-tools").hidden = false;
    byId("score-format").textContent = t(MODE_NAMES[match.goal]);
    byId("keys").innerHTML = controlsMarkup(match.slots);
    byId("overlay-keys").innerHTML = controlsMarkup(match.slots);
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    hud = "";
    updateHud();
  }

  function setup() {
    match = null;
    paused = false;
    clearKeys();
    view.effects = [];
    byId("lobby").hidden = false;
    byId("scoreboard").hidden = true;
    byId("match-tools").hidden = true;
    byId("overlay").hidden = true;
    updateSetup();
    updateHud();
    byId("start").focus();
  }

  function togglePause() {
    if (!match || match.round.matchOver) return;
    paused = !paused;
    clearKeys();
    accumulator = 0;
    hud = "";
    updateHud();
    if (paused) byId("resume").focus();
    else if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }

  function input(tank, state, canAttack) {
    if (tank.kind === "ai") return AI.driver(tank, state, canAttack);
    const keys = bindings(tank, state.slots);
    return {
      drive: Number(keys.forward.some(code => held.has(code))) - Number(keys.back.some(code => held.has(code))),
      turn: Number(keys.right.some(code => held.has(code))) - Number(keys.left.some(code => held.has(code))),
      fire: keys.shot.some(code => held.has(code) || pressed.has(code)),
      press: keys.shot.some(code => pressed.has(code))
    };
  }

  function updateHud() {
    const state = match ?? preview;
    const phase = state.round.phase;
    const winner = state.round.winner;
    const stage = {
      ready: t("Round {0} · Get ready", state.number),
      live: t("Round {0} · Live", state.number),
      aftermath: t("Round {0} · Aftermath", state.number),
      result: winner === null ? t("Draw") : t("P{0} wins {1}", winner + 1, state.round.matchOver ? t("the match") : t("the round")),
      preview: t("Arena preview")
    };
    const label = paused ? t("Paused") : stage[phase];
    const seconds = phase === "ready" || phase === "aftermath" ? Math.max(0.1, state.round.deadline - state.time) : 0;
    const countdown = phase === "ready" ? Math.ceil(seconds) : seconds.toFixed(1);
    const ammo = state.tanks.map(tank => Rules.CAPACITY - Rules.shellCount(state.projectiles, tank.id));
    const weapons = state.tanks.map(tank => tank.weapon ?? (tank.burst ? "gatling" : null));
    const signature = JSON.stringify([label, state.maze.cols, state.maze.rows, countdown, ammo, weapons,
      state.tanks.map(tank => tank.alive), state.scores, paused, state.round.matchOver]);
    if (signature === hud) return;
    hud = signature;
    if (byId("arena-status").textContent !== label) byId("arena-status").textContent = label;
    byId("arena-size").textContent = t("{0} × {1} CELLS", state.maze.cols, state.maze.rows);
    byId("banner").hidden = paused || !!state.round.matchOver || !["ready", "aftermath", "result"].includes(phase);
    byId("banner-title").textContent = phase === "ready" ? t("Get ready") : phase === "aftermath" ? t("Aftermath") : label;
    byId("banner-detail").textContent = phase === "result" ? t("Next round soon") :
      phase === "aftermath" ? t("{0}s remaining", countdown) : countdown;
    byId("overlay").hidden = !paused && !state.round.matchOver;
    byId("overlay-title").textContent = paused ? t("Paused") : label;
    byId("overlay-detail").textContent = paused ? t("The round clock is stopped.") : t("Start another match or change the drivers.");
    byId("overlay-keys").hidden = !paused;
    byId("resume").textContent = paused ? t("Resume") : t("Play again");
    if (!match) return;
    const scores = state.tanks.map((tank, i) => {
      const pips = Array.from({ length: Rules.CAPACITY }, (_, j) =>
        `<i class="pip ${j < ammo[i] ? "ready" : ""}"></i>`).join("");
      const equipment = weapons[i] ? t(Combat.WEAPONS[weapons[i]].name) : t("Shells");
      const caption = !tank.alive ? t("Out") : tank.kind === "ai" ? t("AI · {0}", t(tank.skill)) : t("Player");
      return `<div class="score-row ${tank.alive ? "" : "out"}"><div class="score-top"><span class="score-name"><i class="chip ${CHIPS[tank.id]}"></i>P${tank.id + 1} · ${caption}</span>
        <strong>${state.scores[tank.id]}</strong></div><div class="ammo"><span>${equipment}</span><span class="pips" role="img" aria-label="${t("{0} of 5 shells available", ammo[i])}">${pips}</span></div></div>`;
    }).join("");
    if (byId("scores").innerHTML !== scores) byId("scores").innerHTML = scores;
  }

  function frame(now) {
    const elapsed = Math.min(0.075, (now - last) / 1000);
    last = now;
    if (!paused && match) {
      accumulator += elapsed;
      while (accumulator >= STEP) {
        match.step(STEP, input);
        pressed.clear();
        accumulator -= STEP;
        for (const event of match.drain()) {
          view.accept(event);
          audio.event(event);
        }
        view.animate(STEP);
      }
    }
    updateHud();
    view.draw(match ?? preview);
    requestAnimationFrame(frame);
  }

  document.querySelectorAll("[data-preset]").forEach(button => button.addEventListener("click", () => {
    PRESETS[button.dataset.preset].forEach((kind, i) => { byId(`slot-${i}`).value = kind; });
    updateSetup();
  }));
  byId("lobby").addEventListener("change", updateSetup);
  byId("lobby").addEventListener("submit", event => { event.preventDefault(); startMatch(); });
  byId("setup").addEventListener("click", setup);
  byId("overlay-setup").addEventListener("click", setup);
  byId("pause").addEventListener("click", togglePause);
  byId("restart").addEventListener("click", startMatch);
  byId("resume").addEventListener("click", () => paused ? togglePause() : startMatch());
  function updatePreferenceLabels() {
    byId("theme").lastChild.textContent = view.dark ? t(" Classic theme") : t(" Tactical theme");
    byId("sound").lastChild.textContent = audio.muted ? t(" Sound off") : t(" Sound on");
  }

  byId("theme").addEventListener("click", () => {
    view.dark = !view.dark;
    document.documentElement.dataset.theme = view.dark ? "dark" : "light";
    byId("theme").setAttribute("aria-pressed", view.dark);
    updatePreferenceLabels();
  });
  byId("sound").addEventListener("click", () => {
    audio.unlock();
    audio.setMuted(!audio.muted);
    byId("sound").setAttribute("aria-pressed", audio.muted);
    updatePreferenceLabels();
  });
  for (const canvas of document.querySelectorAll("[data-icon]")) {
    View.weaponIcon(canvas.getContext("2d"), canvas.dataset.icon, 11, 11, 1);
  }

  window.addEventListener("keydown", event => {
    if (!match) return;
    if (event.code === "Escape" && !event.repeat) {
      event.preventDefault();
      togglePause();
      return;
    }
    if (!BINDS.has(event.code) || event.ctrlKey || event.metaKey || event.altKey) return;
    if (paused || match.round.matchOver) {
      if (event.code.startsWith("Arrow") || (event.code === "Space" && event.target.tagName !== "BUTTON")) event.preventDefault();
      return;
    }
    event.preventDefault();
    held.add(event.code);
    if (!event.repeat) pressed.add(event.code);
  });
  window.addEventListener("keyup", event => held.delete(event.code));
  window.addEventListener("blur", clearKeys);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && match && !paused && !match.round.matchOver) togglePause();
  });

  updateSetup();
  updateHud();
  requestAnimationFrame(frame);
  document.addEventListener("game-language-change", () => {
    updatePreferenceLabels();
    const controls = controlsMarkup(match?.slots ?? options());
    byId("keys").innerHTML = controls;
    byId("overlay-keys").innerHTML = controls;
    if (match) byId("score-format").textContent = t(MODE_NAMES[match.goal]);
    hud = "";
    updateHud();
  });
})();
