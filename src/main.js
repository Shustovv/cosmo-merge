import { GAME_CONFIG, LEVELS } from './config.js';
import { GameRenderer } from './renderer.js';
import { GameManager } from './game.js';
import { sdk } from './sdk.js';
import { sound } from './audio.js';
import { haptics } from './haptics.js';
import { AppNavigation } from './navigation.js';
import { economy } from './economy.js';

// DOM элементы игрового процесса
const gameCanvas = document.getElementById('gameCanvas');
const screenGameEl = document.getElementById('screenGame');
const canvasContainer = document.getElementById('canvasContainer');
const nextCanvas = document.getElementById('nextCanvas');
const nextCtx = nextCanvas.getContext('2d');

const currentScoreEl = document.getElementById('currentScore');
const bestScoreEl = document.getElementById('bestScore');

const menuSettingsTopBtn = document.getElementById('menuSettingsTopBtn');
const levelsSettingsBtn = document.getElementById('levelsSettingsBtn');
const gameSettingsBtn = document.getElementById('gameSettingsBtn');
const menuSettingsBtn = document.getElementById('menuSettingsBtn');

const settingsModal = document.getElementById('settingsModal');
const closeSettingsBtn = document.getElementById('closeSettingsBtn');
const settingsSfxToggle = document.getElementById('settingsSfxToggle');
const settingsMusicToggle = document.getElementById('settingsMusicToggle');
const settingsHapticsToggle = document.getElementById('settingsHapticsToggle');
const settingsMusicVolume = document.getElementById('settingsMusicVolume');
const settingsMusicVolLabel = document.getElementById('settingsMusicVolLabel');
const settingsResetRecordBtn = document.getElementById('settingsResetRecordBtn');
const settingsPrivacyBtn = document.getElementById('settingsPrivacyBtn');
const privacyModal = document.getElementById('privacyModal');
const closePrivacyBtn = document.getElementById('closePrivacyBtn');

const guideBtn = document.getElementById('guideBtn');
const guideModal = document.getElementById('guideModal');
const closeGuideBtn = document.getElementById('closeGuideBtn');
const evolutionList = document.getElementById('evolutionList');

const laserBtn = document.getElementById('laserBtn');
const laserBadge = document.getElementById('laserBadge');
const gravityBtn = document.getElementById('gravityBtn');
const gravityBadge = document.getElementById('gravityBadge');
const secondChanceBtn = document.getElementById('secondChanceBtn');
const secondChanceBadge = document.getElementById('secondChanceBadge');

const gameOverModal = document.getElementById('gameOverModal');
const gameOverTitle = document.getElementById('gameOverTitle');
const gameOverDesc = document.getElementById('gameOverDesc');
const finalScoreEl = document.getElementById('finalScore');
const finalBestScoreEl = document.getElementById('finalBestScore');
const modalRestartBtn = document.getElementById('modalRestartBtn');
const modalHomeBtn = document.getElementById('modalHomeBtn');
const modalSecondChanceBtn = document.getElementById('modalSecondChanceBtn');
const modalSecondChanceText = document.getElementById('modalSecondChanceText');
const modalSecondChanceAdBadge = document.getElementById('modalSecondChanceAdBadge');
const modalContinueCoinsBtn = document.getElementById('modalContinueCoinsBtn');
const modalContinueCoinsText = document.getElementById('modalContinueCoinsText');
const modalCoinsRewardWrap = document.getElementById('modalCoinsRewardWrap');
const gameOverEarnedCoins = document.getElementById('gameOverEarnedCoins');

// Элементы магазина бустеров
const shopModal = document.getElementById('shopModal');
const closeShopBtn = document.getElementById('closeShopBtn');
const shopModalCoinsAmount = document.getElementById('shopModalCoinsAmount');
const shopStockLaser = document.getElementById('shopStockLaser');
const shopStockGravity = document.getElementById('shopStockGravity');
const shopStockRescue = document.getElementById('shopStockRescue');
const buyLaserBtn = document.getElementById('buyLaserBtn');
const buyGravityBtn = document.getElementById('buyGravityBtn');
const buyRescueBtn = document.getElementById('buyRescueBtn');
const buyTrioBtn = document.getElementById('buyTrioBtn');
const adLaserBtn = document.getElementById('adLaserBtn');
const adGravityBtn = document.getElementById('adGravityBtn');
const adRescueBtn = document.getElementById('adRescueBtn');
const adTrioBtn = document.getElementById('adTrioBtn');
const trioAdProgressText = document.getElementById('trioAdProgressText');

// Элементы Коллекции и Достижений
const collectionModal = document.getElementById('collectionModal');
const closeCollectionBtn = document.getElementById('closeCollectionBtn');
const collectionProgressCounter = document.getElementById('collectionProgressCounter');
const collectionMilestonesBar = document.getElementById('collectionMilestonesBar');
const collectionWorldTabs = document.getElementById('collectionWorldTabs');
const collectionGrid = document.getElementById('collectionGrid');
const collectionUnclaimedBadge = document.getElementById('collectionUnclaimedBadge');

const achievementsModal = document.getElementById('achievementsModal');
const closeAchievementsBtn = document.getElementById('closeAchievementsBtn');
const achievementsProgressCounter = document.getElementById('achievementsProgressCounter');
const achievementsList = document.getElementById('achievementsList');
const achievementsUnclaimedBadge = document.getElementById('achievementsUnclaimedBadge');

// Элементы Ежедневного бонуса
const menuDailyBtn = document.getElementById('menuDailyBtn');
const dailyAvailableBadge = document.getElementById('dailyAvailableBadge');
const dailyModal = document.getElementById('dailyModal');
const closeDailyBtn = document.getElementById('closeDailyBtn');
const dailyStreakPill = document.getElementById('dailyStreakPill');
const dailyRewardsGrid = document.getElementById('dailyRewardsGrid');
const claimDailyBtn = document.getElementById('claimDailyBtn');

// Инициализация систем
const renderer = new GameRenderer(gameCanvas);
const game = new GameManager(renderer, sdk);

// Инициализация навигации и дейтинг-свайп колоды уровней
let lastGameOverAwarded = false;
let pendingRunCoins = 0;
let activeCollectionWorldId = 'space';

function finalizePendingRunCoins() {
  if (pendingRunCoins > 0) {
    const earned = pendingRunCoins;
    pendingRunCoins = 0;
    economy.addCoins(earned);
    navigation.showToast(`Начислено +${earned} 🪙 за игру!`);
  }
}

function finishAndResetActiveRun() {
  if (!game.hasDroppedInRun && !game.gameOver) return;
  if (!game.gameOver && !lastGameOverAwarded && game.score > 0 && pendingRunCoins === 0) {
    pendingRunCoins = economy.calculateRunEarnings(game.score, game.stats).total;
  }
  finalizePendingRunCoins();
  lastGameOverAwarded = false;
  game.restart();
  if (gameOverModal) gameOverModal.classList.remove('visible');
}

const navigation = new AppNavigation({
  sound,
  onOpenCollection: () => openCollectionModal(),
  onOpenAchievements: () => openAchievementsModal(),
  onExitToLevels: finishAndResetActiveRun,
  onStartLevel: (level) => {
    lastGameOverAwarded = false;
    pendingRunCoins = 0;
    activeCollectionWorldId = level?.id || 'space';
    game.applyLevelSettings(level);
    updateLevelBoostersUI(level);
    populateEvolutionGuide();
    game.restart();
    renderNextPlanetPreview(game.nextTier);
    if (sound && typeof sound.playMusic === 'function') {
      sound.playMusic(level.theme || level.id);
    }
    renderer.resize();
    requestAnimationFrame(() => renderer.resize());
    [60, 180, 320].forEach((delay) => setTimeout(() => renderer.resize(), delay));
  }
});

const LEVEL_UI_PRESETS = {
  garage: {
    laser: {
      cls: 'booster-wrench', name: 'Гайковёрт',
      title: 'Гайковёрт: демонтирует выбранное колесо', aria: 'Активировать гайковёрт',
      svg: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.9 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" fill="#ffffff" stroke="#ffffff" stroke-width="1.2" stroke-linejoin="round"/>'
    },
    gravity: {
      cls: 'booster-nitro', name: 'Кувалда',
      title: 'Кувалда: тяжелый удар по наковальне подбрасывает и перемешивает колёса', aria: 'Применить удар кувалды',
      svg: '<path d="M15 3l6 6-2 2-1.5-1.5-7.5 7.5-2.5-2.5 7.5-7.5-1.5-1.5 2-2zM4 18l3 3-4 1 1-4z" fill="#ffffff" stroke="#ffffff" stroke-width="0.5"/>'
    },
    rescue: {
      cls: 'booster-jack', name: 'Пит-стоп',
      title: 'Пит-стоп: оперативно убирает верхний завал колёс', aria: 'Применить пит-стоп',
      svg: '<path d="M4 20h16v2.5H4zM12 2.5l-5 5h3.5v9h3v-9H17l-5-5zM6 14.5h12v2H6z" fill="#ffffff"/>'
    },
    modalSecondChanceText: 'Пит-стоп (Очистить 35%)',
    guideAria: 'Эволюция колёс и правила игры',
    guideTitle: 'ЭВОЛЮЦИЯ КОЛЁС',
    guideDesc: 'Сбрасывайте автомобильные колёса на платформу. Одинаковые диски объединяются в колесо следующего ранга — от народной Лады до легендарного Бугатти! Слияние двух Бугатти приносит суперкар-бонус (+5000 очков). Не допускайте задержки колёс выше критической черты.',
    gameOverTitle: 'ЗАВАЛ В ГАРАЖЕ',
    gameOverDesc: 'Колёса заполнили бокс выше критической отметки!'
  },
  fruit: {
    laser: {
      cls: 'booster-blender', name: 'Блендер',
      title: 'Блендер: измельчает выбранный фрукт', aria: 'Активировать блендер',
      svg: '<path d="M6 3h12l-1.5 11h-9L6 3z" stroke="#ffffff" stroke-width="1.8" stroke-linejoin="round"/><path d="M8 14l-1 5h10l-1-5M5 21h14" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round"/><path d="M12 7v4M10 9h4" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round"/>'
    },
    gravity: {
      cls: 'booster-storm', name: 'Смерч',
      title: 'Смерч: тропический торнадо закручивает и перетасовывает фрукты', aria: 'Применить тропический смерч',
      svg: '<path d="M9.5 8.5c1-1.5 2.5-2 4.5-1.5 2.5.6 3.5 2.5 3 4.5s-2.5 3-4.5 3.5c-2.5.6-4.5-1-4-3.5" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round"/><path d="M4 14.5c2.5-1 5-1 7.5.5M3 10c3-1.5 6-1 8.5 1M6 19c2-.5 4-.5 6 .5" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round"/>'
    },
    rescue: {
      cls: 'booster-harvest', name: 'Урожай',
      title: 'Урожай: собирает 35% верхних фруктов', aria: 'Применить сбор урожая',
      svg: '<path d="M12 3c-4.5 0-8 3.5-8 8 0 5 8 10 8 10s8-5 8-10c0-4.5-3.5-8-8-8z" stroke="#ffffff" stroke-width="1.8"/><path d="M12 7v5M12 12l3-2M9 10l3 2" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round"/>'
    },
    modalSecondChanceText: 'Урожай (Собрать 35%)',
    guideAria: 'Эволюция фруктов и правила игры',
    guideTitle: 'ЭВОЛЮЦИЯ ФРУКТОВ',
    guideDesc: 'Сбрасывайте сочные фрукты на залитый солнцем пляж! Одинаковые плоды сливаются в более крупные — от лесной черники до гигантского сладкого арбуза. Слияние двух арбузов вызывает феерический фруктовый взрыв (+5000 очков). Не допускайте переполнения корзины выше черты!',
    gameOverTitle: 'КОРЗИНА ПЕРЕПОЛНЕНА',
    gameOverDesc: 'Сочные фрукты переполнили корзину выше предельной черты!'
  },
  underwater: {
    laser: {
      cls: 'booster-trident', name: 'Трезубец',
      title: 'Трезубец: разбивает выбранный предмет', aria: 'Активировать трезубец',
      svg: '<path d="M12 2v20M6 4v5c0 3.3 2.7 6 6 6s6-2.7 6-6V4" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M6 4l-2 2M18 4l2 2" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round"/>'
    },
    gravity: {
      cls: 'booster-vortex', name: 'Водоворот',
      title: 'Водоворот: океаническая воронка закручивает и перемешивает сокровища со дна', aria: 'Применить глубинный водоворот',
      svg: '<path d="M12 3a9 9 0 0 1 9 9c0 3.5-2 6.5-5 8M12 7a5 5 0 0 1 5 5c0 2-1 3.8-3 4.6M12 10a2 2 0 1 1 0 4" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/>'
    },
    rescue: {
      cls: 'booster-tide', name: 'Прилив',
      title: 'Прилив: вымывает 35% верхнего слоя', aria: 'Применить прилив',
      svg: '<path d="M2 13c3-3 6-3 9 0s6 3 9 0M2 17c3-3 6-3 9 0s6 3 9 0M2 9c3-3 6-3 9 0s6 3 9 0" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/>'
    },
    modalSecondChanceText: 'Прилив (Откачать 35%)',
    guideAria: 'Эволюция глубин и правила игры',
    guideTitle: 'ЭВОЛЮЦИЯ ГЛУБИН',
    guideDesc: 'Погрузитесь в глубины океана! Соединяйте гладкую гальку, сияющие жемчужины, ребристые спиральные ракушки и морских ежей. Физика тел учитывает естественную форму раковин — они наклоняются, соскальзывают и уплотняются. Откройте сияющее Сокровище Жемчужин (+5000 очков)!',
    gameOverTitle: 'ГЛУБИННЫЙ ЗАТОР',
    gameOverDesc: 'Морские раковины и сокровища заполнили риф выше критической черты!'
  },
  lab: {
    laser: {
      cls: 'booster-acid', name: 'Кислота',
      title: 'Кислота: растворяет выбранный элемент', aria: 'Активировать кислоту',
      svg: '<path d="M9 3h6M10 3v5l-5 9.5A2 2 0 0 0 6.8 20h10.4a2 2 0 0 0 1.8-2.5L14 8V3" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="10" cy="15" r="1.5" fill="#ffffff"/><circle cx="13" cy="13" r="1" fill="#ffffff"/>'
    },
    gravity: {
      cls: 'booster-reactor', name: 'Резонанс',
      title: 'Резонанс: квантовая антигравитация и импульс Тесла перемешивают сферы', aria: 'Применить квантовый резонанс',
      svg: '<path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" fill="#ffffff"/>'
    },
    rescue: {
      cls: 'booster-quantum', name: 'Квант',
      title: 'Квант: нейтрализует 35% верхних элементов', aria: 'Применить квантовую нейтрализацию',
      svg: '<path d="M12 2v4M12 18v4M2 12h4M18 12h4" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="12" r="5" stroke="#ffffff" stroke-width="1.8"/><circle cx="12" cy="12" r="2" fill="#ffffff"/>'
    },
    modalSecondChanceText: 'Квант (Откачать 35%)',
    guideAria: 'Эволюция элементов и правила игры',
    guideTitle: 'ЭВОЛЮЦИЯ ЭЛЕМЕНТОВ',
    guideDesc: 'Добро пожаловать в алхимическую лабораторию! Синтезируйте инертные газы, водные эссенции, магматические сгустки и квантовые вихри в прозрачной колбе. Финальная цель эксперимента — синтез легендарного Философского Камня (+5000 очков). Контролируйте уровень давления в реакторе!',
    gameOverTitle: 'ИЗБЫТОЧНОЕ ДАВЛЕНИЕ',
    gameOverDesc: 'Химические реагенты превысили безопасный уровень колбы!'
  },
  space: {
    laser: {
      cls: 'booster-laser', name: 'Лазер',
      title: 'Лазер: уничтожает выбранную планету', aria: 'Активировать лазер',
      svg: '<path d="M14 2L4.5 13.5H11L8.5 22L19.5 10.5H13L14 2Z" fill="#ffffff" stroke="#ffffff" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/>'
    },
    gravity: {
      cls: 'booster-gravity', name: 'Чёрная дыра',
      title: 'Чёрная дыра: сингулярность закручивает и взрывом перемешивает планеты', aria: 'Активировать чёрную дыру',
      svg: '<circle cx="12" cy="12" r="3.5" fill="#ffffff"/><path d="M12 4C16.42 4 20 7.58 20 12C20 14.1 19.2 16 17.9 17.4" stroke="#ffffff" stroke-width="2.8" stroke-linecap="round"/><path d="M12 20C7.58 20 4 16.42 4 12C4 9.9 4.8 8 6.1 6.6" stroke="#ffffff" stroke-width="2.8" stroke-linecap="round"/>'
    },
    rescue: {
      cls: 'booster-rescue', name: 'Спас-импульс',
      title: 'Спас-импульс: удаляет 35% верхних планет', aria: 'Применить спас-импульс',
      svg: '<path d="M12 2.5L14.7 8.2L21 9.1L16.4 13.6L17.5 19.8L12 16.8L6.5 19.8L7.6 13.6L3 9.1L9.3 8.2L12 2.5Z" fill="#ffffff" stroke="#ffffff" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/>'
    },
    modalSecondChanceText: 'Спас-импульс (Удалить 35%)',
    guideAria: 'Эволюция планет и правила игры',
    guideTitle: 'ЭВОЛЮЦИЯ СИНТЕЗА',
    guideDesc: 'Сбрасывайте планеты в контейнер. Одинаковые тела при соударении объединяются в планету следующего ранга. Откройте легендарную Сверхновую! При слиянии двух Сверхновых происходит Аннигиляция (+5000 очков). Не допускайте задержки планет выше красной черты.',
    gameOverTitle: 'СВЕРХКРИТИЧЕСКАЯ МАССА',
    gameOverDesc: 'Планеты переполнили космический контейнер выше красной линии!'
  }
};

function applyBoosterBtnPreset(btn, meta) {
  if (!btn || !meta) return;
  btn.className = `booster-btn ${meta.cls}`;
  btn.title = meta.title;
  btn.setAttribute('aria-label', meta.aria);
  const nameEl = btn.querySelector('.booster-name');
  const iconWrap = btn.querySelector('.booster-icon-wrap');
  if (nameEl) nameEl.textContent = meta.name;
  if (iconWrap) iconWrap.innerHTML = `<svg class="booster-svg" viewBox="0 0 24 24" fill="none">${meta.svg}</svg>`;
}

function updateLevelBoostersUI(level) {
  const cfg = LEVEL_UI_PRESETS[level?.id] || LEVEL_UI_PRESETS.space;
  applyBoosterBtnPreset(laserBtn, cfg.laser);
  applyBoosterBtnPreset(gravityBtn, cfg.gravity);
  applyBoosterBtnPreset(secondChanceBtn, cfg.rescue);

  if (modalSecondChanceText) modalSecondChanceText.textContent = cfg.modalSecondChanceText;
  if (guideBtn) {
    guideBtn.title = cfg.guideAria;
    guideBtn.setAttribute('aria-label', cfg.guideAria);
  }
  const guideTitleEl = document.getElementById('guideTitle');
  const guideDescEl = guideModal?.querySelector('p');
  if (guideTitleEl) guideTitleEl.textContent = cfg.guideTitle;
  if (guideDescEl) guideDescEl.textContent = cfg.guideDesc;
  if (gameOverTitle) gameOverTitle.textContent = cfg.gameOverTitle;
  if (gameOverDesc) gameOverDesc.textContent = cfg.gameOverDesc;
}

// Синхронизация интерфейса модального окна настроек
function syncSettingsUI() {
  if (settingsSfxToggle) {
    const isOff = sound.sfxMuted;
    settingsSfxToggle.textContent = isOff ? 'ВЫКЛ' : 'ВКЛ';
    settingsSfxToggle.classList.toggle('off', isOff);
  }

  if (settingsMusicToggle) {
    const isOff = sound.musicMuted;
    settingsMusicToggle.textContent = isOff ? 'ВЫКЛ' : 'ВКЛ';
    settingsMusicToggle.classList.toggle('off', isOff);
  }

  if (settingsMusicVolume && settingsMusicVolLabel) {
    const percent = Math.round((sound.musicVolumeRatio ?? 0.5) * 100);
    settingsMusicVolume.value = percent;
    settingsMusicVolLabel.textContent = `${percent}%`;
  }

  if (settingsHapticsToggle) {
    const isOff = !haptics.enabled;
    settingsHapticsToggle.textContent = isOff ? 'ВЫКЛ' : 'ВКЛ';
    settingsHapticsToggle.classList.toggle('off', isOff);
  }
}

function openSettingsModal() {
  if (sound) sound.play('click');
  syncSettingsUI();
  if (settingsModal) settingsModal.classList.add('visible');
}

// Привязка кнопок шестеренок на всех экранах (Главное меню, Выбор уровней, Игровой экран)
[menuSettingsTopBtn, levelsSettingsBtn, gameSettingsBtn, menuSettingsBtn].forEach(btn => {
  if (btn) btn.addEventListener('click', openSettingsModal);
});

// Переключатель звуковых эффектов
if (settingsSfxToggle) {
  settingsSfxToggle.addEventListener('click', () => {
    sound.toggleSfxMute();
    if (!sound.sfxMuted) {
      sound.play('click');
    }
    syncSettingsUI();
  });
}

// Переключатель фоновой музыки
if (settingsMusicToggle) {
  settingsMusicToggle.addEventListener('click', () => {
    if (sound) sound.play('click');
    sound.toggleMusicMute();
    syncSettingsUI();
  });
}

// Переключатель виброотклика (Haptics)
if (settingsHapticsToggle) {
  settingsHapticsToggle.addEventListener('click', () => {
    if (sound) sound.play('click');
    const isEnabled = haptics.toggle();
    if (isEnabled) haptics.booster(false);
    syncSettingsUI();
  });
}

// Ползунок громкости музыки
if (settingsMusicVolume) {
  settingsMusicVolume.addEventListener('input', (e) => {
    const val = parseInt(e.target.value, 10);
    const ratio = Math.max(0, Math.min(1, val / 100));
    sound.setMusicVolume(ratio);
    if (settingsMusicVolLabel) {
      settingsMusicVolLabel.textContent = `${val}%`;
    }
  });
}

if (settingsPrivacyBtn && privacyModal) {
  settingsPrivacyBtn.addEventListener('click', () => {
    if (sound) sound.play('click');
    privacyModal.classList.add('visible');
  });
}

if (closePrivacyBtn && privacyModal) {
  closePrivacyBtn.addEventListener('click', () => {
    if (sound) sound.play('click');
    privacyModal.classList.remove('visible');
  });
}

[settingsModal, privacyModal, guideModal, shopModal, collectionModal, achievementsModal, dailyModal].forEach((modal) => {
  if (!modal) return;
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.classList.remove('visible');
  });
});

// Глобальная разблокировка Web Audio API и музыки по первому легкому взаимодействию
const unlockAudio = () => {
  sound.ensureContext();
};
['pointerdown', 'pointermove', 'touchstart', 'touchend', 'mousedown', 'keydown', 'click', 'focus', 'wheel'].forEach(evt => {
  window.addEventListener(evt, unlockAudio, { once: true, passive: true });
});

// Закрытие информационных модальных окон по Escape
function closeTopModalIfOpen() {
  const modals = [privacyModal, dailyModal, collectionModal, achievementsModal, guideModal, settingsModal, shopModal];
  for (const modal of modals) {
    if (modal?.classList.contains('visible')) {
      modal.classList.remove('visible');
      return true;
    }
  }
  return false;
}

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeTopModalIfOpen();
  }
});

// Поддержка нативного жизненного цикла Android (кнопка «Назад» и пауза звука)
function setupNativeAndroidLifecycle() {
  const capApp = typeof window !== 'undefined' ? window.Capacitor?.Plugins?.App : null;
  if (!capApp || typeof capApp.addListener !== 'function') return;

  capApp.addListener('appStateChange', ({ isActive }) => {
    if (isActive) {
      sdk.triggerResume();
    } else {
      sdk.triggerPause();
    }
  });

  capApp.addListener('backButton', () => {
    if (closeTopModalIfOpen()) return;
    if (navigation.currentScreen === 'game') {
      finishAndResetActiveRun();
      if (sound) {
        sound.play('click');
        sound.stopAllMusic();
        sound.playMusic('menu');
      }
      navigation.setScreen('levels');
    } else if (navigation.currentScreen === 'levels') {
      if (sound) sound.play('click');
      navigation.setScreen('menu');
    } else if (typeof capApp.minimizeApp === 'function') {
      capApp.minimizeApp();
    } else if (typeof capApp.exitApp === 'function') {
      capApp.exitApp();
    }
  });
}

// Модальное окно настроек
if (closeSettingsBtn && settingsModal) {
  closeSettingsBtn.addEventListener('click', () => {
    settingsModal.classList.remove('visible');
  });
}

if (settingsResetRecordBtn) {
  let confirmResetTimeout = null;

  settingsResetRecordBtn.addEventListener('click', () => {
    if (settingsResetRecordBtn.dataset.confirming === 'true') {
      clearTimeout(confirmResetTimeout);
      delete settingsResetRecordBtn.dataset.confirming;
      settingsResetRecordBtn.textContent = 'Сброс';
      settingsResetRecordBtn.style.background = '';
      settingsResetRecordBtn.style.borderColor = '';

      sdk.resetAllBestScores();
      game.bestScore = 0;
      game.levelBestScore = 0;
      updateUI();
      navigation.updateRecordDisplay();
      navigation.refreshDeckRecords();
      navigation.showToast('Рекорды всех миров сброшены!');
    } else {
      settingsResetRecordBtn.dataset.confirming = 'true';
      settingsResetRecordBtn.textContent = 'Точно?';
      settingsResetRecordBtn.style.background = 'linear-gradient(180deg, #ef4444 0%, #dc2626 100%)';
      settingsResetRecordBtn.style.borderColor = '#fca5a5';

      confirmResetTimeout = setTimeout(() => {
        delete settingsResetRecordBtn.dataset.confirming;
        settingsResetRecordBtn.textContent = 'Сброс';
        settingsResetRecordBtn.style.background = '';
        settingsResetRecordBtn.style.borderColor = '';
      }, 3000);
    }
  });
}

// Превью следующей планеты / колеса
function renderNextPlanetPreview(tierIndex) {
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  const tiers = game.getTiers();
  const tier = tiers[tierIndex];
  if (!tier) return;

  const cx = nextCanvas.width / 2;
  const cy = nextCanvas.height / 2;
  const sprite = renderer.sprites ? renderer.sprites[tierIndex] : null;

  if (sprite && sprite.complete && sprite.naturalWidth > 0) {
    const size = Math.min(nextCanvas.width * 0.82, nextCanvas.height * 0.82);
    const drawH = size;
    const drawW = (sprite.naturalWidth / sprite.naturalHeight) * drawH;
    nextCtx.save();
    nextCtx.drawImage(sprite, cx - drawW / 2, cy - drawH / 2, drawW, drawH);
    nextCtx.restore();
  } else {
    const r = Math.min(tier.radius * 0.45, 18);
    nextCtx.save();
    nextCtx.shadowColor = tier.glowColor;
    nextCtx.shadowBlur = 6;
    nextCtx.fillStyle = tier.baseColor;
    nextCtx.beginPath();
    nextCtx.arc(cx, cy, r, 0, Math.PI * 2);
    nextCtx.fill();

    nextCtx.fillStyle = 'rgba(255, 255, 255, 0.3)';
    nextCtx.beginPath();
    nextCtx.arc(cx - r * 0.3, cy - r * 0.3, r * 0.3, 0, Math.PI * 2);
    nextCtx.fill();
    nextCtx.restore();
  }
}

// Заполнение модалки эволюции планет / колес
function populateEvolutionGuide() {
  if (!evolutionList) return;
  evolutionList.innerHTML = '';
  const tiers = game.getTiers();
  tiers.forEach((t, index) => {
    const item = document.createElement('div');
    item.className = 'evolution-item';

    const sprite = renderer.sprites ? renderer.sprites[index] : null;
    let iconEl;
    if (sprite && sprite.src) {
      const img = document.createElement('img');
      img.src = sprite.src;
      img.className = 'evolution-preview';
      img.style.objectFit = 'contain';
      img.style.width = '38px';
      img.style.height = '38px';
      img.style.filter = 'drop-shadow(0 2px 4px rgba(0,0,0,0.5))';
      iconEl = img;
    } else {
      const canvas = document.createElement('canvas');
      canvas.width = 40;
      canvas.height = 40;
      canvas.className = 'evolution-preview';
      const c = canvas.getContext('2d');
      c.fillStyle = t.baseColor;
      c.shadowColor = t.glowColor;
      c.shadowBlur = 4;
      c.beginPath();
      c.arc(20, 20, 14, 0, Math.PI * 2);
      c.fill();
      iconEl = canvas;
    }

    const info = document.createElement('div');
    info.className = 'evolution-info';
    info.innerHTML = `
      <div class="evolution-name">${index}. ${t.name}</div>
      <div class="evolution-score">+${t.score} очков</div>
    `;

    item.appendChild(iconEl);
    item.appendChild(info);
    evolutionList.appendChild(item);
  });
}

// Обновление UI состояния игры
function updateUI() {
  const state = game.getState();

  if (currentScoreEl) currentScoreEl.textContent = state.score;
  if (bestScoreEl) bestScoreEl.textContent = state.levelBestScore ?? state.bestScore;
  renderNextPlanetPreview(state.nextTier);

  // Бустеры («Неон-Аврора»)
  if (laserBadge) {
    laserBadge.textContent = state.boosters.laser > 0 ? state.boosters.laser : 'AD';
    laserBadge.className = state.boosters.laser > 0 ? 'booster-badge' : 'booster-badge ad';
  }
  if (laserBtn) {
    laserBtn.classList.toggle('active', state.laserMode);
  }

  if (gravityBadge) {
    gravityBadge.textContent = state.boosters.gravity > 0 ? state.boosters.gravity : 'AD';
    gravityBadge.className = state.boosters.gravity > 0 ? 'booster-badge' : 'booster-badge ad';
  }

  if (secondChanceBadge) {
    secondChanceBadge.textContent = state.boosters.secondChance > 0 ? state.boosters.secondChance : 'AD';
    secondChanceBadge.className = state.boosters.secondChance > 0 ? 'booster-badge' : 'booster-badge ad';
  }

  // Game over
  if (state.gameOver) {
    if (finalScoreEl) finalScoreEl.textContent = state.score;
    if (finalBestScoreEl) finalBestScoreEl.textContent = state.levelBestScore ?? state.bestScore;

    if (!lastGameOverAwarded) {
      lastGameOverAwarded = true;
      const runStats = state.stats || {};
      const earnings = economy.calculateRunEarnings(state.score, runStats);
      pendingRunCoins = earnings.total;

      if (gameOverEarnedCoins) gameOverEarnedCoins.textContent = pendingRunCoins;
    }

    const adUsed = Number(state.adContinueCount || 0);
    const maxAd = Number(state.maxAdContinues || 3);
    const adRemaining = Math.max(0, maxAd - adUsed);
    const adContinueUsed = adRemaining <= 0;
    if (modalSecondChanceText) {
      modalSecondChanceText.textContent = adContinueUsed ? 'Использовано' : 'Продолжить';
    }
    if (modalSecondChanceAdBadge) {
      modalSecondChanceAdBadge.textContent = adContinueUsed ? '' : `🎬×${adRemaining}`;
      modalSecondChanceAdBadge.style.display = adContinueUsed ? 'none' : 'inline';
    }
    if (modalSecondChanceBtn) {
      modalSecondChanceBtn.disabled = adContinueUsed;
      modalSecondChanceBtn.classList.toggle('used', adContinueUsed);
      modalSecondChanceBtn.setAttribute('title', adContinueUsed
        ? 'Лимит продолжений за ролик в этой партии исчерпан'
        : `Продолжить за просмотр ролика (осталось ${adRemaining} из ${maxAd}): удалить 35% верхних элементов`
      );
      modalSecondChanceBtn.setAttribute('aria-label', adContinueUsed
        ? 'Лимит продолжений за ролик в этой партии исчерпан'
        : `Продолжить за просмотр ролика (осталось ${adRemaining}): удалить 35% верхних элементов`
      );
    }

    const nextCoinPrice = economy.getCoinContinuePrice(state.coinContinueCount || 0);
    if (modalContinueCoinsBtn && modalContinueCoinsText) {
      if (nextCoinPrice === null) {
        modalContinueCoinsBtn.disabled = true;
        modalContinueCoinsBtn.classList.add('used');
        modalContinueCoinsText.textContent = 'Лимит';
        modalContinueCoinsBtn.setAttribute('title', 'Достигнут лимит покупок продолжения за монеты в этой партии');
      } else {
        const canAfford = economy.hasCoins(nextCoinPrice);
        modalContinueCoinsBtn.classList.remove('used');
        modalContinueCoinsBtn.disabled = !canAfford;
        modalContinueCoinsText.textContent = `За ${nextCoinPrice} 🪙`;
        modalContinueCoinsBtn.setAttribute('title', canAfford
          ? `Продолжить за ${nextCoinPrice} монет (удалить 35% верхних элементов)`
          : `Недостаточно монет (нужно ${nextCoinPrice} 🪙)`
        );
      }
    }

    if (gameOverModal) gameOverModal.classList.add('visible');
    navigation.updateRecordDisplay();
  } else {
    lastGameOverAwarded = false;
    pendingRunCoins = 0;
    if (gameOverModal) gameOverModal.classList.remove('visible');
  }
}

game.onStateChange = updateUI;

// Преобразование экранных координат в координаты игрового поля
function getGameCoords(e) {
  const rect = gameCanvas.getBoundingClientRect();
  let clientX = e.clientX;
  let clientY = e.clientY;

  if (clientX === undefined || clientY === undefined) {
    const touch = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]);
    clientX = touch ? touch.clientX : rect.left + rect.width / 2;
    clientY = touch ? touch.clientY : rect.top + rect.height / 2;
  }

  const canvasX = clientX - rect.left;
  const canvasY = clientY - rect.top;

  const gameX = (canvasX - renderer.offsetX) / renderer.scale;
  const gameY = (canvasY - renderer.offsetY) / renderer.scale;

  return { gameX, gameY };
}

// Обработчики прицеливания и сброса (поддержка PointerEvents и TouchEvents для любых телефонов)
const onAimStart = (e) => {
  if (!screenGameEl?.classList.contains('active')) return;
  if (e.pointerId !== undefined) {
    try {
      canvasContainer.setPointerCapture(e.pointerId);
    } catch (err) {}
  } else if (e.cancelable) {
    e.preventDefault();
  }

  const { gameX, gameY } = getGameCoords(e);
  if (game.laserMode) {
    game.handleCanvasClick(gameX, gameY);
  } else {
    game.startAim(gameX);
  }
};

const onAimMove = (e) => {
  if (!game.aiming) return;
  if (e.pointerId === undefined && e.cancelable) {
    e.preventDefault();
  }
  const { gameX } = getGameCoords(e);
  game.updateAim(gameX);
};

const onAimEnd = (e) => {
  if (e.pointerId !== undefined) {
    try {
      if (canvasContainer?.hasPointerCapture(e.pointerId)) {
        canvasContainer.releasePointerCapture(e.pointerId);
      }
    } catch (err) {}
  }
  game.endAim();
};

if (canvasContainer) {
  if (typeof window !== 'undefined' && window.PointerEvent) {
    canvasContainer.addEventListener('pointerdown', onAimStart);
    window.addEventListener('pointermove', onAimMove);
    window.addEventListener('pointerup', onAimEnd);
    window.addEventListener('pointercancel', onAimEnd);
  } else {
    canvasContainer.addEventListener('touchstart', onAimStart, { passive: false });
    window.addEventListener('touchmove', onAimMove, { passive: false });
    window.addEventListener('touchend', onAimEnd);
    window.addEventListener('touchcancel', onAimEnd);
  }
}

// Кнопки бустеров
if (laserBtn) {
  laserBtn.addEventListener('click', () => {
    game.activateLaser();
  });
}

if (gravityBtn) {
  gravityBtn.addEventListener('click', () => {
    game.useGravityShock();
  });
}

if (secondChanceBtn) {
  secondChanceBtn.addEventListener('click', () => {
    game.useSecondChance();
  });
}

// Кнопки модалок
if (modalRestartBtn) {
  modalRestartBtn.addEventListener('click', () => {
    finalizePendingRunCoins();
    lastGameOverAwarded = false;
    game.restart();
  });
}

if (modalHomeBtn) {
  modalHomeBtn.addEventListener('click', () => {
    finalizePendingRunCoins();
    lastGameOverAwarded = false;
    game.restart();
    if (gameOverModal) gameOverModal.classList.remove('visible');
    if (sound) {
      sound.play('click');
      sound.stopAllMusic();
      sound.playMusic('menu');
    }
    navigation.setScreen('levels');
  });
}

if (modalSecondChanceBtn) {
  modalSecondChanceBtn.addEventListener('click', () => {
    if (game.adContinueUsed) return;
    sdk.showRewardedAd(() => {
      game.continueFromAd();
    });
  });
}

if (modalContinueCoinsBtn) {
  modalContinueCoinsBtn.addEventListener('click', () => {
    const res = game.continueFromCoins();
    if (res.success) {
      if (sound) sound.play('buy');
      navigation.showToast(`Продолжение куплено за ${res.price} 🪙!`);
    } else if (res.reason === 'no_coins') {
      navigation.showToast(`Недостаточно монет! Нужно ${res.price} 🪙`);
    }
  });
}

// Магазин бустеров
function updateShopUI() {
  if (shopModalCoinsAmount) {
    shopModalCoinsAmount.textContent = economy.getCoins().toLocaleString('ru-RU');
  }

  const laserCount = economy.getBoosterCount('laser');
  const gravityCount = economy.getBoosterCount('gravity');
  const rescueCount = economy.getBoosterCount('rescue');

  if (shopStockLaser) shopStockLaser.textContent = `В запасе: ${laserCount} / 5`;
  if (shopStockGravity) shopStockGravity.textContent = `В запасе: ${gravityCount} / 5`;
  if (shopStockRescue) shopStockRescue.textContent = `В запасе: ${rescueCount} / 5`;

  const laserMax = economy.isBoosterMax('laser');
  const gravityMax = economy.isBoosterMax('gravity');
  const rescueMax = economy.isBoosterMax('rescue');
  const allMax = laserMax && gravityMax && rescueMax;

  if (buyLaserBtn) {
    buyLaserBtn.disabled = laserMax;
    buyLaserBtn.classList.toggle('btn-max', laserMax);
  }
  if (adLaserBtn) {
    adLaserBtn.disabled = laserMax;
    adLaserBtn.classList.toggle('btn-max', laserMax);
  }
  if (buyGravityBtn) {
    buyGravityBtn.disabled = gravityMax;
    buyGravityBtn.classList.toggle('btn-max', gravityMax);
  }
  if (adGravityBtn) {
    adGravityBtn.disabled = gravityMax;
    adGravityBtn.classList.toggle('btn-max', gravityMax);
  }
  if (buyRescueBtn) {
    buyRescueBtn.disabled = rescueMax;
    buyRescueBtn.classList.toggle('btn-max', rescueMax);
  }
  if (adRescueBtn) {
    adRescueBtn.disabled = rescueMax;
    adRescueBtn.classList.toggle('btn-max', rescueMax);
  }
  if (buyTrioBtn) {
    buyTrioBtn.disabled = allMax;
    buyTrioBtn.classList.toggle('btn-max', allMax);
  }
  const trioAd = economy.getTrioAdProgress();
  if (trioAdProgressText) {
    trioAdProgressText.textContent = `${trioAd.watched}/${trioAd.required}`;
  }
  if (adTrioBtn) {
    adTrioBtn.disabled = allMax;
    adTrioBtn.classList.toggle('btn-max', allMax);
  }
}

economy.subscribe(updateShopUI);

if (buyLaserBtn) {
  buyLaserBtn.addEventListener('click', () => {
    const res = economy.buyBooster('laser');
    if (res.success) {
      sound.play('buy');
      navigation.showToast('Куплен бустер «Лазер / Демонтаж»!');
    } else if (res.reason === 'max') {
      sound.play('error');
      navigation.showToast('Достигнут максимум бустеров (5/5)!');
    } else {
      sound.play('error');
      navigation.showToast(`Недостаточно монет! Нужно еще ${res.needed} 🪙`);
    }
  });
}

if (buyGravityBtn) {
  buyGravityBtn.addEventListener('click', () => {
    const res = economy.buyBooster('gravity');
    if (res.success) {
      sound.play('buy');
      navigation.showToast('Куплен бустер «Вихрь / Перемешивание»!');
    } else if (res.reason === 'max') {
      sound.play('error');
      navigation.showToast('Достигнут максимум бустеров (5/5)!');
    } else {
      sound.play('error');
      navigation.showToast(`Недостаточно монет! Нужно еще ${res.needed} 🪙`);
    }
  });
}

if (buyRescueBtn) {
  buyRescueBtn.addEventListener('click', () => {
    const res = economy.buyBooster('rescue');
    if (res.success) {
      sound.play('buy');
      navigation.showToast('Куплен бустер «Спас-импульс / Очистка»!');
    } else if (res.reason === 'max') {
      sound.play('error');
      navigation.showToast('Достигнут максимум бустеров (5/5)!');
    } else {
      sound.play('error');
      navigation.showToast(`Недостаточно монет! Нужно еще ${res.needed} 🪙`);
    }
  });
}

if (buyTrioBtn) {
  buyTrioBtn.addEventListener('click', () => {
    const res = economy.buyTrioPack();
    if (res.success) {
      sound.play('buy');
      haptics.reward();
      navigation.showToast('Куплен набор «Трио» (+1 к каждому бустеру)!');
    } else if (res.reason === 'all_max') {
      sound.play('error');
      navigation.showToast('Инвентарь уже полон (5/5 по всем бустерам)!');
    } else if (res.reason === 'almost_full') {
      sound.play('error');
      navigation.showToast('Свободен только 1 слот — выгоднее купить бустер поштучно за 250 🪙');
    } else {
      sound.play('error');
      navigation.showToast(`Недостаточно монет! Нужно еще ${res.needed} 🪙`);
    }
  });
}

function bindShopAdButton(btn, boosterKey, displayName) {
  if (!btn) return;
  btn.addEventListener('click', () => {
    if (economy.isBoosterMax(boosterKey)) {
      sound.play('error');
      navigation.showToast('Достигнут максимум бустеров (5/5)!');
      return;
    }
    sdk.showRewardedAd(() => {
      if (economy.addFreeBoosterFromAd(boosterKey)) {
        sound.play('buy');
        haptics.reward();
        navigation.showToast(`Получен бустер «${displayName}» за рекламу!`);
        updateUI();
      }
    });
  });
}

bindShopAdButton(adLaserBtn, 'laser', 'Лазер / Демонтаж');
bindShopAdButton(adGravityBtn, 'gravity', 'Вихрь / Перемешивание');
bindShopAdButton(adRescueBtn, 'rescue', 'Спас-импульс / Очистка');

if (adTrioBtn) {
  adTrioBtn.addEventListener('click', () => {
    const allMax = economy.isBoosterMax('laser') && economy.isBoosterMax('gravity') && economy.isBoosterMax('rescue');
    if (allMax) {
      sound.play('error');
      navigation.showToast('Инвентарь уже полон (5/5 по всем бустерам)!');
      return;
    }
    sdk.showRewardedAd(() => {
      const res = economy.recordTrioAdWatch();
      if (res.granted) {
        sound.play('buy');
        navigation.showToast('Набор «Трио» получен за 2 рекламы (+1 к каждому бустеру)!');
      } else if (res.success) {
        sound.play('click');
        navigation.showToast(`Просмотрено реклам для «Трио»: ${res.watched} из ${res.required}`);
      }
      updateUI();
    });
  });
}

if (closeShopBtn && shopModal) {
  closeShopBtn.addEventListener('click', () => {
    shopModal.classList.remove('visible');
  });
}

if (guideBtn && guideModal) {
  guideBtn.addEventListener('click', () => {
    guideModal.classList.add('visible');
  });
}

if (closeGuideBtn && guideModal) {
  closeGuideBtn.addEventListener('click', () => {
    guideModal.classList.remove('visible');
  });
}

// Коллекция и достижения
const WORLD_SPRITES_MAP = {
  space: () => renderer.planetSprites,
  fruit: () => renderer.fruitSprites,
  garage: () => renderer.wheelSprites,
  underwater: () => renderer.underwaterSprites,
  lab: () => renderer.labSprites
};

function updateMetaBadges() {
  if (collectionUnclaimedBadge) {
    const unclaimedMilestones = economy.getUnclaimedMilestonesCount();
    collectionUnclaimedBadge.textContent = String(unclaimedMilestones);
    collectionUnclaimedBadge.classList.toggle('hidden', unclaimedMilestones <= 0);
    collectionUnclaimedBadge.style.display = unclaimedMilestones > 0 ? 'inline-flex' : 'none';
  }
  if (achievementsUnclaimedBadge) {
    const unclaimedAchievements = economy.getUnclaimedAchievementsCount();
    achievementsUnclaimedBadge.textContent = String(unclaimedAchievements);
    achievementsUnclaimedBadge.classList.toggle('hidden', unclaimedAchievements <= 0);
    achievementsUnclaimedBadge.style.display = unclaimedAchievements > 0 ? 'inline-flex' : 'none';
  }
  const canDaily = economy.canClaimDaily();
  if (dailyAvailableBadge) {
    dailyAvailableBadge.style.display = canDaily ? 'inline-flex' : 'none';
  }
  if (menuDailyBtn) {
    menuDailyBtn.classList.toggle('has-reward', canDaily);
  }
}

economy.subscribe(() => {
  updateMetaBadges();
});

function renderCollectionModal() {
  if (!collectionModal) return;

  const discoveredTotal = economy.getDiscoveredCount();
  const possibleTotal = economy.getTotalPossibleDiscoveries();
  if (collectionProgressCounter) {
    collectionProgressCounter.textContent = `${discoveredTotal} / ${possibleTotal}`;
  }

  // Вехи наград
  if (collectionMilestonesBar) {
    collectionMilestonesBar.innerHTML = '';
    const milestones = economy.getCollectionMilestonesStatus();
    milestones.forEach((m) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'milestone-chip';
      if (m.claimed) {
        chip.classList.add('claimed');
      } else if (m.reached) {
        chip.classList.add('ready');
      }

      const statusIcon = m.claimed ? '✅' : (m.reached ? '🎁' : '🔒');
      chip.innerHTML = `
        <div>${statusIcon} ${m.count}</div>
        <div style="font-size:9.5px; opacity:0.9;">${m.rewardText}</div>
      `;
      chip.title = `${m.title}: ${m.rewardText}`;
      chip.disabled = !m.reached || m.claimed;

      if (m.reached && !m.claimed) {
        chip.addEventListener('click', () => {
          const res = economy.claimCollectionMilestone(m.count);
          if (res.success) {
            if (sound && typeof sound.play === 'function') sound.play('buy');
            const compText = res.compensatedCoins > 0
              ? ` (+${res.compensatedCoins} 🪙 за полный запас бустеров)`
              : '';
            navigation.showToast(`Награда за коллекцию (${m.count}): ${m.rewardText}${compText}!`);
            updateUI();
            updateShopUI();
            updateMetaBadges();
            renderCollectionModal();
          }
        });
      }

      collectionMilestonesBar.appendChild(chip);
    });
  }

  // Вкладки миров
  if (collectionWorldTabs) {
    collectionWorldTabs.innerHTML = '';
    LEVELS.forEach((lvl) => {
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.role = 'tab';
      const isActive = lvl.id === activeCollectionWorldId;
      tab.className = `collection-tab${isActive ? ' active' : ''}`;
      tab.setAttribute('aria-selected', isActive ? 'true' : 'false');
      const worldDiscovered = economy.getDiscoveredCount(lvl.id);
      const worldTotal = (lvl.tiers || []).length || 11;
      tab.textContent = `${lvl.title} (${worldDiscovered}/${worldTotal})`;
      tab.addEventListener('click', () => {
        activeCollectionWorldId = lvl.id;
        renderCollectionModal();
      });
      collectionWorldTabs.appendChild(tab);
    });
  }

  // Сетка 11 объектов выбранного мира
  if (collectionGrid) {
    collectionGrid.innerHTML = '';
    const level = LEVELS.find(l => l.id === activeCollectionWorldId) || LEVELS[0];
    const tiers = level.tiers || [];
    const getSprites = WORLD_SPRITES_MAP[level.id];
    const sprites = getSprites ? getSprites() : null;

    tiers.forEach((t, idx) => {
      const discovered = economy.isDiscovered(level.id, idx);
      const card = document.createElement('div');
      card.className = `collection-card ${discovered ? 'discovered' : 'locked'}`;

      const rankBadge = document.createElement('div');
      rankBadge.className = 'collection-rank-badge';
      rankBadge.textContent = `#${idx + 1}`;
      card.appendChild(rankBadge);

      const sprite = sprites ? sprites[idx] : null;
      if (sprite && sprite.src) {
        const img = document.createElement('img');
        img.src = sprite.src;
        img.alt = discovered ? t.name : 'Не открыто';
        img.className = 'collection-sprite';
        card.appendChild(img);
      } else if (discovered) {
        const fallback = document.createElement('div');
        fallback.style.width = '36px';
        fallback.style.height = '36px';
        fallback.style.borderRadius = '50%';
        fallback.style.margin = '3px auto';
        fallback.style.background = t.baseColor || '#38bdf8';
        card.appendChild(fallback);
      } else {
        const lock = document.createElement('div');
        lock.className = 'collection-lock-icon';
        lock.textContent = '❓';
        card.appendChild(lock);
      }

      const nameEl = document.createElement('div');
      nameEl.className = 'collection-name';
      nameEl.textContent = discovered ? t.name : '???';
      card.appendChild(nameEl);

      const scoreEl = document.createElement('div');
      scoreEl.className = 'collection-score';
      scoreEl.textContent = discovered ? `+${t.score}` : 'Не открыто';
      if (!discovered) scoreEl.style.color = 'var(--text-dim)';
      card.appendChild(scoreEl);

      collectionGrid.appendChild(card);
    });
  }
}

function openCollectionModal() {
  if (!collectionModal) return;
  renderCollectionModal();
  collectionModal.classList.add('visible');
}

function renderAchievementsModal() {
  if (!achievementsModal) return;
  const list = economy.getAchievementsList();
  const claimedCount = list.filter(a => a.claimed).length;

  if (achievementsProgressCounter) {
    achievementsProgressCounter.textContent = `${claimedCount} / ${list.length}`;
  }

  if (achievementsList) {
    achievementsList.innerHTML = '';
    // Сортировка: готовые к получению первыми, затем в процессе, затем забранные
    const sorted = [...list].sort((a, b) => {
      const scoreA = (a.unlocked && !a.claimed) ? 0 : (!a.claimed ? 1 : 2);
      const scoreB = (b.unlocked && !b.claimed) ? 0 : (!b.claimed ? 1 : 2);
      return scoreA - scoreB;
    });

    sorted.forEach((ach) => {
      const isReady = ach.unlocked && !ach.claimed;
      const card = document.createElement('div');
      card.className = `achievement-card${isReady ? ' ready' : (ach.claimed ? ' claimed' : '')}`;

      const pct = Math.min(100, Math.round((ach.progress / ach.target) * 100));

      card.innerHTML = `
        <div class="achievement-icon">${ach.icon}</div>
        <div class="achievement-info">
          <div class="achievement-title">${ach.title}</div>
          <div class="achievement-desc">${ach.desc}</div>
          <div class="achievement-progress-wrap">
            <div class="achievement-progress-bar">
              <div class="achievement-progress-fill" style="width:${pct}%"></div>
            </div>
            <div class="achievement-progress-text">${ach.progress}/${ach.target}</div>
          </div>
        </div>
        <div class="achievement-action"></div>
      `;

      const actionWrap = card.querySelector('.achievement-action');
      if (isReady) {
        const claimBtn = document.createElement('button');
        claimBtn.type = 'button';
        claimBtn.className = 'achievement-claim-btn';
        claimBtn.innerHTML = `Забрать +${ach.reward} 🪙`;
        claimBtn.addEventListener('click', () => {
          const res = economy.claimAchievement(ach.id);
          if (res.success) {
            if (sound && typeof sound.play === 'function') sound.play('buy');
            navigation.showToast(`Достижение «${ach.title}»: +${res.reward} 🪙!`);
            updateUI();
            updateShopUI();
            updateMetaBadges();
            renderAchievementsModal();
          }
        });
        actionWrap.appendChild(claimBtn);
      } else {
        const pill = document.createElement('div');
        pill.className = 'achievement-status-pill';
        if (ach.claimed) {
          pill.textContent = '✓ Получено';
          pill.style.color = '#6ee7b7';
        } else if (ach.progress >= ach.target && ach.gamesRemaining > 0) {
          pill.textContent = `Ещё ${ach.gamesRemaining} игр`;
          pill.style.color = '#fbbf24';
        } else {
          pill.textContent = `+${ach.reward} 🪙`;
        }
        actionWrap.appendChild(pill);
      }

      achievementsList.appendChild(card);
    });
  }
}

function openAchievementsModal() {
  if (!achievementsModal) return;
  renderAchievementsModal();
  achievementsModal.classList.add('visible');
}

if (closeCollectionBtn && collectionModal) {
  closeCollectionBtn.addEventListener('click', () => {
    collectionModal.classList.remove('visible');
  });
}

if (closeAchievementsBtn && achievementsModal) {
  closeAchievementsBtn.addEventListener('click', () => {
    achievementsModal.classList.remove('visible');
  });
}

// Ежедневный бонус (7-дневная цепочка наград)
function renderDailyModal() {
  if (!dailyModal) return;
  const status = economy.getDailyStatus();

  if (dailyStreakPill) {
    const displayDay = status.canClaim ? status.nextDayNumber : status.streak;
    dailyStreakPill.textContent = `День ${displayDay} / 7`;
  }

  if (dailyRewardsGrid) {
    dailyRewardsGrid.innerHTML = '';
    status.rewards.forEach((r) => {
      const card = document.createElement('div');
      card.className = 'daily-day-card';
      if (r.day === 7) card.classList.add('day-7');
      if (r.claimed) card.classList.add('claimed');
      else if (r.isCurrent) card.classList.add('ready');

      const statusText = r.claimed ? '✓ Забрано' : (r.isCurrent ? 'Доступно!' : 'Скоро');
      if (r.day === 7) {
        card.innerHTML = `
          <div style="display:flex; align-items:center; gap:10px;">
            <div class="daily-day-icon">${r.icon}</div>
            <div style="text-align:left;">
              <div class="daily-day-label">День 7 • Супер-награда</div>
              <div class="daily-day-reward">${r.title}</div>
            </div>
          </div>
          <div class="daily-day-status">${statusText}</div>
        `;
      } else {
        card.innerHTML = `
          <div class="daily-day-label">День ${r.day}</div>
          <div class="daily-day-icon">${r.icon}</div>
          <div class="daily-day-reward">${r.title}</div>
          <div class="daily-day-status">${statusText}</div>
        `;
      }

      dailyRewardsGrid.appendChild(card);
    });
  }

  if (claimDailyBtn) {
    if (status.canClaim) {
      const current = status.rewards.find(r => r.isCurrent) || status.rewards[0];
      claimDailyBtn.disabled = false;
      claimDailyBtn.innerHTML = `<span>🎁 Забрать: ${current.title}</span>`;
    } else {
      claimDailyBtn.disabled = true;
      claimDailyBtn.innerHTML = '<span>✓ Награда на сегодня получена</span>';
    }
  }
}

function openDailyModal() {
  if (!dailyModal) return;
  renderDailyModal();
  dailyModal.classList.add('visible');
}

if (menuDailyBtn) {
  menuDailyBtn.addEventListener('click', () => {
    if (sound) sound.play('click');
    openDailyModal();
  });
}

if (claimDailyBtn) {
  claimDailyBtn.addEventListener('click', () => {
    const res = economy.claimDailyReward();
    if (res.success) {
      if (sound && typeof sound.play === 'function') sound.play('buy');
      haptics.reward();
      const msg = res.compensatedCoins > 0
        ? `Бонус дня ${res.day}: ${res.reward.title} (+${res.compensatedCoins} 🪙 за полный запас)!`
        : `Ежедневный бонус (День ${res.day}): ${res.reward.title}!`;
      navigation.showToast(msg);
      updateUI();
      updateShopUI();
      updateMetaBadges();
      renderDailyModal();
    }
  });
}

if (closeDailyBtn && dailyModal) {
  closeDailyBtn.addEventListener('click', () => {
    dailyModal.classList.remove('visible');
  });
}

const handleMobileResize = () => {
  if (screenGameEl?.classList.contains('active')) {
    renderer.resize();
  }
};
window.addEventListener('resize', handleMobileResize);
window.addEventListener('orientationchange', () => setTimeout(handleMobileResize, 120));
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', handleMobileResize);
}

// Пауза при скрытии вкладки через SDK
sdk.onPause(() => {
  game.paused = true;
});

sdk.onResume(() => {
  game.paused = false;
});

// Основной игровой цикл
let lastTime = performance.now();
function gameLoop(now) {
  const dt = Math.min(now - lastTime, 40);
  lastTime = now;

  if (screenGameEl?.classList.contains('active')) {
    game.update(dt);
    renderer.render(game.getState());
  }

  requestAnimationFrame(gameLoop);
}

// Первоначальный запуск
function start() {
  // Удаляем предупреждение для статичных мобильных просмотрщиков (QuickLook / HTML Viewer)
  const fallbackBanner = document.getElementById('startupFallbackBanner');
  if (fallbackBanner) fallbackBanner.remove();

  // Применяем настройки уровня Космос по умолчанию
  const spaceLevel = LEVELS.find(l => l.id === 'space') || LEVELS[0];
  game.applyLevelSettings(spaceLevel);
  updateLevelBoostersUI(spaceLevel);

  populateEvolutionGuide();
  syncSettingsUI();
  updateUI();
  updateShopUI();
  updateMetaBadges();
  setupNativeAndroidLifecycle();

  if (sdk && typeof sdk.onAdUnavailable === 'function') {
    sdk.onAdUnavailable((reason) => {
      if (reason === 'dismissed_early') {
        navigation.showToast('Досмотрите рекламу до конца, чтобы получить награду!');
      } else if (reason !== 'busy' && reason !== 'paused') {
        navigation.showToast('Реклама сейчас недоступна. Проверьте интернет и попробуйте позже.');
      }
    });
  }

  // Скрываем стартовую заставку после инициализации меню
  const splashLoader = document.getElementById('appSplashLoader');
  if (splashLoader) {
    requestAnimationFrame(() => {
      splashLoader.classList.add('hidden');
      setTimeout(() => splashLoader.remove(), 350);
    });
  }

  // Запуск цикла анимации
  requestAnimationFrame(gameLoop);

  // Откладываем декодирование фоновой музыки, чтобы первый кадр меню появился без задержки
  setTimeout(() => {
    if (navigation.currentScreen !== 'game' && sound && typeof sound.playMusic === 'function') {
      sound.playMusic('menu');
    }
  }, 80);

  // Инициализация SDK в фоне
  sdk.init()
    .then(() => {
      sdk.notifyLoaded();
    })
    .catch((e) => {
      console.warn('[SDK] Фоновая ошибка инициализации:', e);
    });
}

start();
