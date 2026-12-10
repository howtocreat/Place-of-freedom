(function () {
  'use strict';
  const { t, fromSource } = window.GameLanguage;


  var EngineAPI = window.FlappyNeon.Engine;
  var AudioAPI = window.FlappyNeon.Audio;
  var RendererAPI = window.FlappyNeon.Renderer;

  var STORAGE_KEY = 'flappy_neon_classic_v1';

  // Safe localStorage wrapper with in-memory fallback (works cleanly on file:// and private modes)
  var memoryStore = {};
  function loadPrefs() {
    var fallback = {
      bestScores: { relax: 0, classic: 0, master: 0 },
      mode: 'classic',
      skin: 'canary',
      themeMode: 'auto',
      muted: false
    };
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      var parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        if (parsed.bestScores && typeof parsed.bestScores === 'object') {
          ['relax', 'classic', 'master'].forEach(function (k) {
            var n = Number(parsed.bestScores[k]);
            if (Number.isFinite(n) && n >= 0) {
              fallback.bestScores[k] = Math.floor(n);
            }
          });
        }
        if (EngineAPI.MODES[parsed.mode]) fallback.mode = parsed.mode;
        if (typeof parsed.skin === 'string') fallback.skin = parsed.skin;
        if (RendererAPI.THEME_MODES.indexOf(parsed.themeMode) !== -1) fallback.themeMode = parsed.themeMode;
        if (typeof parsed.muted === 'boolean') fallback.muted = parsed.muted;
      }
    } catch (e) {
      if (memoryStore.prefs) return memoryStore.prefs;
    }
    return fallback;
  }

  function savePrefs(prefs) {
    memoryStore.prefs = prefs;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch (e) {
      // Gracefully keep in-memory store
    }
  }

  // Crisp inline SVG icons (zero external icon font deps)
  var ICONS = {
    soundOn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" stroke="none"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.8 5.5a9.2 9.2 0 0 1 0 13"/></svg>',
    soundOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" stroke="none"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4.5" height="14" rx="1.4"/><rect x="13.5" y="5" width="4.5" height="14" rx="1.4"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><polygon points="7 5 19 12 7 19 7 5"/></svg>',
    themeAuto: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>',
    themeMoon: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M20.2 14.8A8.5 8.5 0 0 1 9.2 3.8a8.5 8.5 0 1 0 11 11z"/></svg>',
    themeSunset: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 10V3"/><path d="m4.93 10.93 1.41 1.41"/><path d="m19.07 10.93-1.41 1.41"/><path d="M17 18a5 5 0 0 0-10 0"/><path d="M3 18h18"/><path d="M6 21h12"/></svg>'
  };

  var THEME_META = {
    auto: { label: '自动', icon: ICONS.themeAuto },
    day: { label: '晴昼', icon: ICONS.themeAuto },
    sunset: { label: '暮金', icon: ICONS.themeSunset },
    night: { label: '星夜', icon: ICONS.themeMoon },
    dawn: { label: '晨曦', icon: ICONS.themeSunset }
  };

  function createMedalSVG(medalId) {
    var styles = {
      bronze: { outer: '#E09255', inner: '#B8662E', rim: '#783B14', star: '#FFE2B8' },
      silver: { outer: '#F2F6FA', inner: '#B9C7D8', rim: '#5B6C82', star: '#FFFFFF' },
      gold: { outer: '#FFE96E', inner: '#E5A31A', rim: '#7C4B06', star: '#FFFCE0' },
      platinum: { outer: '#E8FCFF', inner: '#89D9F2', rim: '#2A6382', star: '#FFFFFF' }
    };
    var c = styles[medalId];
    if (!c) return '';
    return (
      '<svg viewBox="0 0 80 80" aria-hidden="true">' +
        '<defs>' +
          '<linearGradient id="mGrad_' + medalId + '" x1="0" y1="0" x2="1" y2="1">' +
            '<stop offset="0%" stop-color="' + c.outer + '"/>' +
            '<stop offset="100%" stop-color="' + c.inner + '"/>' +
          '</linearGradient>' +
        '</defs>' +
        '<path d="M25 6 L37 28 L27 31 L14 10 Z" fill="#D9453A" stroke="#5A1A14" stroke-width="2.5" stroke-linejoin="round"/>' +
        '<path d="M55 6 L43 28 L53 31 L66 10 Z" fill="#F05A4B" stroke="#5A1A14" stroke-width="2.5" stroke-linejoin="round"/>' +
        '<circle cx="40" cy="46" r="25" fill="url(#mGrad_' + medalId + ')" stroke="' + c.rim + '" stroke-width="3.2"/>' +
        '<circle cx="40" cy="46" r="19" fill="none" stroke="rgba(255,255,255,0.65)" stroke-width="2.2"/>' +
        '<polygon points="40,31 44.3,40.4 54.6,41.6 47,48.6 49,58.8 40,53.7 31,58.8 33,48.6 25.4,41.6 35.7,40.4" fill="' + c.star + '" stroke="' + c.rim + '" stroke-width="2" stroke-linejoin="round"/>' +
        '<ellipse cx="31" cy="34" rx="5" ry="2.4" transform="rotate(-32 31 34)" fill="rgba(255,255,255,0.72)"/>' +
      '</svg>'
    );
  }

  // DOM References
  var stageFrame = document.getElementById('stageFrame');
  var canvas = document.getElementById('gameCanvas');
  var modeStatusPill = document.getElementById('modeStatusPill');
  var hudModeLabel = document.getElementById('hudModeLabel');
  var hudBestValue = document.getElementById('hudBestValue');
  var themeBtn = document.getElementById('themeBtn');
  var themeIcon = document.getElementById('themeIcon');
  var themeTag = document.getElementById('themeTag');
  var muteBtn = document.getElementById('muteBtn');
  var muteIcon = document.getElementById('muteIcon');
  var pauseBtn = document.getElementById('pauseBtn');
  var pauseIcon = document.getElementById('pauseIcon');
  var liveScoreEl = document.getElementById('liveScore');

  var menuOverlay = document.getElementById('menuOverlay');
  var readyOverlay = document.getElementById('readyOverlay');
  var pauseOverlay = document.getElementById('pauseOverlay');
  var gameOverOverlay = document.getElementById('gameOverOverlay');

  var modeSelector = document.getElementById('modeSelector');
  var modeSubtitle = document.getElementById('modeSubtitle');
  var skinPicker = document.getElementById('skinPicker');
  var skinNameLabel = document.getElementById('skinNameLabel');

  var startBtn = document.getElementById('startBtn');
  var resumeBtn = document.getElementById('resumeBtn');
  var pauseRestartBtn = document.getElementById('pauseRestartBtn');
  var pauseMenuBtn = document.getElementById('pauseMenuBtn');
  var restartBtn = document.getElementById('restartBtn');
  var gameOverMenuBtn = document.getElementById('gameOverMenuBtn');

  var medalSlot = document.getElementById('medalSlot');
  var medalCaption = document.getElementById('medalCaption');
  var finalScoreValue = document.getElementById('finalScoreValue');
  var finalBestValue = document.getElementById('finalBestValue');
  var newBestBadge = document.getElementById('newBestBadge');

  // Initialize subsystems
  var prefs = loadPrefs();
  var engine = EngineAPI.createEngine({
    mode: prefs.mode,
    bestScores: prefs.bestScores
  });
  var audio = AudioAPI.createAudioEngine(prefs.muted);
  var renderer = RendererAPI.createRenderer(canvas);

  renderer.setSkin(prefs.skin);
  renderer.setThemeMode(prefs.themeMode);

  var skinPreviewCanvases = [];
  var scorePopTimer = null;
  var scoreCountRaf = null;
  var lastBgTop = '';
  var lastBgBot = '';

  function buildSkinPicker() {
    skinPicker.innerHTML = '';
    skinPreviewCanvases = [];

    EngineAPI.SKINS.forEach(function (skin) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'skin-btn' + (skin.id === prefs.skin ? ' is-active' : '');
      btn.dataset.skin = skin.id;
      btn.setAttribute('aria-label', fromSource(skin.name));
      btn.title = fromSource(skin.name);

      var previewCanvas = document.createElement('canvas');
      previewCanvas.className = 'skin-preview';
      previewCanvas.width = 88;
      previewCanvas.height = 72;
      btn.appendChild(previewCanvas);
      skinPicker.appendChild(btn);

      skinPreviewCanvases.push({ canvas: previewCanvas, skinId: skin.id });

      btn.addEventListener('click', function () {
        audio.unlock();
        audio.playClick();
        selectSkin(skin.id);
      });
    });

    updateSkinLabel();
  }

  function updateSkinLabel() {
    var activeSkin = EngineAPI.SKINS[0];
    for (var i = 0; i < EngineAPI.SKINS.length; i++) {
      if (EngineAPI.SKINS[i].id === prefs.skin) {
        activeSkin = EngineAPI.SKINS[i];
        break;
      }
    }
    skinNameLabel.textContent = fromSource(activeSkin.name);
    var btns = skinPicker.querySelectorAll('.skin-btn');
    btns.forEach(function (btn) {
      btn.classList.toggle('is-active', btn.dataset.skin === prefs.skin);
    });
  }

  function selectSkin(skinId) {
    prefs.skin = skinId;
    renderer.setSkin(skinId);
    updateSkinLabel();
    savePrefs(prefs);
  }

  function syncModeUI() {
    var cfg = engine.getModeConfig();
    hudModeLabel.textContent = fromSource(cfg.label);
    hudBestValue.textContent = String(engine.state.bestScores[cfg.id] || 0);
    modeSubtitle.textContent = fromSource(cfg.subtitle);

    var buttons = modeSelector.querySelectorAll('.seg-btn');
    buttons.forEach(function (btn) {
      btn.classList.toggle('is-active', btn.dataset.mode === cfg.id);
    });
  }

  function syncThemeUI() {
    var mode = renderer.getThemeMode();
    var meta = THEME_META[mode] || THEME_META.auto;
    themeIcon.innerHTML = meta.icon;
    themeTag.textContent = fromSource(meta.label);
  }

  function syncMuteUI() {
    muteIcon.innerHTML = audio.isMuted() ? ICONS.soundOff : ICONS.soundOn;
    muteBtn.setAttribute('aria-pressed', String(audio.isMuted()));
  }

  function syncPhaseUI() {
    var phase = engine.state.phase;
    var S = EngineAPI.STATES;

    menuOverlay.classList.toggle('hidden', phase !== S.MENU);
    readyOverlay.classList.toggle('hidden', phase !== S.READY);
    pauseOverlay.classList.toggle('hidden', phase !== S.PAUSED);
    gameOverOverlay.classList.toggle('hidden', phase !== S.GAME_OVER);

    var showScore = (phase === S.PLAYING || phase === S.PAUSED || phase === S.DYING);
    liveScoreEl.classList.toggle('hidden', !showScore);
    liveScoreEl.textContent = String(engine.state.score);

    var showPause = (phase === S.PLAYING || phase === S.PAUSED);
    pauseBtn.classList.toggle('hidden', !showPause);
    pauseIcon.innerHTML = phase === S.PAUSED ? ICONS.play : ICONS.pause;
    pauseBtn.title = phase === S.PAUSED ? t("Resume (P)") : t("Pause (P)");

    pauseBtn.setAttribute('aria-label', pauseBtn.title);
    modeStatusPill.classList.toggle('is-subtle', phase === S.PLAYING || phase === S.DYING);
    syncModeUI();
  }

  function animateScorePop() {
    liveScoreEl.textContent = String(engine.state.score);
    liveScoreEl.classList.remove('is-popping');
    void liveScoreEl.offsetWidth;
    liveScoreEl.classList.add('is-popping');
    if (scorePopTimer) window.clearTimeout(scorePopTimer);
    scorePopTimer = window.setTimeout(function () {
      liveScoreEl.classList.remove('is-popping');
    }, 110);
  }

  function presentGameOverCard(ev) {
    if (scoreCountRaf) window.cancelAnimationFrame(scoreCountRaf);

    var targetScore = ev.score;
    finalBestValue.textContent = String(ev.best);
    newBestBadge.classList.toggle('hidden', !ev.isNewBest);

    if (ev.medal) {
      medalSlot.classList.add('has-medal');
      medalSlot.innerHTML = createMedalSVG(ev.medal.id);
      medalCaption.textContent = fromSource(ev.medal.name);
    } else {
      medalSlot.classList.remove('has-medal');
      medalSlot.innerHTML = '';
      medalCaption.textContent = t("Score 10 for a bronze medal");
    }

    if (targetScore === 0) {
      finalScoreValue.textContent = '0';
      return;
    }

    var startTime = performance.now();
    var duration = Math.min(680, 180 + targetScore * 16);
    function tickCount(now) {
      var t = Math.min(1, (now - startTime) / duration);
      var eased = 1 - Math.pow(1 - t, 3);
      finalScoreValue.textContent = String(Math.round(targetScore * eased));
      if (t < 1) {
        scoreCountRaf = window.requestAnimationFrame(tickCount);
      } else {
        finalScoreValue.textContent = String(targetScore);
      }
    }
    scoreCountRaf = window.requestAnimationFrame(tickCount);
  }

  function handleEngineEvents(events) {
    for (var i = 0; i < events.length; i++) {
      var ev = events[i];
      if (ev.type === 'start') {
        syncPhaseUI();
      } else if (ev.type === 'flap') {
        audio.playFlap();
        renderer.spawnFlapEffect(ev.x, ev.y);
      } else if (ev.type === 'score') {
        audio.playScore();
        renderer.spawnScoreEffect(ev.x, ev.y);
        animateScorePop();
      } else if (ev.type === 'hit') {
        audio.playHit();
        renderer.spawnHitEffect(ev.x, ev.y);
      } else if (ev.type === 'tumble') {
        audio.playTumble();
      } else if (ev.type === 'gameover') {
        prefs.bestScores = {
          relax: engine.state.bestScores.relax,
          classic: engine.state.bestScores.classic,
          master: engine.state.bestScores.master
        };
        savePrefs(prefs);
        if (ev.isNewBest && ev.score > 0) {
          audio.playNewBest();
        }
        syncPhaseUI();
        presentGameOverCard(ev);
      }
    }
  }

  function startReadyFlow() {
    if (document.activeElement && typeof document.activeElement.blur === 'function') {
      document.activeElement.blur();
    }
    audio.unlock();
    renderer.clearEffects();
    engine.enterReady();
    syncPhaseUI();
  }

  function triggerFlapInput() {
    audio.unlock();
    var phase = engine.state.phase;
    var S = EngineAPI.STATES;

    if (phase === S.READY || phase === S.PLAYING) {
      var events = engine.flap();
      handleEngineEvents(events);
    }
  }

  function returnToMenu() {
    audio.unlock();
    audio.playClick();
    renderer.clearEffects();
    engine.enterMenu();
    syncPhaseUI();
  }

  // UI Event Bindings
  modeSelector.addEventListener('click', function (e) {
    var btn = e.target.closest('.seg-btn');
    if (!btn) return;
    var mode = btn.dataset.mode;
    if (!mode || mode === engine.state.modeId) return;
    audio.unlock();
    audio.playClick();
    engine.setMode(mode);
    prefs.mode = mode;
    savePrefs(prefs);
    syncModeUI();
  });

  startBtn.addEventListener('click', function () {
    audio.unlock();
    audio.playClick();
    startReadyFlow();
  });

  resumeBtn.addEventListener('click', function () {
    audio.unlock();
    audio.playClick();
    if (engine.resume()) {
      syncPhaseUI();
    }
  });

  pauseRestartBtn.addEventListener('click', function () {
    audio.unlock();
    audio.playClick();
    startReadyFlow();
  });

  pauseMenuBtn.addEventListener('click', returnToMenu);

  restartBtn.addEventListener('click', function () {
    audio.unlock();
    audio.playClick();
    startReadyFlow();
  });

  gameOverMenuBtn.addEventListener('click', returnToMenu);

  pauseBtn.addEventListener('click', function () {
    audio.unlock();
    audio.playClick();
    if (engine.togglePause()) {
      syncPhaseUI();
    }
  });

  muteBtn.addEventListener('click', function () {
    var nextMuted = !audio.isMuted();
    audio.setMuted(nextMuted);
    prefs.muted = nextMuted;
    savePrefs(prefs);
    syncMuteUI();
    if (!nextMuted) {
      audio.unlock();
      audio.playClick();
    }
  });

  themeBtn.addEventListener('click', function () {
    audio.unlock();
    audio.playClick();
    var list = RendererAPI.THEME_MODES;
    var idx = list.indexOf(renderer.getThemeMode());
    var nextMode = list[(idx + 1) % list.length];
    renderer.setThemeMode(nextMode);
    prefs.themeMode = nextMode;
    savePrefs(prefs);
    syncThemeUI();
  });

  // Pointer input on stage (instant response, ignores clicks inside buttons/cards)
  stageFrame.addEventListener('pointerdown', function (e) {
    if (e.button !== undefined && e.button !== 0) return;
    if (e.target.closest('[data-ui-control]')) return;

    var phase = engine.state.phase;
    var S = EngineAPI.STATES;
    if (phase === S.MENU) {
      // Allow clicking open sky on Menu to jump straight into Ready
      audio.unlock();
      audio.playClick();
      startReadyFlow();
      return;
    }

    if (phase === S.READY || phase === S.PLAYING) {
      e.preventDefault();
      triggerFlapInput();
    }
  });

  // Keyboard controls
  window.addEventListener('keydown', function (e) {
    var code = e.code;
    var phase = engine.state.phase;
    var S = EngineAPI.STATES;

    if (code === 'Space' || code === 'ArrowUp' || code === 'ArrowDown') {
      e.preventDefault();
    }

    if (e.repeat) return;

    if (code === 'KeyM') {
      muteBtn.click();
      return;
    }

    if (code === 'KeyP' || code === 'Escape') {
      if (phase === S.PLAYING || phase === S.PAUSED) {
        audio.unlock();
        audio.playClick();
        if (engine.togglePause()) {
          syncPhaseUI();
        }
      }
      return;
    }

    if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') {
      if (phase === S.MENU) {
        audio.unlock();
        audio.playClick();
        startReadyFlow();
      } else if (phase === S.READY || phase === S.PLAYING) {
        triggerFlapInput();
      } else if (phase === S.PAUSED && code === 'Space') {
        audio.unlock();
        audio.playClick();
        if (engine.resume()) syncPhaseUI();
      } else if (phase === S.GAME_OVER && engine.canRestartFromGameOver()) {
        audio.unlock();
        audio.playClick();
        startReadyFlow();
      }
      return;
    }

    if ((code === 'Enter' || code === 'KeyR') && phase === S.GAME_OVER && engine.canRestartFromGameOver()) {
      audio.unlock();
      audio.playClick();
      startReadyFlow();
    }
  });

  // Auto-pause when tab is hidden or window loses focus during live flight
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && engine.state.phase === EngineAPI.STATES.PLAYING) {
      if (engine.pause()) {
        syncPhaseUI();
      }
    }
  });

  window.addEventListener('blur', function () {
    if (engine.state.phase === EngineAPI.STATES.PLAYING) {
      if (engine.pause()) {
        syncPhaseUI();
      }
    }
  });

  window.addEventListener('resize', function () {
    renderer.resize();
  });

  // Fixed-timestep simulation loop for deterministic physics across 60Hz / 120Hz / 144Hz displays
  var accumulator = 0;
  var lastTime = performance.now();

  function frame(now) {
    var frameDt = Math.min((now - lastTime) / 1000, EngineAPI.WORLD.MAX_FRAME_DT);
    lastTime = now;
    if (frameDt < 0) frameDt = 0;

    accumulator += frameDt;
    var fixedDt = EngineAPI.WORLD.FIXED_DT;

    while (accumulator >= fixedDt) {
      var events = engine.step(fixedDt);
      if (events.length > 0) {
        handleEngineEvents(events);
      }
      accumulator -= fixedDt;
    }

    var palette = renderer.render(engine.state, frameDt);

    // Subtly harmonize page backdrop with active sky atmosphere
    if (palette.pageBgTop !== lastBgTop || palette.pageBgBot !== lastBgBot) {
      lastBgTop = palette.pageBgTop;
      lastBgBot = palette.pageBgBot;
      document.documentElement.style.setProperty('--bg-top', lastBgTop);
      document.documentElement.style.setProperty('--bg-bot', lastBgBot);
    }

    // Gently animate miniature skin previews while Menu is visible
    if (engine.state.phase === EngineAPI.STATES.MENU) {
      var previewPhase = engine.state.ambientTime * 7.5;
      for (var i = 0; i < skinPreviewCanvases.length; i++) {
        RendererAPI.drawBirdPreview(
          skinPreviewCanvases[i].canvas,
          skinPreviewCanvases[i].skinId,
          previewPhase + i * 0.9
        );
      }
    }

    window.requestAnimationFrame(frame);
  }

  // Initial paint & startup
  buildSkinPicker();
  syncThemeUI();
  syncMuteUI();
  syncPhaseUI();
  window.requestAnimationFrame(frame);
  document.addEventListener("game-language-change", () => {
    buildSkinPicker();
    syncThemeUI();
    syncPhaseUI();
    if (engine.state.phase === EngineAPI.STATES.GAME_OVER) {
      var medal = EngineAPI.getMedalForScore(engine.state.score);
      medalCaption.textContent = medal ? fromSource(medal.name) : t("Score 10 for a bronze medal");
    }
  });
})();
