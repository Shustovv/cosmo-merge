import { GAME_CONFIG } from './config.js';
import { loadPlanetSprites } from './sprites.js';
import { loadWheelSprites } from './garage_sprites.js';
import { loadFruitSprites } from './fruit_sprites.js';
import { loadUnderwaterSprites } from './underwater_sprites.js';
import { loadLabSprites } from './lab_sprites.js';
import { BG_IMAGE_DATA } from './bg_image.js';
import { GARAGE_BG_IMAGE_DATA } from './garage_bg.js';
import { FRUIT_BG_DATA, UNDERWATER_BG_DATA, LAB_BG_DATA } from './level_bgs.js';

export class GameRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.particles = [];
    this.floatingTexts = [];
    this.activeSpecialEffects = [];
    this.screenShake = { intensity: 0, duration: 0, elapsed: 0, type: 'default' };

    this.stars = [];
    this.nebulae = [];
    this.initCosmos();

    this.currentTheme = 'space';
    this.currentTiers = GAME_CONFIG.tiers;
    this.planetSprites = loadPlanetSprites();
    this.wheelSprites = loadWheelSprites();
    this.fruitSprites = loadFruitSprites();
    this.underwaterSprites = loadUnderwaterSprites();
    this.labSprites = loadLabSprites();
    this.sprites = this.planetSprites;

    // Атмосферные частицы для тем
    this.ambientBubbles = [];
    for (let i = 0; i < 24; i++) {
      this.ambientBubbles.push({
        x: Math.random(),
        y: Math.random(),
        radius: 1.8 + Math.random() * 4.2,
        speed: 0.06 + Math.random() * 0.12,
        wobbleSpeed: 1.5 + Math.random() * 2.0,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.25 + Math.random() * 0.4
      });
    }

    this.tropicalPetals = [];
    for (let i = 0; i < 18; i++) {
      this.tropicalPetals.push({
        x: Math.random(),
        y: Math.random(),
        size: 2.2 + Math.random() * 3.2,
        speedY: 0.03 + Math.random() * 0.07,
        phase: Math.random() * Math.PI * 2,
        color: ['#fde047', '#f472b6', '#38bdf8', '#fb923c'][Math.floor(Math.random() * 4)]
      });
    }

    this.labSparks = [];
    for (let i = 0; i < 16; i++) {
      this.labSparks.push({
        x: Math.random(),
        y: Math.random(),
        size: 1.5 + Math.random() * 2.8,
        speedY: -(0.05 + Math.random() * 0.12),
        phase: Math.random() * Math.PI * 2,
        color: ['#38bdf8', '#c084fc', '#4ade80'][Math.floor(Math.random() * 3)]
      });
    }

    this.resize();

    if (typeof window !== 'undefined' && window.ResizeObserver && this.canvas && this.canvas.parentElement) {
      this.resizeObserver = new ResizeObserver(() => {
        this.resize();
      });
      this.resizeObserver.observe(this.canvas.parentElement);
    }
  }

  applyLevel(level) {
    this.currentLevel = level;
    this.currentTheme = level?.theme || 'space';
    this.currentTiers = level?.tiers || GAME_CONFIG.tiers;
    if (this.currentTheme === 'garage') {
      this.sprites = this.wheelSprites;
    } else if (this.currentTheme === 'fruit') {
      this.sprites = this.fruitSprites;
    } else if (this.currentTheme === 'underwater') {
      this.sprites = this.underwaterSprites;
    } else if (this.currentTheme === 'lab') {
      this.sprites = this.labSprites;
    } else {
      this.sprites = this.planetSprites;
    }
  }

  getTiers() {
    return this.currentTiers || GAME_CONFIG.tiers;
  }

  clear() {
    this.particles = [];
    this.floatingTexts = [];
    this.activeSpecialEffects = [];
    this.screenShake = { intensity: 0, duration: 0, elapsed: 0, type: 'default' };
  }

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const parent = this.canvas ? this.canvas.parentElement : null;
    const pWidth = parent ? (parent.clientWidth || parent.offsetWidth) : 0;
    const pHeight = parent ? (parent.clientHeight || parent.offsetHeight) : 0;

    this.width = pWidth > 0 ? pWidth : GAME_CONFIG.width;
    this.height = pHeight > 0 ? pHeight : GAME_CONFIG.height;

    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);

    // В DOM холст гарантированно занимает 100% контейнера без сжатия инлайновыми пикселями
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';

    this.scale = Math.max(0.001, Math.min(this.width / GAME_CONFIG.width, this.height / GAME_CONFIG.height));
    this.offsetX = (this.width - GAME_CONFIG.width * this.scale) / 2;
    this.offsetY = (this.height - GAME_CONFIG.height * this.scale) / 2;
  }

  createStarStamps() {
    const createOffscreen = (size, drawFn) => {
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const ctx = c.getContext('2d');
      drawFn(ctx, size / 2, size / 2, size);
      return c;
    };

    return {
      // 1. Микро-звёзды (фоновая звездная пыль 10x10) - мягкие, не перегружающие фон
      microCool: createOffscreen(10, (ctx, cx, cy) => {
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 4.5);
        g.addColorStop(0, 'rgba(255, 255, 255, 0.75)');
        g.addColorStop(0.35, 'rgba(215, 235, 255, 0.45)');
        g.addColorStop(1, 'rgba(186, 230, 253, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 10, 10);
      }),
      microWarm: createOffscreen(10, (ctx, cx, cy) => {
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 4.5);
        g.addColorStop(0, 'rgba(255, 252, 240, 0.75)');
        g.addColorStop(0.35, 'rgba(254, 240, 190, 0.45)');
        g.addColorStop(1, 'rgba(253, 230, 138, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 10, 10);
      }),

      // 2. Средние звёзды (основное поле со световым ядром 20x20)
      mediumCool: createOffscreen(20, (ctx, cx, cy) => {
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 9.5);
        g.addColorStop(0, 'rgba(255, 255, 255, 0.8)');
        g.addColorStop(0.25, 'rgba(224, 242, 254, 0.6)');
        g.addColorStop(0.6, 'rgba(147, 197, 253, 0.16)');
        g.addColorStop(1, 'rgba(147, 197, 253, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 20, 20);
      }),
      mediumWarm: createOffscreen(20, (ctx, cx, cy) => {
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 9.5);
        g.addColorStop(0, 'rgba(255, 255, 255, 0.8)');
        g.addColorStop(0.25, 'rgba(254, 243, 199, 0.6)');
        g.addColorStop(0.6, 'rgba(252, 211, 77, 0.16)');
        g.addColorStop(1, 'rgba(252, 211, 77, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 20, 20);
      }),

      // 3. Главные звёзды/пульсары (с мягким деликатным ореолом и тонким крестом 44x44)
      majorCool: createOffscreen(44, (ctx, cx, cy, size) => {
        // Мягкий ореол
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 21);
        g.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
        g.addColorStop(0.15, 'rgba(186, 230, 253, 0.65)');
        g.addColorStop(0.5, 'rgba(125, 211, 252, 0.16)');
        g.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, size, size);

        // Тонкий дифракционный 4-лучевой крест
        ctx.save();
        ctx.strokeStyle = 'rgba(240, 249, 255, 0.55)';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(cx - 15, cy);
        ctx.lineTo(cx + 15, cy);
        ctx.moveTo(cx, cy - 15);
        ctx.lineTo(cx, cy + 15);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(cx - 5, cy);
        ctx.lineTo(cx + 5, cy);
        ctx.moveTo(cx, cy - 5);
        ctx.lineTo(cx, cy + 5);
        ctx.stroke();
        ctx.restore();
      }),
      majorWarm: createOffscreen(44, (ctx, cx, cy, size) => {
        // Мягкий ореол
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 21);
        g.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
        g.addColorStop(0.15, 'rgba(254, 243, 199, 0.65)');
        g.addColorStop(0.5, 'rgba(251, 191, 36, 0.16)');
        g.addColorStop(1, 'rgba(245, 158, 11, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, size, size);

        // Тонкий дифракционный 4-лучевой крест
        ctx.save();
        ctx.strokeStyle = 'rgba(254, 249, 195, 0.55)';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(cx - 15, cy);
        ctx.lineTo(cx + 15, cy);
        ctx.moveTo(cx, cy - 15);
        ctx.lineTo(cx, cy + 15);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(cx - 5, cy);
        ctx.lineTo(cx + 5, cy);
        ctx.moveTo(cx, cy - 5);
        ctx.lineTo(cx, cy + 5);
        ctx.stroke();
        ctx.restore();
      })
    };
  }

  initCosmos() {
    this.bgImage = new Image();
    this.bgImage.src = BG_IMAGE_DATA;

    this.garageBgImage = new Image();
    this.garageBgImage.src = GARAGE_BG_IMAGE_DATA;

    this.fruitBgImage = new Image();
    this.fruitBgImage.src = FRUIT_BG_DATA;

    this.underwaterBgImage = new Image();
    this.underwaterBgImage.src = UNDERWATER_BG_DATA;

    this.labBgImage = new Image();
    this.labBgImage.src = LAB_BG_DATA;

    // Предварительно сгенерированные аппаратные GPU-спрайты звёзд (60 FPS, без CPU-растеризации)
    this.starStamps = this.createStarStamps();
    this.lastStarTime = performance.now();

    this.stars = [];

    // 1. Космическая микро-пыль и далекие звезды (~64 шт) - деликатный фон
    for (let i = 0; i < 64; i++) {
      const isWarm = Math.random() < 0.35;
      this.stars.push({
        x: Math.random(),
        y: Math.random(),
        type: 'micro',
        stampKey: isWarm ? 'microWarm' : 'microCool',
        baseAlpha: Math.random() * 0.18 + 0.22,
        phase: Math.random() * Math.PI * 2,
        twinkleSpeed: Math.random() * 0.012 + 0.005,
        renderSize: Math.random() * 2.2 + 4.0, // 4.0-6.2px
        flareTimer: Math.random() * 6 + 2,
        flareInterval: Math.random() * 7 + 4,
        flareProgress: 0
      });
    }

    // 2. Звёзды среднего плана (~24 шт) с мягким живым мерцанием
    for (let i = 0; i < 24; i++) {
      const isWarm = Math.random() < 0.38;
      this.stars.push({
        x: Math.random(),
        y: Math.random(),
        type: 'medium',
        stampKey: isWarm ? 'mediumWarm' : 'mediumCool',
        baseAlpha: Math.random() * 0.18 + 0.32,
        phase: Math.random() * Math.PI * 2,
        twinkleSpeed: Math.random() * 0.018 + 0.008,
        renderSize: Math.random() * 2.5 + 7.5, // 7.5-10px
        flareTimer: Math.random() * 5 + 1.5,
        flareInterval: Math.random() * 5 + 3,
        flareProgress: 0
      });
    }

    // 3. Главные звёзды/пульсары (~7 шт) - ненавязчивые маяки
    for (let i = 0; i < 7; i++) {
      const isWarm = Math.random() < 0.45;
      this.stars.push({
        x: Math.random() * 0.9 + 0.05,
        y: Math.random() * 0.85 + 0.05,
        type: 'major',
        stampKey: isWarm ? 'majorWarm' : 'majorCool',
        baseAlpha: Math.random() * 0.15 + 0.45,
        phase: Math.random() * Math.PI * 2,
        twinkleSpeed: Math.random() * 0.02 + 0.01,
        renderSize: Math.random() * 3 + 15, // 15-18px
        flareTimer: Math.random() * 4 + 1,
        flareInterval: Math.random() * 4 + 2.5,
        flareProgress: 0
      });
    }

    this.comets = [];
    this.nextCometTime = performance.now() + 5000;

    this.astronauts = [];
    this.nextAstronautTime = performance.now() + 10000;

    this.vessels = [];
    this.nextVesselTime = performance.now() + 22000;
  }

  spawnComet() {
    const startX = Math.random() * (this.width * 0.7) + this.width * 0.15;
    const startY = Math.random() * (this.height * 0.25);
    const speed = Math.random() * 1.2 + 2.8;
    const angle = (Math.PI / 4) + (Math.random() * 0.16 - 0.08);
    const length = Math.random() * 60 + 130;

    this.comets.push({
      x: startX,
      y: startY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      length: length,
      alpha: 1.0,
      fadeSpeed: 0.0055,
      size: Math.random() * 1.2 + 1.5
    });
  }

  spawnAstronaut() {
    const yPos = Math.random() * (this.height * 0.38) + 60;
    const direction = Math.random() < 0.5 ? 1 : -1;
    const startX = direction === 1 ? -60 : this.width + 60;
    const speed = (Math.random() * 0.15 + 0.25) * direction;

    this.astronauts.push({
      x: startX,
      y: yPos,
      vx: speed,
      vy: (Math.random() * 0.06 - 0.03),
      angle: Math.random() * Math.PI * 2,
      vAngle: (Math.random() * 0.005 + 0.003) * (Math.random() < 0.5 ? 1 : -1),
      scale: 0.95
    });
  }

  spawnVessel() {
    const yPos = Math.random() * (this.height * 0.3) + 50;
    const direction = Math.random() < 0.5 ? 1 : -1;
    const startX = direction === 1 ? -60 : this.width + 60;
    const speed = (Math.random() * 0.2 + 0.3) * direction;

    this.vessels.push({
      x: startX,
      y: yPos,
      vx: speed,
      direction: direction,
      strobePhase: 0,
      scale: 0.95
    });
  }

  drawAstronaut(a, ctx) {
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.angle);
    ctx.scale(a.scale, a.scale);

    // Страховочный трос
    ctx.beginPath();
    ctx.moveTo(-14, 2);
    ctx.bezierCurveTo(-26, 8 + Math.sin(a.angle * 3) * 4, -38, -6, -55, 12);
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Ранец PLSS
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(-14, -12, 8, 24);

    // Скафандр (белый)
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-8, -10, 16, 20);

    // Нашивки
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-2, -4, 3, 2);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(2, -4, 3, 2);

    // Шлем
    ctx.fillStyle = '#f1f5f9';
    ctx.beginPath();
    ctx.arc(0, -16, 9, 0, Math.PI * 2);
    ctx.fill();

    // Золотистый щиток забрала
    ctx.fillStyle = 'rgba(245, 158, 11, 0.95)';
    ctx.beginPath();
    ctx.ellipse(2, -16, 6, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Блик на стекле
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.arc(3, -17.5, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Руки
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(6, -8, 10, 5);
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.arc(16, -5.5, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(-10, -8, 5, 11);
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.arc(-7.5, 4, 3, 0, Math.PI * 2);
    ctx.fill();

    // Ноги
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-6, 9, 6, 12);
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.arc(-3, 22, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(1, 8, 6, 11);
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.arc(4, 20, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  drawVoyager(v, ctx) {
    ctx.save();
    ctx.translate(v.x, v.y);
    ctx.scale(v.direction * v.scale, v.scale);

    ctx.fillStyle = 'rgba(214, 211, 209, 0.7)';
    ctx.fillRect(-10, -4, 16, 8);

    ctx.beginPath();
    ctx.arc(8, 0, 9, -Math.PI / 2.3, Math.PI / 2.3, false);
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = 'rgba(229, 169, 60, 0.8)';
    ctx.stroke();

    ctx.fillStyle = 'rgba(229, 169, 60, 0.85)';
    ctx.beginPath();
    ctx.arc(-2, 0, 3, 0, Math.PI * 2);
    ctx.fill();

    const strobe = (Math.sin(v.strobePhase) > 0.7);
    ctx.fillStyle = strobe ? 'rgba(229, 169, 60, 0.95)' : 'rgba(229, 169, 60, 0.15)';
    ctx.beginPath();
    ctx.arc(-10, -4, 1.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  triggerShake(intensity = 6, duration = 200, type = 'default') {
    this.screenShake = { intensity, duration, elapsed: 0, type };
  }

  triggerSpecialEffect(effect) {
    this.activeSpecialEffects.push({
      ...effect,
      elapsed: 0
    });
  }

  addParticles(x, y, color, count = 16) {
    if (this.particles.length > 250) {
      this.particles.splice(0, this.particles.length - 200);
    }

    // Световая ударная волна (shockwave ring) при слиянии планет
    this.particles.push({
      type: 'ring',
      x,
      y,
      radius: 6,
      maxRadius: 48,
      color,
      alpha: 1,
      decay: 0.045
    });

    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 4.5 + 1.5;
      this.particles.push({
        type: 'spark',
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color,
        size: Math.random() * 3.5 + 2,
        alpha: 1,
        decay: Math.random() * 0.028 + 0.018
      });
    }
  }

  addFloatingText(x, y, text, color = '#ffd700', isCombo = false) {
    if (this.floatingTexts.length > 30) {
      this.floatingTexts.splice(0, this.floatingTexts.length - 20);
    }
    this.floatingTexts.push({
      x,
      y,
      text,
      color,
      isCombo,
      alpha: 1,
      vy: -1.8,
      scale: isCombo ? 1.4 : 1
    });
  }

  update(dt) {
    if (this.screenShake.duration > 0) {
      this.screenShake.elapsed += dt;
      if (this.screenShake.elapsed >= this.screenShake.duration) {
        this.screenShake.intensity = 0;
      }
    }

    for (let i = this.activeSpecialEffects.length - 1; i >= 0; i--) {
      const eff = this.activeSpecialEffects[i];
      eff.elapsed += dt;
      if (eff.elapsed >= eff.duration) {
        this.activeSpecialEffects.splice(i, 1);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.alpha -= p.decay;
      if (p.type === 'ring') {
        p.radius += (p.maxRadius - p.radius) * 0.18;
      } else {
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.95;
        p.vy *= 0.95;
        p.vy += 0.06; // мягкая гравитация искр
        p.size *= 0.985;
      }
      if (p.alpha <= 0) {
        this.particles.splice(i, 1);
      }
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const t = this.floatingTexts[i];
      t.y += t.vy;
      t.alpha -= 0.022;
      if (t.alpha <= 0) {
        this.floatingTexts.splice(i, 1);
      }
    }
  }

  render(gameState) {
    const { ctx, canvas } = this;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.scale(this.dpr, this.dpr);

    let shakeX = 0;
    let shakeY = 0;
    if (this.screenShake.intensity > 0) {
      const factor = Math.max(0, 1 - (this.screenShake.elapsed / this.screenShake.duration));
      const curr = this.screenShake.intensity * factor;
      const t = this.screenShake.elapsed;
      const type = this.screenShake.type || 'default';

      if (type === 'hammer') {
        shakeY = (t < 90 ? curr * 1.5 : Math.sin(t * 0.08) * curr * 1.3);
        shakeX = (Math.random() - 0.5) * curr * 0.4;
      } else if (type === 'vortex') {
        shakeX = Math.cos(t * 0.022) * curr * 1.1;
        shakeY = Math.sin(t * 0.022) * curr * 1.1;
      } else if (type === 'cyclone') {
        shakeX = Math.sin(t * 0.025) * curr * 1.4;
        shakeY = Math.cos(t * 0.05) * curr * 0.5;
      } else if (type === 'quantum') {
        shakeX = Math.sin(t * 0.22) * curr;
        shakeY = Math.cos(t * 0.26) * curr;
      } else if (type === 'blackhole') {
        const buildUp = Math.min(1, t / this.screenShake.duration);
        shakeX = Math.sin(t * 0.04) * curr * (0.5 + buildUp * 0.8) + (Math.random() - 0.5) * curr * 0.4;
        shakeY = Math.cos(t * 0.04) * curr * (0.5 + buildUp * 0.8) + (Math.random() - 0.5) * curr * 0.4;
      } else {
        shakeX = (Math.random() - 0.5) * 2 * curr;
        shakeY = (Math.random() - 0.5) * 2 * curr;
      }
    }

    this.renderCosmicBackground(shakeX, shakeY);

    ctx.save();
    ctx.translate(this.offsetX + shakeX, this.offsetY + shakeY);
    ctx.scale(this.scale, this.scale);

    this._heavyScene = !!(gameState.planets && gameState.planets.length > 18);
    this.renderContainer();
    this.renderDangerLine(gameState.dangerTimerRatio, gameState.isDanger);
    this.renderPlanets(gameState.planets);
    this.renderSpecialEffects();

    if (gameState.laserMode && !gameState.gameOver) {
      this.renderLaserOverlay();
    } else if (!gameState.gameOver && gameState.canDrop) {
      this.renderAimGuide(gameState.aimX, gameState.currentTier, gameState.aiming);
    }

    this.renderParticles();
    this.renderFloatingTexts();

    ctx.restore();
    ctx.restore();
  }

  renderSpecialEffects() {
    if (!this.activeSpecialEffects || this.activeSpecialEffects.length === 0) return;
    const { ctx } = this;

    for (let i = 0; i < this.activeSpecialEffects.length; i++) {
      const eff = this.activeSpecialEffects[i];
      const progress = Math.min(1, eff.elapsed / eff.duration);
      const alpha = Math.sin(progress * Math.PI);

      if (eff.type === 'blackhole') {
        const { x, y } = eff;
        ctx.save();
        // 1. Внешний светящийся аккреционный диск
        const accGrad = ctx.createRadialGradient(x, y, 12, x, y, 140);
        accGrad.addColorStop(0, `rgba(147, 51, 234, ${0.75 * alpha})`);
        accGrad.addColorStop(0.35, `rgba(59, 130, 246, ${0.45 * alpha})`);
        accGrad.addColorStop(0.7, `rgba(236, 72, 153, ${0.18 * alpha})`);
        accGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = accGrad;
        ctx.beginPath();
        ctx.arc(x, y, 140, 0, Math.PI * 2);
        ctx.fill();

        // 2. Втягивающиеся спиральные рукава материи
        const armCount = 5;
        const rot = eff.elapsed * 0.012;
        ctx.lineWidth = 2.5;
        for (let a = 0; a < armCount; a++) {
          const baseAngle = rot + (a * Math.PI * 2) / armCount;
          ctx.strokeStyle = `rgba(192, 132, 252, ${0.65 * alpha})`;
          ctx.beginPath();
          for (let r = 24; r < 125; r += 8) {
            const angle = baseAngle + r * 0.045;
            const px = x + Math.cos(angle) * r;
            const py = y + Math.sin(angle) * r;
            if (r === 24) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }

        // 3. Сингулярность: абсолютная тьма в центре
        const coreR = 24 + Math.sin(eff.elapsed * 0.02) * 3;
        ctx.fillStyle = '#05020c';
        ctx.beginPath();
        ctx.arc(x, y, coreR, 0, Math.PI * 2);
        ctx.fill();

        // Неоновый горизонт событий
        ctx.strokeStyle = `rgba(56, 189, 248, ${0.85 * alpha})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(x, y, coreR + 1.5, 0, Math.PI * 2);
        ctx.stroke();

        // 4. Взрывная волна на финише (progress > 0.72)
        if (progress > 0.72) {
          const burstProg = (progress - 0.72) / 0.28;
          const burstR = burstProg * GAME_CONFIG.width * 0.9;
          ctx.strokeStyle = `rgba(244, 114, 182, ${(1 - burstProg) * 0.9})`;
          ctx.lineWidth = 4 * (1 - burstProg);
          ctx.beginPath();
          ctx.arc(x, y, burstR, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      } else if (eff.type === 'hammer') {
        const { x, y } = eff;
        ctx.save();
        // Падающий пневмо-молот в первые 90 мс
        const dropProg = Math.min(1, eff.elapsed / 90);
        const hammerY = -60 + (y - 50 - -60) * dropProg;

        // Рисуем массивный боёк кувалды
        ctx.fillStyle = 'rgba(203, 213, 225, 0.95)';
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        if (ctx.roundRect) {
          ctx.roundRect(x - 48, hammerY - 32, 96, 64, 8);
        } else {
          ctx.rect(x - 48, hammerY - 32, 96, 64);
        }
        ctx.fill();
        ctx.stroke();

        // Стальная рукоять
        ctx.fillStyle = '#64748b';
        ctx.fillRect(x - 9, hammerY - 140, 18, 110);

        // В момент удара: огненная ударная волна и линии энергии
        if (eff.elapsed >= 80) {
          const impactProg = Math.min(1, (eff.elapsed - 80) / Math.max(1, eff.duration - 80));
          const waveR = impactProg * GAME_CONFIG.width * 0.85;
          ctx.strokeStyle = `rgba(249, 115, 22, ${(1 - impactProg) * 0.95})`;
          ctx.lineWidth = 5 * (1 - impactProg);
          ctx.beginPath();
          ctx.arc(x, y, waveR, 0, Math.PI * 2);
          ctx.stroke();

          // Горизонтальная линия вспышки наковальни
          ctx.strokeStyle = `rgba(254, 240, 138, ${(1 - impactProg) * 0.9})`;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(x - waveR, y);
          ctx.lineTo(x + waveR, y);
          ctx.stroke();
        }
        ctx.restore();
      } else if (eff.type === 'cyclone') {
        const { x, y } = eff;
        ctx.save();
        // Ветровые спиральные потоки торнадо
        const streamCount = 4;
        const rot = eff.elapsed * 0.015;
        for (let s = 0; s < streamCount; s++) {
          const baseAng = rot + (s * Math.PI * 2) / streamCount;
          ctx.strokeStyle = `rgba(253, 224, 71, ${0.45 * alpha})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          for (let r = 10; r < 135; r += 10) {
            const a = baseAng + r * 0.05;
            const px = x + Math.cos(a) * (r * 1.3);
            const py = y + Math.sin(a) * (r * 0.65) - r * 0.4;
            if (r === 10) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
        // Кружащиеся тропические лепестки и капли сока
        for (let p = 0; p < 8; p++) {
          const pAngle = rot * 1.5 + p * 0.8;
          const pRadius = 35 + (p * 12);
          const px = x + Math.cos(pAngle) * pRadius;
          const py = y + Math.sin(pAngle) * (pRadius * 0.55);
          ctx.fillStyle = p % 2 === 0 ? `rgba(74, 222, 128, ${0.8 * alpha})` : `rgba(251, 113, 133, ${0.8 * alpha})`;
          ctx.beginPath();
          ctx.arc(px, py, 4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (eff.type === 'vortex') {
        const { x, y } = eff;
        ctx.save();
        // Аквамариновая океаническая воронка
        const vortexArms = 4;
        const rot = eff.elapsed * 0.01;
        for (let a = 0; a < vortexArms; a++) {
          const baseAng = rot + (a * Math.PI * 2) / vortexArms;
          ctx.strokeStyle = a % 2 === 0 ? `rgba(34, 211, 238, ${0.6 * alpha})` : `rgba(56, 189, 248, ${0.45 * alpha})`;
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          for (let r = 15; r < 140; r += 8) {
            const angle = baseAng + r * 0.04;
            const px = x + Math.cos(angle) * r;
            const py = y + Math.sin(angle) * (r * 0.7);
            if (r === 15) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
        // Закручивающиеся пузыри в воронке
        for (let b = 0; b < 12; b++) {
          const bAngle = rot * 1.8 + b * 0.55;
          const bRadius = 20 + b * 9;
          const bx = x + Math.cos(bAngle) * bRadius;
          const by = y + Math.sin(bAngle) * (bRadius * 0.65);
          ctx.strokeStyle = `rgba(186, 230, 253, ${0.85 * alpha})`;
          ctx.fillStyle = `rgba(56, 189, 248, ${0.35 * alpha})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(bx, by, 3.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      } else if (eff.type === 'quantum') {
        const { x, y } = eff;
        ctx.save();
        // Электрические ветвящиеся дуги Тесла
        const boltCount = 6;
        for (let b = 0; b < boltCount; b++) {
          const angle = (b * Math.PI * 2) / boltCount + (Math.random() - 0.5) * 0.4;
          const targetDist = 70 + Math.random() * 60;
          ctx.strokeStyle = b % 2 === 0 ? `rgba(192, 132, 252, ${0.85 * alpha})` : `rgba(56, 189, 248, ${0.85 * alpha})`;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(x, y);

          let curX = x;
          let curY = y;
          const steps = 5;
          for (let s = 1; s <= steps; s++) {
            const frac = s / steps;
            const destX = x + Math.cos(angle) * targetDist * frac;
            const destY = y + Math.sin(angle) * targetDist * frac;
            curX = destX + (Math.random() - 0.5) * 16;
            curY = destY + (Math.random() - 0.5) * 16;
            ctx.lineTo(curX, curY);
          }
          ctx.stroke();
        }
        // Плазменное квантовое ядро
        const plasmaR = 18 + Math.sin(eff.elapsed * 0.05) * 4;
        ctx.fillStyle = `rgba(236, 72, 153, ${0.75 * alpha})`;
        ctx.beginPath();
        ctx.arc(x, y, plasmaR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  renderCosmicBackground(shakeX, shakeY) {
    const { ctx, width, height } = this;

    if (this.currentTheme === 'garage') {
      // 1. Тематический фон автогаража
      if (this.garageBgImage && this.garageBgImage.complete && this.garageBgImage.naturalWidth > 0) {
        ctx.drawImage(this.garageBgImage, 0, 0, width, height);
      } else {
        const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
        bgGrad.addColorStop(0, '#111827');
        bgGrad.addColorStop(0.5, '#1e293b');
        bgGrad.addColorStop(1, '#0f172a');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, width, height);
      }

      // 2. Мягкие световые конусы потолочных светильников
      const now = performance.now();
      const lampPulse = 1.0 + Math.sin(now * 0.002) * 0.03;

      const lamp1X = width * 0.28;
      const lamp1Y = height * 0.08;
      const g1 = ctx.createRadialGradient(lamp1X, lamp1Y, 10, lamp1X, lamp1Y + 120, 190);
      g1.addColorStop(0, `rgba(254, 240, 138, ${0.11 * lampPulse})`);
      g1.addColorStop(0.55, `rgba(253, 224, 71, ${0.035 * lampPulse})`);
      g1.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g1;
      ctx.beginPath();
      ctx.arc(lamp1X, lamp1Y + 70, 190, 0, Math.PI * 2);
      ctx.fill();

      const lamp2X = width * 0.72;
      const lamp2Y = height * 0.08;
      const g2 = ctx.createRadialGradient(lamp2X, lamp2Y, 10, lamp2X, lamp2Y + 120, 190);
      g2.addColorStop(0, `rgba(254, 240, 138, ${0.11 * lampPulse})`);
      g2.addColorStop(0.55, `rgba(253, 224, 71, ${0.035 * lampPulse})`);
      g2.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g2;
      ctx.beginPath();
      ctx.arc(lamp2X, lamp2Y + 70, 190, 0, Math.PI * 2);
      ctx.fill();

      return;
    }

    if (this.currentTheme === 'fruit') {
      const now = performance.now();
      // 1. Фоновое изображение тропического побережья или градиент
      if (this.fruitBgImage && this.fruitBgImage.complete && this.fruitBgImage.naturalWidth > 0) {
        ctx.drawImage(this.fruitBgImage, 0, 0, width, height);
      } else {
        const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
        bgGrad.addColorStop(0, '#38bdf8');
        bgGrad.addColorStop(0.35, '#7dd3fc');
        bgGrad.addColorStop(0.60, '#fed7aa');
        bgGrad.addColorStop(0.72, '#38bdf8');
        bgGrad.addColorStop(1, '#0284c7');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, width, height);
      }

      // 2. Летающие анимированные тропические лепестки / пыльца (живая атмосфера)
      if (this.tropicalPetals) {
        ctx.save();
        for (let i = 0; i < this.tropicalPetals.length; i++) {
          const p = this.tropicalPetals[i];
          p.y += p.speedY * 0.015;
          if (p.y > 1.05) p.y = -0.05;
          const px = (p.x + Math.sin(now * 0.002 + p.phase) * 0.03) * width;
          const py = p.y * height;
          ctx.fillStyle = p.color;
          ctx.globalAlpha = 0.55;
          ctx.beginPath();
          ctx.arc(px, py, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      return;
    }

    if (this.currentTheme === 'underwater') {
      const now = performance.now();
      // 1. Фоновое изображение океанических глубин или градиент
      if (this.underwaterBgImage && this.underwaterBgImage.complete && this.underwaterBgImage.naturalWidth > 0) {
        ctx.drawImage(this.underwaterBgImage, 0, 0, width, height);
      } else {
        const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
        bgGrad.addColorStop(0, '#0284c7');
        bgGrad.addColorStop(0.25, '#0369a1');
        bgGrad.addColorStop(0.55, '#075985');
        bgGrad.addColorStop(0.85, '#082f49');
        bgGrad.addColorStop(1, '#021827');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, width, height);
      }

      // 2. Анимированные солнечные каустики (водные лучи света с поверхности)
      ctx.save();
      for (let i = 0; i < 4; i++) {
        const rayPhase = now * 0.0015 + i * 1.5;
        const rayX = width * (0.2 + i * 0.22) + Math.sin(rayPhase) * 25;
        const rayGrad = ctx.createLinearGradient(rayX, 0, rayX + 60, height * 0.85);
        rayGrad.addColorStop(0, 'rgba(56, 189, 248, 0.15)');
        rayGrad.addColorStop(0.5, 'rgba(34, 211, 238, 0.06)');
        rayGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = rayGrad;
        ctx.beginPath();
        ctx.moveTo(rayX - 15, 0);
        ctx.lineTo(rayX + 35, 0);
        ctx.lineTo(rayX + 110, height * 0.85);
        ctx.lineTo(rayX + 40, height * 0.85);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // 3. Подводные силуэты песчаных рифов на дне
      ctx.save();
      ctx.fillStyle = 'rgba(2, 24, 39, 0.65)';
      ctx.beginPath();
      ctx.moveTo(0, height);
      ctx.quadraticCurveTo(width * 0.25, height - 35, width * 0.5, height - 20);
      ctx.quadraticCurveTo(width * 0.75, height - 5, width, height - 28);
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 4. Всплывающие анимированные пузыри воздуха с глянцевым бликом
      if (this.ambientBubbles) {
        ctx.save();
        for (let i = 0; i < this.ambientBubbles.length; i++) {
          const b = this.ambientBubbles[i];
          b.y -= b.speed * 0.012;
          if (b.y < -0.05) b.y = 1.05;
          const wobble = Math.sin(now * 0.0028 * b.wobbleSpeed + b.phase) * 12;
          const bx = b.x * width + wobble;
          const by = b.y * height;

          ctx.strokeStyle = `rgba(186, 230, 253, ${b.alpha * 0.75})`;
          ctx.fillStyle = `rgba(56, 189, 248, ${b.alpha * 0.2})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(bx, by, b.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Маленький белый блик
          ctx.fillStyle = `rgba(255, 255, 255, ${b.alpha * 0.9})`;
          ctx.beginPath();
          ctx.arc(bx - b.radius * 0.35, by - b.radius * 0.35, Math.max(1, b.radius * 0.28), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      return;
    }

    if (this.currentTheme === 'lab') {
      const now = performance.now();
      // 1. Фоновое изображение алхимической лаборатории или градиент
      if (this.labBgImage && this.labBgImage.complete && this.labBgImage.naturalWidth > 0) {
        ctx.drawImage(this.labBgImage, 0, 0, width, height);
      } else {
        const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
        bgGrad.addColorStop(0, '#090d16');
        bgGrad.addColorStop(0.35, '#0f172a');
        bgGrad.addColorStop(0.75, '#1e1b4b');
        bgGrad.addColorStop(1, '#020617');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, width, height);
      }

      // 2. Пульсирующее реакторное ядро на дне
      const reactorPulse = 1.0 + Math.sin(now * 0.003) * 0.06;
      const reactorGrad = ctx.createRadialGradient(width / 2, height, 15, width / 2, height, 220 * reactorPulse);
      reactorGrad.addColorStop(0, 'rgba(6, 182, 212, 0.28)');
      reactorGrad.addColorStop(0.45, 'rgba(147, 51, 234, 0.14)');
      reactorGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = reactorGrad;
      ctx.beginPath();
      ctx.arc(width / 2, height, 220 * reactorPulse, 0, Math.PI * 2);
      ctx.fill();

      // 4. Восходящие частицы электрических искр и квантового газа
      if (this.labSparks) {
        ctx.save();
        for (let i = 0; i < this.labSparks.length; i++) {
          const s = this.labSparks[i];
          s.y += s.speedY * 0.015;
          if (s.y < -0.05) s.y = 1.05;
          const sx = (s.x + Math.sin(now * 0.0035 + s.phase) * 0.02) * width;
          const sy = s.y * height;
          ctx.fillStyle = s.color;
          ctx.globalAlpha = 0.16;
          ctx.beginPath();
          ctx.arc(sx, sy, s.size * 1.9, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 0.65;
          ctx.beginPath();
          ctx.arc(sx, sy, s.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      return;
    }

    // 1. Живописный глубокий космический фон (арт пользователя)
    if (this.bgImage && this.bgImage.complete && this.bgImage.naturalWidth > 0) {
      ctx.drawImage(this.bgImage, 0, 0, width, height);
    } else {
      const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
      bgGrad.addColorStop(0, '#040713');
      bgGrad.addColorStop(0.5, '#091330');
      bgGrad.addColorStop(1, '#03050e');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);
    }

    // 2. Тонкая орбитальная дуга
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(width * 0.3, height * 0.05, width * 0.6, height * 0.28, -Math.PI / 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    const now = performance.now();
    const dtSec = Math.min((now - (this.lastStarTime || now)) / 1000, 0.1);
    this.lastStarTime = now;

    // 3. Звёздное небо: 60 FPS аппаратные GPU-спрайты + органическая астрономическая сцинтилляция
    if (this.starStamps) {
      for (let i = 0; i < this.stars.length; i++) {
        const s = this.stars[i];
        s.phase += s.twinkleSpeed;

        // Нелинейное многогармоническое мерцание
        const harmonic = Math.sin(s.phase) * 0.08 + Math.sin(s.phase * 2.8) * 0.04;

        // Естественные нерегулярные микро-вспышки (flares/glints)
        s.flareTimer -= dtSec;
        let flareBoost = 0;
        if (s.flareTimer <= 0) {
          s.flareProgress += dtSec * (s.type === 'major' ? 2.2 : 3.4);
          if (s.flareProgress >= 1) {
            s.flareProgress = 0;
            s.flareTimer = s.flareInterval + Math.random() * 2.5;
          } else {
            // Колоколообразная кривая вспышки
            flareBoost = Math.sin(s.flareProgress * Math.PI) * (s.type === 'major' ? 0.28 : 0.18);
          }
        }

        const alpha = Math.min(0.68, Math.max(0.04, (s.baseAlpha + harmonic + flareBoost) * 0.85));
        const stamp = this.starStamps[s.stampKey];
        if (!stamp) continue;

        const sizeMultiplier = 1 + flareBoost * 0.35;
        const drawSize = s.renderSize * sizeMultiplier;
        const drawX = s.x * width - drawSize / 2;
        const drawY = s.y * height - drawSize / 2;

        ctx.globalAlpha = alpha;
        ctx.drawImage(stamp, drawX, drawY, drawSize, drawSize);
      }
      ctx.globalAlpha = 1.0;
    }

    // 4. Летающие кометы с плазменным шлейфом
    if (now > this.nextCometTime) {
      this.spawnComet();
      this.nextCometTime = now + (Math.random() * 18000 + 16000);
    }

    for (let i = this.comets.length - 1; i >= 0; i--) {
      const c = this.comets[i];
      c.x += c.vx;
      c.y += c.vy;
      c.alpha -= c.fadeSpeed;

      if (c.alpha <= 0 || c.x > width + 200 || c.y > height + 200) {
        this.comets.splice(i, 1);
        continue;
      }

      const tailX = c.x - c.vx * (c.length / 10);
      const tailY = c.y - c.vy * (c.length / 10);

      const grad = ctx.createLinearGradient(c.x, c.y, tailX, tailY);
      grad.addColorStop(0, `rgba(255, 255, 255, ${c.alpha})`);
      grad.addColorStop(0.25, `rgba(186, 230, 253, ${c.alpha * 0.85})`);
      grad.addColorStop(0.7, `rgba(56, 189, 248, ${c.alpha * 0.35})`);
      grad.addColorStop(1, 'rgba(56, 189, 248, 0)');

      ctx.strokeStyle = grad;
      ctx.lineWidth = c.size;
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.lineTo(tailX, tailY);
      ctx.stroke();

      ctx.fillStyle = `rgba(255, 255, 255, ${c.alpha})`;
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.size * 0.85, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. Маленький парящий космонавт в невесомости (пасхалка)
    if (now > this.nextAstronautTime) {
      this.spawnAstronaut();
      this.nextAstronautTime = now + (Math.random() * 30000 + 30000);
    }

    for (let i = this.astronauts.length - 1; i >= 0; i--) {
      const a = this.astronauts[i];
      a.x += a.vx;
      a.y += a.vy;
      a.angle += a.vAngle;

      if ((a.vx > 0 && a.x > width + 100) || (a.vx < 0 && a.x < -100)) {
        this.astronauts.splice(i, 1);
        continue;
      }

      this.drawAstronaut(a, ctx);
    }

    // 6. Зонд Вояджер
    if (now > this.nextVesselTime) {
      this.spawnVessel();
      this.nextVesselTime = now + (Math.random() * 35000 + 30000);
    }

    for (let i = this.vessels.length - 1; i >= 0; i--) {
      const v = this.vessels[i];
      v.x += v.vx;
      v.strobePhase += 0.05;

      if ((v.vx > 0 && v.x > width + 100) || (v.vx < 0 && v.x < -100)) {
        this.vessels.splice(i, 1);
        continue;
      }

      this.drawVoyager(v, ctx);
    }
  }

  renderContainer() {
    const { ctx } = this;
    const { width, height } = GAME_CONFIG;

    // Внутренняя камера (затемнение для космоса/гаража/лабы, чистое прозрачное стекло для пляжа)
    if (this.currentTheme !== 'fruit') {
      const chamberGrad = ctx.createLinearGradient(0, 0, 0, height);
      chamberGrad.addColorStop(0, 'rgba(8, 12, 22, 0.2)');
      chamberGrad.addColorStop(1, 'rgba(8, 12, 22, 0.28)');
      ctx.fillStyle = chamberGrad;
      ctx.fillRect(0, 0, width, height);
    }

    // Apollo Telemeter: сатинированный магниевый рельс с теплой янтарной телеметрией
    ctx.save();
    
    // Внешняя тонкая фаска
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 70);
    ctx.lineTo(0, height - 12);
    ctx.quadraticCurveTo(0, height, 12, height);
    ctx.lineTo(width - 12, height);
    ctx.quadraticCurveTo(width, height, width, height - 12);
    ctx.lineTo(width, 70);
    ctx.stroke();

    // Основной рельс с благородным янтарным градиентом
    const railGrad = ctx.createLinearGradient(0, 70, 0, height);
    railGrad.addColorStop(0, 'rgba(229, 169, 60, 0.25)');
    railGrad.addColorStop(0.7, 'rgba(229, 169, 60, 0.55)');
    railGrad.addColorStop(1, 'rgba(245, 158, 11, 0.85)');
    ctx.strokeStyle = railGrad;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(1, 70);
    ctx.lineTo(1, height - 12);
    ctx.quadraticCurveTo(1, height - 1, 12, height - 1);
    ctx.lineTo(width - 12, height - 1);
    ctx.quadraticCurveTo(width - 1, height - 1, width - 1, height - 12);
    ctx.lineTo(width - 1, 70);
    ctx.stroke();

    // Тактильные нижние упоры с фаской
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(1, height - 28);
    ctx.lineTo(1, height - 12);
    ctx.quadraticCurveTo(1, height - 1, 12, height - 1);
    ctx.lineTo(28, height - 1);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(width - 28, height - 1);
    ctx.lineTo(width - 12, height - 1);
    ctx.quadraticCurveTo(width - 1, height - 1, width - 1, height - 12);
    ctx.lineTo(width - 1, height - 28);
    ctx.stroke();

    ctx.restore();
  }

  renderDangerLine(dangerRatio, isDanger) {
    const { ctx } = this;
    const { width, dangerLineY } = GAME_CONFIG;

    ctx.save();
    const time = performance.now();
    const pulse = isDanger ? Math.sin(time * 0.015) * 0.35 + 0.65 : 0.35;

    if (isDanger) {
      ctx.shadowColor = 'rgba(244, 63, 94, 0.9)';
      ctx.shadowBlur = 14 * pulse;
      ctx.strokeStyle = `rgba(244, 63, 94, ${pulse})`;
      ctx.lineWidth = 2.5;
    } else {
      ctx.shadowColor = 'rgba(251, 191, 36, 0.3)';
      ctx.shadowBlur = 4;
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
      ctx.lineWidth = 1.5;
    }

    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(10, dangerLineY);
    ctx.lineTo(width - 10, dangerLineY);
    ctx.stroke();
    ctx.setLineDash([]);

    if (isDanger && dangerRatio > 0) {
      const timeLeft = Math.ceil((1 - dangerRatio) * (GAME_CONFIG.dangerTimeoutMs / 1000));
      ctx.fillStyle = 'rgba(244, 63, 94, 0.22)';
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.85)';
      ctx.lineWidth = 1;
      
      const tagW = 120, tagH = 22;
      const tagX = width - tagW - 14, tagY = dangerLineY - tagH - 4;
      ctx.beginPath();
      if (ctx.roundRect) {
        ctx.roundRect(tagX, tagY, tagW, tagH, 6);
      } else {
        ctx.rect(tagX, tagY, tagW, tagH);
      }
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fff';
      ctx.font = '900 11px Nunito, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(244, 63, 94, 0.8)';
      ctx.shadowBlur = 6;
      ctx.fillText(`⚠️ ОПАСНОСТЬ: ${timeLeft}с`, tagX + tagW / 2, tagY + tagH / 2);
    }
    ctx.restore();
  }

  renderPlanets(planets) {
    planets.forEach(p => {
      this.renderSinglePlanet(p);
    });
  }

  renderSinglePlanet(planet, alpha = 1) {
    const { ctx } = this;
    const tiers = this.getTiers();
    const tier = tiers[planet.tier];
    if (!tier) return;

    const now = performance.now();
    const r = tier.radius;
    const isGarage = this.currentTheme === 'garage';

    // 1. Squash & Stretch от соударений и падения (упругая физическая деформация)
    let squashX = 1.0;
    let squashY = 1.0;

    if (planet.impactTime) {
      const elapsed = (now - planet.impactTime) / 1000;
      const dur = 0.22;
      if (elapsed < dur) {
        const t = elapsed / dur;
        const intensity = Math.min(0.24, (planet.impactSpeed / 10) * 0.24);
        const deform = intensity * Math.exp(-t * 6.5) * Math.sin(t * Math.PI * 3.5);
        squashX += deform;
        squashY -= deform;
      } else {
        delete planet.impactTime;
      }
    }

    // Скоростная аэродинамическая вытяжка при свободном падении
    if (planet.body && !planet.body.isStatic) {
      const vy = planet.body.velocity.y;
      if (vy > 3.0) {
        const vStretch = Math.min(0.08, (vy / 20) * 0.08);
        squashY *= (1.0 + vStretch);
        squashX *= (1.0 - vStretch * 0.5);
      }
    }

    // 2. Живое органическое микро-дыхание в покое (Idle Breathing)
    const idlePhase = (planet.id || 0) * 1.37;
    const idlePulse = 1.0 + Math.sin(now * 0.0028 + idlePhase) * 0.005;

    // 3. Тремор опасности при зависании над критической чертой
    let dangerOffsetX = 0;
    let dangerOffsetY = 0;
    if (planet.isDangerPlanet) {
      dangerOffsetX = (Math.random() - 0.5) * 2.0;
      dangerOffsetY = (Math.random() - 0.5) * 2.0;
    }

    ctx.save();
    ctx.translate(planet.x + dangerOffsetX, planet.y + dangerOffsetY);

    const baseScale = (planet.scaleAnim || 1) * idlePulse;
    ctx.scale(baseScale * squashX, baseScale * squashY);
    ctx.globalAlpha = alpha;

    // 4. Дышащая атмосфера планеты (Atmospheric Aura) - строго только в космосе
    if (this.currentTheme === 'space') {
      const atmoPulse = 1.0 + Math.sin(now * 0.0035 + idlePhase) * 0.08;
      const atmoRadius = r * 1.16 * atmoPulse;
      const atmoGrad = ctx.createRadialGradient(0, 0, r * 0.75, 0, 0, atmoRadius);
      atmoGrad.addColorStop(0, tier.glowColor || 'rgba(255,255,255,0.18)');
      atmoGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = atmoGrad;
      ctx.beginPath();
      ctx.arc(0, 0, atmoRadius, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. Предупредительный пульсирующий ореол тревоги
    if (planet.isDangerPlanet) {
      const alertPulse = Math.sin(now * 0.018) * 0.35 + 0.65;
      ctx.save();
      ctx.shadowColor = 'rgba(244, 63, 94, 0.9)';
      ctx.shadowBlur = 16 * alertPulse;
      ctx.strokeStyle = `rgba(244, 63, 94, ${0.85 * alertPulse})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, r + 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 6. Подсветка одинаковых планет при сближении (гравитационный резонанс)
    if (planet.mergeHighlight) {
      const mergePulse = Math.sin(now * 0.009) * 0.35 + 0.65;
      ctx.save();
      ctx.shadowColor = tier.baseColor || '#ffffff';
      ctx.shadowBlur = 20 * mergePulse;
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.9 * mergePulse})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, r + 3 + (1 - mergePulse) * 4, 0, Math.PI * 2);
      ctx.stroke();

      // Внутреннее тонкое энергетическое кольцо
      ctx.strokeStyle = tier.baseColor || '#38bdf8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, r + 1, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const sprite = this.sprites ? this.sprites[planet.tier] : null;

    if (sprite && sprite.complete && sprite.naturalWidth > 0) {
      ctx.save();
      ctx.rotate(planet.angle || 0);

      // Точное масштабирование под физический коллайдер и контур спрайта
      const theme = this.currentTheme || 'space';
      let scaleMulti = 1.05;
      if (theme === 'space') {
        scaleMulti = 1.06;
        if (planet.tier === 10) scaleMulti = 1.25; // Сверхновая (лучи)
        else if (planet.tier === 8) scaleMulti = 1.64; // Сатурн (кольца по бокам)
        else if (planet.tier === 7) scaleMulti = 1.29; // Уран (кольцо)
      }

      const drawHeight = 2 * r * scaleMulti;
      const drawWidth = (sprite.naturalWidth / sprite.naturalHeight) * drawHeight;
      const spriteOffX = planet._spriteOffsetNorm ? planet._spriteOffsetNorm.x * r : 0;
      const spriteOffY = planet._spriteOffsetNorm ? planet._spriteOffsetNorm.y * r : 0;

      // Мягкая естественная тень под объектом (отключаем при плотной куче >18 объектов для стабильных 60 FPS)
      if (!this._heavyScene) {
        if (this.currentTheme === 'fruit') {
          ctx.shadowColor = 'rgba(120, 53, 15, 0.18)';
          ctx.shadowBlur = 3;
          ctx.shadowOffsetY = 2;
        } else if (this.currentTheme === 'underwater') {
          ctx.shadowColor = 'rgba(6, 78, 119, 0.3)';
          ctx.shadowBlur = 5;
          ctx.shadowOffsetY = 2;
        } else if (this.currentTheme === 'lab') {
          ctx.shadowColor = 'rgba(15, 23, 42, 0.35)';
          ctx.shadowBlur = 5;
          ctx.shadowOffsetY = 2;
        } else if (isGarage) {
          ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
          ctx.shadowBlur = 6;
          ctx.shadowOffsetY = 2.5;
        } else {
          ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
          ctx.shadowBlur = 8;
          ctx.shadowOffsetY = 2;
        }
      }

      ctx.drawImage(sprite, -drawWidth / 2 + spriteOffX, -drawHeight / 2 + spriteOffY, drawWidth, drawHeight);
      ctx.restore();
    } else {
      // Резервный процедурный рендеринг
      ctx.save();
      ctx.shadowColor = tier.glowColor;
      ctx.shadowBlur = 10;
      ctx.fillStyle = tier.baseColor;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Процедурные детали планет
      this.drawPlanetDetails(tier, r, planet.angle || 0);

      // Блик объема (3D эффект сферы)
      const lightGrad = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.05, 0, 0, r);
      lightGrad.addColorStop(0, 'rgba(255, 255, 255, 0.4)');
      lightGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.05)');
      lightGrad.addColorStop(0.85, 'rgba(0, 0, 0, 0.25)');
      lightGrad.addColorStop(1, 'rgba(0, 0, 0, 0.6)');
      ctx.fillStyle = lightGrad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      // Тонкий ободок
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  drawPlanetDetails(tier, r, angle) {
    const { ctx } = this;
    ctx.save();
    ctx.rotate(angle);

    switch (tier.id) {
      case 0: // Астероид (кратеры)
        ctx.fillStyle = tier.accentColor;
        [[-r * 0.3, -r * 0.2, r * 0.25], [r * 0.3, r * 0.2, r * 0.2], [0, r * 0.3, r * 0.18]].forEach(([cx, cy, cr]) => {
          ctx.beginPath();
          ctx.arc(cx, cy, cr, 0, Math.PI * 2);
          ctx.fill();
        });
        break;

      case 1: // Луна (моря)
        ctx.fillStyle = tier.accentColor;
        ctx.beginPath();
        ctx.arc(-r * 0.2, -r * 0.1, r * 0.35, 0, Math.PI * 2);
        ctx.arc(r * 0.25, r * 0.2, r * 0.25, 0, Math.PI * 2);
        ctx.fill();
        break;

      case 2: // Меркурий
        ctx.fillStyle = tier.accentColor;
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2;
          ctx.beginPath();
          ctx.arc(Math.cos(a) * r * 0.45, Math.sin(a) * r * 0.45, r * 0.15, 0, Math.PI * 2);
          ctx.fill();
        }
        break;

      case 3: // Марс (полярная шапка)
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.72, r * 0.45, r * 0.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = tier.accentColor;
        ctx.beginPath();
        ctx.arc(-r * 0.2, r * 0.1, r * 0.3, 0, Math.PI * 2);
        ctx.fill();
        break;

      case 4: // Венера (облачные полосы)
        ctx.strokeStyle = tier.accentColor;
        ctx.lineWidth = r * 0.18;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.6, -Math.PI * 0.7, -Math.PI * 0.3);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.6, Math.PI * 0.3, Math.PI * 0.7);
        ctx.stroke();
        break;

      case 5: // Земля (континенты и атмосфера)
        ctx.fillStyle = tier.accentColor;
        ctx.beginPath();
        ctx.arc(-r * 0.25, -r * 0.2, r * 0.35, 0, Math.PI * 2);
        ctx.arc(r * 0.3, r * 0.15, r * 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.beginPath();
        ctx.ellipse(-r * 0.1, r * 0.3, r * 0.45, r * 0.12, 0.2, 0, Math.PI * 2);
        ctx.fill();
        break;

      case 6: // Нептун
        ctx.strokeStyle = tier.accentColor;
        ctx.lineWidth = r * 0.2;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.5, 0, Math.PI);
        ctx.stroke();
        break;

      case 7: // Уран (тонкое кольцо)
        ctx.strokeStyle = tier.accentColor;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 1.45, r * 0.35, Math.PI / 4, 0, Math.PI * 2);
        ctx.stroke();
        break;

      case 8: // Сатурн (выразительные кольца)
        ctx.strokeStyle = 'rgba(240, 205, 130, 0.8)';
        ctx.lineWidth = r * 0.3;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 1.6, r * 0.4, -Math.PI / 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(40, 30, 20, 0.5)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 1.58, r * 0.39, -Math.PI / 6, 0, Math.PI * 2);
        ctx.stroke();
        break;

      case 9: // Юпитер (полосы и Большое Красное Пятно)
        ctx.strokeStyle = tier.accentColor;
        ctx.lineWidth = r * 0.15;
        [-r * 0.45, -r * 0.15, r * 0.15, r * 0.45].forEach(y => {
          ctx.beginPath();
          ctx.moveTo(-r * 0.85, y);
          ctx.lineTo(r * 0.85, y);
          ctx.stroke();
        });
        ctx.fillStyle = '#b33e1b';
        ctx.beginPath();
        ctx.ellipse(r * 0.35, r * 0.2, r * 0.25, r * 0.16, 0, 0, Math.PI * 2);
        ctx.fill();
        break;

      case 10: // Сверхновая (лучи короны и пульсация)
        const time = performance.now() * 0.005;
        ctx.fillStyle = '#ffe600';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.6, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(255, 140, 0, 0.6)';
        ctx.lineWidth = 2.5;
        for (let i = 0; i < 12; i++) {
          const a = (i * Math.PI) / 6 + time * 0.3;
          const rayLen = r * (1.1 + Math.sin(time * 3 + i) * 0.2);
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * (r * 0.8), Math.sin(a) * (r * 0.8));
          ctx.lineTo(Math.cos(a) * rayLen, Math.sin(a) * rayLen);
          ctx.stroke();
        }
        break;
    }

    ctx.restore();
  }

  renderLaserOverlay() {
    const { ctx } = this;
    const { width, height, dangerLineY } = GAME_CONFIG;
    const theme = this.currentTheme;

    ctx.save();
    const pulse = Math.sin(performance.now() * 0.012) * 0.35 + 0.65;
    let strokeCol = `rgba(255, 59, 48, ${0.45 * pulse})`;
    let fillCol = `rgba(255, 60, 60, ${pulse})`;
    let shadowCol = 'rgba(255, 0, 0, 0.8)';

    if (theme === 'garage') {
      strokeCol = `rgba(249, 115, 22, ${0.5 * pulse})`;
      fillCol = `rgba(251, 191, 36, ${pulse})`;
      shadowCol = 'rgba(245, 158, 11, 0.8)';
    } else if (theme === 'fruit') {
      strokeCol = `rgba(225, 29, 72, ${0.5 * pulse})`;
      fillCol = `rgba(251, 113, 133, ${pulse})`;
      shadowCol = 'rgba(225, 29, 72, 0.8)';
    } else if (theme === 'underwater') {
      strokeCol = `rgba(56, 189, 248, ${0.5 * pulse})`;
      fillCol = `rgba(186, 230, 253, ${pulse})`;
      shadowCol = 'rgba(56, 189, 248, 0.8)';
    } else if (theme === 'lab') {
      strokeCol = `rgba(168, 85, 247, ${0.5 * pulse})`;
      fillCol = `rgba(216, 180, 254, ${pulse})`;
      shadowCol = 'rgba(168, 85, 247, 0.8)';
    }

    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 3;
    ctx.strokeRect(3, 3, width - 6, height - 6);

    ctx.fillStyle = fillCol;
    ctx.font = '900 13px Nunito, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.shadowColor = shadowCol;
    ctx.shadowBlur = 8;
    const hintText = this.currentLevel?.boosters?.[0]?.hint || '⚡ НАЖМИТЕ НА ПЛАНЕТУ ДЛЯ УНИЧТОЖЕНИЯ ⚡';
    ctx.fillText(hintText, width / 2, dangerLineY - 18);
    ctx.restore();
  }

  renderAimGuide(aimX, currentTier, showLine = true) {
    const { ctx } = this;
    const { dangerLineY, height } = GAME_CONFIG;
    const tiers = this.getTiers();
    const tier = tiers[currentTier];
    if (!tier) return;
    const theme = this.currentTheme;

    const clampedX = Math.max(tier.radius + 6, Math.min(aimX, GAME_CONFIG.width - tier.radius - 6));
    const now = performance.now();
    // Легкое покачивание невесомости при удержании / прицеливании
    const floatBob = (theme === 'garage') ? Math.sin(now * 0.003) * 1.5 : Math.sin(now * 0.0035) * 3.5;
    const spawnY = dangerLineY - 45 + floatBob;

    ctx.save();
    if (showLine) {
      // Пунктирная линия прицела при зажатии
      const laserPulse = Math.sin(now * 0.006) * 0.2 + 0.8;
      let aimCol = 'rgba(56, 189, 248, ';
      if (theme === 'garage') aimCol = 'rgba(245, 158, 11, ';
      else if (theme === 'fruit') aimCol = 'rgba(234, 88, 12, ';
      else if (theme === 'underwater') aimCol = 'rgba(34, 211, 238, ';
      else if (theme === 'lab') aimCol = 'rgba(168, 85, 247, ';

      ctx.shadowColor = aimCol + '0.6)';
      ctx.shadowBlur = 10 * laserPulse;
      ctx.strokeStyle = aimCol + `${0.45 * laserPulse})`;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(clampedX, spawnY + tier.radius);
      ctx.lineTo(clampedX, height);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    this.renderSinglePlanet({
      x: clampedX,
      y: spawnY,
      tier: currentTier,
      scaleAnim: 1,
      angle: (theme === 'garage') ? 0 : Math.sin(now * 0.0015) * 0.08
    }, showLine ? 0.92 : 1);

    ctx.restore();
  }

  renderParticles() {
    const { ctx } = this;
    this.particles.forEach(p => {
      ctx.save();
      if (p.type === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.lineWidth = 2.5;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        const sparkAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = sparkAlpha * 0.25;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 1.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = sparkAlpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });
  }

  renderFloatingTexts() {
    const { ctx } = this;
    this.floatingTexts.forEach(t => {
      ctx.save();
      ctx.fillStyle = t.color;
      ctx.globalAlpha = Math.max(0, t.alpha);
      ctx.font = t.isCombo ? '900 20px Nunito, system-ui, sans-serif' : '900 15px Nunito, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
      ctx.shadowBlur = 4;
      ctx.fillText(t.text, t.x, t.y);
      ctx.restore();
    });
  }
}
