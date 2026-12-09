// Модуль экономики, баланса монет, разблокировки уровней и инвентаря бустеров DropTop
import { LEVELS } from './config.js';

const STORAGE_KEY_COINS = 'droptop_coins_balance';
const STORAGE_KEY_UNLOCKED_LEVELS = 'droptop_unlocked_levels';
const STORAGE_KEY_BOOSTERS = 'droptop_boosters_inventory';
const STORAGE_KEY_META = 'droptop_meta_progress_v1';

// Безопасное хранилище (не падает на file:/// и content:// в мобильных WebView при запрете localStorage)
const memoryStore = new Map();
function safeGetStorage(key) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(key);
    }
  } catch (e) {}
  return memoryStore.has(key) ? memoryStore.get(key) : null;
}
function safeSetStorage(key, value) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, String(value));
      return;
    }
  } catch (e) {}
  memoryStore.set(key, String(value));
}
function safeParseJson(raw, fallback = null) {
  if (!raw || typeof raw !== 'string') return fallback;
  try {
    return JSON.parse(raw);
  } catch (e) {
    return fallback;
  }
}

export const DAILY_REWARDS = [
  { day: 1, coins: 35, booster: null, icon: '🪙', title: '35 🪙' },
  { day: 2, coins: 50, booster: null, icon: '🪙', title: '50 🪙' },
  { day: 3, coins: 0, booster: 'laser', icon: '⚡', title: 'Лазер ×1' },
  { day: 4, coins: 75, booster: null, icon: '🪙', title: '75 🪙' },
  { day: 5, coins: 0, booster: 'gravity', icon: '🌀', title: 'Вихрь ×1' },
  { day: 6, coins: 120, booster: null, icon: '💰', title: '120 🪙' },
  { day: 7, coins: 150, booster: 'trio', icon: '🎁', title: 'Трио + 150 🪙' }
];

function getLocalDateString(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getYesterdayDateString(date = new Date()) {
  const prev = new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1);
  return getLocalDateString(prev);
}

export const COLLECTION_MILESTONES = [
  { count: 5, title: 'Первые находки', coins: 0, booster: null, rewardText: '🏅 Значок «Исследователь»' },
  { count: 15, title: 'Знаток', coins: 30, booster: 'random', rewardText: '+30 🪙 и +1 бустер' },
  { count: 25, title: 'Коллекционер', coins: 150, booster: null, rewardText: '+150 🪙' },
  { count: 40, title: 'Мастер синтеза', coins: 250, booster: 'trio', rewardText: '+250 🪙 и набор «Трио»' },
  { count: 55, title: 'Легенда DropTop', coins: 750, booster: 'trio', rewardText: '+750 🪙 и набор «Трио»' }
];

export const ACHIEVEMENTS_CONFIG = [
  // 🌟 Мастерство
  { id: 'first_merge', category: 'Мастерство', title: 'Первый мердж', desc: 'Соединить любые два одинаковых объекта', icon: '✨', reward: 5, target: 1 },
  { id: 'tier_9', category: 'Мастерство', title: 'Гигант', desc: 'Синтезировать объект 9-го ранга', icon: '🪐', reward: 15, target: 9 },
  { id: 'tier_10', category: 'Мастерство', title: 'Финальный ранг', desc: 'Создать объект 10-го ранга (от 3 партий)', icon: '👑', reward: 50, target: 10, minGames: 3 },
  { id: 'annihilation', category: 'Мастерство', title: 'Сверхновая вспышка', desc: 'Супер-слияние двух 10-х рангов (от 5 партий)', icon: '💥', reward: 100, target: 1, minGames: 5 },
  { id: 'combo_3', category: 'Мастерство', title: 'Комбо x3', desc: 'Сделать серию из 3 слияний подряд', icon: '🔥', reward: 10, target: 3 },
  { id: 'combo_5', category: 'Мастерство', title: 'Комбо x5', desc: 'Серия из 5 слияний подряд (от 3 партий)', icon: '⚡', reward: 30, target: 5, minGames: 3 },
  { id: 'score_10k', category: 'Мастерство', title: '10 000 очков', desc: 'Набрать 10 000 очков за одну партию', icon: '⭐', reward: 20, target: 10000 },
  { id: 'score_25k', category: 'Мастерство', title: '25 000 очков', desc: 'Набрать 25 000 очков за партию (от 5 партий)', icon: '💫', reward: 75, target: 25000, minGames: 5 },
  // 🌍 Путешественник
  { id: 'worlds_2', category: 'Путешественник', title: 'Турист', desc: 'Сыграть на 2 разных локациях', icon: '🧳', reward: 25, target: 2 },
  { id: 'worlds_3', category: 'Путешественник', title: 'Исследователь', desc: 'Сыграть на 3 разных локациях', icon: '🧭', reward: 50, target: 3 },
  { id: 'worlds_all', category: 'Путешественник', title: 'Мультиверс', desc: 'Сыграть во всех 5 мирах DropTop', icon: '🌌', reward: 200, target: 5 },
  { id: 'annihilate_all', category: 'Путешественник', title: 'Абсолют', desc: 'Выполнить супер-слияние в каждом из 5 миров', icon: '🌠', reward: 500, target: 5 },
  // 📈 Марафон
  { id: 'games_10', category: 'Марафон', title: 'Разогрев', desc: 'Сыграть 10 партий', icon: '🎮', reward: 25, target: 10 },
  { id: 'games_50', category: 'Марафон', title: 'Мастер стакана', desc: 'Сыграть 50 партий', icon: '🏆', reward: 150, target: 50 },
  { id: 'games_100', category: 'Марафон', title: 'Ветеран DropTop', desc: 'Сыграть 100 партий', icon: '💎', reward: 400, target: 100 },
  // 🔧 Бустеры
  { id: 'use_laser', category: 'Бустеры', title: 'Снайпер', desc: 'Применить 1-й бустер (Лазер / Гайковёрт и др.)', icon: '🎯', reward: 5, target: 1 },
  { id: 'use_gravity', category: 'Бустеры', title: 'Гравитатор', desc: 'Применить 2-й бустер (Чёрная дыра / Вихрь) 10 раз', icon: '🌀', reward: 30, target: 10 },
  { id: 'use_rescue', category: 'Бустеры', title: 'Выживший', desc: 'Применить 3-й бустер (Спас-импульс и др.) 5 раз', icon: '🛡️', reward: 40, target: 5 },
  { id: 'arsenal_5', category: 'Бустеры', title: 'Полный боекомплект', desc: 'Накопить 5/5 бустеров любого типа', icon: '🎒', reward: 75, target: 5 }
];

export const ECONOMY_CONFIG = {
  // Стоимость разблокировки локаций
  levelCosts: {
    space: 0,
    fruit: 500,
    garage: 1500,
    underwater: 3500,
    lab: 7000
  },
  // 5-звёздочная шкала сложности для каждого мира (X из 5 звёзд)
  levelDifficulty: {
    space: { stars: 1, label: 'СТАРТ', fullLabel: '1/5 • СТАРТ', starsText: '★☆☆☆☆', badgeClass: 'diff-1' },
    fruit: { stars: 2, label: 'КАЗУАЛ', fullLabel: '2/5 • КАЗУАЛ', starsText: '★★☆☆☆', badgeClass: 'diff-2' },
    garage: { stars: 3, label: 'ПЛОТНЫЙ', fullLabel: '3/5 • ПЛОТНЫЙ', starsText: '★★★☆☆', badgeClass: 'diff-3' },
    underwater: { stars: 4, label: 'ХАРДКОР', fullLabel: '4/5 • ХАРДКОР', starsText: '★★★★☆', badgeClass: 'diff-4' },
    lab: { stars: 5, label: 'ЭКСТРИМ', fullLabel: '5/5 • ЭКСТРИМ', starsText: '★★★★★', badgeClass: 'diff-5' }
  },
  // Бустеры и покупка продолжения за монеты
  boosterSingleCost: 250,
  boosterTrioCost: 600,
  trioAdRequired: 2,
  maxBoosterCap: 5, // Жёсткий лимит инвентаря
  initialBoosters: {
    laser: 1,
    gravity: 1,
    rescue: 1
  },
  coinContinuePrices: [150, 300],
  maxAdContinuesPerRun: 3,
  // Расчет монет за партию: 180 очков = 1 монета + бонусы (без видео-удвоения)
  scoreToCoinsRatio: 180,
  tier9MergeBonus: 3,
  tier10MergeBonus: 5,
  annihilationBonus: 10
};

export class EconomyManager {
  constructor(options = {}) {
    this.adminMode = !!(options.adminMode || (typeof window !== 'undefined' && window.__DROPTOP_ADMIN__));
    this.coins = 0;
    this.unlockedLevels = new Set(['space']);
    this.boosters = { ...ECONOMY_CONFIG.initialBoosters };
    this.listeners = [];

    // Мета-прогрессия: Коллекция и Достижения
    this.discovered = {
      space: new Set(),
      fruit: new Set(),
      garage: new Set(),
      underwater: new Set(),
      lab: new Set()
    };
    this.claimedMilestones = new Set();
    this.achievements = {};
    ACHIEVEMENTS_CONFIG.forEach(a => {
      this.achievements[a.id] = { progress: 0, unlocked: false, claimed: false };
    });
    this.playedWorlds = new Set();
    this.annihilatedWorlds = new Set();
    this.gamesPlayed = 0;
    this.trioAdWatched = 0;
    this.dailyStreak = 0;
    this.lastDailyClaimDate = null;
    this._saveTimer = null;
    this._lifecycleFlushBound = false;

    this.load();
    this._bindLifecycleFlush();
  }

  _bindLifecycleFlush() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    if (this._lifecycleFlushBound) return;
    this._lifecycleFlushBound = true;
    const flush = () => {
      if (this._saveTimer) {
        this.save();
      }
    };
    if (typeof window.addEventListener === 'function') {
      window.addEventListener('pagehide', flush);
    }
    if (typeof document.addEventListener === 'function') {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) flush();
      });
    }
  }

  // Загрузка состояния из хранилища
  load() {
    if (this.adminMode) {
      this.coins = 50000;
      this.boosters = { laser: 5, gravity: 5, rescue: 5 };
    }

    if (this.adminMode) {
      const savedCoins = safeGetStorage('droptop_admin_coins_balance');
      const parsedCoins = savedCoins !== null ? parseInt(savedCoins, 10) : 50000;
      this.coins = (!isNaN(parsedCoins) && parsedCoins >= 10000) ? parsedCoins : 50000;
    } else {
      const savedCoins = safeGetStorage(STORAGE_KEY_COINS);
      const parsed = savedCoins !== null ? parseInt(savedCoins, 10) : 0;
      this.coins = Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
    }

    const unlockedList = safeParseJson(safeGetStorage(STORAGE_KEY_UNLOCKED_LEVELS));
    if (Array.isArray(unlockedList)) {
      unlockedList.forEach(id => {
        if (typeof id === 'string') this.unlockedLevels.add(id);
      });
    }
    this.unlockedLevels.add('space');

    const boosterKey = this.adminMode ? 'droptop_admin_boosters_inventory' : STORAGE_KEY_BOOSTERS;
    const savedBoosters = safeParseJson(safeGetStorage(boosterKey));
    if (savedBoosters && typeof savedBoosters === 'object' && !Array.isArray(savedBoosters)) {
      const base = this.adminMode ? { laser: 5, gravity: 5, rescue: 5 } : ECONOMY_CONFIG.initialBoosters;
      const merged = { ...base, ...savedBoosters };
      ['laser', 'gravity', 'rescue'].forEach(k => {
        const num = Number(merged[k]);
        merged[k] = Number.isFinite(num)
          ? Math.max(0, Math.min(ECONOMY_CONFIG.maxBoosterCap, Math.floor(num)))
          : base[k];
      });
      this.boosters = merged;
    }

    const metaKey = this.adminMode ? 'droptop_admin_meta_progress_v1' : STORAGE_KEY_META;
    const meta = safeParseJson(safeGetStorage(metaKey));
    if (meta && typeof meta === 'object') {
      if (meta.discovered && typeof meta.discovered === 'object') {
        Object.keys(this.discovered).forEach(lvl => {
          if (Array.isArray(meta.discovered[lvl])) {
            this.discovered[lvl] = new Set(meta.discovered[lvl]);
          }
        });
      }
      if (Array.isArray(meta.claimedMilestones)) {
        this.claimedMilestones = new Set(meta.claimedMilestones);
      }
      if (meta.achievements && typeof meta.achievements === 'object') {
        ACHIEVEMENTS_CONFIG.forEach(a => {
          if (meta.achievements[a.id]) {
            this.achievements[a.id] = {
              progress: Math.max(0, Number(meta.achievements[a.id].progress) || 0),
              unlocked: !!meta.achievements[a.id].unlocked,
              claimed: !!meta.achievements[a.id].claimed
            };
          }
        });
      }
      if (Array.isArray(meta.playedWorlds)) {
        this.playedWorlds = new Set(meta.playedWorlds);
      }
      if (Array.isArray(meta.annihilatedWorlds)) {
        this.annihilatedWorlds = new Set(meta.annihilatedWorlds);
      }
      if (typeof meta.gamesPlayed === 'number' && Number.isFinite(meta.gamesPlayed)) {
        this.gamesPlayed = Math.max(0, Math.floor(meta.gamesPlayed));
      }
      if (typeof meta.trioAdWatched === 'number' && Number.isFinite(meta.trioAdWatched)) {
        const req = ECONOMY_CONFIG.trioAdRequired || 2;
        this.trioAdWatched = Math.max(0, Math.min(req - 1, Math.floor(meta.trioAdWatched)));
      }
      if (typeof meta.dailyStreak === 'number' && Number.isFinite(meta.dailyStreak)) {
        this.dailyStreak = Math.max(0, Math.min(7, Math.floor(meta.dailyStreak)));
      }
      if (typeof meta.lastDailyClaimDate === 'string') {
        this.lastDailyClaimDate = meta.lastDailyClaimDate;
      }
    }
    this.syncMetaAchievements(false);
  }

  // Отложенное сохранение частых обновлений мета-прогресса (debounce 300 мс)
  scheduleSave(delayMs = 300) {
    if (this._saveTimer) {
      clearTimeout(this._saveTimer);
    }
    this._saveTimer = setTimeout(() => {
      this._saveTimer = null;
      this.save();
    }, delayMs);
    if (this._saveTimer && typeof this._saveTimer.unref === 'function') {
      this._saveTimer.unref();
    }
    this.notify();
  }

  // Сохранение состояния в хранилище
  save() {
    if (this._saveTimer) {
      clearTimeout(this._saveTimer);
      this._saveTimer = null;
    }
    try {
      this.syncMetaAchievements(false);
      const serializedDiscovered = {};
      Object.keys(this.discovered).forEach(lvl => {
        serializedDiscovered[lvl] = [...this.discovered[lvl]];
      });
      const metaPayload = JSON.stringify({
        discovered: serializedDiscovered,
        claimedMilestones: [...this.claimedMilestones],
        achievements: this.achievements,
        playedWorlds: [...this.playedWorlds],
        annihilatedWorlds: [...this.annihilatedWorlds],
        gamesPlayed: this.gamesPlayed,
        trioAdWatched: this.trioAdWatched,
        dailyStreak: this.dailyStreak,
        lastDailyClaimDate: this.lastDailyClaimDate
      });

      if (this.adminMode) {
        safeSetStorage('droptop_admin_coins_balance', String(this.coins));
        safeSetStorage('droptop_admin_boosters_inventory', JSON.stringify(this.boosters));
        safeSetStorage(STORAGE_KEY_UNLOCKED_LEVELS, JSON.stringify([...this.unlockedLevels]));
        safeSetStorage('droptop_admin_meta_progress_v1', metaPayload);
      } else {
        safeSetStorage(STORAGE_KEY_COINS, String(this.coins));
        safeSetStorage(STORAGE_KEY_BOOSTERS, JSON.stringify(this.boosters));
        safeSetStorage(STORAGE_KEY_UNLOCKED_LEVELS, JSON.stringify([...this.unlockedLevels]));
        safeSetStorage(STORAGE_KEY_META, metaPayload);
      }
    } catch (e) {
      console.warn('[Economy] Ошибка записи в хранилище:', e);
    }
    this.notify();
  }

  // Подписка на обновление данных для реактивного UI
  subscribe(fn) {
    if (typeof fn === 'function') {
      this.listeners.push(fn);
    }
  }

  notify() {
    this.listeners.forEach(fn => {
      try {
        fn(this);
      } catch (err) {
        console.error('[Economy] Listener error:', err);
      }
    });
  }

  // --- Управление балансом монет ---
  getCoins() {
    return this.coins;
  }

  hasCoins(amount) {
    return this.coins >= Number(amount);
  }

  addCoins(amount) {
    const val = Math.max(0, parseInt(amount, 10) || 0);
    this.coins += val;
    this.save();
    return this.coins;
  }

  spendCoins(amount) {
    const val = Math.max(0, parseInt(amount, 10) || 0);
    if (this.coins < val) return false;
    this.coins -= val;
    this.save();
    return true;
  }

  // Расчет монет за партию с учетом очков и бонусов
  calculateRunEarnings(score, stats = {}) {
    const baseCoins = Math.floor(Math.max(0, score) / ECONOMY_CONFIG.scoreToCoinsRatio);
    let bonus = 0;
    if (stats.tier9Merges) bonus += stats.tier9Merges * ECONOMY_CONFIG.tier9MergeBonus;
    if (stats.tier10Merges) bonus += stats.tier10Merges * ECONOMY_CONFIG.tier10MergeBonus;
    if (stats.annihilations) bonus += stats.annihilations * ECONOMY_CONFIG.annihilationBonus;

    return {
      base: baseCoins,
      bonus,
      total: baseCoins + bonus
    };
  }

  // --- Разблокировка уровней ---
  isLevelUnlocked(levelId) {
    if (levelId === 'space') return true;
    return this.unlockedLevels.has(levelId);
  }

  getLevelCost(levelId) {
    return ECONOMY_CONFIG.levelCosts[levelId] ?? 0;
  }

  getLevelDifficulty(levelId) {
    return ECONOMY_CONFIG.levelDifficulty[levelId] || {
      stars: 1,
      label: '1/5 • СТАРТ',
      starsText: '★☆☆☆☆',
      badgeClass: 'diff-1'
    };
  }

  unlockLevel(levelId) {
    if (this.isLevelUnlocked(levelId)) return { success: true, already: true };
    const cost = this.getLevelCost(levelId);
    if (!this.spendCoins(cost)) {
      return { success: false, needed: cost - this.coins };
    }
    this.unlockedLevels.add(levelId);
    this.save();
    return { success: true, cost };
  }

  // --- Инвентарь бустеров (Лимит 5 шт.) ---
  getBoosterCount(type) {
    // Нормализация типа: 1-й слот ('laser', 'wrench', 'blender', 'trident', 'acid'), 
    // 2-й ('gravity', 'nitro', 'storm', 'vortex', 'reactor'), 3-й ('rescue', 'jack', 'harvest', 'tide', 'quantum')
    const key = this.normalizeBoosterKey(type);
    return Math.min(ECONOMY_CONFIG.maxBoosterCap, Math.max(0, this.boosters[key] || 0));
  }

  normalizeBoosterKey(type) {
    if (['laser', 'wrench', 'blender', 'trident', 'acid'].includes(type)) return 'laser';
    if (['gravity', 'nitro', 'storm', 'vortex', 'reactor'].includes(type)) return 'gravity';
    if (['rescue', 'jack', 'harvest', 'tide', 'quantum'].includes(type)) return 'rescue';
    return type || 'laser';
  }

  isBoosterMax(type) {
    return this.getBoosterCount(type) >= ECONOMY_CONFIG.maxBoosterCap;
  }

  buyBooster(type) {
    const key = this.normalizeBoosterKey(type);
    if (this.isBoosterMax(key)) {
      return { success: false, reason: 'max', cap: ECONOMY_CONFIG.maxBoosterCap };
    }
    const cost = ECONOMY_CONFIG.boosterSingleCost;
    if (!this.spendCoins(cost)) {
      return { success: false, reason: 'no_coins', needed: cost - this.coins };
    }
    this.boosters[key] = (this.boosters[key] || 0) + 1;
    this.save();
    return { success: true, count: this.boosters[key] };
  }

  _getAvailableBoosterSlotsCount() {
    const keys = ['laser', 'gravity', 'rescue'];
    return keys.filter(k => (this.boosters[k] || 0) < ECONOMY_CONFIG.maxBoosterCap).length;
  }

  _canAddTrioPack() {
    return this._getAvailableBoosterSlotsCount() > 0;
  }

  _grantTrioPackBoosters() {
    const keys = ['laser', 'gravity', 'rescue'];
    keys.forEach(k => {
      if ((this.boosters[k] || 0) < ECONOMY_CONFIG.maxBoosterCap) {
        this.boosters[k] = (this.boosters[k] || 0) + 1;
      }
    });
  }

  buyTrioPack() {
    const cost = ECONOMY_CONFIG.boosterTrioCost;
    const freeSlots = this._getAvailableBoosterSlotsCount();
    if (freeSlots === 0) {
      return { success: false, reason: 'all_max' };
    }
    if (freeSlots < 2) {
      return { success: false, reason: 'almost_full' };
    }
    if (!this.spendCoins(cost)) {
      return { success: false, reason: 'no_coins', needed: cost - this.coins };
    }
    this._grantTrioPackBoosters();
    this.save();
    return { success: true, boosters: { ...this.boosters } };
  }

  getTrioAdProgress() {
    return {
      watched: this.trioAdWatched || 0,
      required: ECONOMY_CONFIG.trioAdRequired || 2
    };
  }

  recordTrioAdWatch() {
    const required = ECONOMY_CONFIG.trioAdRequired || 2;
    if (!this._canAddTrioPack()) {
      return { success: false, reason: 'all_max', watched: this.trioAdWatched, required };
    }
    this.trioAdWatched = (this.trioAdWatched || 0) + 1;
    if (this.trioAdWatched >= required) {
      this.trioAdWatched = 0;
      this._grantTrioPackBoosters();
      this.save();
      return { success: true, granted: true, watched: 0, required, boosters: { ...this.boosters } };
    }
    this.save();
    return { success: true, granted: false, watched: this.trioAdWatched, required };
  }

  consumeBooster(type) {
    const key = this.normalizeBoosterKey(type);
    if ((this.boosters[key] || 0) > 0) {
      this.boosters[key] -= 1;
      this.save();
      return true;
    }
    return false;
  }

  addFreeBoosterFromAd(type) {
    const key = this.normalizeBoosterKey(type);
    if (this.isBoosterMax(key)) return false;
    this.boosters[key] = (this.boosters[key] || 0) + 1;
    this.save();
    return true;
  }

  // --- Коллекция (55 объектов: 5 миров × 11 рангов) ---
  markDiscovered(levelId, tierIndex) {
    const id = levelId || 'space';
    const tier = Number(tierIndex);
    if (!this.discovered[id] || isNaN(tier) || tier < 0 || tier > 10) return false;
    if (this.discovered[id].has(tier)) return false;
    this.discovered[id].add(tier);
    this.scheduleSave();
    return true;
  }

  isDiscovered(levelId, tierIndex) {
    const set = this.discovered[levelId || 'space'];
    return !!(set && set.has(Number(tierIndex)));
  }

  getDiscoveredCount(levelId = null) {
    if (levelId) {
      return this.discovered[levelId] ? this.discovered[levelId].size : 0;
    }
    return Object.values(this.discovered).reduce((sum, set) => sum + set.size, 0);
  }

  getTotalPossibleDiscoveries() {
    return LEVELS.length * 11;
  }

  getCollectionMilestonesStatus() {
    const total = this.getDiscoveredCount();
    return COLLECTION_MILESTONES.map(m => ({
      ...m,
      reached: total >= m.count,
      claimed: this.claimedMilestones.has(m.count)
    }));
  }

  getUnclaimedMilestonesCount() {
    const total = this.getDiscoveredCount();
    return COLLECTION_MILESTONES.filter(m => total >= m.count && !this.claimedMilestones.has(m.count)).length;
  }

  claimCollectionMilestone(count) {
    const milestone = COLLECTION_MILESTONES.find(m => m.count === Number(count));
    if (!milestone) return { success: false, reason: 'invalid' };
    if (this.claimedMilestones.has(milestone.count)) return { success: false, reason: 'already_claimed' };
    if (this.getDiscoveredCount() < milestone.count) return { success: false, reason: 'not_reached' };

    this.claimedMilestones.add(milestone.count);
    let compensatedCoins = 0;
    if (milestone.coins > 0) {
      this.coins += milestone.coins;
    }
    if (milestone.booster === 'trio') {
      let skipped = 0;
      ['laser', 'gravity', 'rescue'].forEach(k => {
        if ((this.boosters[k] || 0) < ECONOMY_CONFIG.maxBoosterCap) {
          this.boosters[k] = (this.boosters[k] || 0) + 1;
        } else {
          skipped += 1;
        }
      });
      if (skipped > 0) {
        compensatedCoins = skipped * 75;
      }
    } else if (milestone.booster === 'random') {
      const keys = ['laser', 'gravity', 'rescue'];
      const available = keys.filter(k => (this.boosters[k] || 0) < ECONOMY_CONFIG.maxBoosterCap);
      if (available.length > 0) {
        const pick = available[Math.floor(Math.random() * available.length)];
        this.boosters[pick] = (this.boosters[pick] || 0) + 1;
      } else {
        compensatedCoins = 75;
      }
    }
    if (compensatedCoins > 0) {
      this.coins += compensatedCoins;
    }

    this.save();
    return { success: true, milestone, compensatedCoins };
  }

  // --- Достижения и мета-прогресс ---
  recordWorldPlayed(levelId) {
    if (!levelId) return;
    if (!this.playedWorlds.has(levelId)) {
      this.playedWorlds.add(levelId);
      this.save();
    }
  }

  recordWorldAnnihilation(levelId) {
    if (!levelId) return;
    if (!this.annihilatedWorlds.has(levelId)) {
      this.annihilatedWorlds.add(levelId);
      this.save();
    }
  }

  incrementGamesPlayed() {
    this.gamesPlayed += 1;
    this.save();
  }

  _setAchievementProgress(id, progressVal) {
    const cfg = ACHIEVEMENTS_CONFIG.find(a => a.id === id);
    if (!cfg) return false;
    const entry = this.achievements[id] || { progress: 0, unlocked: false, claimed: false };
    const nextProgress = Math.min(cfg.target, Math.max(entry.progress, Number(progressVal) || 0));
    const meetsGamesGate = !cfg.minGames || this.gamesPlayed >= cfg.minGames;
    const nextUnlocked = entry.unlocked || (nextProgress >= cfg.target && meetsGamesGate);
    const changed = nextProgress !== entry.progress || nextUnlocked !== entry.unlocked;
    this.achievements[id] = {
      progress: nextProgress,
      unlocked: nextUnlocked,
      claimed: entry.claimed
    };
    return changed;
  }

  getCoinContinuePrice(usedCount = 0) {
    const prices = ECONOMY_CONFIG.coinContinuePrices || [];
    const idx = Math.max(0, Number(usedCount) || 0);
    return idx < prices.length ? prices[idx] : null;
  }

  recordAchievementProgress(achievementId, value = 1, isIncremental = false) {
    const cfg = ACHIEVEMENTS_CONFIG.find(a => a.id === achievementId);
    if (!cfg) return false;
    const entry = this.achievements[achievementId] || { progress: 0, unlocked: false, claimed: false };
    const targetVal = isIncremental ? (entry.progress + Number(value)) : Number(value);
    const changed = this._setAchievementProgress(achievementId, targetVal);
    if (changed) {
      this.scheduleSave();
    }
    return changed;
  }

  syncMetaAchievements(shouldSave = true) {
    let changed = false;
    const worldsCount = this.playedWorlds.size;
    changed = this._setAchievementProgress('worlds_2', worldsCount) || changed;
    changed = this._setAchievementProgress('worlds_3', worldsCount) || changed;
    changed = this._setAchievementProgress('worlds_all', worldsCount) || changed;
    changed = this._setAchievementProgress('annihilate_all', this.annihilatedWorlds.size) || changed;

    changed = this._setAchievementProgress('games_10', this.gamesPlayed) || changed;
    changed = this._setAchievementProgress('games_50', this.gamesPlayed) || changed;
    changed = this._setAchievementProgress('games_100', this.gamesPlayed) || changed;

    const maxBooster = Math.max(
      this.getBoosterCount('laser'),
      this.getBoosterCount('gravity'),
      this.getBoosterCount('rescue')
    );
    changed = this._setAchievementProgress('arsenal_5', maxBooster) || changed;

    // Повторная проверка достижений с порогом минимальных партий
    ACHIEVEMENTS_CONFIG.forEach(cfg => {
      if (cfg.minGames && this.gamesPlayed >= cfg.minGames) {
        const st = this.achievements[cfg.id];
        if (st && !st.unlocked && st.progress >= cfg.target) {
          st.unlocked = true;
          changed = true;
        }
      }
    });

    if (changed && shouldSave) {
      this.save();
    }
    return changed;
  }

  getAchievementsList() {
    this.syncMetaAchievements(false);
    return ACHIEVEMENTS_CONFIG.map(cfg => {
      const state = this.achievements[cfg.id] || { progress: 0, unlocked: false, claimed: false };
      const minGames = cfg.minGames || 0;
      const gamesRemaining = Math.max(0, minGames - this.gamesPlayed);
      return {
        ...cfg,
        minGames,
        gamesRemaining,
        progress: Math.min(cfg.target, state.progress || 0),
        unlocked: !!state.unlocked,
        claimed: !!state.claimed
      };
    });
  }

  getUnclaimedAchievementsCount() {
    return this.getAchievementsList().filter(a => a.unlocked && !a.claimed).length;
  }

  claimAchievement(achievementId) {
    const cfg = ACHIEVEMENTS_CONFIG.find(a => a.id === achievementId);
    if (!cfg) return { success: false, reason: 'invalid' };
    const state = this.achievements[achievementId];
    if (!state || !state.unlocked) return { success: false, reason: 'locked' };
    if (state.claimed) return { success: false, reason: 'already_claimed' };

    state.claimed = true;
    this.coins += cfg.reward;
    this.save();
    return { success: true, reward: cfg.reward, achievement: cfg };
  }

  // --- Ежедневный бонус (7-дневная цепочка наград) ---
  getDailyStatus(now = new Date()) {
    const today = getLocalDateString(now);
    const yesterday = getYesterdayDateString(now);
    const claimedToday = this.lastDailyClaimDate === today;

    let effectiveStreak = 0;
    if (claimedToday) {
      effectiveStreak = Math.max(1, Math.min(7, this.dailyStreak || 1));
    } else if (this.lastDailyClaimDate === yesterday && this.dailyStreak > 0 && this.dailyStreak < 7) {
      effectiveStreak = this.dailyStreak;
    }

    const canClaim = !claimedToday;
    const nextDayNumber = claimedToday ? ((effectiveStreak % 7) + 1) : (effectiveStreak + 1);

    const rewards = DAILY_REWARDS.map(r => ({
      ...r,
      claimed: r.day <= effectiveStreak,
      isCurrent: canClaim && r.day === nextDayNumber
    }));

    return {
      canClaim,
      claimedToday,
      streak: effectiveStreak,
      nextDayNumber,
      rewards
    };
  }

  canClaimDaily(now = new Date()) {
    return this.getDailyStatus(now).canClaim;
  }

  claimDailyReward(now = new Date()) {
    const status = this.getDailyStatus(now);
    if (!status.canClaim) {
      return { success: false, reason: 'already_claimed', status };
    }

    const dayNum = status.nextDayNumber;
    const reward = DAILY_REWARDS.find(r => r.day === dayNum) || DAILY_REWARDS[0];
    let coinsGranted = reward.coins || 0;
    let compensatedCoins = 0;

    if (reward.booster === 'trio') {
      if (this._canAddTrioPack()) {
        this._grantTrioPackBoosters();
      } else {
        compensatedCoins = 100;
      }
    } else if (reward.booster) {
      const key = this.normalizeBoosterKey(reward.booster);
      if (!this.isBoosterMax(key)) {
        this.boosters[key] = (this.boosters[key] || 0) + 1;
      } else {
        compensatedCoins = 75;
      }
    }

    this.coins += coinsGranted + compensatedCoins;
    this.dailyStreak = dayNum;
    this.lastDailyClaimDate = getLocalDateString(now);
    this.save();

    return {
      success: true,
      day: dayNum,
      reward,
      coinsGranted,
      compensatedCoins
    };
  }
}

export const economy = new EconomyManager();
