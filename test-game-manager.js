import { GameManager } from './src/game.js';
import { GAME_CONFIG, LEVELS } from './src/config.js';
import { YandexSDKAdapter } from './src/sdk.js';
import { EconomyManager } from './src/economy.js';

let errors = [];

function assert(condition, message) {
  if (!condition) {
    console.error(`❌ FAIL: ${message}`);
    errors.push(message);
  } else {
    console.log(`✅ PASS: ${message}`);
  }
}

console.log('--- STARTING QA TEST SUITE: GAME MANAGER LOGIC & EDGE CASES ---');

// Mock renderer & sdk
const mockRenderer = {
  triggerShake: () => {},
  addParticles: () => {},
  addFloatingText: () => {},
  clear: () => {},
  update: () => {}
};

const mockSdk = {
  getBestScore: async () => 100,
  saveBestScore: () => {},
  showInterstitialAd: () => {},
  showRewardedAd: (cb) => cb()
};

// TEST 1: Drop & Danger Timer for dropped planet
{
  console.log('\n[TEST 1] Сброс планеты и активация опасности при зависании выше линии:');
  const game = new GameManager(mockRenderer, mockSdk);
  game.aimX = 200;
  game.dropCurrentPlanet();

  assert(game.planets.length === 1, `Планета создана, длина: ${game.planets.length}`);
  const p = game.planets[0];
  assert(p.isDropped === true, 'isDropped равен true');
  assert(typeof p.dropTime === 'number', 'dropTime задан');

  // Устанавливаем координаты выше dangerLineY и имитируем прошествие времени > 1200мс
  p.dropTime = performance.now() - 1500;
  p.body.position.y = GAME_CONFIG.dangerLineY - 20;

  game.update(16);
  assert(game.isDanger === true, 'isDanger активирован для сброшенной планеты');
}

// TEST 2: Danger Timer for MERGED planet (Fix verification!)
{
  console.log('\n[TEST 2] Проверка фикса: новорожденная планета от слияния ОБЯЗАНА активировать опасность:');
  const game = new GameManager(mockRenderer, mockSdk);

  const p1 = { id: 1, tier: 1, x: 200, y: 100, dropTime: performance.now() - 2000, isDropped: true };
  const p2 = { id: 2, tier: 1, x: 210, y: 100, dropTime: performance.now() - 2000, isDropped: true };
  p1.body = game.physics.createPlanetBody(p1.x, p1.y, 1, p1);
  p2.body = game.physics.createPlanetBody(p2.x, p2.y, 1, p2);
  game.planets.push(p1, p2);

  // Сливаем планеты 1 уровня в планету 2 уровня
  game.handleMerge(p1, p2);

  assert(game.planets.length === 1, `После слияния осталась 1 новая планета, получено: ${game.planets.length}`);
  const mergedP = game.planets[0];
  assert(mergedP.tier === 2, `Уровень новой планеты = 2, получено: ${mergedP.tier}`);
  assert(typeof mergedP.dropTime === 'number', 'dropTime у новорожденной планеты задан корректно');

  // Имитируем зависание выше линии опасности
  mergedP.dropTime = performance.now() - 1500;
  mergedP.body.position.y = GAME_CONFIG.dangerLineY - 20;

  game.update(16);
  assert(game.isDanger === true, 'isDanger УСПЕШНО активирован для планеты после слияния!');
}

// TEST 3: Safe spawn position near static walls (No wall penetration)
{
  console.log('\n[TEST 3] Защита от спавна внутри стен стакана:');
  const game = new GameManager(mockRenderer, mockSdk);

  // Слияние двух планет 8 уровня впритирку к левой стене (midX = 10)
  const p1 = { id: 101, tier: 8, x: 5, y: 300 };
  const p2 = { id: 102, tier: 8, x: 15, y: 300 };
  p1.body = game.physics.createPlanetBody(p1.x, p1.y, 8, p1);
  p2.body = game.physics.createPlanetBody(p2.x, p2.y, 8, p2);
  game.planets.push(p1, p2);

  game.handleMerge(p1, p2);

  const newP = game.planets[0];
  const newRadius = GAME_CONFIG.tiers[9].radius; // 115
  assert(newP.x >= newRadius + 4, `Позиция спавна X (${newP.x}) не перекрывает левую стену (>= ${newRadius + 4})`);
  assert(newP.body.position.x >= newRadius + 4, 'Позиция физического тела X также безопасно скорректирована');
}

// TEST 4: Supernova (Tier 10) Annihilation
{
  console.log('\n[TEST 4] Аннигиляция Сверхновых (слияние двух Tier 10 планет):');
  const game = new GameManager(mockRenderer, mockSdk);
  game.score = 1000;

  const p1 = { id: 201, tier: 10, x: 200, y: 400 };
  const p2 = { id: 202, tier: 10, x: 220, y: 400 };
  p1.body = game.physics.createPlanetBody(p1.x, p1.y, 10, p1);
  p2.body = game.physics.createPlanetBody(p2.x, p2.y, 10, p2);
  game.planets.push(p1, p2);

  game.handleMerge(p1, p2);

  assert(game.planets.length === 0, 'Обе сверхновые аннигилировали (контейнер чист)');
  assert(game.score === 6000, `Начислено 5000 очков за аннигиляцию: 1000 + 5000 = ${game.score}`);
}

// TEST 5: Laser booster UX (Charge protection on miss & toggle)
{
  console.log('\n[TEST 5] Защита заряда лазера и режим переключения:');
  const game = new GameManager(mockRenderer, mockSdk);
  assert(game.boosters.laser === 1, 'Исходный заряд лазера = 1');

  // Включение лазера
  game.activateLaser();
  assert(game.laserMode === true, 'Режим лазера включен');
  assert(game.boosters.laser === 1, 'Заряд НЕ списался при простом включении');

  // Повторный клик - отмена лазера без потери заряда
  game.activateLaser();
  assert(game.laserMode === false, 'Повторный клик отключил лазер');
  assert(game.boosters.laser === 1, 'Заряд сохранен при отмене');

  // Включаем снова и кликаем в пустоту (промах)
  game.activateLaser();
  assert(game.laserMode === true, 'Лазер снова включен');
  game.handleCanvasClick(10, 10); // пустая область
  assert(game.laserMode === false, 'Клик в пустоту отключил лазер');
  assert(game.boosters.laser === 1, 'Заряд сохранен при промахе!');

  // Добавляем планету и попадаем в нее
  const p = { id: 301, tier: 2, x: 100, y: 100 };
  p.body = game.physics.createPlanetBody(p.x, p.y, 2, p);
  game.planets.push(p);

  game.activateLaser();
  game.handleCanvasClick(100, 100); // точный клик в планету
  assert(game.planets.length === 0, 'Планета успешно уничтожена лазером');
  assert(game.boosters.laser === 0, 'Заряд лазера списан после успешного попадания');
  assert(game.laserMode === false, 'Режим лазера выключен после выстрела');
}

// TEST 6: Second Chance with 0 planets (no lockup)
{
  console.log('\n[TEST 6] Второй шанс при пустом поле (защита от зависания):');
  const game = new GameManager(mockRenderer, mockSdk);
  game.gameOver = true;
  game.isDanger = true;
  game.planets = [];

  game.applySecondChance();

  assert(game.gameOver === false, 'gameOver сброшен в false');
  assert(game.isDanger === false, 'isDanger сброшен в false');
}

// TEST 7: Restart clears all state cleanly
{
  console.log('\n[TEST 7] Рестарт игры (restart) и сброс параметров:');
  const game = new GameManager(mockRenderer, mockSdk);
  game.score = 5400;
  game.combo = 5;
  game.aiming = true;
  game.laserMode = true;
  game.gameOver = true;
  const p = { id: 401, tier: 3, x: 200, y: 200 };
  p.body = game.physics.createPlanetBody(p.x, p.y, 3, p);
  game.planets.push(p);

  game.restart();

  assert(game.score === 0, 'Счет сброшен в 0');
  assert(game.combo === 1, 'Комбо сброшено в 1');
  assert(game.aiming === false, 'aiming сброшен в false');
  assert(game.laserMode === false, 'laserMode сброшен в false');
  assert(game.gameOver === false, 'gameOver сброшен в false');
  assert(game.planets.length === 0, 'Массив planets пуст');
  assert(typeof game.boosters.laser === 'number', 'Заряд лазера доступен из инвентаря экономики');
  assert(typeof game.boosters.gravity === 'number', 'Заряд грави-удара доступен из инвентаря экономики');
  assert(typeof game.boosters.secondChance === 'number', 'Заряд второго шанса доступен из инвентаря экономики');
  assert(game.stats.tier9Merges === 0, 'Статистика слияний партии сброшена');
  assert(game.adContinueCount === 0 && game.adContinueUsed === false, 'Счетчик и флаг рекламного продолжения сброшены при рестарте');
}

// TEST 8: Ad continue on Game Over allowed up to 3 times per run
{
  console.log('\n[TEST 8] Рекламное продолжение (continueFromAd) до 3 раз за партию:');
  const game = new GameManager(mockRenderer, mockSdk);

  for (let i = 1; i <= 3; i++) {
    game.gameOver = true;
    game.isDanger = true;
    const ok = game.continueFromAd();
    assert(ok === true, `Попытка #${i} продолжения за рекламу разрешена`);
    assert(game.adContinueCount === i, `Счетчик adContinueCount равен ${i}`);
    assert(game.gameOver === false, `После попытки #${i} игра возобновлена`);
  }
  assert(game.adContinueUsed === true, 'После 3-й попытки флаг adContinueUsed установлен в true');

  // 4-й раз в той же партии запрещено
  game.gameOver = true;
  const fourthAttempt = game.continueFromAd();
  assert(fourthAttempt === false, '4-е продолжение за рекламу в той же партии ЗАБЛОКИРОВАНО');
  assert(game.gameOver === true, 'Состояние gameOver не сбросилось при 4-й попытке');

  // После рестарта снова доступно
  game.restart();
  assert(game.adContinueCount === 0 && game.adContinueUsed === false, 'После restart счетчик рекламных продолжений снова 0');
  assert(game.coinContinueCount === 0, 'После restart счетчик coinContinueCount сброшен в 0');
}

// TEST 9: Paid continue for coins (150 -> 300, max 2 times per run)
{
  console.log('\n[TEST 9] Покупка продолжения за монеты (continueFromCoins: 150 -> 300, макс 2 раза):');
  const { economy } = await import('./src/economy.js');
  const game = new GameManager(mockRenderer, mockSdk);

  economy.coins = 120;
  game.gameOver = true;
  const failNoCoins = game.continueFromCoins();
  assert(failNoCoins.success === false && failNoCoins.reason === 'no_coins' && failNoCoins.price === 150, 'Отклонено при нехватке монет (120 < 150)');

  economy.coins = 500;
  const c1 = game.continueFromCoins();
  assert(c1.success === true && c1.price === 150 && economy.getCoins() === 350 && game.gameOver === false, '1-е продолжение за 150 монет успешно');

  game.gameOver = true;
  const c2 = game.continueFromCoins();
  assert(c2.success === true && c2.price === 300 && economy.getCoins() === 50 && game.gameOver === false, '2-е продолжение за 300 монет успешно');

  game.gameOver = true;
  const c3 = game.continueFromCoins();
  assert(c3.success === false && c3.reason === 'limit' && economy.getCoins() === 50, '3-е продолжение за монеты в той же партии заблокировано (лимит 2)');

  game.restart();
  assert(game.coinContinueCount === 0, 'После рестарта счетчик покупок продолжения снова равен 0');
}

// TEST 10: Межстраничная реклама показывается строго после 2 сыгранных игр подряд
{
  console.log('\n[TEST 10] Межстраничная реклама после 2 игр подряд:');
  let interstitialCalls = 0;
  const spySdk = {
    getBestScore: async () => 0,
    saveBestScore: async () => {},
    showInterstitialAd: () => { interstitialCalls++; },
    showRewardedAd: (cb) => cb && cb()
  };
  const game = new GameManager(mockRenderer, spySdk);

  // Начальный старт без бросков не считается игрой
  game.restart();
  assert(interstitialCalls === 0 && game.gamesCompletedSinceAd === 0, 'Старт без бросков не увеличивает счётчик рекламы');

  // 1-я сыгранная партия
  game.hasDroppedInRun = true;
  game.restart();
  assert(interstitialCalls === 0 && game.gamesCompletedSinceAd === 1, 'После 1-й игры межстраничная реклама не показывается (1/2)');

  // 2-я сыгранная партия подряд -> показ Interstitial!
  game.hasDroppedInRun = true;
  game.restart();
  assert(interstitialCalls === 1 && game.gamesCompletedSinceAd === 0, 'После 2-й игры подряд показана межстраничная реклама и счётчик сброшен');

  // 3-я игра -> снова нет рекламы, 4-я игра -> 2-й показ
  game.hasDroppedInRun = true;
  game.restart();
  assert(interstitialCalls === 1 && game.gamesCompletedSinceAd === 1, 'После 3-й игры снова ждём 4-ю (1/2)');
  game.hasDroppedInRun = true;
  game.restart();
  assert(interstitialCalls === 2 && game.gamesCompletedSinceAd === 0, 'После 4-й игры показана 2-я межстраничная реклама');
}

(async () => {
  // TEST 11: Если showInterstitialAd возвращает false (not_loaded / cooldown), счётчик не сгорает
  console.log('\n[TEST 11] Сохранение счётчика рекламы при отказе/незагруженности showInterstitialAd():');
  let nextReturn = false;
  let calls11 = 0;
  const retrySdk = {
    getBestScore: async () => 0,
    saveBestScore: async () => {},
    showInterstitialAd: async () => {
      calls11++;
      return nextReturn;
    },
    showRewardedAd: (cb) => cb && cb()
  };
  const g11 = new GameManager(mockRenderer, retrySdk);
  g11.hasDroppedInRun = true;
  g11.restart(); // 1-я игра
  g11.hasDroppedInRun = true;
  g11.restart(); // 2-я игра -> вернёт false
  await Promise.resolve();
  await Promise.resolve();
  assert(calls11 === 1 && g11.gamesCompletedSinceAd === 1, 'При ответе false от showInterstitialAd счётчик возвращён в 1 (попытка не сгорела)');

  nextReturn = true;
  g11.hasDroppedInRun = true;
  g11.restart(); // Следующая игра снова добирает до 2 и показывает рекламу!
  await Promise.resolve();
  await Promise.resolve();
  assert(calls11 === 2 && g11.gamesCompletedSinceAd === 0, 'На следующей игре реклама успешно вызывается и сбрасывает счётчик');

  // TEST 12: YandexSDKAdapter — 45s кулдаун после Rewarded блокирует Interstitial
  console.log('\n[TEST 12] Иммунитет межстраничной рекламы в течение 45с после Rewarded:');
  const sdk12 = new YandexSDKAdapter();
  sdk12.lastRewardedTime = Date.now();
  assert(sdk12.hasRecentRewarded() === true, 'hasRecentRewarded() возвращает true сразу после Rewarded');
  const blockedResult = await sdk12.showInterstitialAd();
  assert(blockedResult === false, 'showInterstitialAd() возвращает false и не показывает рекламу во время 45с кулдауна');
  sdk12.lastRewardedTime = Date.now() - 46000;
  assert(sdk12.hasRecentRewarded() === false, 'После 46 секунд hasRecentRewarded() снова false');

  // TEST 13: Раздельные рекорды по каждому миру + сброс всех рекордов
  console.log('\n[TEST 13] Раздельные рекорды по мирам и их сброс:');
  const memStore = {};
  const prevWindow = globalThis.window;
  globalThis.window = {
    localStorage: {
      getItem: (k) => (k in memStore ? memStore[k] : null),
      setItem: (k, v) => { memStore[k] = String(v); },
      removeItem: (k) => { delete memStore[k]; }
    }
  };
  try {
    const sdk13 = new YandexSDKAdapter();
    const worldA = LEVELS[0].id;
    const worldB = LEVELS[1].id;
    sdk13.saveLevelBestScore(worldA, 1500);
    sdk13.saveLevelBestScore(worldB, 3200);
    sdk13.saveLevelBestScore(worldA, 900); // меньше 1500 -> не перезаписывает
    assert(sdk13.getLevelBestScore(worldA) === 1500, `Рекорд мира ${worldA} сохранён и не уменьшается`);
    assert(sdk13.getLevelBestScore(worldB) === 3200, `Рекорд мира ${worldB} хранится отдельно от ${worldA}`);

    const g13 = new GameManager(mockRenderer, sdk13);
    g13.applyLevelSettings(LEVELS[1]);
    assert(g13.levelBestScore === 3200, 'GameManager загружает levelBestScore выбранного мира при применении уровня');
    g13.addScore(3500);
    assert(g13.levelBestScore === 3500 && sdk13.getLevelBestScore(worldB) === 3500, 'Новый рекорд мира обновляется в GameManager и сохраняется в SDK');

    sdk13.resetAllBestScores();
    assert(sdk13.getLevelBestScore(worldA) === 0 && sdk13.getLevelBestScore(worldB) === 0, 'resetAllBestScores() обнуляет рекорды всех миров');
  } finally {
    globalThis.window = prevWindow;
  }

  // TEST 14: Отмена активных таймеров бустеров при restart()
  console.log('\n[TEST 14] Отмена отложенных таймеров бустеров при restart():');
  const fullMockRenderer = { ...mockRenderer, particles: [], triggerSpecialEffect: () => {}, applyLevel: () => {} };
  const garageLvl = LEVELS.find(l => l.id === 'garage') || LEVELS[0];
  const g14 = new GameManager(fullMockRenderer, mockSdk);
  g14.applyLevelSettings(garageLvl);
  g14.canDrop = true;
  g14.dropCurrentPlanet();
  g14.useGravityShock();
  assert(g14.physics.activeEffectTimers.size > 0, 'Таймер бустера зарегистрирован до рестарта');
  g14.restart();
  assert(g14.physics.activeEffectTimers.size === 0 && g14.physics.activeEffectIntervals.size === 0, 'После restart() все отложенные таймеры бустеров отменены');

  // TEST 15: Изолированная загрузка и санитизация битого localStorage в EconomyManager
  console.log('\n[TEST 15] Санитизация битого localStorage в EconomyManager.load():');
  const prevWin15 = globalThis.window;
  const mem15 = new Map([
    ['droptop_coins_balance', '-250'],
    ['droptop_unlocked_levels', '{broken_json'],
    ['droptop_boosters_inventory', '{"laser": 99, "gravity": -4}'],
    ['droptop_meta_progress_v1', '{"gamesPlayed": 7}']
  ]);
  globalThis.window = {
    localStorage: {
      getItem: (k) => (mem15.has(k) ? mem15.get(k) : null),
      setItem: (k, v) => mem15.set(k, String(v)),
      removeItem: (k) => mem15.delete(k)
    }
  };
  try {
    const eco15 = new EconomyManager();
    assert(eco15.getCoins() === 0, 'Отрицательные монеты из хранилища сброшены в 0');
    assert(eco15.getBoosterCount('laser') === 5 && eco15.getBoosterCount('gravity') === 0, 'Бустеры ограничены диапазоном 0..5');
    assert(eco15.gamesPlayed === 7, 'Битый JSON в одном ключе не срывает загрузку мета-прогресса');
  } finally {
    globalThis.window = prevWin15;
  }

  // TEST 16: Нативный кулдаун Interstitial (90с) и защита useSecondChance() при gameOver
  console.log('\n[TEST 16] Нативный кулдаун Interstitial 90с и защита useSecondChance() при gameOver:');
  let nativeCalls = 0;
  const sdk16 = new YandexSDKAdapter();
  sdk16.yandexAdsPlugin = {
    showInterstitial: async () => {
      nativeCalls++;
      return { shown: true };
    }
  };
  const firstAdOk = await sdk16.showInterstitialAd();
  assert(firstAdOk === true && nativeCalls === 1, 'Первый нативный Interstitial показан успешно');
  const blockedCooldown = await sdk16.showInterstitialAd();
  assert(blockedCooldown === false && nativeCalls === 1, 'Повторный нативный Interstitial в пределах 90с заблокирован кулдауном');
  sdk16.lastInterstitialTime = Date.now() - 91 * 1000;
  const afterCooldownOk = await sdk16.showInterstitialAd();
  assert(afterCooldownOk === true && nativeCalls === 2, 'После 91с нативный Interstitial снова разрешён');

  const g16 = new GameManager(mockRenderer, mockSdk);
  let rewardedInvoked = 0;
  g16.sdk = {
    ...mockSdk,
    showRewardedAd: () => { rewardedInvoked++; }
  };
  const { economy: eco16 } = await import('./src/economy.js');
  eco16.boosters.rescue = 2;
  g16.gameOver = true;
  g16.useSecondChance();
  assert(eco16.getBoosterCount('rescue') === 2 && rewardedInvoked === 0 && g16.gameOver === true, 'useSecondChance() при gameOver === true не тратит бустер и не вызывает рекламу');

  if (errors.length > 0) {
    console.error(`\n❌ ТЕСТЫ ЗАВЕРШИЛИСЬ С ОШИБКАМИ (${errors.length}):`);
    errors.forEach(e => console.error(` - ${e}`));
    process.exit(1);
  } else {
    console.log('\n✨ ВСЕ ТЕСТЫ GAME MANAGER И НОВЫХ МЕХАНИК УСПЕШНО ПРОЙДЕНЫ! ✨\n');
    process.exit(0);
  }
})();
