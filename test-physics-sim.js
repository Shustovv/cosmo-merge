import { PhysicsSystem } from './src/physics.js';
import { GAME_CONFIG, LEVELS } from './src/config.js';

let errors = [];

function assert(condition, message) {
  if (!condition) {
    console.error(`❌ FAIL: ${message}`);
    errors.push(message);
  } else {
    console.log(`✅ PASS: ${message}`);
  }
}

console.log('--- STARTING QA TEST SUITE: COSMO MERGE PHYSICS & GAMEPLAY ---');

const pastTime = performance.now() - 500; // Гарантированно вне окна 60мс дебаунса

// TEST 1: Triple collision merge resolution
{
  console.log('\n[TEST 1] Проверка тройного соударения (3 планеты одного уровня одновременно):');
  let mergesCalled = [];
  const physics = new PhysicsSystem(null, (pA, pB) => {
    mergesCalled.push({ pA, pB });
  });

  const p1 = { id: 1, tier: 2, birthTime: pastTime };
  const p2 = { id: 2, tier: 2, birthTime: pastTime };
  const p3 = { id: 3, tier: 2, birthTime: pastTime };

  const b1 = physics.createPlanetBody(100, 100, 2, p1);
  const b2 = physics.createPlanetBody(110, 100, 2, p2);
  const b3 = physics.createPlanetBody(120, 100, 2, p3);
  p1.body = b1; p2.body = b2; p3.body = b3;

  // Имитируем контакт 1 со 2, 2 с 3, и 1 с 3
  physics.queueMergeCandidate(b1, b2);
  physics.queueMergeCandidate(b2, b3);
  physics.queueMergeCandidate(b1, b3);

  physics.resolvePendingMerges();

  assert(mergesCalled.length === 1, `Должно произойти ровно 1 слияние, получено: ${mergesCalled.length}`);
  if (mergesCalled.length > 0) {
    assert(mergesCalled[0].pA.id === 1 && mergesCalled[0].pB.id === 2, 'Слились планеты 1 и 2');
  }
  assert(b1.plugin.toRemove === true, 'Тело 1 помечено toRemove');
  assert(b2.plugin.toRemove === true, 'Тело 2 помечено toRemove');
  assert(p1._merged === true, 'Планета 1 помечена _merged');
  assert(p2._merged === true, 'Планета 2 помечена _merged');
  assert(!b3.plugin.toRemove, 'Тело 3 НЕ помечено toRemove');
  assert(!p3._merged, 'Планета 3 НЕ помечена _merged');
  assert(physics.pendingMerges.size === 0, 'pendingMerges полностью очищен');
}

// TEST 2: Self-merge prevention
{
  console.log('\n[TEST 2] Защита от слияния планеты с самой собой:');
  let mergesCalled = [];
  const physics = new PhysicsSystem(null, (pA, pB) => {
    mergesCalled.push({ pA, pB });
  });

  const p1 = { id: 10, tier: 1, birthTime: pastTime };
  const b1 = physics.createPlanetBody(150, 150, 1, p1);
  p1.body = b1;

  physics.queueMergeCandidate(b1, b1);
  assert(physics.pendingMerges.size === 0, 'Попытка слить тело с самим собой не попала в pendingMerges');

  physics.resolvePendingMerges();
  assert(mergesCalled.length === 0, 'Слияние с самим собой не произошло');
  assert(!p1._merged, 'Планета не помечена _merged');
}

// TEST 3: Removal while pending in pendingMerges (Laser / Second Chance)
{
  console.log('\n[TEST 3] Удаление тела через removeBody, пока оно ожидает слияния:');
  let mergesCalled = [];
  const physics = new PhysicsSystem(null, (pA, pB) => {
    mergesCalled.push({ pA, pB });
  });

  const p1 = { id: 21, tier: 3, birthTime: pastTime };
  const p2 = { id: 22, tier: 3, birthTime: pastTime };
  const b1 = physics.createPlanetBody(200, 200, 3, p1);
  const b2 = physics.createPlanetBody(220, 200, 3, p2);
  p1.body = b1; p2.body = b2;

  physics.queueMergeCandidate(b1, b2);
  assert(physics.pendingMerges.size === 1, 'Кандидат добавлен в pendingMerges');

  // Игрок применил лазер на p1
  physics.removeBody(b1);

  assert(physics.pendingMerges.size === 0, 'После removeBody кандидат мгновенно удален из pendingMerges');
  assert(b1.plugin.toRemove === true, 'Тело 1 помечено toRemove');
  assert(p1._merged === true, 'Планета 1 помечена _merged');

  physics.resolvePendingMerges();
  assert(mergesCalled.length === 0, 'Удаленное тело не участвовало в слиянии');
}

// TEST 4: checkRestingOverlap null-safety & exact distance
{
  console.log('\n[TEST 4] checkRestingOverlap: безопасность перебора и отсутствие фантомных слияний:');
  const physics = new PhysicsSystem(null, () => {});

  const p1 = { id: 31, tier: 0, birthTime: pastTime };
  const p2 = { id: 32, tier: 0, birthTime: pastTime };
  const r0 = GAME_CONFIG.tiers[0].radius; // 18

  // Размещаем на расстоянии 40px (r1 + r2 = 36px, значит расстояние 40px - это зазор 4px)
  const b1 = physics.createPlanetBody(100, 100, 0, p1);
  const b2 = physics.createPlanetBody(140, 100, 0, p2);
  p1.body = b1; p2.body = b2;

  const planets = [p1, null, p2, { body: null }];
  physics.checkRestingOverlap(planets);
  assert(physics.pendingMerges.size === 0, 'Тела с воздушным зазором не сливаются');

  // Сближаем до физического контакта (36px)
  b2.position.x = 135;
  physics.checkRestingOverlap(planets);
  assert(physics.pendingMerges.size === 1, 'Контактирующие покоящиеся тела успешно определены');
}

// TEST 5: Boundary & Speed containment in update
{
  console.log('\n[TEST 5] Защита от туннелирования и вылета за стены стакана:');
  const physics = new PhysicsSystem(null, () => {});

  const p1 = { id: 41, tier: 4, birthTime: pastTime };
  const b1 = physics.createPlanetBody(100, 100, 4, p1);
  p1.body = b1;

  // Имитируем экстремальную скорость и попытку вылета за левую стену
  b1.velocity.x = -150;
  b1.velocity.y = 100;
  b1.position.x = -50; // Вылетел влево

  physics.update(16, [p1]);

  const r = GAME_CONFIG.tiers[4].radius;
  assert(b1.position.x >= r, `Позиция возвращена в безопасные границы стакана: ${b1.position.x} >= ${r}`);
  assert(b1.velocity.x >= 0, 'Скорость отскочила от левой стены');
  const finalSpeed = Math.hypot(b1.velocity.x, b1.velocity.y);
  assert(finalSpeed <= 22.01, `Скорость ограничена безопасным максимумом: ${finalSpeed} <= 22`);
}

// TEST 6: clearAllPlanets clean slate
{
  console.log('\n[TEST 6] Полная очистка при рестарте clearAllPlanets:');
  const physics = new PhysicsSystem(null, () => {});
  const p1 = { id: 51, tier: 1, birthTime: pastTime };
  const b1 = physics.createPlanetBody(100, 100, 1, p1);
  p1.body = b1;

  physics.queueMergeCandidate(b1, b1); // не пройдет
  physics.clearAllPlanets();

  assert(p1._merged === true, 'Флаг _merged проставлен');
  assert(b1.plugin.toRemove === true, 'Флаг toRemove проставлен');
  assert(physics.pendingMerges.size === 0, 'pendingMerges пуст');
}

// TEST 7: Проверка полигональных и составных тел (Фрукты, Подводный мир, все 5 уровней)
{
  console.log('\n[TEST 7] Проверка всех 55 тел (полигоны + vertexParts + центр масс):');
  const physics = new PhysicsSystem(null, () => {});
  for (const lvl of LEVELS) {
    physics.setTiers(lvl.tiers);
    for (let t = 0; t < lvl.tiers.length; t++) {
      const p = { id: 1000 + t, tier: t, birthTime: pastTime };
      const body = physics.createPlanetBody(220, 400, t, p);
      p.body = body;
      assert(body && body.parts && body.parts.length >= 1, `${lvl.id} tier ${t} (${lvl.tiers[t].name}) создан`);
      for (const part of body.parts) {
        assert(part.plugin && part.plugin.planet === p, `${lvl.id} tier ${t} part.plugin.planet привязан`);
      }
      if (lvl.id === 'fruit' && t === 1) {
        assert(body.parts.length >= 3, `Вишня (fruit tier 1) использует составное тело из 3 частей: ${body.parts.length}`);
        assert(p._spriteOffsetNorm && Number.isFinite(p._spriteOffsetNorm.y), 'Вишня имеет компенсацию центра масс _spriteOffsetNorm');
      }
    }
    physics.clearAllPlanets();
  }

  // Проверка точной коллизии двух полигональных Вишен (не сливаются по воздуху, сливаются при контакте)
  const fruitLevel = LEVELS.find(l => l.id === 'fruit');
  physics.setTiers(fruitLevel.tiers);
  let mergedCherries = 0;
  physics.onMerge = () => { mergedCherries++; };
  const c1 = { id: 2001, tier: 1, birthTime: pastTime };
  const c2 = { id: 2002, tier: 1, birthTime: pastTime };
  // Вишни шириной ~0.715 * r => на расстоянии 45px (> 36px) не касаются!
  c1.body = physics.createPlanetBody(100, 400, 1, c1);
  c2.body = physics.createPlanetBody(148, 400, 1, c2);
  physics.update(16, [c1, c2]);
  assert(mergedCherries === 0, `Две некасающиеся Вишни на расстоянии 48px не слились по воздуху (${mergedCherries} === 0)`);

  // Ставим ближе так, чтобы контуры коснулись (~28px)
  const c3 = { id: 2003, tier: 1, birthTime: pastTime };
  c3.body = physics.createPlanetBody(128, 400, 1, c3);
  physics.update(16, [c1, c3]);
  assert(mergedCherries === 1, `Касающиеся Вишни корректно слились (${mergedCherries} === 1)`);
  physics.clearAllPlanets();
}

// TEST 8: Режим сна (enableSleeping), пробуждение опоры при removeBody и относительная скорость столкновений
{
  console.log('\n[TEST 8] Усыпление кучи (sleeping), пробуждение при removeBody и фильтр ложных ударов:');
  let collisionSounds = 0;
  const physics = new PhysicsSystem(() => { collisionSounds++; }, () => {});

  const bBottom = { id: 3001, tier: 4, birthTime: pastTime };
  const bTop = { id: 3002, tier: 2, birthTime: pastTime };
  const bodyBottom = physics.createPlanetBody(220, GAME_CONFIG.height - 52, 4, bBottom);
  const bodyTop = physics.createPlanetBody(220, GAME_CONFIG.height - 104 - 33, 2, bTop);
  bBottom.body = bodyBottom;
  bTop.body = bodyTop;

  // Симулируем 180 кадров, чтобы стопка полностью улеглась и заснула
  for (let i = 0; i < 180; i++) {
    physics.update(16, [bBottom, bTop]);
  }
  const soundsAfterSettling = collisionSounds;
  assert(bodyTop.isSleeping === true, 'Верхнее покоящееся тело уснуло (isSleeping === true)');

  // Прогоняем ещё 60 кадров покоя — ни одного ложного звука удара не должно быть
  for (let i = 0; i < 60; i++) {
    physics.update(16, [bBottom, bTop]);
  }
  assert(collisionSounds === soundsAfterSettling, `В спящей стопке нет ложных звуков столкновений (${collisionSounds} === ${soundsAfterSettling})`);

  // Удаляем нижнюю опору (как Лазер или слияние) — верхнее тело обязано проснуться и начать падать!
  const yBefore = bodyTop.position.y;
  physics.removeBody(bodyBottom);
  assert(bodyTop.isSleeping === false, 'После removeBody нижнего тела верхнее мгновенно проснулось');
  for (let i = 0; i < 20; i++) {
    physics.update(16, [bTop]);
  }
  assert(bodyTop.position.y > yBefore + 5, `Проснувшееся тело реально падает вниз (${yBefore.toFixed(1)} -> ${bodyTop.position.y.toFixed(1)})`);
  physics.clearAllPlanets();
}

if (errors.length > 0) {
  console.error(`\n❌ ТЕСТЫ ЗАВЕРШИЛИСЬ С ОШИБКАМИ (${errors.length}):`);
  errors.forEach(e => console.error(` - ${e}`));
  process.exit(1);
} else {
  console.log('\n✨ ВСЕ 16 АВТО-ТЕСТОВ QA УСПЕШНО ПРОЙДЕНЫ БЕЗ ОШИБОК! ✨\n');
  process.exit(0);
}
