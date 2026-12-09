import Matter from 'matter-js';
import { GAME_CONFIG } from './config.js';

const { Engine, World, Bodies, Body, Composite, Events, Vertices, Collision, Sleeping } = Matter;

export class PhysicsSystem {
  constructor(onCollision, onMerge) {
    this.onCollision = onCollision;
    this.onMerge = onMerge;

    this.engine = Engine.create({
      gravity: { x: 0, y: GAME_CONFIG.gravity, scale: 0.001 },
      enableSleeping: true
    });
    this.world = this.engine.world;

    this.pendingMerges = new Map();
    this.activeEffectTimers = new Set();
    this.activeEffectIntervals = new Set();
    this.currentRestitution = 0.15;
    this.currentFriction = 0.08;
    this.currentFrictionAir = 0.01;
    this.setupWalls();
    this.setupCollisionEvents();
  }

  setGravity(gY) {
    if (this.engine && this.engine.gravity) {
      this.engine.gravity.y = gY;
    }
  }

  setRestitution(r) {
    this.currentRestitution = typeof r === 'number' ? r : 0.15;
  }

  setFriction(f) {
    this.currentFriction = typeof f === 'number' ? f : 0.08;
  }

  setFrictionAir(fa) {
    this.currentFrictionAir = typeof fa === 'number' ? fa : 0.01;
  }

  setTiers(tiers) {
    if (Array.isArray(tiers) && tiers.length > 0) {
      this.tiers = tiers;
    }
  }

  getTiers() {
    return this.tiers || GAME_CONFIG.tiers;
  }

  setupWalls() {
    const { width, height } = GAME_CONFIG;
    const wallThickness = 120;

    const wallOptions = {
      isStatic: true,
      friction: 0.2,
      restitution: 0.1,
      render: { visible: false }
    };

    this.walls = [
      Bodies.rectangle(-wallThickness / 2, height / 2, wallThickness, height * 2, wallOptions),
      Bodies.rectangle(width + wallThickness / 2, height / 2, wallThickness, height * 2, wallOptions),
      Bodies.rectangle(width / 2, height + wallThickness / 2, width * 2, wallThickness, wallOptions)
    ];

    Composite.add(this.world, this.walls);
  }

  setupCollisionEvents() {
    const processPairs = (pairs) => {
      for (let i = 0; i < pairs.length; i++) {
        const { bodyA, bodyB } = pairs[i];
        this.queueMergeCandidate(bodyA, bodyB);
      }
    };

    Events.on(this.engine, 'collisionStart', (event) => {
      const pairs = event.pairs;
      const now = performance.now();

      for (let i = 0; i < pairs.length; i++) {
        const pair = pairs[i];
        const rootA = pair.bodyA?.parent || pair.bodyA;
        const rootB = pair.bodyB?.parent || pair.bodyB;
        if (!rootA || !rootB) continue;

        if ((rootA.plugin?.planet || rootB.plugin?.planet) && !(rootA.isSleeping && rootB.isSleeping)) {
          const vA = rootA.velocity || { x: 0, y: 0 };
          const vB = rootB.velocity || { x: 0, y: 0 };
          const relSpeed = Math.hypot(vA.x - vB.x, vA.y - vB.y);

          // Записываем параметры соударения только при реальной относительной скорости удара
          if (relSpeed > 2.4) {
            if (rootA.plugin?.planet && !rootA.isSleeping) {
              rootA.plugin.planet.impactTime = now;
              rootA.plugin.planet.impactSpeed = Math.min(relSpeed, 12);
            }
            if (rootB.plugin?.planet && !rootB.isSleeping) {
              rootB.plugin.planet.impactTime = now;
              rootB.plugin.planet.impactSpeed = Math.min(relSpeed, 12);
            }

            if (this.onCollision) {
              this.onCollision(relSpeed, rootA, rootB);
            }
          }
        }
      }
      processPairs(pairs);
    });

    Events.on(this.engine, 'collisionActive', (event) => {
      processPairs(event.pairs);
    });
  }

  queueMergeCandidate(rawA, rawB) {
    const bodyA = rawA?.parent || rawA;
    const bodyB = rawB?.parent || rawB;
    if (!bodyA || !bodyB || bodyA === bodyB || bodyA.id === bodyB.id) return;
    if (bodyA.isStatic || bodyB.isStatic) return;

    const planetA = bodyA.plugin?.planet;
    const planetB = bodyB.plugin?.planet;

    if (!planetA || !planetB || planetA === planetB || planetA.id === planetB.id) return;
    if (planetA._merged || planetB._merged || bodyA.plugin?.toRemove || bodyB.plugin?.toRemove) return;
    if (planetA.tier !== planetB.tier) return;

    const now = performance.now();
    if (planetA.birthTime && now - planetA.birthTime < 60) return;
    if (planetB.birthTime && now - planetB.birthTime < 60) return;

    const minId = Math.min(planetA.id, planetB.id);
    const maxId = Math.max(planetA.id, planetB.id);
    const key = `${minId}_${maxId}`;

    if (!this.pendingMerges.has(key)) {
      this.pendingMerges.set(key, {
        bodyA,
        bodyB,
        planetA,
        planetB,
        key
      });
    }
  }

  checkRestingOverlap(planets) {
    if (!planets || planets.length < 2) return;
    const count = planets.length;

    for (let i = 0; i < count; i++) {
      const pA = planets[i];
      if (!pA || pA._merged || !pA.body || pA.body.plugin?.toRemove) continue;

      for (let j = i + 1; j < count; j++) {
        const pB = planets[j];
        if (!pB || pB._merged || !pB.body || pB.body.plugin?.toRemove) continue;
        if (pA.id === pB.id || pA.tier !== pB.tier) continue;

        const tiers = this.getTiers();
        const tierA = tiers[pA.tier];
        const tierB = tiers[pB.tier];
        if (!tierA || !tierB) continue;

        const posA = pA.body ? pA.body.position : { x: pA.x, y: pA.y };
        const posB = pB.body ? pB.body.position : { x: pB.x, y: pB.y };
        const dx = posA.x - posB.x;
        const dy = posA.y - posB.y;
        const distSq = dx * dx + dy * dy;

        const isPoly = !!(tierA.vertices || tierA.vertexParts || tierB.vertices || tierB.vertexParts);
        if (isPoly && pA.body && pB.body) {
          if (pA.body.isSleeping && pB.body.isSleeping) continue;
          const bA = pA.body.bounds;
          const bB = pB.body.bounds;
          if (bA && bB && (bA.max.x < bB.min.x || bB.max.x < bA.min.x || bA.max.y < bB.min.y || bB.max.y < bA.min.y)) {
            continue;
          }
          const broadDist = tierA.radius + tierB.radius + 16;
          if (distSq <= broadDist * broadDist) {
            const col = Collision.collides(pA.body, pB.body);
            if (col && col.collided) {
              this.queueMergeCandidate(pA.body, pB.body);
            }
          }
        } else {
          if (pA.body?.isSleeping && pB.body?.isSleeping) continue;
          const maxDist = (tierA.radius + tierB.radius) * 1.03;
          if (distSq <= maxDist * maxDist) {
            this.queueMergeCandidate(pA.body, pB.body);
          }
        }
      }
    }
  }

  resolvePendingMerges() {
    if (this.pendingMerges.size === 0) return;

    const consumedBodyIds = new Set();
    const readyToMerge = [];

    for (const [key, candidate] of this.pendingMerges) {
      const { bodyA, bodyB, planetA, planetB } = candidate;

      if (!bodyA || !bodyB || !planetA || !planetB) continue;
      if (consumedBodyIds.has(bodyA.id) || consumedBodyIds.has(bodyB.id)) continue;
      if (bodyA.plugin?.toRemove || bodyB.plugin?.toRemove || planetA._merged || planetB._merged) continue;
      if (planetA.tier !== planetB.tier) continue;

      consumedBodyIds.add(bodyA.id);
      consumedBodyIds.add(bodyB.id);

      bodyA.plugin.toRemove = true;
      bodyB.plugin.toRemove = true;
      planetA._merged = true;
      planetB._merged = true;

      readyToMerge.push({ planetA, planetB });
    }

    this.pendingMerges.clear();

    for (let i = 0; i < readyToMerge.length; i++) {
      if (this.onMerge) {
        this.onMerge(readyToMerge[i].planetA, readyToMerge[i].planetB);
      }
    }
  }

  createPlanetBody(x, y, tierIndex, planetInstance) {
    const tiers = this.getTiers();
    const tier = tiers[tierIndex] || tiers[0];
    const r = tier.radius;

    const bodyOptions = {
      restitution: this.currentRestitution,
      friction: this.currentFriction,
      density: 0.002,
      frictionAir: this.currentFrictionAir || 0.01
    };

    let body = null;
    let spriteOffsetNorm = null;

    // 1. Составное полигональное тело из нескольких выпуклых частей (например, Вишня / фрукты с листьями)
    if (tier.vertexParts && Array.isArray(tier.vertexParts) && tier.vertexParts.length > 0) {
      try {
        const subBodies = [];
        for (const partVerts of tier.vertexParts) {
          if (!Array.isArray(partVerts) || partVerts.length < 3) continue;
          const scaled = partVerts.map(v => ({ x: v.x * r, y: v.y * r }));
          const centre = Vertices.centre(scaled);
          const sub = Bodies.fromVertices(centre.x, centre.y, [scaled], bodyOptions);
          if (sub) subBodies.push(sub);
        }
        if (subBodies.length === 1) {
          body = subBodies[0];
        } else if (subBodies.length > 1) {
          body = Body.create({ ...bodyOptions, parts: subBodies });
        }
        if (body) {
          // Смещение центра масс относительно (0,0) спрайта
          spriteOffsetNorm = {
            x: -body.position.x / r,
            y: -body.position.y / r
          };
          Body.setPosition(body, { x, y });
        }
      } catch (err) {
        body = null;
        spriteOffsetNorm = null;
      }
    }

    // 2. Одиночный полигон (подводные существа, округлые фрукты без черенка)
    if (!body && tier.vertices && Array.isArray(tier.vertices) && tier.vertices.length >= 3) {
      const scaledVertices = tier.vertices.map(v => ({
        x: v.x * r,
        y: v.y * r
      }));
      try {
        const centre = Vertices.centre(scaledVertices);
        body = Bodies.fromVertices(centre.x, centre.y, [scaledVertices], bodyOptions);
        if (body) {
          spriteOffsetNorm = {
            x: -body.position.x / r,
            y: -body.position.y / r
          };
          Body.setPosition(body, { x, y });
        }
      } catch (err) {
        body = null;
        spriteOffsetNorm = null;
      }
    }

    // 3. Обычный круглый коллайдер (Космос, Гараж, Лаборатория, жемчужины или fallback)
    if (!body) {
      body = Bodies.circle(x, y, r, bodyOptions);
      spriteOffsetNorm = null;
    }

    if (planetInstance) {
      planetInstance._spriteOffsetNorm = spriteOffsetNorm;
    }

    body.sleepThreshold = 30;
    body.plugin = {
      planet: planetInstance
    };
    if (Array.isArray(body.parts)) {
      for (let i = 0; i < body.parts.length; i++) {
        body.parts[i].sleepThreshold = 30;
        body.parts[i].plugin = { planet: planetInstance };
      }
    }

    Composite.add(this.world, body);
    return body;
  }

  // Пробуждаем спящие тела перед удалением опоры или при действии бустеров
  wakeAllBodies() {
    const bodies = Composite.allBodies(this.world);
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      if (!b.isStatic && b.isSleeping) {
        Sleeping.set(b, false);
      }
    }
  }

  removeBody(body) {
    if (!body) return;
    for (const [key, candidate] of this.pendingMerges) {
      if (candidate.bodyA === body || candidate.bodyB === body || candidate.bodyA?.id === body.id || candidate.bodyB?.id === body.id) {
        this.pendingMerges.delete(key);
      }
    }
    this.wakeAllBodies();
    if (body.plugin) {
      body.plugin.toRemove = true;
      if (body.plugin.planet) {
        body.plugin.planet._merged = true;
      }
    }
    Composite.remove(this.world, body);
  }

  applySpawnImpulse(body) {
    if (!body || body.isStatic) return;
    Body.applyForce(body, body.position, {
      x: (Math.random() - 0.5) * 0.003,
      y: -0.015 * body.mass
    });
  }

  update(dtMs, planets) {
    const clampedDt = Math.min(Math.max(dtMs || 16.67, 1), 40);
    const steps = clampedDt > 16.6 ? Math.min(3, Math.ceil(clampedDt / 16.6)) : 1;
    const stepDt = clampedDt / steps;
    for (let s = 0; s < steps; s++) {
      Engine.update(this.engine, stepDt);
    }

    const bodies = Composite.allBodies(this.world);
    const { width, height } = GAME_CONFIG;
    const maxSpeed = 22;

    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      if (b.plugin?.planet && !b.isStatic && !b.isSleeping) {
        const tiers = this.getTiers();
        const tier = tiers[b.plugin.planet.tier];
        const r = tier ? tier.radius : 20;

        const currentSpeed = Math.hypot(b.velocity.x, b.velocity.y);
        if (currentSpeed > maxSpeed) {
          const factor = maxSpeed / currentSpeed;
          Body.setVelocity(b, {
            x: b.velocity.x * factor,
            y: b.velocity.y * factor
          });
        }

        const isPoly = !!(tier && (tier.vertices || tier.vertexParts));
        const leftDist = (isPoly && b.bounds) ? Math.max(4, b.position.x - b.bounds.min.x) : r;
        const rightDist = (isPoly && b.bounds) ? Math.max(4, b.bounds.max.x - b.position.x) : r;
        const bottomDist = (isPoly && b.bounds) ? Math.max(4, b.bounds.max.y - b.position.y) : r;

        if (b.position.x < leftDist) {
          Body.setPosition(b, { x: leftDist, y: b.position.y });
          if (b.velocity.x < 0) Body.setVelocity(b, { x: -b.velocity.x * 0.25, y: b.velocity.y });
        } else if (b.position.x > width - rightDist) {
          Body.setPosition(b, { x: width - rightDist, y: b.position.y });
          if (b.velocity.x > 0) Body.setVelocity(b, { x: -b.velocity.x * 0.25, y: b.velocity.y });
        }

        if (b.position.y > height - bottomDist) {
          Body.setPosition(b, { x: b.position.x, y: height - bottomDist });
          if (b.velocity.y > 0) Body.setVelocity(b, { x: b.velocity.x, y: -b.velocity.y * 0.25 });
        }
      }
    }

    if (planets) {
      this.checkRestingOverlap(planets);
    }

    this.resolvePendingMerges();
  }

  _trackInterval(fn, ms) {
    const id = setInterval(fn, ms);
    this.activeEffectIntervals.add(id);
    return id;
  }

  _clearTrackedInterval(id) {
    clearInterval(id);
    this.activeEffectIntervals.delete(id);
  }

  _trackTimeout(fn, ms) {
    const id = setTimeout(() => {
      this.activeEffectTimers.delete(id);
      fn();
    }, ms);
    this.activeEffectTimers.add(id);
    return id;
  }

  clearActiveEffects() {
    this.activeEffectTimers.forEach((id) => clearTimeout(id));
    this.activeEffectTimers.clear();
    this.activeEffectIntervals.forEach((id) => clearInterval(id));
    this.activeEffectIntervals.clear();
  }

  // 1. Космос: Сингулярность Чёрной дыры (втягивание по спирали + гравитационный взрыв)
  applyBlackHole(cx = GAME_CONFIG.width / 2, cy = GAME_CONFIG.height * 0.58) {
    this.wakeAllBodies();
    const bodies = Composite.allBodies(this.world);
    const planets = bodies.filter(b => b.plugin?.planet && !b.isStatic && !b.plugin.toRemove);
    if (planets.length === 0) return;

    // Фаза 1: Втягивание планет к горизонту событий с орбитальным закручиванием
    const startTime = performance.now();
    const pullDuration = 340;

    const pullInterval = this._trackInterval(() => {
      const elapsed = performance.now() - startTime;
      if (elapsed >= pullDuration) {
        this._clearTrackedInterval(pullInterval);

        // Фаза 2: Взрыв сингулярности (Supernova burst) наружу веером
        const currentBodies = Composite.allBodies(this.world).filter(b => b.plugin?.planet && !b.isStatic && !b.plugin.toRemove);
        currentBodies.forEach(b => {
          const dx = b.position.x - cx;
          const dy = b.position.y - cy;
          const dist = Math.max(15, Math.hypot(dx, dy));
          const nx = dx / dist;
          const ny = dy / dist;

          const blastSpeed = Math.random() * 6 + 10;
          Body.setVelocity(b, {
            x: Math.max(-16, Math.min(16, nx * blastSpeed + (Math.random() - 0.5) * 6)),
            y: Math.max(-18, Math.min(-6, ny * blastSpeed - 8))
          });
          Body.setAngularVelocity(b, (Math.random() - 0.5) * 0.35);
        });
        return;
      }

      // Применяем силы притяжения к сингулярности
      planets.forEach(b => {
        if (!b.plugin || b.plugin.toRemove) return;
        const dx = cx - b.position.x;
        const dy = cy - b.position.y;
        const dist = Math.max(20, Math.hypot(dx, dy));
        const pullX = (dx / dist) * 7.5;
        const pullY = (dy / dist) * 7.5;
        // Ортогональная тангенциальная сила (вращение вокруг сингулярности)
        const tangX = (-dy / dist) * 6.5;
        const tangY = (dx / dist) * 6.5;

        Body.setVelocity(b, {
          x: b.velocity.x * 0.7 + (pullX + tangX) * 0.3,
          y: b.velocity.y * 0.7 + (pullY + tangY) * 0.3 - 1.2
        });
        Body.setAngularVelocity(b, 0.18);
      });
    }, 28);
  }

  // 2. Гараж: Удар тяжелой кувалды / цехового пневмо-пресса (резкий слэм вниз + взрывной отскок пружин)
  applyHammerStrike() {
    this.wakeAllBodies();
    const bodies = Composite.allBodies(this.world);
    const { width } = GAME_CONFIG;
    const wheels = bodies.filter(b => b.plugin?.planet && !b.isStatic && !b.plugin.toRemove);
    if (wheels.length === 0) return;

    // Фаза 1 (момент удара кувалды): мощнейший прижим колес вниз
    wheels.forEach(b => {
      Body.setVelocity(b, {
        x: (Math.random() - 0.5) * 4,
        y: Math.max(10, b.velocity.y + 13)
      });
      Body.setAngularVelocity(b, (Math.random() - 0.5) * 0.2);
    });

    // Фаза 2 (t = 80 мс): сокрушительный упругий отскок наковальни вверх с вращением дисков
    this._trackTimeout(() => {
      const activeWheels = Composite.allBodies(this.world).filter(b => b.plugin?.planet && !b.isStatic && !b.plugin.toRemove);
      activeWheels.forEach(b => {
        const offset = (b.position.x - width / 2) / (width / 2);
        const bounceX = offset * (Math.random() * 7 + 6) + (Math.random() - 0.5) * 8;
        const bounceY = -(Math.random() * 6 + 14);

        Body.setVelocity(b, {
          x: Math.max(-17, Math.min(17, bounceX)),
          y: Math.max(-20, Math.min(-8, bounceY))
        });
        Body.setAngularVelocity(b, (Math.random() - 0.5) * 0.45);
      });
    }, 80);
  }

  // 3. Фрукты: Тропический смерч / штормовой порыв (волновой циклон слева направо с турбулентностью)
  applyTropicalCyclone() {
    this.wakeAllBodies();
    const bodies = Composite.allBodies(this.world);
    const fruits = bodies.filter(b => b.plugin?.planet && !b.isStatic && !b.plugin.toRemove);
    if (fruits.length === 0) return;

    const startTime = performance.now();
    const cycloneDuration = 360;

    const windInterval = this._trackInterval(() => {
      const elapsed = performance.now() - startTime;
      if (elapsed >= cycloneDuration) {
        this._clearTrackedInterval(windInterval);
        return;
      }

      const progress = elapsed / cycloneDuration;
      fruits.forEach(b => {
        if (!b.plugin || b.plugin.toRemove) return;
        // Волновой порыв слева направо и вверх
        const gustX = Math.sin(progress * Math.PI) * 11 + (Math.random() - 0.5) * 5;
        const liftY = -Math.sin(progress * Math.PI) * 9 - 3;

        Body.setVelocity(b, {
          x: b.velocity.x * 0.8 + gustX * 0.25,
          y: Math.min(b.velocity.y, liftY)
        });
        Body.setAngularVelocity(b, (Math.random() - 0.5) * 0.25);
      });
    }, 30);
  }

  // 4. Подводный мир: Океанический водоворот (закрутка раковин по часовой стрелке с подъемом со дна)
  applyUnderwaterVortex(cx = GAME_CONFIG.width / 2, cy = GAME_CONFIG.height * 0.62) {
    this.wakeAllBodies();
    const bodies = Composite.allBodies(this.world);
    const shells = bodies.filter(b => b.plugin?.planet && !b.isStatic && !b.plugin.toRemove);
    if (shells.length === 0) return;

    const startTime = performance.now();
    const vortexDuration = 480;

    const vortexInterval = this._trackInterval(() => {
      const elapsed = performance.now() - startTime;
      if (elapsed >= vortexDuration) {
        this._clearTrackedInterval(vortexInterval);
        return;
      }

      shells.forEach(b => {
        if (!b.plugin || b.plugin.toRemove) return;
        const dx = cx - b.position.x;
        const dy = cy - b.position.y;
        const dist = Math.max(25, Math.hypot(dx, dy));

        // Втягивание к оси вихря + сильная закрутка по часовой стрелке
        const pullX = (dx / dist) * 5.5;
        const pullY = (dy / dist) * 4.5;
        const swirlX = (-dy / dist) * 9.5;
        const swirlY = (dx / dist) * 9.5;
        // Восходящая тяга воронки со дна
        const lift = -3.8;

        Body.setVelocity(b, {
          x: b.velocity.x * 0.72 + (pullX + swirlX) * 0.28,
          y: b.velocity.y * 0.72 + (pullY + swirlY + lift) * 0.28
        });
        // Раковины естественно переворачиваются гранями
        Body.setAngularVelocity(b, 0.22);
      });
    }, 30);
  }

  // 5. Лаборатория: Квантовая антигравитация и электромагнитный всплеск Тесла
  applyQuantumLevitation() {
    this.wakeAllBodies();
    const bodies = Composite.allBodies(this.world);
    const elements = bodies.filter(b => b.plugin?.planet && !b.isStatic && !b.plugin.toRemove);
    if (elements.length === 0) return;

    // Фаза 1: Антигравитационный полет в невесомости с броуновской квантовой вибрацией
    elements.forEach(b => {
      Body.setVelocity(b, {
        x: (Math.random() - 0.5) * 8,
        y: -(Math.random() * 5 + 13)
      });
      Body.setAngularVelocity(b, (Math.random() - 0.5) * 0.3);
    });

    // Фаза 2 (t = 260 мс): Электромагнитный импульс Тесла (EMP) - импульсный прижим обратно
    this._trackTimeout(() => {
      const activeElements = Composite.allBodies(this.world).filter(b => b.plugin?.planet && !b.isStatic && !b.plugin.toRemove);
      activeElements.forEach(b => {
        Body.setVelocity(b, {
          x: (Math.random() - 0.5) * 12,
          y: Math.max(b.velocity.y, 6.5)
        });
        Body.setAngularVelocity(b, (Math.random() - 0.5) * 0.25);
      });
    }, 260);
  }

  // Универсальный диспетчер / обратная совместимость
  applyShockwave(theme) {
    this.wakeAllBodies();
    if (theme === 'space') return this.applyBlackHole();
    if (theme === 'garage') return this.applyHammerStrike();
    if (theme === 'fruit') return this.applyTropicalCyclone();
    if (theme === 'underwater') return this.applyUnderwaterVortex();
    if (theme === 'lab') return this.applyQuantumLevitation();

    // Fallback: базовый импульс
    const bodies = Composite.allBodies(this.world);
    const { width } = GAME_CONFIG;

    bodies.forEach(body => {
      if (body.plugin?.planet && !body.isStatic && !body.plugin.toRemove) {
        const tierIndex = body.plugin.planet.tier || 0;
        const tierFactor = Math.max(0.65, 1.35 - tierIndex * 0.07);

        const offsetFromCenter = (body.position.x - width / 2) / (width / 2);
        const spreadX = offsetFromCenter * (Math.random() * 4.5 + 3.5) + (Math.random() - 0.5) * 5.5;
        const liftY = -(Math.random() * 4.5 + 9.5) * tierFactor;

        Body.setVelocity(body, {
          x: Math.max(-14, Math.min(14, body.velocity.x * 0.3 + spreadX)),
          y: Math.min(-6, body.velocity.y * 0.2 + liftY)
        });

        Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.16);
      }
    });
  }

  clearAllPlanets() {
    this.clearActiveEffects();
    this.pendingMerges.clear();
    const bodies = Composite.allBodies(this.world);
    bodies.forEach(b => {
      if (b.plugin?.planet) {
        if (b.plugin.planet) b.plugin.planet._merged = true;
        b.plugin.toRemove = true;
        Composite.remove(this.world, b);
      }
    });
  }
}
