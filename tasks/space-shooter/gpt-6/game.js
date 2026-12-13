(() => {
  "use strict";

  const R = StarRules;
  const B = StarBattle;
  const $ = id => document.getElementById(id);
  const dom = Object.fromEntries([...document.querySelectorAll("[id]")].map(element => [element.id, element]));
  const routes = [...document.querySelectorAll(".route li")];
  const staticText = [...document.querySelectorAll("[data-text], [data-aria]")];
  const pips = [...dom.powerPips.children];
  const stageCount = StarCampaign.stages.length;
  const key = "place-of-freedom.starfall.records.v1";
  const directions = {
    left: ["ArrowLeft", "KeyA"], right: ["ArrowRight", "KeyD"], up: ["ArrowUp", "KeyW"], down: ["ArrowDown", "KeyS"]
  };
  const moveKeys = new Set(Object.values(directions).flat());
  const commandKeys = new Set(["Space", "KeyZ", "KeyC", "KeyP", "Escape", "KeyX", "ShiftLeft", "ShiftRight"]);
  const keys = new Set();
  const audio = StarAudio.create();
  const view = StarView.create(dom.arena, matchMedia("(prefers-reduced-motion: reduce)").matches);
  const STEP = 1 / 120;
  let state = B.create();
  let mode = "title";
  let lang = new URLSearchParams(location.search).get("lang") === "zh-CN" ? "zh-CN" : "en";
  let language = StarStrings[lang];
  let muted = false;
  let autoFire = true;
  let pointer = null;
  let touchId = null;
  let queuedBomb = false;
  let last = 0;
  let accumulator = 0;
  let uiElapsed = 0;
  let announceFor = 0;
  let phaseFor = 0;
  let saved = loadRecords();
  let stored = JSON.stringify(saved);

  function loadRecords() {
    let raw = {};
    try { raw = JSON.parse(localStorage.getItem(key)) ?? {}; } catch {}
    const value = name => Number.isSafeInteger(raw[name]) && raw[name] >= 0 ? raw[name] : 0;
    return { score: value("score"), stages: value("stages"), combo: value("combo") };
  }

  function records(write = false) {
    saved.score = Math.max(saved.score, state.score);
    saved.stages = Math.max(saved.stages, state.cleared);
    saved.combo = Math.max(saved.combo, state.bestCombo);
    if (write) {
      const serialized = JSON.stringify(saved);
      if (serialized !== stored) {
        try { localStorage.setItem(key, serialized); } catch {}
        stored = serialized;
      }
    }
  }

  const pad = value => String(value).padStart(2, "0");
  const score = value => String(value).padStart(6, "0");
  const set = (element, text) => { if (element.textContent !== text) element.textContent = text; };
  const pressed = (element, value) => { if (element.getAttribute("aria-pressed") !== String(value)) element.setAttribute("aria-pressed", value); };

  function translate() {
    language = StarStrings[lang];
    document.documentElement.lang = lang;
    document.title = language.page;
    for (const element of staticText) {
      if (element.dataset.text) set(element, language[element.dataset.text]);
      if (element.dataset.aria) element.setAttribute("aria-label", language[element.dataset.aria]);
    }
    set(dom.language, lang === "en" ? "简体中文" : "English");
    dom.language.lang = lang === "en" ? "zh-CN" : "en";
    dom.language.title = lang === "en" ? "Switch to Simplified Chinese" : "切换为英语";
    dom.mute.title = muted ? language.soundOn : language.soundOff;
    dom.auto.title = autoFire ? language.autoOff : language.autoOn;
    dom.tests.href = "tests.html?lang=" + lang;
    renderHud();
    showOverlay();
  }

  function showOverlay() {
    dom.overlay.hidden = mode === "play";
    if (mode === "play") return;
    const options = {
      title: [language.launch, language.title, language.titleCopy, language.start],
      pause: [language.campaign, language.paused, language.pauseCopy, language.resume],
      over: [language.campaign, language.gameOver, language.scoreLine + " " + state.score + " · " + language.stagesLine + " " + state.cleared, language.retry],
      victory: [language.campaign, language.victory, language.victoryCopy, language.endless]
    };
    const [eyebrow, title, copy, button] = options[mode];
    set(dom.overlayEyebrow, eyebrow);
    set(dom.overlayTitle, title);
    set(dom.overlayCopy, copy);
    dom.primary.firstChild.nodeValue = button + " ";
  }

  function renderHud() {
    records();
    const stage = B.stageData(state);
    set(dom.score, score(state.score));
    set(dom.fieldScore, score(state.score));
    set(dom.bestScore, score(saved.score));
    set(dom.bestCombo, String(saved.combo));
    set(dom.bestStages, String(saved.stages));
    set(dom.chain, state.chain.count + " · ×" + state.chain.multiplier);
    dom.chainFill.style.transform = "scaleX(" + state.chain.timer / R.COMBO_TIME + ")";
    set(dom.stageNumber, pad(state.stage + 1));
    set(dom.sector, language[stage.id]);
    set(dom.lives, pad(state.ship.lives));
    set(dom.bombs, pad(state.ship.bombs));
    const loopStatus = state.cleared >= stageCount ? language.loopAvailable : language.loopHint;
    set(dom.loopReadout, state.loop ? language.loop + " " + (state.loop + 1) + " · " + language.loopHintActive : loopStatus);
    const stagesThisLoop = state.cleared - state.loop * stageCount;
    for (let i = 0; i < stageCount; i++) {
      const active = i === state.stage;
      routes[i].classList.toggle("current", active);
      routes[i].classList.toggle("cleared", i < stagesThisLoop);
      if (active) routes[i].setAttribute("aria-current", "step");
      else routes[i].removeAttribute("aria-current");
    }
    set(dom.mute, muted ? language.soundOff : language.soundOn);
    set(dom.auto, autoFire ? language.autoOn : language.autoOff);
    pressed(dom.mute, muted);
    pressed(dom.auto, autoFire);
    set(dom.pause, mode === "pause" ? language.resume : language.pause);
    dom.pause.disabled = mode !== "play" && mode !== "pause";
    dom.bomb.disabled = mode !== "play" || state.ship.bombs < 1 || state.scene === "clear";
    set(dom.power, language.powerLevel + " " + state.ship.power);
    dom.powerPips.classList.toggle("blue", state.ship.weapon === "blue");
    pips.forEach((pip, i) => pip.classList.toggle("active", i < state.ship.power));
    pressed(dom.red, state.ship.weapon === "red");
    pressed(dom.blue, state.ship.weapon === "blue");
    set(dom.weaponDescription, state.ship.weapon === "red" ? language.redInfo : language.blueInfo);
    set(dom.wings, state.ship.wings + " / 2");
    set(dom.shield, state.ship.shield ? language.shieldOn : language.shieldOff);

    dom.bossHud.hidden = state.scene !== "boss";
    if (!dom.bossHud.hidden) {
      set(dom.bossName, language[stage.boss]);
      set(dom.bossPhase, state.boss.phase === 1 ? language.phase1 : language.phase2);
      dom.bossFill.style.transform = "scaleX(" + state.boss.hp / state.boss.maxHp + ")";
    }

    const warning = state.scene === "warning";
    const clear = state.scene === "clear";
    dom.announcement.hidden = mode !== "play" || (!warning && !clear && !announceFor && !phaseFor);
    dom.announcement.classList.toggle("warning", warning);
    if (!dom.announcement.hidden) {
      set(dom.announcementMain, warning ? language.warning : clear ? language.sectorClear :
        phaseFor ? language.phase2 : language.stage + " " + pad(state.stage + 1));
      set(dom.announcementSub, warning ? language.incoming + " · " + language[stage.boss] :
        phaseFor ? language[stage.boss] : language[stage.id]);
    }
  }

  function clearInput() {
    keys.clear();
    pointer = null;
    touchId = null;
    queuedBomb = false;
  }

  function setMode(next, focus = true) {
    mode = next;
    clearInput();
    accumulator = 0;
    last = 0;
    records(true);
    renderHud();
    showOverlay();
    if (focus) (mode === "play" ? dom.arena : dom.primary).focus({ preventScroll: true });
  }

  function run() {
    audio.unlock();
    if (mode === "pause") {
      setMode("play");
    } else if (mode === "victory") {
      if (B.continueEndless(state)) announceFor = 2.5;
      phaseFor = 0;
      setMode("play");
    } else if (mode !== "play") {
      state = B.create();
      view.reset();
      announceFor = 2.5;
      phaseFor = 0;
      setMode("play");
    }
  }

  function togglePause(focus = true) {
    if (mode === "play") setMode("pause", focus);
    else if (mode === "pause") run();
  }

  function setWeapon(weapon) {
    state.ship.weapon = weapon;
    renderHud();
  }

  function queueBomb() {
    if (mode === "play" && state.scene !== "clear") queuedBomb = true;
  }

  const axis = options => Number(options.some(code => keys.has(code)));
  function input() {
    const controls = {
      x: axis(directions.right) - axis(directions.left), y: axis(directions.down) - axis(directions.up),
      target: pointer, fire: autoFire || keys.has("Space") || keys.has("KeyZ"), bomb: queuedBomb
    };
    queuedBomb = false;
    return controls;
  }

  function consume(events) {
    for (const event of events) {
      view.effect(event);
      audio.play(event);
      if (event.type === "stage") announceFor = 2.4;
      if (event.type === "phase") phaseFor = 1.35;
      if (event.type === "clear" || event.type === "over") records(true);
    }
  }

  function frame(now) {
    const dt = last ? Math.min(0.10, (now - last) / 1000) : 0;
    last = now;
    if (mode === "play") {
      accumulator += dt;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        announceFor = Math.max(0, announceFor - STEP);
        phaseFor = Math.max(0, phaseFor - STEP);
        consume(B.update(state, input(), STEP));
        if (state.scene === "over" || state.scene === "victory") {
          setMode(state.scene);
          break;
        }
      }
      uiElapsed += dt;
      if (uiElapsed >= 0.055) {
        uiElapsed = 0;
        renderHud();
      }
    }
    if (mode !== "pause") view.draw(state, mode === "play" || mode === "title" ? dt : 0, mode);
    requestAnimationFrame(frame);
  }

  dom.arena.tabIndex = -1;
  dom.primary.addEventListener("click", run);
  dom.pause.addEventListener("click", () => togglePause());
  dom.bomb.addEventListener("click", () => { queueBomb(); dom.arena.focus({ preventScroll: true }); });
  dom.auto.addEventListener("click", () => { autoFire = !autoFire; translate(); });
  dom.mute.addEventListener("click", () => { muted = !muted; audio.setMuted(muted); if (!muted) audio.unlock(); translate(); });
  dom.language.addEventListener("click", () => { lang = lang === "en" ? "zh-CN" : "en"; translate(); });
  dom.red.addEventListener("click", () => setWeapon("red"));
  dom.blue.addEventListener("click", () => setWeapon("blue"));

  document.addEventListener("keydown", event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const { code } = event;
    if (code === "Enter" && mode !== "play" && !event.repeat && !event.target.closest("button, a")) {
      event.preventDefault();
      run();
      return;
    }
    if (!moveKeys.has(code) && !commandKeys.has(code)) return;
    if (code === "Space" && event.target.closest("button, a")) return;
    if (mode !== "play" && code !== "KeyP" && code !== "Escape") return;
    event.preventDefault();
    if (moveKeys.has(code)) {
      pointer = null;
      keys.add(code);
    } else if (code === "Space" || code === "KeyZ") {
      keys.add(code);
    } else if (!event.repeat) {
      if (code === "KeyX" || code.startsWith("Shift")) queueBomb();
      if (code === "KeyP" || code === "Escape") togglePause();
      if (code === "KeyC") setWeapon(state.ship.weapon === "red" ? "blue" : "red");
    }
  });
  document.addEventListener("keyup", event => keys.delete(event.code));
  window.addEventListener("blur", () => { if (mode === "play") togglePause(false); else clearInput(); });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (mode === "play") togglePause(false);
      records(true);
    }
  });
  window.addEventListener("pagehide", () => records(true));
  window.setInterval(() => records(true), 1500);

  function aim(event) {
    if (mode !== "play" || (event.pointerType !== "mouse" && touchId !== event.pointerId)) return;
    const box = dom.arena.getBoundingClientRect();
    pointer = {
      x: (event.clientX - box.left) * R.WIDTH / box.width,
      y: (event.clientY - box.top) * R.HEIGHT / box.height - (event.pointerType === "mouse" ? 0 : 44)
    };
  }
  dom.arena.addEventListener("pointerdown", event => {
    if (event.button !== 0 || mode !== "play") return;
    event.preventDefault();
    if (event.pointerType !== "mouse") {
      if (touchId !== null) return;
      touchId = event.pointerId;
      dom.arena.setPointerCapture(event.pointerId);
    }
    aim(event);
  });
  dom.arena.addEventListener("pointermove", aim);
  dom.arena.addEventListener("pointerleave", event => { if (event.pointerType === "mouse") pointer = null; });
  for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) {
    dom.arena.addEventListener(name, event => {
      if (touchId === event.pointerId) { touchId = null; pointer = null; }
    });
  }
  dom.arena.addEventListener("contextmenu", event => {
    if (mode === "play") { event.preventDefault(); queueBomb(); }
  });

  translate();
  requestAnimationFrame(frame);
})();
