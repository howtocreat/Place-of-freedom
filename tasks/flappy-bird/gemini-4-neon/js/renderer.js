(function (globalScope) {
  'use strict';

  var Engine = globalScope.FlappyNeon && globalScope.FlappyNeon.Engine;

  // Color helpers for smooth atmospheric day-sunset-night-dawn transitions
  function hexToRgb(hex) {
    var clean = hex.replace('#', '');
    var n = parseInt(clean, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function lerpColor(hexA, hexB, t) {
    var a = hexToRgb(hexA);
    var b = hexToRgb(hexB);
    var r = Math.round(lerp(a[0], b[0], t));
    var g = Math.round(lerp(a[1], b[1], t));
    var bl = Math.round(lerp(a[2], b[2], t));
    return 'rgb(' + r + ',' + g + ',' + bl + ')';
  }

  var THEMES = [
    {
      id: 'day',
      label: '晴昼',
      skyTop: '#3DB0F2',
      skyMid: '#7DD4FF',
      skyBot: '#DAF6FF',
      cloudTop: '#FFFFFF',
      cloudShade: '#D4EEFF',
      bankTop: '#EFFAFF',
      bankShade: '#CBEAFB',
      cityFar: '#94CFE2',
      cityNear: '#79BDD4',
      cityRoof: '#B5E4F2',
      bushFar: '#6CD16F',
      bushNear: '#47B354',
      bushHighlight: '#90E67E',
      bushOutline: '#2B7A3B',
      sunColor: '#FFF6B8',
      sunGlow: '#FFE680',
      starAlpha: 0,
      moonAlpha: 0,
      sunAlpha: 1,
      sunY: 96,
      windowAlpha: 0,
      fireflyAlpha: 0,
      pageBgTop: '#1D4E78',
      pageBgBot: '#0F2A45'
    },
    {
      id: 'sunset',
      label: '暮金',
      skyTop: '#4A549C',
      skyMid: '#E37A6B',
      skyBot: '#FFD08A',
      cloudTop: '#FFF1D9',
      cloudShade: '#F0AE94',
      bankTop: '#FFE3BF',
      bankShade: '#EDAE92',
      cityFar: '#8D668F',
      cityNear: '#6C4A74',
      cityRoof: '#B8849B',
      bushFar: '#599E5E',
      bushNear: '#3B7C4B',
      bushHighlight: '#8EC46B',
      bushOutline: '#234F34',
      sunColor: '#FFE599',
      sunGlow: '#FF9852',
      starAlpha: 0.28,
      moonAlpha: 0,
      sunAlpha: 0.95,
      sunY: 220,
      windowAlpha: 0.48,
      fireflyAlpha: 0.2,
      pageBgTop: '#3C284B',
      pageBgBot: '#1E1529'
    },
    {
      id: 'night',
      label: '星夜',
      skyTop: '#0E1938',
      skyMid: '#1C3263',
      skyBot: '#35538A',
      cloudTop: '#4B699E',
      cloudShade: '#2C4473',
      bankTop: '#334E80',
      bankShade: '#223863',
      cityFar: '#20335E',
      cityNear: '#152447',
      cityRoof: '#354F82',
      bushFar: '#235E5B',
      bushNear: '#164246',
      bushHighlight: '#368278',
      bushOutline: '#0D272E',
      sunColor: '#FFF5C2',
      sunGlow: '#99B8FF',
      starAlpha: 1,
      moonAlpha: 1,
      sunAlpha: 0,
      sunY: 260,
      windowAlpha: 0.95,
      fireflyAlpha: 0.9,
      pageBgTop: '#0B1226',
      pageBgBot: '#060A16'
    },
    {
      id: 'dawn',
      label: '晨曦',
      skyTop: '#567BD4',
      skyMid: '#C68EDD',
      skyBot: '#FFE0BF',
      cloudTop: '#FFF4F2',
      cloudShade: '#E0C0DA',
      bankTop: '#FFE9E6',
      bankShade: '#DFC0DA',
      cityFar: '#887EB5',
      cityNear: '#6B6399',
      cityRoof: '#B4A9D9',
      bushFar: '#5BB87A',
      bushNear: '#3E9662',
      bushHighlight: '#8BE098',
      bushOutline: '#246141',
      sunColor: '#FFF0C4',
      sunGlow: '#FFB899',
      starAlpha: 0.16,
      moonAlpha: 0.12,
      sunAlpha: 0.85,
      sunY: 185,
      windowAlpha: 0.22,
      fireflyAlpha: 0.1,
      pageBgTop: '#2E2B57',
      pageBgBot: '#181833'
    }
  ];

  var THEME_MODES = ['auto', 'day', 'sunset', 'night', 'dawn'];

  function blendThemes(themeA, themeB, t) {
    return {
      skyTop: lerpColor(themeA.skyTop, themeB.skyTop, t),
      skyMid: lerpColor(themeA.skyMid, themeB.skyMid, t),
      skyBot: lerpColor(themeA.skyBot, themeB.skyBot, t),
      cloudTop: lerpColor(themeA.cloudTop, themeB.cloudTop, t),
      cloudShade: lerpColor(themeA.cloudShade, themeB.cloudShade, t),
      bankTop: lerpColor(themeA.bankTop, themeB.bankTop, t),
      bankShade: lerpColor(themeA.bankShade, themeB.bankShade, t),
      cityFar: lerpColor(themeA.cityFar, themeB.cityFar, t),
      cityNear: lerpColor(themeA.cityNear, themeB.cityNear, t),
      cityRoof: lerpColor(themeA.cityRoof, themeB.cityRoof, t),
      bushFar: lerpColor(themeA.bushFar, themeB.bushFar, t),
      bushNear: lerpColor(themeA.bushNear, themeB.bushNear, t),
      bushHighlight: lerpColor(themeA.bushHighlight, themeB.bushHighlight, t),
      bushOutline: lerpColor(themeA.bushOutline, themeB.bushOutline, t),
      sunColor: lerpColor(themeA.sunColor, themeB.sunColor, t),
      sunGlow: lerpColor(themeA.sunGlow, themeB.sunGlow, t),
      starAlpha: lerp(themeA.starAlpha, themeB.starAlpha, t),
      moonAlpha: lerp(themeA.moonAlpha, themeB.moonAlpha, t),
      sunAlpha: lerp(themeA.sunAlpha, themeB.sunAlpha, t),
      sunY: lerp(themeA.sunY, themeB.sunY, t),
      windowAlpha: lerp(themeA.windowAlpha, themeB.windowAlpha, t),
      fireflyAlpha: lerp(themeA.fireflyAlpha, themeB.fireflyAlpha, t),
      pageBgTop: lerpColor(themeA.pageBgTop, themeB.pageBgTop, t),
      pageBgBot: lerpColor(themeA.pageBgBot, themeB.pageBgBot, t)
    };
  }

  // Static decorative star field
  var STARS = [
    { x: 28, y: 42, r: 1.4, phase: 0.3 },
    { x: 64, y: 84, r: 1.0, phase: 1.7 },
    { x: 96, y: 34, r: 1.8, phase: 2.8 },
    { x: 132, y: 118, r: 1.1, phase: 0.9 },
    { x: 162, y: 58, r: 1.5, phase: 3.9 },
    { x: 194, y: 26, r: 1.2, phase: 5.1 },
    { x: 228, y: 92, r: 1.7, phase: 2.1 },
    { x: 256, y: 48, r: 1.1, phase: 4.4 },
    { x: 290, y: 126, r: 1.4, phase: 1.2 },
    { x: 318, y: 38, r: 1.9, phase: 3.3 },
    { x: 354, y: 74, r: 1.2, phase: 0.6 },
    { x: 382, y: 112, r: 1.5, phase: 4.9 },
    { x: 46, y: 152, r: 1.1, phase: 2.5 },
    { x: 114, y: 176, r: 1.3, phase: 5.4 },
    { x: 178, y: 144, r: 1.0, phase: 1.9 },
    { x: 244, y: 168, r: 1.4, phase: 3.7 },
    { x: 336, y: 162, r: 1.1, phase: 0.2 },
    { x: 374, y: 42, r: 1.0, phase: 2.9 },
    { x: 18, y: 98, r: 1.2, phase: 4.1 },
    { x: 210, y: 66, r: 0.9, phase: 5.8 }
  ];

  // Repeating 400px skyline blueprints
  var CITY_FAR_BUILDINGS = [
    { x: 8, w: 36, h: 92, roof: 'flat' },
    { x: 42, w: 28, h: 122, roof: 'step' },
    { x: 74, w: 42, h: 78, roof: 'flat' },
    { x: 118, w: 32, h: 136, roof: 'spire' },
    { x: 154, w: 48, h: 96, roof: 'flat' },
    { x: 204, w: 30, h: 114, roof: 'step' },
    { x: 238, w: 44, h: 86, roof: 'flat' },
    { x: 286, w: 34, h: 128, roof: 'spire' },
    { x: 324, w: 38, h: 88, roof: 'flat' },
    { x: 364, w: 32, h: 108, roof: 'step' }
  ];

  var CITY_NEAR_BUILDINGS = [
    { x: 0, w: 40, h: 76, cols: 3, rows: 4, litSeed: 1 },
    { x: 48, w: 50, h: 96, cols: 4, rows: 5, litSeed: 3 },
    { x: 104, w: 34, h: 66, cols: 2, rows: 3, litSeed: 7 },
    { x: 144, w: 46, h: 108, cols: 3, rows: 6, litSeed: 2 },
    { x: 198, w: 54, h: 82, cols: 4, rows: 4, litSeed: 5 },
    { x: 258, w: 38, h: 94, cols: 3, rows: 5, litSeed: 4 },
    { x: 304, w: 44, h: 70, cols: 3, rows: 4, litSeed: 6 },
    { x: 354, w: 42, h: 88, cols: 3, rows: 5, litSeed: 8 }
  ];

  var HIGH_CLOUDS = [
    { x: 48, y: 92, scale: 1.0, speed: 9 },
    { x: 196, y: 64, scale: 0.78, speed: 6.5 },
    { x: 332, y: 126, scale: 1.12, speed: 11 },
    { x: 122, y: 172, scale: 0.68, speed: 5.5 }
  ];

  var FIREFLIES = [
    { x: 45, y: 420, phase: 0.4, speed: 1.4, drift: 16 },
    { x: 128, y: 448, phase: 1.8, speed: 1.1, drift: 22 },
    { x: 215, y: 412, phase: 3.2, speed: 1.6, drift: 18 },
    { x: 298, y: 456, phase: 4.5, speed: 1.3, drift: 20 },
    { x: 362, y: 432, phase: 5.4, speed: 1.5, drift: 14 },
    { x: 84, y: 468, phase: 2.6, speed: 1.2, drift: 15 }
  ];

  function getSkinById(skinId) {
    var skins = Engine.SKINS;
    for (var i = 0; i < skins.length; i++) {
      if (skins[i].id === skinId) return skins[i];
    }
    return skins[0];
  }

  function drawRoundedRectPath(ctx, x, y, w, h, r) {
    var radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  function drawBirdShape(ctx, skin, wingPhase, flapBoost, alive, vy) {
    ctx.save();

    // Subtle squash-and-stretch on flap
    var stretchX = 1 + flapBoost * 0.06;
    var stretchY = 1 - flapBoost * 0.05;
    ctx.scale(stretchX, stretchY);

    var outline = skin.outline;

    // Tail feathers (behind body)
    var tailWag = Math.sin(wingPhase) * 0.14;
    ctx.save();
    ctx.translate(-15, 1);
    ctx.rotate(tailWag);
    ctx.fillStyle = skin.bodyDark;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.1;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(2, -5);
    ctx.lineTo(-9, -7.5);
    ctx.quadraticCurveTo(-6, -2, -9.5, 1.5);
    ctx.lineTo(-6, 5.5);
    ctx.lineTo(2, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Top cute crest feather
    ctx.fillStyle = skin.bodyTop;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-3, -13);
    ctx.quadraticCurveTo(-7, -20, 1.5, -17.5);
    ctx.quadraticCurveTo(4, -20.5, 6.5, -13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Main plump body
    var bodyGrad = ctx.createLinearGradient(0, -15, 0, 14);
    bodyGrad.addColorStop(0, skin.bodyTop);
    bodyGrad.addColorStop(0.56, skin.bodyMid);
    bodyGrad.addColorStop(1, skin.bodyDark);

    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 18.5, 14.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft belly highlight clipped inside body
    ctx.save();
    ctx.clip();
    ctx.fillStyle = skin.belly;
    ctx.beginPath();
    ctx.ellipse(2, 10.5, 14.5, 8.5, -0.06, 0, Math.PI * 2);
    ctx.fill();

    // Top specular crescent
    ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
    ctx.beginPath();
    ctx.ellipse(-2, -9.8, 10.5, 4.2, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Re-stroke body outline cleanly over internal fills
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 18.5, 14.2, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Warm rosy cheek
    ctx.fillStyle = skin.cheek;
    ctx.beginPath();
    ctx.ellipse(6.5, 4.5, 3.6, 2.3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Two-part expressive orange beak
    var mouthOpen = alive ? flapBoost * 1.4 : 0.9;
    // Upper beak
    ctx.fillStyle = skin.beakTop;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.0;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(13, -3.5);
    ctx.quadraticCurveTo(23.5, -2.5, 24.5, 1.4 - mouthOpen * 0.4);
    ctx.quadraticCurveTo(18.5, 3.0 - mouthOpen * 0.3, 12.5, 2.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Upper beak glossy highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.beginPath();
    ctx.ellipse(17.5, -1.2, 3.1, 1.0, 0.25, 0, Math.PI * 2);
    ctx.fill();

    // Lower beak
    ctx.fillStyle = skin.beakBot;
    ctx.beginPath();
    ctx.moveTo(12.5, 2.2);
    ctx.quadraticCurveTo(19, 2.8 + mouthOpen * 0.6, 22, 4.2 + mouthOpen * 0.7);
    ctx.quadraticCurveTo(17, 7.6 + mouthOpen * 0.4, 11.8, 5.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Expressive eye
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.ellipse(8.2, -4.4, 6.2, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (alive) {
      var lookY = Math.max(-1.4, Math.min(1.6, (vy || 0) * 0.003));
      ctx.fillStyle = '#1B1A24';
      ctx.beginPath();
      ctx.arc(10.1, -4.4 + lookY, 2.75, 0, Math.PI * 2);
      ctx.fill();

      // Primary catchlight
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(11.1, -5.6 + lookY * 0.6, 1.15, 0, Math.PI * 2);
      ctx.fill();

      // Secondary micro glint
      ctx.beginPath();
      ctx.arc(9.2, -3.1 + lookY * 0.6, 0.55, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Classic stunned X eye
      ctx.strokeStyle = '#1B1A24';
      ctx.lineWidth = 2.1;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(6.3, -6.5);
      ctx.lineTo(10.9, -2.1);
      ctx.moveTo(10.9, -6.5);
      ctx.lineTo(6.3, -2.1);
      ctx.stroke();
    }

    // Animated contoured wing
    var wingSin = Math.sin(wingPhase);
    var wingAngle = alive ? (-0.28 + wingSin * 0.58) : 0.42;
    var wingOffsetY = alive ? (wingSin * 2.4) : 1.5;

    ctx.save();
    ctx.translate(-3.5, 2.2 + wingOffsetY);
    ctx.rotate(wingAngle);

    var wingGrad = ctx.createLinearGradient(0, -6, 0, 8);
    wingGrad.addColorStop(0, skin.wingTop);
    wingGrad.addColorStop(1, skin.wingBot);

    ctx.fillStyle = wingGrad;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(6.5, -2.5);
    ctx.bezierCurveTo(6, -7.2, -5.5, -6.8, -11.2, -1.5);
    ctx.bezierCurveTo(-12.5, 4.2, -5.8, 7.6, 2.8, 5.6);
    ctx.bezierCurveTo(6.4, 4.8, 7.8, 1.2, 6.5, -2.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Subtle inner feather notch line
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.14)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-6, 1.5);
    ctx.quadraticCurveTo(-1, 2.5, 2.5, 0.8);
    ctx.stroke();

    ctx.restore();
    ctx.restore();
  }

  function createRenderer(canvas) {
    var ctx = canvas.getContext('2d');
    var WORLD = Engine.WORLD;
    var dpr = 1;
    var particles = [];
    var floatingTexts = [];
    var ripples = [];
    var currentCycleValue = 0; // smooth float in [0, 4)
    var themeMode = 'auto';
    var skinId = 'canary';
    var shootingStar = { active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 0, cooldown: 5 };

    // Offscreen crisp transparent crescent moon sprite (avoids gradient mismatch)
    var moonSprite = document.createElement('canvas');
    moonSprite.width = 64;
    moonSprite.height = 64;
    (function buildMoonSprite() {
      var mctx = moonSprite.getContext('2d');
      mctx.fillStyle = '#FFF7D6';
      mctx.beginPath();
      mctx.arc(32, 32, 21, 0, Math.PI * 2);
      mctx.fill();
      mctx.globalCompositeOperation = 'destination-out';
      mctx.beginPath();
      mctx.arc(40.5, 27, 18.5, 0, Math.PI * 2);
      mctx.fill();
      mctx.globalCompositeOperation = 'source-over';
    })();

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      canvas.width = Math.round(WORLD.WIDTH * dpr);
      canvas.height = Math.round(WORLD.HEIGHT * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    resize();

    function setSkin(nextSkinId) {
      skinId = nextSkinId;
    }

    function setThemeMode(nextThemeMode) {
      if (THEME_MODES.indexOf(nextThemeMode) !== -1) {
        themeMode = nextThemeMode;
      }
    }

    function getThemeMode() {
      return themeMode;
    }

    function getTargetCycleValue(score) {
      if (themeMode === 'day') return 0;
      if (themeMode === 'sunset') return 1;
      if (themeMode === 'night') return 2;
      if (themeMode === 'dawn') return 3;
      // Auto mode: smooth progression every 10 points (0: day, 10: sunset, 20: night, 30: dawn, 40: day...)
      return Math.floor(score / 10) % 4;
    }

    function computePalette(score, dt) {
      var target = getTargetCycleValue(score);
      // Shortest circular interpolation on [0, 4)
      var diff = target - currentCycleValue;
      while (diff > 2) diff -= 4;
      while (diff < -2) diff += 4;
      var transitionRate = themeMode === 'auto' ? 0.85 : 3.2;
      currentCycleValue = (currentCycleValue + diff * Math.min(1, dt * transitionRate) + 4) % 4;

      var idxA = Math.floor(currentCycleValue) % 4;
      var idxB = (idxA + 1) % 4;
      var frac = currentCycleValue - Math.floor(currentCycleValue);
      return blendThemes(THEMES[idxA], THEMES[idxB], frac);
    }

    function spawnFlapEffect(x, y) {
      var skin = getSkinById(skinId);
      ripples.push({
        x: x - 8,
        y: y + 6,
        radius: 5,
        maxRadius: 24,
        alpha: 0.65
      });

      for (var i = 0; i < 4; i++) {
        var angle = Math.PI * 0.75 + (Math.random() - 0.5) * 0.9;
        var speed = 42 + Math.random() * 58;
        particles.push({
          kind: i === 0 ? 'feather' : 'puff',
          x: x - 10 + (Math.random() - 0.5) * 6,
          y: y + 5 + (Math.random() - 0.5) * 6,
          vx: Math.cos(angle) * speed - 30,
          vy: Math.sin(angle) * speed,
          size: i === 0 ? 4.5 : (2.6 + Math.random() * 2.4),
          alpha: 0.9,
          life: 0,
          maxLife: 0.36 + Math.random() * 0.24,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 7,
          color: i === 0 ? skin.featherColor : '#FFFFFF'
        });
      }
    }

    function spawnScoreEffect(x, y) {
      floatingTexts.push({
        x: x,
        y: y - 10,
        vy: -56,
        text: '+1',
        life: 0,
        maxLife: 0.72
      });

      for (var i = 0; i < 8; i++) {
        var angle = (Math.PI * 2 * i) / 8 + Math.random() * 0.3;
        var speed = 48 + Math.random() * 68;
        particles.push({
          kind: 'sparkle',
          x: x,
          y: y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 18,
          size: 3.5 + Math.random() * 2.8,
          alpha: 1,
          life: 0,
          maxLife: 0.45 + Math.random() * 0.25,
          rot: Math.random() * Math.PI,
          vrot: (Math.random() - 0.5) * 6,
          color: i % 2 === 0 ? '#FFF27A' : '#FFFFFF'
        });
      }
    }

    function spawnHitEffect(x, y) {
      var skin = getSkinById(skinId);
      ripples.push({
        x: x,
        y: y,
        radius: 6,
        maxRadius: 46,
        alpha: 0.9
      });

      for (var i = 0; i < 14; i++) {
        var angle = Math.random() * Math.PI * 2;
        var speed = 55 + Math.random() * 145;
        particles.push({
          kind: i < 10 ? 'feather' : 'sparkle',
          x: x + (Math.random() - 0.5) * 8,
          y: y + (Math.random() - 0.5) * 8,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 45,
          size: i < 10 ? (4.5 + Math.random() * 2.5) : (3.5 + Math.random() * 2),
          alpha: 1,
          life: 0,
          maxLife: 0.65 + Math.random() * 0.55,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 10,
          color: i % 3 === 0 ? '#FFFFFF' : skin.featherColor
        });
      }
    }

    function clearEffects() {
      particles.length = 0;
      floatingTexts.length = 0;
      ripples.length = 0;
    }

    function updateEffects(dt, palette) {
      for (var i = particles.length - 1; i >= 0; i--) {
        var p = particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.kind === 'feather') {
          p.vy += 170 * dt;
          p.vx *= Math.pow(0.25, dt);
          p.x += Math.sin(p.life * 9 + p.rot) * 14 * dt;
        } else if (p.kind === 'puff') {
          p.vx *= Math.pow(0.18, dt);
          p.vy *= Math.pow(0.25, dt);
          p.size += 3.5 * dt;
        } else {
          p.vy += 80 * dt;
        }
        p.rot += p.vrot * dt;
      }

      for (var r = ripples.length - 1; r >= 0; r--) {
        var rp = ripples[r];
        rp.radius += (rp.maxRadius - rp.radius) * Math.min(1, dt * 11);
        rp.alpha -= dt * 2.4;
        if (rp.alpha <= 0.02) {
          ripples.splice(r, 1);
        }
      }

      for (var f = floatingTexts.length - 1; f >= 0; f--) {
        var ft = floatingTexts[f];
        ft.life += dt;
        ft.y += ft.vy * dt;
        ft.vy *= Math.pow(0.3, dt);
        if (ft.life >= ft.maxLife) {
          floatingTexts.splice(f, 1);
        }
      }

      // Occasional delicate shooting star during night sky
      if (palette.starAlpha > 0.6) {
        if (!shootingStar.active) {
          shootingStar.cooldown -= dt;
          if (shootingStar.cooldown <= 0) {
            shootingStar.active = true;
            shootingStar.x = 180 + Math.random() * 200;
            shootingStar.y = 26 + Math.random() * 85;
            shootingStar.vx = -290 - Math.random() * 90;
            shootingStar.vy = 95 + Math.random() * 45;
            shootingStar.life = 0;
            shootingStar.maxLife = 0.55;
            shootingStar.cooldown = 6.5 + Math.random() * 7;
          }
        } else {
          shootingStar.life += dt;
          shootingStar.x += shootingStar.vx * dt;
          shootingStar.y += shootingStar.vy * dt;
          if (shootingStar.life >= shootingStar.maxLife) {
            shootingStar.active = false;
          }
        }
      } else {
        shootingStar.active = false;
      }
    }

    function drawSky(palette, ambientTime) {
      var grad = ctx.createLinearGradient(0, 0, 0, WORLD.PLAY_HEIGHT);
      grad.addColorStop(0, palette.skyTop);
      grad.addColorStop(0.56, palette.skyMid);
      grad.addColorStop(1, palette.skyBot);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, WORLD.WIDTH, WORLD.PLAY_HEIGHT);

      // Twinkling stars
      if (palette.starAlpha > 0.02) {
        ctx.save();
        for (var i = 0; i < STARS.length; i++) {
          var s = STARS[i];
          var twinkle = 0.5 + 0.5 * Math.sin(ambientTime * 2.6 + s.phase);
          ctx.globalAlpha = palette.starAlpha * (0.35 + twinkle * 0.65);
          ctx.fillStyle = '#FFF9E2';
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();
          if (s.r > 1.55) {
            ctx.strokeStyle = 'rgba(255, 250, 224, 0.5)';
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(s.x - 4, s.y);
            ctx.lineTo(s.x + 4, s.y);
            ctx.moveTo(s.x, s.y - 4);
            ctx.lineTo(s.x, s.y + 4);
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      // Shooting star
      if (shootingStar.active) {
        var progress = shootingStar.life / shootingStar.maxLife;
        var alpha = Math.sin(progress * Math.PI) * palette.starAlpha;
        ctx.save();
        var tailX = shootingStar.x - shootingStar.vx * 0.12;
        var tailY = shootingStar.y - shootingStar.vy * 0.12;
        var sGrad = ctx.createLinearGradient(shootingStar.x, shootingStar.y, tailX, tailY);
        sGrad.addColorStop(0, 'rgba(255, 252, 232, ' + alpha + ')');
        sGrad.addColorStop(1, 'rgba(255, 252, 232, 0)');
        ctx.strokeStyle = sGrad;
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(shootingStar.x, shootingStar.y);
        ctx.lineTo(tailX, tailY);
        ctx.stroke();
        ctx.restore();
      }

      // Sun with soft radiant halo
      if (palette.sunAlpha > 0.02) {
        ctx.save();
        ctx.globalAlpha = palette.sunAlpha;
        var sunX = 308;
        var sunY = palette.sunY;
        var halo = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, 92);
        halo.addColorStop(0, 'rgba(255, 248, 200, 0.55)');
        halo.addColorStop(0.45, 'rgba(255, 226, 145, 0.18)');
        halo.addColorStop(1, 'rgba(255, 226, 145, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(sunX, sunY, 92, 0, Math.PI * 2);
        ctx.fill();

        // Subtle rotating sunlit rays
        ctx.save();
        ctx.translate(sunX, sunY);
        ctx.rotate(ambientTime * 0.08);
        ctx.strokeStyle = 'rgba(255, 252, 220, 0.22)';
        ctx.lineWidth = 2.5;
        ctx.lineCap = 'round';
        for (var r = 0; r < 10; r++) {
          var ang = (Math.PI * 2 * r) / 10;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ang) * 31, Math.sin(ang) * 31);
          ctx.lineTo(Math.cos(ang) * 43, Math.sin(ang) * 43);
          ctx.stroke();
        }
        ctx.restore();

        ctx.fillStyle = palette.sunColor;
        ctx.beginPath();
        ctx.arc(sunX, sunY, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Glowing crescent moon
      if (palette.moonAlpha > 0.02) {
        ctx.save();
        ctx.globalAlpha = palette.moonAlpha;
        var moonX = 312;
        var moonY = 92;
        var moonHalo = ctx.createRadialGradient(moonX, moonY, 10, moonX, moonY, 72);
        moonHalo.addColorStop(0, 'rgba(225, 238, 255, 0.36)');
        moonHalo.addColorStop(0.55, 'rgba(153, 190, 255, 0.12)');
        moonHalo.addColorStop(1, 'rgba(153, 190, 255, 0)');
        ctx.fillStyle = moonHalo;
        ctx.beginPath();
        ctx.arc(moonX, moonY, 72, 0, Math.PI * 2);
        ctx.fill();

        ctx.drawImage(moonSprite, moonX - 32, moonY - 32);
        ctx.restore();
      }
    }

    function drawSingleCloud(x, y, scale, palette) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);

      // Subtle underside shadow lobe
      ctx.fillStyle = palette.cloudShade;
      ctx.beginPath();
      ctx.arc(-18, 6, 15, 0, Math.PI * 2);
      ctx.arc(0, 2, 20, 0, Math.PI * 2);
      ctx.arc(20, 6, 14, 0, Math.PI * 2);
      ctx.rect(-18, 4, 38, 17);
      ctx.fill();

      // Main bright puff
      ctx.fillStyle = palette.cloudTop;
      ctx.beginPath();
      ctx.arc(-18, 3, 14, 0, Math.PI * 2);
      ctx.arc(-2, -4, 18.5, 0, Math.PI * 2);
      ctx.arc(17, 2, 13.5, 0, Math.PI * 2);
      ctx.arc(6, -1, 14, 0, Math.PI * 2);
      ctx.rect(-18, 2, 35, 15);
      ctx.fill();

      ctx.restore();
    }

    function drawHighClouds(palette, ambientTime, scrollDist) {
      for (var i = 0; i < HIGH_CLOUDS.length; i++) {
        var c = HIGH_CLOUDS[i];
        var travel = ambientTime * c.speed + scrollDist * 0.08;
        var span = WORLD.WIDTH + 140;
        var x = ((c.x - travel) % span + span) % span - 70;
        drawSingleCloud(x, c.y, c.scale, palette);
      }
    }

    function drawHorizonCloudBank(palette, scrollDist) {
      var tileW = 200;
      var offset = -((scrollDist * 0.14) % tileW);
      var baseY = WORLD.PLAY_HEIGHT - 84;

      // Soft lower cloud body
      ctx.fillStyle = palette.bankTop;
      for (var x = offset - tileW; x < WORLD.WIDTH + tileW; x += tileW) {
        ctx.beginPath();
        ctx.moveTo(x, WORLD.PLAY_HEIGHT);
        ctx.lineTo(x, baseY + 12);
        ctx.arc(x + 28, baseY + 8, 34, Math.PI, 0);
        ctx.arc(x + 84, baseY - 2, 42, Math.PI, 0);
        ctx.arc(x + 146, baseY + 6, 36, Math.PI, 0);
        ctx.arc(x + 190, baseY + 14, 28, Math.PI, 0);
        ctx.lineTo(x + tileW, WORLD.PLAY_HEIGHT);
        ctx.closePath();
        ctx.fill();
      }

      // Soft inner cloud shadow contour
      ctx.fillStyle = palette.bankShade;
      for (var xs = offset - tileW; xs < WORLD.WIDTH + tileW; xs += tileW) {
        ctx.beginPath();
        ctx.moveTo(xs, WORLD.PLAY_HEIGHT);
        ctx.lineTo(xs, baseY + 28);
        ctx.arc(xs + 36, baseY + 26, 28, Math.PI, 0);
        ctx.arc(xs + 96, baseY + 18, 36, Math.PI, 0);
        ctx.arc(xs + 158, baseY + 24, 30, Math.PI, 0);
        ctx.lineTo(xs + tileW, WORLD.PLAY_HEIGHT);
        ctx.closePath();
        ctx.fill();
      }
    }

    function drawCitySkyline(palette, scrollDist) {
      var tileW = 400;
      var farOffset = -((scrollDist * 0.22) % tileW);
      var nearOffset = -((scrollDist * 0.34) % tileW);
      var baseY = WORLD.PLAY_HEIGHT - 24;

      // Far pastel towers
      ctx.fillStyle = palette.cityFar;
      for (var fx = farOffset - tileW; fx < WORLD.WIDTH + tileW; fx += tileW) {
        for (var i = 0; i < CITY_FAR_BUILDINGS.length; i++) {
          var b = CITY_FAR_BUILDINGS[i];
          var bx = fx + b.x;
          var by = baseY - b.h;
          ctx.fillRect(bx, by, b.w, b.h + 24);
          if (b.roof === 'step') {
            ctx.fillRect(bx + 6, by - 10, b.w - 12, 10);
          } else if (b.roof === 'spire') {
            ctx.fillRect(bx + b.w / 2 - 2, by - 18, 4, 18);
            ctx.fillRect(bx + 5, by - 6, b.w - 10, 6);
          }
          // Thin lit roofline accent
          ctx.fillStyle = palette.cityRoof;
          ctx.fillRect(bx, by, b.w, 2.5);
          ctx.fillStyle = palette.cityFar;
        }
      }

      // Near detailed buildings with warm evening windows
      for (var nx = nearOffset - tileW; nx < WORLD.WIDTH + tileW; nx += tileW) {
        for (var j = 0; j < CITY_NEAR_BUILDINGS.length; j++) {
          var nb = CITY_NEAR_BUILDINGS[j];
          var nbx = nx + nb.x;
          var nby = baseY - nb.h;
          ctx.fillStyle = palette.cityNear;
          ctx.fillRect(nbx, nby, nb.w, nb.h + 24);

          ctx.fillStyle = palette.cityRoof;
          ctx.fillRect(nbx, nby, nb.w, 2.5);

          // Windows
          var padX = 6;
          var padY = 9;
          var gapX = (nb.w - padX * 2) / nb.cols;
          var winW = Math.max(4, gapX - 5);
          var winH = 7;

          for (var row = 0; row < nb.rows; row++) {
            for (var col = 0; col < nb.cols; col++) {
              var wx = nbx + padX + col * gapX + 1.5;
              var wy = nby + padY + row * 13;
              if (wy + winH > baseY - 12) continue;

              // Deterministic cozy pattern of lit vs unlit windows
              var hash = ((row * 7 + col * 13 + nb.litSeed * 17) % 11);
              var isLit = hash < 7;

              ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
              ctx.fillRect(wx, wy, winW, winH);

              if (isLit && palette.windowAlpha > 0.03) {
                ctx.fillStyle = 'rgba(255, 224, 128, ' + (palette.windowAlpha * (0.65 + (hash % 3) * 0.15)) + ')';
                ctx.fillRect(wx, wy, winW, winH);
              }
            }
          }
        }
      }
    }

    function drawBushes(palette, scrollDist, ambientTime) {
      var tileW = 200;
      var farOffset = -((scrollDist * 0.48) % tileW);
      var nearOffset = -((scrollDist * 0.64) % tileW);
      var groundY = WORLD.PLAY_HEIGHT;

      // Far lush bush silhouette
      ctx.fillStyle = palette.bushFar;
      for (var fx = farOffset - tileW; fx < WORLD.WIDTH + tileW; fx += tileW) {
        ctx.beginPath();
        ctx.moveTo(fx, groundY);
        ctx.arc(fx + 22, groundY - 22, 26, Math.PI, 0);
        ctx.arc(fx + 66, groundY - 32, 34, Math.PI, 0);
        ctx.arc(fx + 116, groundY - 24, 28, Math.PI, 0);
        ctx.arc(fx + 164, groundY - 30, 32, Math.PI, 0);
        ctx.lineTo(fx + tileW, groundY);
        ctx.closePath();
        ctx.fill();
      }

      // Near layered bush canopy with sunlit top crescent highlights
      for (var nx = nearOffset - tileW; nx < WORLD.WIDTH + tileW; nx += tileW) {
        var lobes = [
          { cx: nx + 18, cy: groundY - 10, r: 22 },
          { cx: nx + 54, cy: groundY - 18, r: 27 },
          { cx: nx + 98, cy: groundY - 12, r: 23 },
          { cx: nx + 138, cy: groundY - 20, r: 29 },
          { cx: nx + 180, cy: groundY - 13, r: 24 }
        ];

        ctx.fillStyle = palette.bushNear;
        ctx.beginPath();
        ctx.moveTo(nx - 6, groundY);
        for (var i = 0; i < lobes.length; i++) {
          ctx.arc(lobes[i].cx, lobes[i].cy, lobes[i].r, Math.PI, 0);
        }
        ctx.lineTo(nx + tileW + 6, groundY);
        ctx.closePath();
        ctx.fill();

        // Sunlit rim arcs on upper canopy
        ctx.strokeStyle = palette.bushHighlight;
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        for (var j = 0; j < lobes.length; j++) {
          ctx.beginPath();
          ctx.arc(lobes[j].cx, lobes[j].cy, lobes[j].r - 3.5, Math.PI * 1.15, Math.PI * 1.72);
          ctx.stroke();
        }
      }

      // Gentle glowing fireflies at night
      if (palette.fireflyAlpha > 0.05) {
        ctx.save();
        for (var k = 0; k < FIREFLIES.length; k++) {
          var ff = FIREFLIES[k];
          var fxPos = ((ff.x - scrollDist * 0.45) % WORLD.WIDTH + WORLD.WIDTH) % WORLD.WIDTH;
          var fyPos = ff.y + Math.sin(ambientTime * ff.speed + ff.phase) * ff.drift;
          var pulse = 0.35 + 0.65 * Math.sin(ambientTime * 3.4 + ff.phase * 2);
          var alpha = palette.fireflyAlpha * pulse;
          var glow = ctx.createRadialGradient(fxPos, fyPos, 0.5, fxPos, fyPos, 9);
          glow.addColorStop(0, 'rgba(255, 245, 145, ' + alpha + ')');
          glow.addColorStop(1, 'rgba(255, 245, 145, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(fxPos, fyPos, 9, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = 'rgba(255, 253, 210, ' + alpha + ')';
          ctx.beginPath();
          ctx.arc(fxPos, fyPos, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    function createPipeGradient(x, width, isMoving) {
      var grad = ctx.createLinearGradient(x, 0, x + width, 0);
      if (isMoving) {
        // Subtle teal-jade emerald tint for moving pipes in Master mode so players read them instantly
        grad.addColorStop(0, '#2B8A62');
        grad.addColorStop(0.14, '#6AD998');
        grad.addColorStop(0.28, '#B8FFD0');
        grad.addColorStop(0.42, '#49BA7E');
        grad.addColorStop(0.76, '#237A55');
        grad.addColorStop(0.91, '#1A5E42');
        grad.addColorStop(1, '#33946B');
      } else {
        // Iconic glossy classic Flappy Bird emerald pipe shading
        grad.addColorStop(0, '#449926');
        grad.addColorStop(0.14, '#8CE64C');
        grad.addColorStop(0.27, '#CEFF8C');
        grad.addColorStop(0.41, '#68CC3B');
        grad.addColorStop(0.75, '#3D9624');
        grad.addColorStop(0.9, '#2A731A');
        grad.addColorStop(1, '#4EA830');
      }
      return grad;
    }

    function drawPipePiece(x, y, w, h, isCap, isMoving, glowAlpha) {
      if (h <= 0) return;
      ctx.fillStyle = createPipeGradient(x, w, isMoving);
      if (isCap) {
        drawRoundedRectPath(ctx, x, y, w, h, 4);
        ctx.fill();
      } else {
        ctx.fillRect(x, y, w, h);
      }

      // Secondary crisp thin specular streak
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.fillRect(x + w * 0.16, y + (isCap ? 2 : 0), Math.max(3, w * 0.06), h - (isCap ? 4 : 0));

      // Subtle inner bevel highlights on cap
      if (isCap) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
        ctx.fillRect(x + 3, y + 2, w - 6, 3);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
        ctx.fillRect(x + 3, y + h - 4, w - 6, 2.5);

        // Moving pipe subtle bronze rivets cue
        if (isMoving) {
          ctx.fillStyle = '#FFE484';
          ctx.beginPath();
          ctx.arc(x + 9, y + h / 2, 2.2, 0, Math.PI * 2);
          ctx.arc(x + w - 9, y + h / 2, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Celebratory golden score shimmer on freshly cleared pipe
      if (glowAlpha > 0.02) {
        ctx.fillStyle = 'rgba(255, 245, 160, ' + (glowAlpha * 0.28) + ')';
        if (isCap) {
          drawRoundedRectPath(ctx, x, y, w, h, 4);
          ctx.fill();
        } else {
          ctx.fillRect(x, y, w, h);
        }
      }

      // Crisp dark ink outline
      ctx.strokeStyle = '#1E3A17';
      ctx.lineWidth = 2.4;
      if (isCap) {
        drawRoundedRectPath(ctx, x, y, w, h, 4);
        ctx.stroke();
      } else {
        ctx.strokeRect(x, y, w, h);
      }
    }

    function drawPipes(pipes) {
      for (var i = 0; i < pipes.length; i++) {
        var pipe = pipes[i];
        var rects = Engine.getPipeRects(pipe);

        // Top shaft (draw visible segment from y = -4 down to topCap.y)
        var topShaftVisH = Math.max(0, rects.topCap.y + 4);
        drawPipePiece(rects.topShaft.x, -4, rects.topShaft.w, topShaftVisH, false, pipe.moves, pipe.scoreGlow);

        // Cast shadow just above top cap lip
        if (topShaftVisH > 6) {
          ctx.fillStyle = 'rgba(15, 38, 12, 0.24)';
          ctx.fillRect(rects.topShaft.x + 1.2, rects.topCap.y - 6, rects.topShaft.w - 2.4, 6);
        }

        // Top cap
        drawPipePiece(rects.topCap.x, rects.topCap.y, rects.topCap.w, rects.topCap.h, true, pipe.moves, pipe.scoreGlow);

        // Bottom shaft
        drawPipePiece(rects.bottomShaft.x, rects.bottomShaft.y, rects.bottomShaft.w, rects.bottomShaft.h + 4, false, pipe.moves, pipe.scoreGlow);

        // Cast shadow directly beneath bottom cap lip onto bottom shaft
        if (rects.bottomShaft.h > 6) {
          ctx.fillStyle = 'rgba(15, 38, 12, 0.26)';
          ctx.fillRect(rects.bottomShaft.x + 1.2, rects.bottomShaft.y, rects.bottomShaft.w - 2.4, 8);
        }

        // Bottom cap
        drawPipePiece(rects.bottomCap.x, rects.bottomCap.y, rects.bottomCap.w, rects.bottomCap.h, true, pipe.moves, pipe.scoreGlow);
      }
    }

    function drawGround(groundOffset) {
      var groundY = WORLD.PLAY_HEIGHT;
      var groundH = WORLD.GROUND_HEIGHT;
      var turfH = 22;

      // Subsoil warm earth gradient
      var earthGrad = ctx.createLinearGradient(0, groundY + turfH, 0, WORLD.HEIGHT);
      earthGrad.addColorStop(0, '#E8D99B');
      earthGrad.addColorStop(0.22, '#DFCA84');
      earthGrad.addColorStop(1, '#C5AB63');
      ctx.fillStyle = earthGrad;
      ctx.fillRect(0, groundY + turfH, WORLD.WIDTH, groundH - turfH);

      // Organic hand-crafted earth pebbles & subtle strata across a 96px repeating tile
      var stripeStep = 24;
      var turfOffset = groundOffset % stripeStep;
      var soilTile = 96;
      var soilOffset = groundOffset % soilTile;

      ctx.fillStyle = 'rgba(166, 134, 68, 0.24)';
      ctx.fillRect(0, groundY + turfH, WORLD.WIDTH, 7);

      var pebbles = [
        { x: 10, y: 20, rx: 6.5, ry: 2.8, light: false },
        { x: 34, y: 42, rx: 4.2, ry: 2.0, light: false },
        { x: 60, y: 26, rx: 7.5, ry: 3.1, light: false },
        { x: 82, y: 54, rx: 5.2, ry: 2.3, light: false },
        { x: 20, y: 68, rx: 8.2, ry: 3.2, light: false },
        { x: 52, y: 74, rx: 4.8, ry: 2.1, light: false },
        { x: 76, y: 18, rx: 4.0, ry: 1.9, light: true },
        { x: 42, y: 56, rx: 6.0, ry: 2.2, light: true },
        { x: 14, y: 44, rx: 4.5, ry: 1.8, light: true },
        { x: 86, y: 76, rx: 5.5, ry: 2.2, light: true }
      ];

      for (var sx = -soilOffset; sx < WORLD.WIDTH + soilTile; sx += soilTile) {
        for (var pIdx = 0; pIdx < pebbles.length; pIdx++) {
          var pb = pebbles[pIdx];
          ctx.fillStyle = pb.light ? 'rgba(255, 249, 224, 0.28)' : 'rgba(154, 120, 56, 0.25)';
          ctx.beginPath();
          ctx.ellipse(sx + pb.x, groundY + turfH + pb.y, pb.rx, pb.ry, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Classic striped turf track
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, groundY, WORLD.WIDTH, turfH);
      ctx.clip();

      var turfGrad = ctx.createLinearGradient(0, groundY, 0, groundY + turfH);
      turfGrad.addColorStop(0, '#97EE59');
      turfGrad.addColorStop(0.55, '#6ECF3B');
      turfGrad.addColorStop(1, '#50AD2A');
      ctx.fillStyle = turfGrad;
      ctx.fillRect(0, groundY, WORLD.WIDTH, turfH);

      // Diagonal chevron stripes synced 1:1 with pipe speed
      ctx.fillStyle = '#53B52C';
      for (var gx = -turfOffset - stripeStep; gx < WORLD.WIDTH + stripeStep * 2; gx += stripeStep) {
        ctx.beginPath();
        ctx.moveTo(gx, groundY + turfH);
        ctx.lineTo(gx + 10, groundY);
        ctx.lineTo(gx + 21, groundY);
        ctx.lineTo(gx + 11, groundY + turfH);
        ctx.closePath();
        ctx.fill();
      }

      // Top bright grass highlight bar
      ctx.fillStyle = 'rgba(232, 255, 173, 0.65)';
      ctx.fillRect(0, groundY + 2, WORLD.WIDTH, 3);

      // Bottom turf shadow lip
      ctx.fillStyle = 'rgba(28, 74, 18, 0.35)';
      ctx.fillRect(0, groundY + turfH - 3, WORLD.WIDTH, 3);
      ctx.restore();

      // Crisp dark ink border lines
      ctx.fillStyle = '#25421B';
      ctx.fillRect(0, groundY - 1, WORLD.WIDTH, 2.8);
      ctx.fillStyle = '#6E5B2D';
      ctx.fillRect(0, groundY + turfH, WORLD.WIDTH, 2.2);
    }

    function drawEffects() {
      // Air ripples
      for (var r = 0; r < ripples.length; r++) {
        var rp = ripples[r];
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, ' + rp.alpha + ')';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Particles (feathers, puffs, sparkles)
      for (var i = 0; i < particles.length; i++) {
        var p = particles[i];
        var t = p.life / p.maxLife;
        var alpha = p.alpha * (1 - t);
        if (alpha <= 0.01) continue;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);

        if (p.kind === 'feather') {
          ctx.fillStyle = p.color;
          ctx.strokeStyle = 'rgba(40, 28, 18, 0.45)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size * 1.35, p.size * 0.58, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (p.kind === 'puff') {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // 4-point star sparkle
          var s = p.size * (1 - t * 0.3);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.moveTo(0, -s);
          ctx.quadraticCurveTo(0, 0, s, 0);
          ctx.quadraticCurveTo(0, 0, 0, s);
          ctx.quadraticCurveTo(0, 0, -s, 0);
          ctx.quadraticCurveTo(0, 0, 0, -s);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // Subtle floating +1 indicators
      for (var f = 0; f < floatingTexts.length; f++) {
        var ft = floatingTexts[f];
        var progress = ft.life / ft.maxLife;
        var alphaF = progress < 0.25 ? (progress / 0.25) : (1 - (progress - 0.25) / 0.75);
        ctx.save();
        ctx.globalAlpha = Math.max(0, alphaF);
        ctx.font = '800 20px "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(30, 48, 22, 0.85)';
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillStyle = '#FFF6A3';
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }
    }

    function drawBird(bird) {
      var skin = getSkinById(skinId);
      ctx.save();
      ctx.translate(bird.x, bird.y);
      ctx.rotate(bird.rotation);
      drawBirdShape(ctx, skin, bird.wingPhase, bird.flapBoost, bird.alive, bird.vy);
      ctx.restore();
    }

    function render(state, dt) {
      var safeDt = Math.min(dt || 0.016, 0.05);
      var palette = computePalette(state.score, safeDt);
      updateEffects(safeDt, palette);

      ctx.save();

      // Subtle screen shake on impact
      if (state.shakeTime > 0) {
        var mag = state.shakeIntensity * (state.shakeTime / 0.28);
        var sx = (Math.random() - 0.5) * 2 * mag;
        var sy = (Math.random() - 0.5) * 2 * mag;
        ctx.translate(sx, sy);
      }

      // Parallax scroll distance continues gently on menu/ready for living world
      var scrollDist = state.distanceTraveled + (state.phase === Engine.STATES.MENU || state.phase === Engine.STATES.READY ? state.ambientTime * 42 : 0);

      drawSky(palette, state.ambientTime);
      drawHighClouds(palette, state.ambientTime, scrollDist);
      drawHorizonCloudBank(palette, scrollDist);
      drawCitySkyline(palette, scrollDist);
      drawBushes(palette, scrollDist, state.ambientTime);
      drawPipes(state.pipes);
      drawGround(state.groundOffset);
      drawEffects();
      drawBird(state.bird);

      // Crisp white impact flash
      if (state.hitFlash > 0.01) {
        ctx.fillStyle = 'rgba(255, 255, 255, ' + (state.hitFlash * 0.65) + ')';
        ctx.fillRect(-12, -12, WORLD.WIDTH + 24, WORLD.HEIGHT + 24);
      }

      ctx.restore();

      return palette;
    }

    return {
      resize: resize,
      render: render,
      setSkin: setSkin,
      setThemeMode: setThemeMode,
      getThemeMode: getThemeMode,
      spawnFlapEffect: spawnFlapEffect,
      spawnScoreEffect: spawnScoreEffect,
      spawnHitEffect: spawnHitEffect,
      clearEffects: clearEffects,
      THEMES: THEMES,
      THEME_MODES: THEME_MODES
    };
  }

  function drawBirdPreview(canvas, skinId, wingPhase) {
    var ctx = canvas.getContext('2d');
    var w = canvas.width;
    var h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w * 0.46, h * 0.54);
    var scale = Math.min(w, h) / 48;
    ctx.scale(scale, scale);
    drawBirdShape(ctx, getSkinById(skinId), wingPhase || 0.4, 0, true, 0);
    ctx.restore();
  }

  globalScope.FlappyNeon = globalScope.FlappyNeon || {};
  globalScope.FlappyNeon.Renderer = {
    createRenderer: createRenderer,
    drawBirdPreview: drawBirdPreview,
    THEMES: THEMES,
    THEME_MODES: THEME_MODES
  };
})(typeof window !== 'undefined' ? window : globalThis);
