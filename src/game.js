import { GAME_CONFIG } from './config.js';
import { PhysicsSystem } from './physics.js';
import { sound } from './audio.js';
import { economy, ECONOMY_CONFIG } from './economy.js';
import { haptics } from './haptics.js';

export class GameManager {
  constructor(renderer, sdk) {
    this.renderer = renderer;
    this.sdk = sdk;

    this.planets = [];
    this.planetIdCounter = 0;

    this.score = 0;
    this.bestScore = 0;
    this.levelBestScore = 0;
    this.combo = 1;
    this.lastMergeTime = 0;

    this.currentTier = 0;
    this.nextTier = 1;

    this.aiming = false;
    this.aimX = GAME_CONFIG.width / 2;
    this.canDrop = true;
    this.lastDropTime = 0;
    this.dropCooldownTimer = null;

    this.isDanger = false;
    this.dangerElapsed = 0;
    this.dangerTimerRatio = 0;

    this.gameOver = false;
    this.paused = false;

    // Режимы бустеров и статистика слияний для монетных бонусов
    this.laserMode = false;
    this.hasDroppedInRun = false;
    this.gamesCompletedSinceAd = 0;
    this.adContinueCount = 0;
    this.adContinueUsed = false;
    this.coinContinueCount = 0;
    this.stats = {
      tier9Merges: 0,
      tier10Merges: 0,
      annihilations: 0
    };

    this._lastSparkTime = 0;
    this.physics = new PhysicsSystem(
      (speed, bodyA, bodyB) => {
        sound.playCollision(speed, bodyA?.id, bodyB?.id);
        // Искры только при ощутимом столкновении, не чаще ~15 раз/сек чтобы не перегружать кучу
        const now = performance.now();
        if (speed > 5.2 && now - this._lastSparkTime > 65) {
          this._lastSparkTime = now;
          const p = bodyA?.plugin?.planet || bodyB?.plugin?.planet;
          if (p) {
            const tiers = this.getTiers();
            const tier = tiers[p.tier];
            const midX = bodyA?.position && bodyB?.position ? (bodyA.position.x + bodyB.position.x) / 2 : p.x;
            const midY = bodyA?.position && bodyB?.position ? (bodyA.position.y + bodyB.position.y) / 2 : p.y;
            this.renderer.addParticles(midX, midY, tier ? tier.baseColor : '#fff', Math.min(6, Math.floor(speed * 0.6)));
          }
        }
      },
      (pA, pB) => this.handleMerge(pA, pB)
    );

    this.initScores();
    this.rollNextTiers();
  }

  applyLevelSettings(level) {
    this.currentLevel = level;
    this.currentTiers = level?.tiers || GAME_CONFIG.tiers;
    if (this.physics && level) {
      if (typeof level.gravityY === 'number') this.physics.setGravity(level.gravityY);
      if (typeof level.restitution === 'number') this.physics.setRestitution(level.restitution);
      if (typeof level.friction === 'number') this.physics.setFriction(level.friction);
      if (typeof level.frictionAir === 'number') this.physics.setFrictionAir(level.frictionAir);
      if (level.tiers) this.physics.setTiers(level.tiers);
    }
    if (sound && level) {
      sound.setTheme(level?.theme || 'space');
    }
    if (this.renderer && level && typeof this.renderer.applyLevel === 'function') {
      this.renderer.applyLevel(level);
    }
    if (this.sdk && typeof this.sdk.getLevelBestScore === 'function') {
      this.levelBestScore = this.sdk.getLevelBestScore(level?.id || 'space');
    } else {
      this.levelBestScore = this.bestScore;
    }
  }

  getTiers() {
    return this.currentTiers || GAME_CONFIG.tiers;
  }

  async initScores() {
    if (this.sdk && typeof this.sdk.getBestScore === 'function') {
      this.bestScore = await this.sdk.getBestScore();
      if (this.onStateChange) this.onStateChange();
    }
  }

  rollNextTiers() {
    this.currentTier = this.nextTier;
    // Для спавна доступны только уровни от 0 до maxSpawnTier (4)
    this.nextTier = Math.floor(Math.random() * (GAME_CONFIG.maxSpawnTier + 1));
  }

  startAim(x) {
    if (this.gameOver || this.paused) return;
    this.aiming = true;
    this.updateAim(x);
  }

  updateAim(x) {
    if (this.gameOver || this.paused) return;
    const tier = this.getTiers()[this.currentTier];
    const r = tier ? tier.radius : 20;
    this.aimX = Math.max(r + 8, Math.min(x, GAME_CONFIG.width - r - 8));
  }

  endAim() {
    if (this.gameOver || this.paused || !this.aiming) return;
    this.aiming = false;

    if (this.laserMode) return;

    const now = performance.now();
    if (!this.canDrop || now - this.lastDropTime < GAME_CONFIG.dropCooldownMs) {
      return;
    }

    this.dropCurrentPlanet();
  }

  dropCurrentPlanet() {
    const levelId = this.currentLevel?.id || 'space';
    if (!this.hasDroppedInRun) {
      this.hasDroppedInRun = true;
      economy.recordWorldPlayed(levelId);
      economy.incrementGamesPlayed();
    }
    economy.markDiscovered(levelId, this.currentTier);

    const tier = this.getTiers()[this.currentTier];
    const spawnY = GAME_CONFIG.dangerLineY - 45;

    const now = performance.now();
    const planet = {
      id: ++this.planetIdCounter,
      tier: this.currentTier,
      x: this.aimX,
      y: spawnY,
      angle: 0,
      scaleAnim: 1,
      isDropped: true,
      dropTime: now,
      birthTime: now,
      mergeHighlight: false
    };

    planet.body = this.physics.createPlanetBody(planet.x, planet.y, planet.tier, planet);
    this.planets.push(planet);

    sound.playDrop();
    haptics.drop();
    this.lastDropTime = now;
    this.canDrop = false;

    if (this.dropCooldownTimer) {
      clearTimeout(this.dropCooldownTimer);
    }
    this.dropCooldownTimer = setTimeout(() => {
      this.dropCooldownTimer = null;
      this.canDrop = true;
    }, GAME_CONFIG.dropCooldownMs);

    this.rollNextTiers();
    if (this.onStateChange) this.onStateChange();
  }

  handleMerge(planetA, planetB) {
    if (!planetA || !planetB) return;

    const now = performance.now();
    if (this.lastMergeTime > 0 && now - this.lastMergeTime < 1300) {
      this.combo++;
    } else {
      this.combo = 1;
    }
    this.lastMergeTime = now;

    // Центр слияния
    const midX = (planetA.x + planetB.x) / 2;
    const midY = (planetA.y + planetB.y) / 2;
    const tier = planetA.tier;

    // Удаляем из физики и массива
    this.removePlanet(planetA);
    this.removePlanet(planetB);

    if (tier === 10) {
      this.stats.annihilations++;
      // Аннигиляция сверхновых / слияние ранга 10 для всех уровней (+5000 с учетом комбо)
      const levelId = this.currentLevel?.id || 'space';
      const theme = this.currentLevel?.theme || 'space';
      const basePoints = 5000;
      const points = basePoints * this.combo;
      this.addScore(points);

      // Прогресс Коллекции и Достижений
      economy.markDiscovered(levelId, 10);
      economy.recordAchievementProgress('first_merge', 1, true);
      economy.recordAchievementProgress('combo_3', this.combo, false);
      economy.recordAchievementProgress('combo_5', this.combo, false);
      economy.recordAchievementProgress('score_10k', this.score, false);
      economy.recordAchievementProgress('score_25k', this.score, false);
      economy.recordAchievementProgress('annihilation', 1, true);
      economy.recordWorldAnnihilation(levelId);

      sound.playSupernova();
      haptics.supernova();
      this.renderer.triggerShake(14, 450);
      this.renderer.addParticles(midX, midY, '#ffe600', 45);
      this.renderer.addParticles(midX, midY, '#ff3700', 35);

      let title = 'АННИГИЛЯЦИЯ!';
      let col = '#ffd700';
      if (theme === 'garage') { title = 'СУПЕРКАР БУГАТТИ!'; col = '#f59e0b'; }
      else if (theme === 'fruit') { title = 'СОЧНЫЙ ВЗРЫВ АРБУЗА!'; col = '#22c55e'; }
      else if (theme === 'underwater') { title = 'СОКРОВИЩЕ АТЛАНТИДЫ!'; col = '#38bdf8'; }
      else if (theme === 'lab') { title = 'ВЕЛИКАЯ ТРАНСМУТАЦИЯ!'; col = '#a855f7'; }

      const text = this.combo > 1 ? `${title} +${points} (x${this.combo})` : `${title} +${points}`;
      this.renderer.addFloatingText(midX, midY - 20, text, col, true);
    } else {
      const nextTierIndex = tier + 1;
      if (nextTierIndex === 9) this.stats.tier9Merges++;
      if (nextTierIndex === 10) this.stats.tier10Merges++;
      const tiers = this.getTiers();
      const nextConfig = tiers[nextTierIndex];
      const points = nextConfig.score * this.combo;

      this.addScore(points);

      // Прогресс Коллекции и Достижений
      const levelId = this.currentLevel?.id || 'space';
      economy.markDiscovered(levelId, nextTierIndex);
      economy.recordAchievementProgress('first_merge', 1, true);
      economy.recordAchievementProgress('combo_3', this.combo, false);
      economy.recordAchievementProgress('combo_5', this.combo, false);
      economy.recordAchievementProgress('score_10k', this.score, false);
      economy.recordAchievementProgress('score_25k', this.score, false);
      if (nextTierIndex >= 9) economy.recordAchievementProgress('tier_9', nextTierIndex, false);
      if (nextTierIndex >= 10) economy.recordAchievementProgress('tier_10', nextTierIndex, false);

      sound.playMerge(nextTierIndex, this.combo);
      haptics.merge(nextTierIndex);

      // Тряска экрана для крупных тел
      if (nextTierIndex >= 5) {
        const intensity = 3 + (nextTierIndex - 5) * 1.8;
        this.renderer.triggerShake(intensity, 180 + (nextTierIndex - 5) * 25);
      }

      // Безопасное позиционирование: предотвращаем спавн внутри статичных стен стакана
      const newRadius = nextConfig.radius;
      const spawnX = Math.max(newRadius + 4, Math.min(midX, GAME_CONFIG.width - newRadius - 4));
      const spawnY = Math.min(midY, GAME_CONFIG.height - newRadius - 4);

      // Создаем новую планету с анимацией пружины и дебаунс-меткой
      const newPlanet = {
        id: ++this.planetIdCounter,
        tier: nextTierIndex,
        x: spawnX,
        y: spawnY,
        angle: 0,
        scaleAnim: 0.3,
        animStart: now,
        birthTime: now,
        dropTime: now,
        isDropped: true,
        mergeHighlight: false
      };

      newPlanet.body = this.physics.createPlanetBody(spawnX, spawnY, nextTierIndex, newPlanet);
      this.physics.applySpawnImpulse(newPlanet.body);
      this.planets.push(newPlanet);

      // Визуальные эффекты
      this.renderer.addParticles(spawnX, spawnY, nextConfig.baseColor, 18);
      const text = this.combo > 1 ? `+${points} (x${this.combo})` : `+${points}`;
      this.renderer.addFloatingText(spawnX, spawnY - 15, text, nextConfig.baseColor, this.combo > 1);
    }

    if (this.onStateChange) this.onStateChange();
  }

  removePlanet(planet) {
    if (!planet) return;
    planet._merged = true;
    if (planet.body) {
      if (!planet.body.plugin) planet.body.plugin = {};
      planet.body.plugin.toRemove = true;
      this.physics.removeBody(planet.body);
    }
    const idx = this.planets.findIndex(p => p === planet || p.id === planet.id);
    if (idx !== -1) {
      this.planets.splice(idx, 1);
    }
  }

  addScore(points) {
    this.score += points;
    const levelId = this.currentLevel?.id || 'space';
    if (this.score > this.levelBestScore) {
      this.levelBestScore = this.score;
      if (this.sdk && typeof this.sdk.saveLevelBestScore === 'function') {
        this.sdk.saveLevelBestScore(levelId, this.levelBestScore);
      }
    }
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      if (this.sdk && typeof this.sdk.saveBestScore === 'function') {
        this.sdk.saveBestScore(this.bestScore);
      }
    }
  }

  get boosters() {
    return {
      laser: economy.getBoosterCount('laser'),
      gravity: economy.getBoosterCount('gravity'),
      secondChance: economy.getBoosterCount('rescue')
    };
  }

  // Лазер бустер: безопасное переключение и защита от случайной траты заряда
  activateLaser() {
    if (this.gameOver) return;

    // Повторное нажатие деактивирует лазер без потери заряда
    if (this.laserMode) {
      this.laserMode = false;
      if (this.onStateChange) this.onStateChange();
      return;
    }

    if (economy.getBoosterCount('laser') <= 0) {
      this.sdk.showRewardedAd(() => {
        economy.addFreeBoosterFromAd('laser');
        this.laserMode = true;
        if (this.onStateChange) this.onStateChange();
      });
      return;
    }

    // Включаем режим наведения; заряд спишется ТОЛЬКО при успешном поражении цели
    this.laserMode = true;
    if (this.onStateChange) this.onStateChange();
  }

  handleCanvasClick(gameX, gameY) {
    if (!this.laserMode || this.gameOver) return;

    const theme = this.currentLevel?.theme || 'space';
    const tiers = this.getTiers();

    // Ищем тело под кликом
    for (let i = this.planets.length - 1; i >= 0; i--) {
      const p = this.planets[i];
      const tier = tiers[p.tier];
      const dist = Math.hypot(p.x - gameX, p.y - gameY);

      if (dist <= tier.radius) {
        if (theme === 'garage') {
          sound.playWrench();
          this.renderer.addParticles(p.x, p.y, '#f97316', 24);
          this.renderer.addParticles(p.x, p.y, '#fbbf24', 16);
          this.renderer.addFloatingText(p.x, p.y, 'ДЕМОНТИРОВАНО', '#f97316', false);
        } else if (theme === 'fruit') {
          sound.playBlender();
          this.renderer.addParticles(p.x, p.y, '#e11d48', 24);
          this.renderer.addParticles(p.x, p.y, '#fb7185', 18);
          this.renderer.addFloatingText(p.x, p.y, 'ИЗМЕЛЬЧЕНО', '#fb7185', false);
        } else if (theme === 'underwater') {
          sound.playTrident();
          this.renderer.addParticles(p.x, p.y, '#38bdf8', 24);
          this.renderer.addParticles(p.x, p.y, '#2dd4bf', 18);
          this.renderer.addFloatingText(p.x, p.y, 'РАЗБИТО', '#38bdf8', false);
        } else if (theme === 'lab') {
          sound.playAcid();
          this.renderer.addParticles(p.x, p.y, '#a3e635', 24);
          this.renderer.addParticles(p.x, p.y, '#c084fc', 18);
          this.renderer.addFloatingText(p.x, p.y, 'РАСТВОРЕНО', '#a3e635', false);
        } else {
          sound.playLaser();
          this.renderer.addParticles(p.x, p.y, '#ff3b30', 24);
          this.renderer.addFloatingText(p.x, p.y, 'УНИЧТОЖЕНО', '#ff4d4d', false);
        }
        this.renderer.triggerShake(5, 150);
        haptics.booster(false);

        // Списываем заряд из инвентаря экономики только при реальном уничтожении
        economy.consumeBooster('laser');
        economy.recordAchievementProgress('use_laser', 1, true);
        this.removePlanet(p);
        this.laserMode = false;
        if (this.onStateChange) this.onStateChange();
        return;
      }
    }

    // Если кликнули мимо — просто выключаем режим лазера, сохраняя заряд игрока
    this.laserMode = false;
    if (this.onStateChange) this.onStateChange();
  }

  // Грави-удар / Нитро / Шторм / Водоворот / Реактор
  useGravityShock() {
    if (this.gameOver) return;
    if (economy.getBoosterCount('gravity') <= 0) {
      this.sdk.showRewardedAd(() => {
        economy.addFreeBoosterFromAd('gravity');
        this.useGravityShock();
      });
      return;
    }

    const theme = this.currentLevel?.theme || 'space';
    economy.consumeBooster('gravity');
    economy.recordAchievementProgress('use_gravity', 1, true);
    haptics.booster(true);

    const cx = GAME_CONFIG.width / 2;
    const cy = GAME_CONFIG.height * 0.72;

    const presets = {
      garage: {
        playSound: () => sound.playNitro(),
        applyPhysics: () => this.physics.applyHammerStrike(),
        shake: [18, 420, 'hammer'],
        effect: { type: 'hammer', x: cx, y: cy, duration: 420 },
        title: 'УДАР КУВАЛДЫ!',
        color: '#f59e0b',
        particles: [['#f59e0b', 28], ['#fbbf24', 20]]
      },
      fruit: {
        playSound: () => sound.playStorm(),
        applyPhysics: () => this.physics.applyTropicalCyclone(),
        shake: [14, 420, 'cyclone'],
        effect: { type: 'cyclone', x: cx, y: cy - 40, duration: 420 },
        title: 'ТРОПИЧЕСКИЙ СМЕРЧ!',
        color: '#f59e0b',
        particles: [['#fde047', 28], ['#4ade80', 20]]
      },
      underwater: {
        playSound: () => sound.playVortex(),
        applyPhysics: () => this.physics.applyUnderwaterVortex(cx, cy),
        shake: [14, 520, 'vortex'],
        effect: { type: 'vortex', x: cx, y: cy, duration: 520 },
        title: 'ГЛУБИННЫЙ ВОДОВОРОТ!',
        color: '#22d3ee',
        particles: [['#38bdf8', 28], ['#2dd4bf', 20]]
      },
      lab: {
        playSound: () => sound.playReactor(),
        applyPhysics: () => this.physics.applyQuantumLevitation(),
        shake: [15, 450, 'quantum'],
        effect: { type: 'quantum', x: cx, y: cy - 30, duration: 450 },
        title: 'КВАНТОВЫЙ РЕЗОНАНС!',
        color: '#c084fc',
        particles: [['#a855f7', 28], ['#38bdf8', 20]]
      },
      space: {
        playSound: () => sound.playGravityShock(),
        applyPhysics: () => this.physics.applyBlackHole(cx, cy),
        shake: [16, 450, 'blackhole'],
        effect: { type: 'blackhole', x: cx, y: cy, duration: 450 },
        title: 'ЧЁРНАЯ ДЫРА!',
        color: '#38bdf8',
        extraRing: { radius: 4, maxRadius: GAME_CONFIG.width * 0.55, color: '#93c5fd', alpha: 0.85, decay: 0.038 },
        particles: [['#38bdf8', 22]]
      }
    };

    const cfg = presets[theme] || presets.space;
    cfg.playSound();
    cfg.applyPhysics();
    this.renderer.triggerShake(...cfg.shake);
    this.renderer.triggerSpecialEffect(cfg.effect);
    this.renderer.addFloatingText(cx, GAME_CONFIG.height * 0.45, cfg.title, cfg.color, true);

    this.renderer.particles.push({
      type: 'ring',
      x: cx,
      y: cy,
      radius: theme === 'space' ? 12 : 14,
      maxRadius: GAME_CONFIG.width * 0.85,
      color: cfg.color,
      alpha: 1,
      decay: 0.03
    });
    if (cfg.extraRing) {
      this.renderer.particles.push({ type: 'ring', x: cx, y: cy, ...cfg.extraRing });
    }
    cfg.particles.forEach(([col, count]) => this.renderer.addParticles(cx, cy, col, count));

    if (this.onStateChange) this.onStateChange();
  }

  // Второй шанс (бустер из инвентаря во время игры)
  useSecondChance() {
    if (this.gameOver) return;
    if (economy.getBoosterCount('rescue') <= 0) {
      this.sdk.showRewardedAd(() => {
        economy.recordAchievementProgress('use_rescue', 1, true);
        this.applySecondChance();
      });
      return;
    }

    economy.consumeBooster('rescue');
    economy.recordAchievementProgress('use_rescue', 1, true);
    this.applySecondChance();
  }

  // Продолжение за рекламу на экране Game Over (до 3 раз за партию)
  continueFromAd() {
    const maxAd = ECONOMY_CONFIG.maxAdContinuesPerRun || 3;
    if (this.adContinueCount >= maxAd) {
      this.adContinueUsed = true;
      return false;
    }
    this.adContinueCount += 1;
    this.adContinueUsed = this.adContinueCount >= maxAd;
    this.applySecondChance();
    return true;
  }

  // Покупка продолжения за монеты (прогрессивная цена 150 -> 300, до 2 раз за партию)
  continueFromCoins() {
    const price = economy.getCoinContinuePrice(this.coinContinueCount);
    if (price === null) {
      return { success: false, reason: 'limit' };
    }
    if (!economy.spendCoins(price)) {
      return { success: false, reason: 'no_coins', price, needed: price - economy.getCoins() };
    }
    this.coinContinueCount += 1;
    this.applySecondChance();
    return {
      success: true,
      price,
      count: this.coinContinueCount,
      maxCount: (ECONOMY_CONFIG.coinContinuePrices || []).length
    };
  }

  applySecondChance() {
    this.isDanger = false;
    this.dangerElapsed = 0;
    this.dangerTimerRatio = 0;
    this.gameOver = false;

    if (this.planets.length === 0) {
      if (this.onStateChange) this.onStateChange();
      return;
    }

    const theme = this.currentLevel?.theme || 'space';
    const rescuePresets = {
      garage: { particles: [['#84cc16', 22], ['#f59e0b', 14]], playSound: () => sound.playPitStop(), title: 'ПИТ-СТОП!', color: '#84cc16' },
      fruit: { particles: [['#4ade80', 22], ['#fbbf24', 14]], playSound: () => sound.playHarvest(), title: 'СБОР УРОЖАЯ!', color: '#4ade80' },
      underwater: { particles: [['#2dd4bf', 22], ['#38bdf8', 14]], playSound: () => sound.playTide(), title: 'МОРСКОЙ ПРИЛИВ!', color: '#2dd4bf' },
      lab: { particles: [['#38bdf8', 22], ['#c084fc', 14]], playSound: () => sound.playQuantum(), title: 'КВАНТОВАЯ ОТКАЧКА!', color: '#38bdf8' },
      space: { particles: [['#90cdf4', 16]], playSound: () => sound.playSecondChance(), title: 'СПАС-ИМПУЛЬС!', color: '#38bdf8' }
    };
    const cfg = rescuePresets[theme] || rescuePresets.space;

    const sorted = [...this.planets].sort((a, b) => a.y - b.y);
    const countToRemove = Math.max(1, Math.ceil(sorted.length * 0.35));

    for (let i = 0; i < countToRemove; i++) {
      const p = sorted[i];
      cfg.particles.forEach(([col, count]) => this.renderer.addParticles(p.x, p.y, col, count));
      this.removePlanet(p);
    }

    const cx = GAME_CONFIG.width / 2;
    const cy = GAME_CONFIG.height * 0.42;
    cfg.playSound();
    this.renderer.addFloatingText(cx, cy, cfg.title, cfg.color, true);
    this.renderer.triggerShake(8, 260);
    haptics.booster(true);

    if (this.onStateChange) this.onStateChange();
  }

  restart() {
    // Показываем межстраничную рекламу после 2 сыгранных игр подряд (не сжигаем попытку при not_loaded / иммунитете)
    if (this.hasDroppedInRun) {
      this.gamesCompletedSinceAd += 1;
      if (this.gamesCompletedSinceAd >= 2) {
        this.gamesCompletedSinceAd = 0;
        if (this.sdk && typeof this.sdk.showInterstitialAd === 'function') {
          Promise.resolve(this.sdk.showInterstitialAd())
            .then((shown) => {
              if (shown === false && this.gamesCompletedSinceAd === 0) {
                this.gamesCompletedSinceAd = 1;
              }
            })
            .catch(() => {});
        }
      }
    }

    this.physics.clearAllPlanets();
    this.renderer.clear();
    if (this.dropCooldownTimer) {
      clearTimeout(this.dropCooldownTimer);
      this.dropCooldownTimer = null;
    }
    this.planets = [];
    this.score = 0;
    this.combo = 1;
    this.gameOver = false;
    this.isDanger = false;
    this.dangerElapsed = 0;
    this.dangerTimerRatio = 0;
    this.laserMode = false;
    this.canDrop = true;
    this.aiming = false;
    this.lastMergeTime = 0;
    this.lastDropTime = 0;
    this.hasDroppedInRun = false;
    this.adContinueCount = 0;
    this.adContinueUsed = false;
    this.coinContinueCount = 0;

    // Сбрасываем статистику партии для монетных бонусов
    this.stats = {
      tier9Merges: 0,
      tier10Merges: 0,
      annihilations: 0
    };

    this.rollNextTiers();
    if (this.onStateChange) this.onStateChange();
  }

  update(dtMs) {
    if (this.paused) return;

    if (this.gameOver) {
      this.renderer.update(dtMs);
      return;
    }

    this.physics.update(dtMs, this.planets);
    this.renderer.update(dtMs);

    const now = performance.now();
    let anyDangerPlanet = false;

    // Синхронизация координат с Matter.js и анимация пружины
    for (let i = 0; i < this.planets.length; i++) {
      const p = this.planets[i];
      if (p.body) {
        p.x = p.body.position.x;
        p.y = p.body.position.y;
        p.angle = p.body.angle;
      }

      // Сочная пружинная анимация рождения планеты (Spring Overshoot)
      if (p.animStart) {
        const animProgress = (now - p.animStart) / 260;
        if (animProgress >= 1) {
          p.scaleAnim = 1;
          delete p.animStart;
        } else {
          const t = animProgress;
          const spring = 1.0 - Math.exp(-t * 6.5) * Math.cos(t * Math.PI * 2.8);
          p.scaleAnim = Math.max(0.1, spring);
        }
      }

      // Сброс подсветки
      p.mergeHighlight = false;

      // Проверка пересечения линии опасности (учитывает и сброшенные, и новорожденные от слияния)
      const tiers = this.getTiers();
      const tier = tiers[p.tier];
      const r = tier ? tier.radius : 20;
      const spawnTime = p.dropTime || p.birthTime || 0;
      if (p.isDropped && now - spawnTime > 1200) {
        if (p.y - r < GAME_CONFIG.dangerLineY) {
          anyDangerPlanet = true;
          p.isDangerPlanet = true;
        } else {
          p.isDangerPlanet = false;
        }
      } else {
        p.isDangerPlanet = false;
      }
    }

    // Подсветка парных планет/колес при сближении
    for (let i = 0; i < this.planets.length; i++) {
      for (let j = i + 1; j < this.planets.length; j++) {
        const p1 = this.planets[i];
        const p2 = this.planets[j];
        if (p1.tier === p2.tier && p1.tier <= 10) {
          const tiers = this.getTiers();
          const r = tiers[p1.tier] ? tiers[p1.tier].radius : 20;
          const dist = Math.hypot(p1.x - p2.x, p1.y - p2.y);
          if (dist < r * 2.6) {
            p1.mergeHighlight = true;
            p2.mergeHighlight = true;
          }
        }
      }
    }

    // Обработка опасности и таймера проигрыша
    if (anyDangerPlanet) {
      this.isDanger = true;
      this.dangerElapsed += dtMs;
      this.dangerTimerRatio = Math.min(this.dangerElapsed / GAME_CONFIG.dangerTimeoutMs, 1);

      if (this.dangerElapsed >= GAME_CONFIG.dangerTimeoutMs) {
        this.triggerGameOver();
      }
    } else {
      this.isDanger = false;
      this.dangerElapsed = Math.max(0, this.dangerElapsed - dtMs * 1.5);
      this.dangerTimerRatio = this.dangerElapsed / GAME_CONFIG.dangerTimeoutMs;
    }
  }

  triggerGameOver() {
    this.gameOver = true;
    sound.playGameOver();
    if (this.onStateChange) this.onStateChange();
  }

  getState() {
    return {
      score: this.score,
      bestScore: this.bestScore,
      levelBestScore: (this.sdk && typeof this.sdk.getLevelBestScore === 'function') ? this.levelBestScore : this.bestScore,
      currentTier: this.currentTier,
      nextTier: this.nextTier,
      aiming: this.aiming,
      aimX: this.aimX,
      canDrop: this.canDrop,
      planets: this.planets,
      isDanger: this.isDanger,
      dangerTimerRatio: this.dangerTimerRatio,
      gameOver: this.gameOver,
      paused: this.paused,
      laserMode: this.laserMode,
      adContinueCount: this.adContinueCount,
      maxAdContinues: ECONOMY_CONFIG.maxAdContinuesPerRun || 3,
      adContinueUsed: this.adContinueUsed,
      coinContinueCount: this.coinContinueCount,
      stats: { ...this.stats },
      boosters: this.boosters
    };
  }
}
