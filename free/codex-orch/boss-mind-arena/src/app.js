(function (game) {
  'use strict';

  const { Match, duration, bosses, stepSeconds, cooldowns } = game.Engine;
  const { actions, labels, maxEntropy } = game.Brain;
  const { Renderer, timeline } = game.Render;
  const byId = id => document.getElementById(id);
  const canvas = byId('arena');
  const stage = canvas.closest('.stage');
  const panel = byId('brain');
  const dialog = byId('dossier');
  const bossOptions = [...document.querySelectorAll('[data-boss]')];
  const renderer = new Renderer(canvas);
  const audio = new game.Audio();
  const keys = new Set();
  const taps = new Set();
  const moveKeys = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'];
  const shortcuts = { Space: 'dash', KeyJ: 'strike', KeyK: 'guard' };
  let selected = 'mirror';
  let match = new Match();
  let screen = 'intro';
  let forecast;
  let lastTime = performance.now();
  let bucket = 0;
  let lastRefresh = -Infinity;
  let alert = null;

  const probabilityRows = labels.map((label, index) => {
    const row = document.createElement('div');
    row.className = 'probability';
    const title = document.createElement('span');
    const track = document.createElement('div');
    const bar = document.createElement('i');
    const number = document.createElement('b');
    title.textContent = label;
    track.append(bar);
    row.append(title, track, number);
    byId('probabilities').append(row);
    return { row, bar, number, action: actions[index] };
  });

  function timeLabel(seconds, leading = false) {
    const whole = Math.ceil(seconds);
    const minutes = String(Math.floor(whole / 60)).padStart(leading ? 2 : 1, '0');
    return minutes + ':' + String(whole % 60).padStart(2, '0');
  }

  function percent(value) {
    return value === null ? '—' : Math.round(value * 100) + '%';
  }

  function clearInput() {
    keys.clear();
    taps.clear();
  }

  function choose(id) {
    if (screen !== 'intro' || !Object.hasOwn(bosses, id)) return;
    selected = id;
    match = new Match({ boss: selected });
    renderer.clear();
    alert = null;
    for (const option of bossOptions) option.setAttribute('aria-pressed', String(option.dataset.boss === selected));
    refresh();
  }

  function showLineup() {
    if (dialog.open) dialog.close();
    screen = 'intro';
    clearInput();
    choose(selected);
    setScreen();
    bossOptions.find(option => option.dataset.boss === selected).focus();
  }

  function start() {
    audio.unlock();
    if (dialog.open) dialog.close();
    clearInput();
    bucket = 0;
    alert = null;
    match = new Match({ boss: selected });
    renderer.clear();
    screen = 'running';
    setScreen();
    canvas.focus({ preventScroll: true });
    refresh();
  }

  function setScreen() {
    const intro = screen === 'intro';
    const running = screen === 'running';
    byId('intro').hidden = !intro;
    byId('pause-panel').hidden = !(running && match.paused);
    byId('pause').disabled = !running;
    byId('pause').setAttribute('aria-pressed', String(running && match.paused));
    byId('pause-label').textContent = match.paused ? 'Resume' : 'Pause';
    byId('lineup-note').textContent = intro ? 'Each rival reads you differently.' :
      (running ? 'Finish the duel to choose another rival.' : 'Rematch or choose another rival.');
    stage.classList.toggle('running', running && !match.paused);
    for (const option of bossOptions) option.disabled = !intro;
  }

  function togglePause(force) {
    if (screen !== 'running') return;
    const paused = force ?? !match.paused;
    if (match.paused === paused) return;
    match.setPaused(paused);
    clearInput();
    bucket = 0;
    setScreen();
    refresh();
    if (paused) byId('resume').focus({ preventScroll: true });
    else canvas.focus({ preventScroll: true });
  }

  function togglePanel() {
    panel.hidden = !panel.hidden;
    byId('workspace').classList.toggle('blind', panel.hidden);
    byId('xray').setAttribute('aria-expanded', String(!panel.hidden));
    refresh();
  }

  function toggleMute() {
    audio.setMuted(!audio.muted);
    if (!audio.muted) audio.unlock();
    byId('mute').setAttribute('aria-pressed', String(audio.muted));
    byId('sound-label').textContent = audio.muted ? 'Muted' : 'Sound on';
    byId('sound-icon').textContent = audio.muted ? '×' : '♫';
  }

  function refresh() {
    const { player, boss, brain, profile } = match;
    const playing = screen === 'running';
    stage.style.setProperty('--boss-color', profile.color);
    byId('boss-hud-name').textContent = profile.name.toUpperCase();
    for (const [key, actor] of [['player', player], ['boss', boss]]) {
      const health = byId(key + '-health');
      byId(key + '-hp').textContent = Math.ceil(actor.hp) + ' / ' + actor.maxHp;
      health.style.setProperty('--fill', actor.hp / actor.maxHp);
      health.setAttribute('aria-valuemax', actor.maxHp);
      health.setAttribute('aria-valuenow', Math.ceil(actor.hp));
    }
    const clock = byId('clock');
    clock.textContent = timeLabel(match.remaining, true);
    clock.parentElement.classList.toggle('urgent', match.remaining <= 25);
    const ready = byId('ready');
    ready.hidden = !playing || match.paused || (match.ready <= 0 && match.elapsed > 0.40);
    ready.textContent = match.ready ? Math.ceil(match.ready) : 'DUEL';
    const attack = boss.attack;
    const readout = byId('attack-readout');
    const exposed = boss.phase === 'recover';
    readout.hidden = !playing || match.paused || !(attack || exposed);
    readout.classList.toggle('exposed', exposed);
    if (!readout.hidden) {
      byId('attack-name').textContent = exposed ? 'BOSS EXPOSED' : attack.name.toUpperCase();
      byId('attack-help').textContent = exposed ? 'Close in and strike' : (attack.breaker ? 'Leave the marked zone' :
        (attack.read ? 'Adaptive counter · Dodge or parry' : 'Dodge or time your guard'));
    }
    byId('stage-status').lastElementChild.textContent = screen === 'intro' ? 'Choose a rival. Break the pattern.' :
      (screen === 'done' ? 'Duel complete' : (match.paused ? 'Duel paused' : 'Dodge the tell. Strike in recovery.'));
    for (const action of ['dash', 'guard']) {
      byId(action + '-meter').style.setProperty('--charge', 100 * (1 - player[action + 'Cooldown'] / cooldowns[action]) + '%');
    }

    forecast = match.forecast();
    if (panel.hidden) return;
    const active = playing && !match.paused;
    const state = byId('brain-state');
    state.classList.toggle('active', active);
    state.lastChild.textContent = screen === 'done' ? ' COMPLETE' : (active ? ' LIVE' : (match.paused ? ' PAUSED' : ' STANDBY'));
    probabilityRows.forEach(({ row, action, bar, number }, index) => {
      const chance = forecast.probabilities[index];
      row.classList.toggle('leading', forecast.action === action);
      bar.style.setProperty('--value', chance * 100 + '%');
      number.textContent = percent(chance);
    });
    byId('accuracy').textContent = percent(brain.accuracy);
    byId('samples').textContent = brain.samples + (brain.samples === 1 ? ' move logged' : ' moves logged');
    byId('entropy').firstChild.textContent = forecast.entropy.toFixed(2) + ' ';
    byId('entropy-meter').style.setProperty('--value', forecast.entropy / maxEntropy * 100 + '%');

    const lock = byId('lock').querySelector('p');
    const recent = alert && match.elapsed - alert.time < 5;
    const pattern = recent ? alert.pattern : forecast.pattern;
    const label = pattern ? pattern.label + ' (' + percent(pattern.probability) + ')' :
      (brain.samples ? 'Collecting evidence for a habit lock.' : 'Waiting for your first moves.');
    if (lock.dataset.label !== label) {
      lock.dataset.label = label;
      if (pattern) {
        const heading = document.createElement('strong');
        heading.textContent = 'Habit Locked: ';
        lock.replaceChildren(heading, label);
      } else lock.textContent = label;
    }
    timeline(byId('timeline'), brain.timeline, match.duration);
    byId('timeline-time').textContent = timeLabel(duration);
  }

  function endDuel() {
    screen = 'done';
    setScreen();
    refresh();
    const result = match.result;
    byId('outcome').textContent = { win: 'VICTORY', loss: 'DEFEAT', draw: 'DRAW' }[result.outcome];
    byId('result-detail').textContent = match.profile.name + ' · ' + timeLabel(result.elapsed) + ' · ' +
      (result.timedOut ? 'Time expired' : 'Knockout') + ' · ' + result.samples + ' moves logged';
    byId('dossier-accuracy').textContent = percent(result.accuracy);
    byId('dossier-entropy').textContent = result.entropy === null ? '—' : result.entropy.toFixed(2) + ' bits';
    byId('dossier-parries').textContent = result.stats.parries;
    byId('pattern-heading').textContent = result.exploited ? 'Most exploited habit' : 'Strongest detected habit';
    byId('pattern-value').textContent = result.pattern?.label || 'No habit locked';
    byId('pattern-detail').textContent = result.exploited ?
      result.exploited.count + (result.exploited.count === 1 ? ' confirmed punish' : ' confirmed punishes') + ' · ' +
        percent(result.exploited.probability) + ' confidence at last punish' :
      (result.pattern ? percent(result.pattern.probability) + ' peak confidence · 0 confirmed punishes' : 'No confirmed punishes.');
    byId('counter-tip').textContent = result.tip;
    dialog.showModal();
    byId('rematch').focus();
  }

  function movement(positive, negative) {
    return Number(positive.some(key => keys.has(key))) - Number(negative.some(key => keys.has(key)));
  }

  function frame(now) {
    const dt = Math.min(0.10, (now - lastTime) / 1000);
    lastTime = now;
    if (screen === 'running' && !match.paused) {
      bucket += dt;
      while (bucket >= stepSeconds && !match.result) {
        bucket -= stepSeconds;
        match.step({ x: movement(['KeyD', 'ArrowRight'], ['KeyA', 'ArrowLeft']),
          y: movement(['KeyS', 'ArrowDown'], ['KeyW', 'ArrowUp']),
          dash: taps.has('dash'), strike: taps.has('strike'), guard: taps.has('guard') });
        taps.clear();
      }
      for (const event of match.drainEvents()) {
        renderer.handle(event);
        audio.event(event);
        if (event.type === 'lock') alert = { time: match.elapsed, pattern: event.pattern };
      }
      if (match.result) endDuel();
      if (now - lastRefresh >= 85) {
        refresh();
        lastRefresh = now;
      }
      audio.pulse(match, forecast.confidence);
    }
    renderer.draw(match, match.paused ? 0 : dt, screen === 'intro');
    requestAnimationFrame(frame);
  }

  canvas.tabIndex = -1;
  canvas.addEventListener('pointerdown', event => {
    if (screen !== 'running' || match.paused || ![0, 2].includes(event.button)) return;
    event.preventDefault();
    canvas.focus({ preventScroll: true });
    taps.add(event.button === 0 ? 'strike' : 'guard');
  });
  canvas.addEventListener('contextmenu', event => event.preventDefault());
  window.addEventListener('keydown', event => {
    if (event.ctrlKey || event.altKey || event.metaKey || dialog.open) return;
    const button = event.target instanceof Element && event.target.closest('button, a');
    const code = event.code;
    if (code === 'Tab' && !event.shiftKey && screen === 'running' && !match.paused && !button) {
      event.preventDefault();
      if (!event.repeat) togglePanel();
    } else if (code === 'KeyP') {
      event.preventDefault();
      if (!event.repeat) togglePause();
    } else if (code === 'Enter' && screen === 'intro' && !button && !event.repeat) {
      event.preventDefault();
      start();
    } else if (screen === 'running' && !match.paused) {
      if (moveKeys.includes(code)) {
        event.preventDefault();
        keys.add(code);
      } else if (Object.hasOwn(shortcuts, code) && !(button && code === 'Space')) {
        event.preventDefault();
        if (!event.repeat) taps.add(shortcuts[code]);
      }
    }
  });
  window.addEventListener('keyup', event => keys.delete(event.code));
  const pauseOnBlur = () => {
    clearInput();
    togglePause(true);
  };
  window.addEventListener('blur', pauseOnBlur);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pauseOnBlur(); });
  window.addEventListener('resize', refresh);
  byId('start').addEventListener('click', start);
  byId('rematch').addEventListener('click', start);
  byId('pause').addEventListener('click', () => togglePause());
  byId('resume').addEventListener('click', () => togglePause(false));
  byId('return').addEventListener('click', showLineup);
  byId('lineup-return').addEventListener('click', showLineup);
  byId('mute').addEventListener('click', toggleMute);
  byId('xray').addEventListener('click', togglePanel);
  dialog.addEventListener('cancel', event => { event.preventDefault(); showLineup(); });
  for (const option of bossOptions) option.addEventListener('click', () => choose(option.dataset.boss));

  setScreen();
  refresh();
  requestAnimationFrame(frame);
})(BossMind);
