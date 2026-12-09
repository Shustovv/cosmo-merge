import { LEVELS, UNDERWATER_TIERS, FRUIT_TIERS, LAB_TIERS, GARAGE_TIERS, COSMO_TIERS } from './src/config.js';
import { PhysicsSystem } from './src/physics.js';
import { GameManager } from './src/game.js';
import { MUSIC_DATA } from './src/music_data.js';
import { sound } from './src/audio.js';
import fs from 'fs';
import path from 'path';

let errors = [];

function assert(condition, message) {
  if (!condition) {
    console.error(`❌ FAIL: ${message}`);
    errors.push(message);
  } else {
    console.log(`✅ PASS: ${message}`);
  }
}

console.log('--- STARTING QA TEST SUITE: 5 THEMES & NON-SPHERICAL BODIES ---');

// TEST 1: All 5 levels configuration
{
  console.log('\n[TEST 1] Проверка конфигурации всех 5 уровней:');
  assert(LEVELS.length === 5, `Ожидалось 5 уровней, получено: ${LEVELS.length}`);
  
  const expectedThemes = ['space', 'garage', 'fruit', 'underwater', 'lab'];
  expectedThemes.forEach(theme => {
    const lvl = LEVELS.find(l => l.id === theme);
    assert(!!lvl, `Уровень ${theme} зарегистрирован в LEVELS`);
    assert(lvl.unlocked === true, `Уровень ${theme} разблокирован (unlocked = true)`);
    assert(lvl.tiers && lvl.tiers.length === 11, `Уровень ${theme} имеет ровно 11 рангов`);
    assert(typeof lvl.gravityY === 'number', `Уровень ${theme} задает физическую гравитацию gravityY`);
  });
}

// TEST 2: Underwater non-spherical colliders creation
{
  console.log('\n[TEST 2] Создание полигональных и сферических коллайдеров для подводного уровня:');
  const physics = new PhysicsSystem();
  physics.setTiers(UNDERWATER_TIERS);

  UNDERWATER_TIERS.forEach((tier, index) => {
    const planetMock = { id: 100 + index, tier: index, birthTime: performance.now() };
    const body = physics.createPlanetBody(200, 300, index, planetMock);
    
    assert(!!body, `Тело для ранга ${index} (${tier.name}) успешно создано`);
    assert(!isNaN(body.position.x) && !isNaN(body.position.y), `Позиция тела ${tier.name} валидна: (${body.position.x}, ${body.position.y})`);
    assert(body.area > 0, `Площадь тела ${tier.name} положительна: ${Math.round(body.area)}`);
    assert(body.parts && body.parts.length >= 1, `Коллайдер ${tier.name} имеет корректные части`);

    if (tier.vertices) {
      assert(body.vertices.length >= 6, `Тело ${tier.name} является полигоном с вершинами: ${body.vertices.length}`);
    } else {
      assert(body.circleRadius > 0, `Тело ${tier.name} является сферой с радиусом: ${body.circleRadius}`);
    }

    physics.removeBody(body);
  });
}

// TEST 3: Collision and merge between non-spherical bodies
{
  console.log('\n[TEST 3] Соударение и слияние двух полигональных раковин (ранг 4):');
  let mergeCalls = [];
  const physics = new PhysicsSystem(null, (pA, pB) => {
    mergeCalls.push({ pA, pB });
  });
  physics.setTiers(UNDERWATER_TIERS);

  const past = performance.now() - 500;
  const p1 = { id: 201, tier: 4, birthTime: past };
  const p2 = { id: 202, tier: 4, birthTime: past };

  const b1 = physics.createPlanetBody(150, 400, 4, p1);
  const b2 = physics.createPlanetBody(170, 400, 4, p2);
  p1.body = b1;
  p2.body = b2;

  physics.queueMergeCandidate(b1, b2);
  physics.resolvePendingMerges();

  assert(mergeCalls.length === 1, `Слияние двух полигональных раковин вызвано ровно 1 раз, получено: ${mergeCalls.length}`);
  assert(p1._merged === true && p2._merged === true, 'Оба полигональных тела помечены как объединенные');
  assert(b1.plugin.toRemove === true && b2.plugin.toRemove === true, 'Оба полигональных тела помечены на удаление из физики');
}

// TEST 4: Rank 10 merge bonus for each theme
{
  console.log('\n[TEST 4] Начисление бонуса +5000 при слиянии максимальных рангов 10:');
  const mockRenderer = {
    applyLevel: () => {},
    addParticles: () => {},
    addFloatingText: () => {},
    triggerShake: () => {},
    clear: () => {},
    drawDangerLine: () => {}
  };
  const mockSdk = {
    showRewardedAd: (cb) => cb && cb(),
    showInterstitialAd: () => {},
    saveBestScore: () => {},
    getBestScore: async () => 0
  };

  const themesToTest = ['space', 'garage', 'fruit', 'underwater', 'lab'];

  themesToTest.forEach(theme => {
    const game = new GameManager(mockRenderer, mockSdk);
    const lvl = LEVELS.find(l => l.id === theme);
    game.applyLevelSettings(lvl);

    const past = performance.now() - 500;
    const p1 = { id: 301, tier: 10, x: 200, y: 400, birthTime: past };
    const p2 = { id: 302, tier: 10, x: 210, y: 400, birthTime: past };
    game.planets = [p1, p2];

    const initialScore = game.score;
    // Имитируем слияние двух 10-х рангов
    game.handleMerge(p1, p2);

    const scoreGained = game.score - initialScore;
    assert(scoreGained >= 5000, `Для темы "${theme}" за слияние 10 ранга начислено +5000 бонуса (получено: ${scoreGained})`);
    assert(game.planets.length === 0, `Для темы "${theme}" оба тела 10 ранга корректно аннигилировали`);
  });
}

// TEST 5: Standalone offline build verification
{
  console.log('\n[TEST 5] Проверка автономного оффлайн-файла:');
  const standalonePath = path.resolve('dist', 'cosmo-merge-standalone.html');
  assert(fs.existsSync(standalonePath), `Файл ${standalonePath} существует на диске`);

  const stats = fs.statSync(standalonePath);
  assert(stats.size > 2 * 1024 * 1024, `Размер автономного бандла достаточен (> 2 MB): ${(stats.size / 1024 / 1024).toFixed(2)} MB`);

  const content = fs.readFileSync(standalonePath, 'utf8');
  assert(content.includes('<!DOCTYPE html>'), 'Бандл содержит валидный DOCTYPE');
  assert(!content.includes('<script src="http'), 'Бандл не содержит внешних небезопасных HTTP скриптов');
  assert(content.includes('data:image/webp;base64,'), 'Бандл содержит упакованные Base64 WebP спрайты');
  console.log('Includes гребешок:', content.includes('гребешок'));
  console.log('Includes Черника:', content.includes('Черника'));
  console.log('Includes Философский:', content.includes('Философский'));
  console.log('Includes underwater:', content.includes('underwater'));
  console.log('Includes fruit:', content.includes('fruit'));
  console.log('Includes lab:', content.includes('lab'));

  assert(content.includes('underwater'), 'Бандл содержит идентификатор underwater');
  assert(content.includes('fruit'), 'Бандл содержит идентификатор fruit');
  assert(content.includes('lab'), 'Бандл содержит идентификатор lab');
}

// TEST 6: Specialized booster 2 physics effects & background modules
{
  console.log('\n[TEST 6] Проверка 5 специализированных эффектов бустера 2:');
  const physics = new PhysicsSystem();
  physics.setTiers(UNDERWATER_TIERS);

  const p1 = { id: 401, tier: 2, birthTime: performance.now() };
  const b1 = physics.createPlanetBody(200, 300, 2, p1);
  p1.body = b1;

  assert(typeof physics.applyBlackHole === 'function', 'physics.applyBlackHole реализован');
  physics.applyBlackHole(200, 300);
  assert(true, 'applyBlackHole успешно выполнен без ошибок');

  assert(typeof physics.applyHammerStrike === 'function', 'physics.applyHammerStrike реализован');
  physics.applyHammerStrike();
  assert(true, 'applyHammerStrike успешно выполнен без ошибок');

  assert(typeof physics.applyTropicalCyclone === 'function', 'physics.applyTropicalCyclone реализован');
  physics.applyTropicalCyclone();
  assert(true, 'applyTropicalCyclone успешно выполнен без ошибок');

  assert(typeof physics.applyUnderwaterVortex === 'function', 'physics.applyUnderwaterVortex реализован');
  physics.applyUnderwaterVortex(200, 300);
  assert(true, 'applyUnderwaterVortex успешно выполнен без ошибок');

  assert(typeof physics.applyQuantumLevitation === 'function', 'physics.applyQuantumLevitation реализован');
  physics.applyQuantumLevitation();
  assert(true, 'applyQuantumLevitation успешно выполнен без ошибок');

  ['space', 'garage', 'fruit', 'underwater', 'lab'].forEach(t => {
    physics.applyShockwave(t);
  });
  assert(true, 'applyShockwave диспетчеризирует все 5 тем без ошибок');

  physics.removeBody(b1);

  // Проверка модуля фонов
  const bgsPath = path.resolve('src', 'level_bgs.js');
  assert(fs.existsSync(bgsPath), 'Файл src/level_bgs.js существует');
  const bgsContent = fs.readFileSync(bgsPath, 'utf8');
  assert(bgsContent.includes('FRUIT_BG_DATA'), 'src/level_bgs.js содержит FRUIT_BG_DATA');
  assert(bgsContent.includes('UNDERWATER_BG_DATA'), 'src/level_bgs.js содержит UNDERWATER_BG_DATA');
  assert(bgsContent.includes('LAB_BG_DATA'), 'src/level_bgs.js содержит LAB_BG_DATA');
}

// TEST 7: Background music integration for menu and all 5 levels
{
  console.log('\n[TEST 7] Проверка фоновой музыки для меню и всех 5 уровней:');
  const requiredTracks = ['menu', 'space', 'garage', 'fruit', 'underwater', 'lab'];
  
  requiredTracks.forEach(trackKey => {
    assert(MUSIC_DATA && typeof MUSIC_DATA[trackKey] === 'string', `Трек "${trackKey}" присутствует в MUSIC_DATA`);
    assert(MUSIC_DATA[trackKey].startsWith('data:audio/mp3;base64,'), `Трек "${trackKey}" имеет валидный Data URI формат`);
    assert(MUSIC_DATA[trackKey].length > 100000, `Трек "${trackKey}" имеет достаточный размер аудио-данных`);
  });

  assert(Math.abs(sound.musicBaseVolume - 0.18) < 0.01, `Громкость музыки установлена на комфортный фоновый уровень 0.18 (-15 дБ): получено ${sound.musicBaseVolume}`);

  // Проверка методов плеера на безопасность в серверном/нодовом окружении
  sound.playMusic('menu');
  assert(sound.currentTrackKey === 'menu', 'sound.playMusic установил currentTrackKey = "menu"');
  sound.playMusic('space');
  assert(sound.currentTrackKey === 'space', 'sound.playMusic переключил currentTrackKey = "space"');
  sound.stopMusic();
  const muted = sound.toggleMute();
  assert(muted === true, 'sound.toggleMute переключил muted в true');
  sound.toggleMute();
  assert(sound.muted === false, 'sound.toggleMute вернул muted в false');

  // Проверка независимого отключения эффектов и музыки, а также ползунка громкости
  sound.setSfxMuted(true);
  assert(sound.sfxMuted === true, 'sound.setSfxMuted установил sfxMuted = true');
  sound.setSfxMuted(false);
  assert(sound.sfxMuted === false, 'sound.setSfxMuted вернул sfxMuted = false');

  sound.setMusicVolume(0.5);
  assert(Math.abs(sound.musicVolumeRatio - 0.5) < 0.001, 'sound.setMusicVolume установил ratio = 0.5');
  assert(Math.abs(sound.getEffectiveMusicVolume() - 0.09) < 0.001, 'sound.getEffectiveMusicVolume вернул 0.09 (наравне со звуками)');

  sound.setMusicMuted(true);
  assert(sound.musicMuted === true, 'sound.setMusicMuted отключил фоновую музыку');
  assert(sound.getEffectiveMusicVolume() === 0, 'При отключенной музыке effective volume равен 0');
  sound.setMusicMuted(false);
  assert(sound.musicMuted === false, 'sound.setMusicMuted снова включил музыку');
  assert(Math.abs(sound.getEffectiveMusicVolume() - 0.09) < 0.001, 'При включении вернулась сбалансированная громкость 0.09');
}

// TEST 8: EconomyManager, 5-star difficulty progression and booster shop
{
  console.log('\n[TEST 8] Проверка экономики, 5-звёздочной шкалы сложности и магазина:');
  const { EconomyManager, ECONOMY_CONFIG } = await import('./src/economy.js');

  // Проверка 5-звёздочной шкалы сложности (из 5)
  assert(ECONOMY_CONFIG.levelDifficulty.space.stars === 1, 'Космос: 1 звезда');
  assert(ECONOMY_CONFIG.levelDifficulty.space.starsText === '★☆☆☆☆', 'Космос: ★☆☆☆☆');
  assert(ECONOMY_CONFIG.levelDifficulty.fruit.stars === 2, 'Фрукты: 2 звезды');
  assert(ECONOMY_CONFIG.levelDifficulty.fruit.starsText === '★★☆☆☆', 'Фрукты: ★★☆☆☆');
  assert(ECONOMY_CONFIG.levelDifficulty.garage.stars === 3, 'Гараж: 3 звезды');
  assert(ECONOMY_CONFIG.levelDifficulty.garage.starsText === '★★★☆☆', 'Гараж: ★★★☆☆');
  assert(ECONOMY_CONFIG.levelDifficulty.underwater.stars === 4, 'Подводный мир: 4 звезды');
  assert(ECONOMY_CONFIG.levelDifficulty.underwater.starsText === '★★★★☆', 'Подводный мир: ★★★★☆');
  assert(ECONOMY_CONFIG.levelDifficulty.lab.stars === 5, 'Лаборатория: 5 звёзд');
  assert(ECONOMY_CONFIG.levelDifficulty.lab.starsText === '★★★★★', 'Лаборатория: ★★★★★');

  // Стоимости уровней (Ребаланс Вариант В: без видеобонуса, с продолжением за монеты)
  assert(ECONOMY_CONFIG.levelCosts.space === 0, 'Космос бесплатный (0 монет)');
  assert(ECONOMY_CONFIG.levelCosts.fruit === 500, 'Фруктовый берег: 500 монет');
  assert(ECONOMY_CONFIG.levelCosts.garage === 1500, 'Гараж: 1500 монет');
  assert(ECONOMY_CONFIG.levelCosts.underwater === 3500, 'Подводный мир: 3500 монет');
  assert(ECONOMY_CONFIG.levelCosts.lab === 7000, 'Лаборатория: 7000 монет');
  assert(ECONOMY_CONFIG.scoreToCoinsRatio === 180, 'Курс монет: 180 очков = 1 монета');
  assert(ECONOMY_CONFIG.boosterSingleCost === 250, 'Цена одного бустера: 250 монет');
  assert(ECONOMY_CONFIG.boosterTrioCost === 600, 'Цена набора Трио (20% скидка от 750): 600 монет');
  assert(ECONOMY_CONFIG.trioAdRequired === 2, 'Для Трио за рекламу требуется 2 просмотра');

  // Тест экземпляра экономики
  const econ = new EconomyManager();
  econ.coins = 600;
  assert(econ.isLevelUnlocked('space') === true, 'Космос всегда разблокирован');
  assert(econ.isLevelUnlocked('fruit') === false, 'Фруктовый берег изначально заблокирован');

  // Покупка уровня
  const unlockRes = econ.unlockLevel('fruit');
  assert(unlockRes.success === true, 'Разблокировка фруктового берега прошла успешно');
  assert(econ.isLevelUnlocked('fruit') === true, 'Фруктовый берег теперь разблокирован');
  assert(econ.getCoins() === 100, `Остаток монет 100 (было 600 - 500 = 100), получено: ${econ.getCoins()}`);

  const failUnlock = econ.unlockLevel('garage');
  assert(failUnlock.success === false, 'Покупка гаража отклонена из-за нехватки монет');
  assert(failUnlock.needed === 1400, `Не хватает 1400 монет, получено: ${failUnlock.needed}`);

  // Расчет монет за партию: 180 очков = 1 монета + бонусы (3 / 5 / 10)
  const earnings = econ.calculateRunEarnings(2540, { tier9Merges: 2, tier10Merges: 1, annihilations: 1 });
  // base = floor(2540/180) = 14; tier9: 2*3 = 6; tier10: 1*5 = 5; ann: 1*10 = 10; total = 14+21 = 35
  assert(earnings.base === 14, `Базовые монеты за 2540 очков = 14, получено: ${earnings.base}`);
  assert(earnings.bonus === 21, `Бонусные монеты за слияния = 21, получено: ${earnings.bonus}`);
  assert(earnings.total === 35, `Итого за партию = 35 монет, получено: ${earnings.total}`);
  assert(ECONOMY_CONFIG.maxAdContinuesPerRun === 3, 'Лимит продолжений за ролик: 3 раза за партию');
  assert(econ.getCoinContinuePrice(0) === 150, '1-е продолжение за монеты: 150');
  assert(econ.getCoinContinuePrice(1) === 300, '2-е продолжение за монеты: 300');
  assert(econ.getCoinContinuePrice(2) === null, '3-е продолжение за монеты заблокировано (лимит 2)');

  // Лимит инвентаря бустеров (максимум 5 шт)
  econ.coins = 2000;
  econ.boosters = { laser: 4, gravity: 5, rescue: 3 };
  assert(econ.isBoosterMax('gravity') === true, 'Гравитация заполнена (5/5)');
  assert(econ.isBoosterMax('laser') === false, 'Лазер еще можно купить (4/5)');

  const buyRes = econ.buyBooster('laser');
  assert(buyRes.success === true, 'Покупка лазера успешна');
  assert(econ.getBoosterCount('laser') === 5, 'Запас лазеров стал 5/5');
  assert(econ.getCoins() === 1750, `Списано 250 монет за лазер (осталось 1750), получено: ${econ.getCoins()}`);

  const buyMaxRes = econ.buyBooster('laser');
  assert(buyMaxRes.success === false && buyMaxRes.reason === 'max', 'Покупка лазера отклонена при 5/5');

  // Защита от переплаты за Трио при < 2 свободных слотах (5/5/3 — свободен только rescue)
  const almostFullRes = econ.buyTrioPack();
  assert(almostFullRes.success === false && almostFullRes.reason === 'almost_full', 'Трио отклонен при 1 свободном слоте (reason: almost_full)');
  assert(econ.getCoins() === 1750, 'Монеты не списаны при отказе almost_full');

  // Покупка набора Трио при >= 2 свободных слотах (600 монет)
  econ.boosters = { laser: 4, gravity: 5, rescue: 3 };
  const trioRes = econ.buyTrioPack();
  assert(trioRes.success === true, 'Трио куплен при >= 2 свободных слотах');
  assert(econ.getBoosterCount('rescue') === 4, 'Запас rescue стал 4');
  assert(econ.getBoosterCount('laser') === 5, 'Запас laser стал 5');
  assert(econ.getCoins() === 1150, `Списано 600 монет за Трио (осталось 1150), получено: ${econ.getCoins()}`);

  // Получение набора Трио за 2 рекламы (прогресс 0/2 -> 1/2 -> выдача и сброс 0/2)
  econ.trioAdWatched = 0;
  const ad1 = econ.recordTrioAdWatch();
  assert(ad1.success === true && ad1.granted === false && ad1.watched === 1 && econ.getTrioAdProgress().watched === 1, '1-я реклама для Трио: прогресс 1/2');
  const ad2 = econ.recordTrioAdWatch();
  assert(ad2.success === true && ad2.granted === true && ad2.watched === 0 && econ.getBoosterCount('rescue') === 5, '2-я реклама выдала Трио (rescue 4->5) и сбросила прогресс в 0/2');
  const adFull = econ.recordTrioAdWatch();
  assert(adFull.success === false && adFull.reason === 'all_max', 'Реклама для Трио отклонена при полном инвентаре 5/5/5');

  // Расход бустера
  assert(econ.consumeBooster('laser') === true, 'Расход лазера успешен');
  assert(econ.getBoosterCount('laser') === 4, 'Запас лазера уменьшился до 4');

  // Проверка Admin Mode
  const adminEcon = new EconomyManager({ adminMode: true });
  assert(adminEcon.getCoins() === 50000, `Admin режим начисляет 50000 монет, получено: ${adminEcon.getCoins()}`);
  assert(adminEcon.getBoosterCount('laser') === 5, 'Admin режим выдает полный комплект лазеров (5)');
  assert(adminEcon.getBoosterCount('gravity') === 5, 'Admin режим выдает полный комплект гравитации (5)');
  assert(adminEcon.getBoosterCount('rescue') === 5, 'Admin режим выдает полный комплект спасения (5)');
}

// TEST 9: Collection and Achievements meta-progression
{
  console.log('\n[TEST 9] Проверка Коллекции (55 объектов + вехи) и Достижений (19 испытаний):');
  const { EconomyManager, COLLECTION_MILESTONES, ACHIEVEMENTS_CONFIG } = await import('./src/economy.js');

  const metaEcon = new EconomyManager();
  // Изолируем тест от состояния, которое могли записать предыдущие тесты GameManager
  Object.keys(metaEcon.discovered).forEach(k => metaEcon.discovered[k].clear());
  metaEcon.claimedMilestones.clear();
  metaEcon.playedWorlds.clear();
  metaEcon.annihilatedWorlds.clear();
  metaEcon.gamesPlayed = 0;
  ACHIEVEMENTS_CONFIG.forEach(a => {
    metaEcon.achievements[a.id] = { progress: 0, unlocked: false, claimed: false };
  });
  metaEcon.boosters = { laser: 1, gravity: 1, rescue: 1 };

  assert(metaEcon.getTotalPossibleDiscoveries() === 55, 'Всего 55 объектов в коллекции (5 миров x 11 рангов)');
  assert(COLLECTION_MILESTONES.length === 5, 'Настроено 5 вех наград коллекции');
  assert(ACHIEVEMENTS_CONFIG.length === 19, 'Настроено 19 достижений');
  assert(metaEcon.getDiscoveredCount() === 0, 'Изначально открыто 0 объектов');

  // Открываем 5 разных объектов в мире space
  for (let i = 0; i < 5; i++) {
    const newly = metaEcon.markDiscovered('space', i);
    assert(newly === true, `Объект space#${i} отмечен как впервые открытый`);
  }
  assert(metaEcon.markDiscovered('space', 0) === false, 'Повторное открытие space#0 не считается новым');
  assert(metaEcon.getDiscoveredCount('space') === 5, 'В мире space открыто 5 объектов');
  assert(metaEcon.getDiscoveredCount() === 5, 'Всего открыто 5 объектов');
  assert(metaEcon.isDiscovered('space', 4) === true && metaEcon.isDiscovered('space', 5) === false, 'isDiscovered корректно различает открытые и закрытые ранги');

  // Забираем награду за веху 5
  assert(metaEcon.getUnclaimedMilestonesCount() === 1, 'Доступна 1 неполученная веха (5 объектов)');
  const coinsBeforeMilestone = metaEcon.getCoins();
  const claimMs = metaEcon.claimCollectionMilestone(5);
  assert(claimMs.success === true, 'Награда за 5 объектов успешно получена');
  assert(metaEcon.getCoins() === coinsBeforeMilestone + (claimMs.milestone.coins || 0), 'Начислены монеты за веху коллекции');
  assert(metaEcon.getUnclaimedMilestonesCount() === 0, 'После получения вехи счетчик неполученных равен 0');
  const claimMsAgain = metaEcon.claimCollectionMilestone(5);
  assert(claimMsAgain.success === false && claimMsAgain.reason === 'already_claimed', 'Повторное получение вехи заблокировано');

  // Достижение первого слияния
  metaEcon.recordAchievementProgress('first_merge', 1, true);
  assert(metaEcon.getUnclaimedAchievementsCount() >= 1, 'Появилось готовое к получению достижение first_merge');
  const coinsBeforeAch = metaEcon.getCoins();
  const claimAch = metaEcon.claimAchievement('first_merge');
  assert(claimAch.success === true && claimAch.reward > 0, 'Достижение first_merge успешно забрано');
  assert(metaEcon.getCoins() === coinsBeforeAch + claimAch.reward, 'Баланс увеличился на награду достижения');
  const claimAchAgain = metaEcon.claimAchievement('first_merge');
  assert(claimAchAgain.success === false && claimAchAgain.reason === 'already_claimed', 'Повторное получение достижения отклонено');

  // Проверка гейта minGames (combo_5 недоступен в 1-й игре, открывается с 3-й партии)
  metaEcon.recordAchievementProgress('combo_5', 5, false);
  const comboBeforeGate = metaEcon.getAchievementsList().find(a => a.id === 'combo_5');
  assert(comboBeforeGate?.unlocked === false && comboBeforeGate?.gamesRemaining === 3, 'Достижение combo_5 закрыто в 0-1 игре до порога minGames=3');

  // Проверка автоматических мета-достижений: миры, аннигиляция во всех мирах, 10 игр, арсенал 5/5
  metaEcon.recordWorldPlayed('space');
  metaEcon.recordWorldPlayed('fruit');
  metaEcon.boosters.laser = 5;
  for (let g = 0; g < 10; g++) metaEcon.incrementGamesPlayed();
  ['space', 'fruit', 'garage', 'underwater', 'lab'].forEach(w => metaEcon.recordWorldAnnihilation(w));

  const achList = metaEcon.getAchievementsList();
  const findAch = (id) => achList.find(a => a.id === id);
  assert(findAch('combo_5')?.unlocked === true, 'Достижение combo_5 автоматически разблокировано после 3+ партий');
  assert(findAch('worlds_2')?.unlocked === true, 'Мета-достижение worlds_2 разблокировано');
  assert(findAch('arsenal_5')?.unlocked === true, 'Мета-достижение arsenal_5 (5/5 бустеров) разблокировано');
  assert(findAch('games_10')?.unlocked === true, 'Мета-достижение games_10 (10 партий) разблокировано');
  assert(findAch('annihilate_all')?.unlocked === true, 'Мета-достижение annihilate_all (5 миров) разблокировано');
}

// TEST 10: 7-day Daily Reward progression & streak reset
{
  console.log('\n[TEST 10] Проверка 7-дневного ежедневного бонуса (Daily Reward):');
  const { EconomyManager, DAILY_REWARDS } = await import('./src/economy.js');

  assert(DAILY_REWARDS.length === 7, 'Настроена 7-дневная цепочка ежедневных наград');

  const dEcon = new EconomyManager();
  dEcon.dailyStreak = 0;
  dEcon.lastDailyClaimDate = null;
  dEcon.coins = 0;
  dEcon.boosters = { laser: 1, gravity: 1, rescue: 1 };

  const day1Date = new Date(2026, 10, 20, 12, 0, 0);
  const day2Date = new Date(2026, 10, 21, 10, 0, 0);
  const day3Date = new Date(2026, 10, 22, 15, 0, 0);
  const day5Skipped = new Date(2026, 10, 24, 15, 0, 0);

  assert(dEcon.canClaimDaily(day1Date) === true, 'В 1-й день награда доступна');
  const r1 = dEcon.claimDailyReward(day1Date);
  assert(r1.success === true && r1.day === 1 && dEcon.getCoins() === 35, 'День 1: получено +35 монет');
  assert(dEcon.canClaimDaily(day1Date) === false, 'Повторное получение в тот же день заблокировано');

  const r2 = dEcon.claimDailyReward(day2Date);
  assert(r2.success === true && r2.day === 2 && dEcon.getCoins() === 85, 'День 2 подряд: получено +50 монет (итого 85)');

  const r3 = dEcon.claimDailyReward(day3Date);
  assert(r3.success === true && r3.day === 3 && dEcon.getBoosterCount('laser') === 2, 'День 3 подряд: получен Лазер ×1');

  // Пропуск 1 дня (23 ноября пропущен -> 24 ноября сброс на День 1)
  const rReset = dEcon.claimDailyReward(day5Skipped);
  assert(rReset.success === true && rReset.day === 1 && dEcon.getCoins() === 120, 'После пропуска дня стрик сбрасывается на День 1 (+35 монет)');
}

// TEST 11: Компенсация монет при получении вех коллекции с полным инвентарём 5/5/5
{
  console.log('\n[TEST 11] Компенсация бустеров в claimCollectionMilestone() при 5/5/5:');
  const { EconomyManager } = await import('./src/economy.js');
  const compEcon = new EconomyManager();
  Object.keys(compEcon.discovered).forEach(k => compEcon.discovered[k].clear());
  compEcon.claimedMilestones.clear();
  compEcon.coins = 0;
  compEcon.boosters = { laser: 5, gravity: 5, rescue: 5 };

  // Открываем 40 объектов (вехи 15 = random и 40 = trio)
  ['space', 'fruit', 'garage', 'underwater'].forEach(w => {
    for (let t = 0; t < 10; t++) compEcon.markDiscovered(w, t);
  });

  const m15 = compEcon.claimCollectionMilestone(15);
  assert(m15.success === true && m15.compensatedCoins === 75, `Веха 15 при 5/5/5 даёт +75 монет компенсации (получено: ${m15.compensatedCoins})`);
  assert(compEcon.getCoins() === 30 + 75, `Баланс после вехи 15: 105 (30 + 75), получено: ${compEcon.getCoins()}`);

  const m40 = compEcon.claimCollectionMilestone(40);
  assert(m40.success === true && m40.compensatedCoins === 225, `Веха 40 (Трио) при 5/5/5 даёт +225 монет компенсации (получено: ${m40.compensatedCoins})`);
  assert(compEcon.getCoins() === 105 + 250 + 225, `Баланс после вехи 40: 580, получено: ${compEcon.getCoins()}`);
}

if (errors.length > 0) {
  console.error(`\n❌ НАЙДЕНО ОШИБОК: ${errors.length}`);
  process.exit(1);
} else {
  console.log('\n✨ ВСЕ ТЕСТЫ 5 УРОВНЕЙ И ФИЗИКИ УСПЕШНО ПРОЙДЕНЫ! ✨');
}
