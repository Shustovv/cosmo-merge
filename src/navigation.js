import { LEVELS } from './config.js';
import { ASSETS } from './assets_data.js';
import { economy } from './economy.js';
import { sdk } from './sdk.js';

export class AppNavigation {
  constructor(options) {
    this.onStartLevel = options.onStartLevel;
    this.onExitToLevels = options.onExitToLevels;
    this.onOpenCollection = options.onOpenCollection;
    this.onOpenAchievements = options.onOpenAchievements;
    this.sound = options.sound;

    this.screenMenu = document.getElementById('screenMenu');
    this.screenLevels = document.getElementById('screenLevels');
    this.screenGame = document.getElementById('screenGame');

    this.tinderDeck = document.getElementById('tinderDeck');
    this.deckDots = document.getElementById('deckDots');
    this.menuBestScore = document.getElementById('menuBestScore');

    this.currentScreen = 'menu';
    this.currentCardIndex = 0;
    this.levels = LEVELS;

    this.initMenuBg();
    this.initDeck();
    this.bindEvents();
    this.updateRecordDisplay();
    this.updateCoinsDisplay();

    // Реактивное обновление при изменении баланса или покупок
    economy.subscribe(() => {
      this.updateCoinsDisplay();
    });
  }

  initMenuBg() {
    if (ASSETS.menuBg) {
      document.documentElement.style.setProperty('--menu-bg-url', `url("${ASSETS.menuBg}")`);
    }
  }

  updateRecordDisplay() {
    let saved = 0;
    try {
      saved = parseInt(localStorage.getItem('cosmo_merge_best_score') || '0', 10);
    } catch (e) {
      saved = 0;
    }
    if (this.menuBestScore) {
      this.menuBestScore.textContent = saved.toLocaleString('ru-RU');
    }
  }

  updateCoinsDisplay() {
    const coins = economy.getCoins();
    const str = coins.toLocaleString('ru-RU');
    const menuCoins = document.getElementById('menuCoinsAmount');
    const levelsCoins = document.getElementById('levelsCoinsAmount');
    const shopCoins = document.getElementById('shopModalCoinsAmount');
    if (menuCoins) menuCoins.textContent = str;
    if (levelsCoins) levelsCoins.textContent = str;
    if (shopCoins) shopCoins.textContent = str;
  }

  setScreen(screenName, transitionType = 'auto') {
    const prevScreenName = this.currentScreen;
    if (prevScreenName === screenName && this.screenMenu && document.querySelector('.game-screen.active')) {
      return;
    }
    this.currentScreen = screenName;

    const screenMap = {
      menu: this.screenMenu,
      levels: this.screenLevels,
      game: this.screenGame
    };

    const prevEl = screenMap[prevScreenName];
    const nextEl = screenMap[screenName];

    if (!nextEl) return;

    if (screenName === 'menu') {
      this.updateRecordDisplay();
      if (this.sound && typeof this.sound.playMusic === 'function') {
        this.sound.playMusic('menu');
      }
    } else if (screenName === 'levels') {
      this.renderDeck();
      if (this.sound && typeof this.sound.playMusic === 'function') {
        this.sound.playMusic('menu');
      }
    }

    const allTransClasses = [
      'screen-leaving',
      'trans-forward-out', 'trans-backward-out', 'trans-game-out', 'trans-game-exit-out',
      'trans-forward-in', 'trans-backward-in', 'trans-game-in', 'trans-game-exit-in'
    ];

    // Если происходит переключение между разными существующими экранами
    if (prevEl && prevEl !== nextEl && prevEl.classList.contains('active')) {
      if (this.transitionTimer) {
        clearTimeout(this.transitionTimer);
        this.transitionTimer = null;
      }

      // Определяем направление и эффект
      let type = transitionType;
      if (type === 'auto') {
        if (prevScreenName === 'menu' && screenName === 'levels') {
          type = 'forward';
        } else if (prevScreenName === 'levels' && screenName === 'menu') {
          type = 'backward';
        } else if (screenName === 'game') {
          type = 'game-enter';
        } else if (prevScreenName === 'game') {
          type = 'game-exit';
        }
      }

      let outClass = '';
      let inClass = '';
      if (type === 'forward') {
        outClass = 'trans-forward-out';
        inClass = 'trans-forward-in';
      } else if (type === 'backward') {
        outClass = 'trans-backward-out';
        inClass = 'trans-backward-in';
      } else if (type === 'game-enter') {
        outClass = 'trans-game-out';
        inClass = 'trans-game-in';
      } else if (type === 'game-exit') {
        outClass = 'trans-game-exit-out';
        inClass = 'trans-game-exit-in';
      }

      // Переводим предыдущий экран в режим ухода (без резкого скрытия!)
      prevEl.classList.remove('active');
      prevEl.classList.add('screen-leaving');
      if (outClass) prevEl.classList.add(outClass);

      // Запускаем вход нового экрана
      nextEl.classList.remove(...allTransClasses);
      if (inClass) nextEl.classList.add(inClass);
      nextEl.classList.add('active');

      this.transitionTimer = setTimeout(() => {
        [this.screenMenu, this.screenLevels, this.screenGame].forEach(s => {
          if (s && s !== nextEl) {
            s.classList.remove('active', ...allTransClasses);
          }
        });
        nextEl.classList.remove('trans-forward-in', 'trans-backward-in', 'trans-game-in', 'trans-game-exit-in');
        this.transitionTimer = null;
      }, 340);
    } else {
      // Прямое переключение при первой загрузке
      [this.screenMenu, this.screenLevels, this.screenGame].forEach(s => {
        if (s) {
          s.classList.remove('active', ...allTransClasses);
        }
      });
      nextEl.classList.add('active');
    }
  }

  initDeck() {
    if (!this.tinderDeck) return;
    this.tinderDeck.innerHTML = '';
    this.cardElements = [];

    this.levels.forEach((lvl, idx) => {
      const isUnlocked = economy.isLevelUnlocked(lvl.id);
      const cost = economy.getLevelCost(lvl.id);
      const diff = economy.getLevelDifficulty(lvl.id);
      const formattedCost = cost.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u00A0');

      const card = document.createElement('div');
      card.className = `deck-card ${isUnlocked ? 'card-unlocked' : 'card-locked'}`;
      card.dataset.index = idx;
      card.dataset.levelId = lvl.id;

      const imgData = ASSETS[lvl.assetKey] || '';
      const starsCount = Math.max(1, Math.min(5, Number(diff.stars) || 1));
      const filledStars = '★'.repeat(starsCount);
      const emptyStars = '☆'.repeat(5 - starsCount);
      const lvlBest = typeof sdk.getLevelBestScore === 'function' ? sdk.getLevelBestScore(lvl.id) : 0;

      card.innerHTML = `
        <div class="card-inner">
          <div class="card-diff-badge ${diff.badgeClass}">
            <span class="stars-wrap" aria-label="Сложность ${starsCount} из 5">
              <span class="stars-gold">${filledStars}</span><span class="stars-dim">${emptyStars}</span>
            </span>
            <span class="diff-label">${diff.label}</span>
          </div>
          <img src="${imgData}" class="card-img" alt="${lvl.title || lvl.id}" draggable="false" />
          ${!isUnlocked ? `
            <div class="card-lock-overlay"></div>
          ` : ''}
          ${isUnlocked ? `
            <div class="card-best-badge" data-best-level="${lvl.id}" style="${lvlBest > 0 ? '' : 'display:none;'}">
              👑 Рекорд: ${lvlBest.toLocaleString('ru-RU')}
            </div>
            <button class="card-play-btn btn-unlocked" data-level-id="${lvl.id}" aria-label="Играть: ${lvl.title || lvl.id}">
              <svg class="card-play-svg" viewBox="0 0 24 24" fill="currentColor">
                <path d="M8 5.5v13a1 1 0 001.55.83l10.5-6.5a1 1 0 000-1.66l-10.5-6.5A1 1 0 008 5.5z"/>
              </svg>
              <span class="card-play-label">ИГРАТЬ</span>
            </button>
          ` : `
            <button class="card-play-btn btn-buy" data-level-id="${lvl.id}" aria-label="Открыть за ${cost} монет: ${lvl.title || lvl.id}">
              <span class="btn-coin-icon">🪙</span>
              <span class="card-play-label">${formattedCost}&nbsp;ОТКРЫТЬ</span>
            </button>
          `}
        </div>
      `;

      // Привязка событий к отдельной кнопке карточки
      const playBtn = card.querySelector('.card-play-btn');
      if (playBtn) {
        playBtn.addEventListener('pointerdown', (e) => {
          e.stopPropagation();
          playBtn.classList.add('btn-pressed');
        });
        const releaseBtn = () => {
          playBtn.classList.remove('btn-pressed');
        };
        playBtn.addEventListener('pointerup', releaseBtn);
        playBtn.addEventListener('pointercancel', releaseBtn);
        playBtn.addEventListener('pointerleave', releaseBtn);

        playBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.handleLevelSelect(lvl);
        });
      }

      this.tinderDeck.appendChild(card);
      this.cardElements.push(card);
    });

    this.renderDeck();
    this.initDeckGestures();
  }

  renderDeck() {
    const total = this.cardElements.length;
    if (total === 0) return;

    this.cardElements.forEach((card, idx) => {
      const diff = (idx - this.currentCardIndex + total) % total;
      const playBtn = card.querySelector('.card-play-btn');

      card.style.transition = 'transform 0.35s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.35s ease, filter 0.35s ease';
      
      if (diff === 0) {
        // Активная верхняя карточка
        card.style.transform = 'translate3d(0, 0, 0) scale(1) rotate(0deg)';
        card.style.opacity = '1';
        card.style.filter = 'drop-shadow(0 16px 32px rgba(76, 29, 149, 0.35)) drop-shadow(0 4px 10px rgba(0, 0, 0, 0.15))';
        card.style.zIndex = '10';
        card.style.pointerEvents = 'auto';
        card.style.cursor = 'grab';
        if (playBtn) {
          playBtn.style.pointerEvents = 'auto';
          playBtn.tabIndex = 0;
        }
      } else if (diff === 1) {
        // Первая за ней
        card.style.transform = 'translate3d(24px, 12px, 0) scale(0.93) rotate(2.8deg)';
        card.style.opacity = '0.88';
        card.style.filter = 'brightness(0.92) drop-shadow(0 12px 24px rgba(76, 29, 149, 0.25))';
        card.style.zIndex = '9';
        card.style.pointerEvents = 'auto';
        card.style.cursor = 'pointer';
        if (playBtn) {
          playBtn.style.pointerEvents = 'none';
          playBtn.tabIndex = -1;
        }
      } else if (diff === 2) {
        // Вторая за ней
        card.style.transform = 'translate3d(48px, 24px, 0) scale(0.86) rotate(5.4deg)';
        card.style.opacity = '0.68';
        card.style.filter = 'brightness(0.84) drop-shadow(0 8px 16px rgba(76, 29, 149, 0.2))';
        card.style.zIndex = '8';
        card.style.pointerEvents = 'none';
        if (playBtn) {
          playBtn.style.pointerEvents = 'none';
          playBtn.tabIndex = -1;
        }
      } else if (diff === total - 1) {
        // Вылетевшая карточка (для бесшовного кольца)
        card.style.transform = 'translate3d(-24px, 12px, 0) scale(0.92) rotate(-3.2deg)';
        card.style.opacity = '0';
        card.style.zIndex = '1';
        card.style.pointerEvents = 'none';
        if (playBtn) {
          playBtn.style.pointerEvents = 'none';
          playBtn.tabIndex = -1;
        }
      } else {
        // Скрытые глубокие слои
        card.style.transform = 'translate3d(60px, 30px, 0) scale(0.8) rotate(7deg)';
        card.style.opacity = '0';
        card.style.zIndex = '1';
        card.style.pointerEvents = 'none';
        if (playBtn) {
          playBtn.style.pointerEvents = 'none';
          playBtn.tabIndex = -1;
        }
      }
    });

    this.updateDots();
    this.refreshDeckRecords();
  }

  refreshDeckRecords() {
    if (!this.cardElements || typeof sdk.getLevelBestScore !== 'function') return;
    this.cardElements.forEach((card) => {
      const badge = card.querySelector('.card-best-badge');
      if (!badge) return;
      const lvlId = badge.dataset.bestLevel;
      const best = sdk.getLevelBestScore(lvlId);
      if (best > 0) {
        badge.style.display = 'inline-flex';
        badge.textContent = `👑 Рекорд: ${best.toLocaleString('ru-RU')}`;
      } else {
        badge.style.display = 'none';
      }
    });
  }

  updateDots() {
    if (!this.deckDots) return;
    this.deckDots.innerHTML = '';
    this.levels.forEach((_, idx) => {
      const dot = document.createElement('button');
      dot.className = `deck-dot ${idx === this.currentCardIndex ? 'active' : ''}`;
      dot.setAttribute('aria-label', `Локация ${idx + 1}`);
      dot.addEventListener('click', () => {
        this.currentCardIndex = idx;
        this.renderDeck();
      });
      this.deckDots.appendChild(dot);
    });
  }

  nextCard() {
    this.currentCardIndex = (this.currentCardIndex + 1) % this.cardElements.length;
    this.renderDeck();
  }

  prevCard() {
    const total = this.cardElements.length;
    this.currentCardIndex = (this.currentCardIndex - 1 + total) % total;
    this.renderDeck();
  }

  handleLevelSelect(level) {
    if (!level) return;
    const isUnlocked = economy.isLevelUnlocked(level.id);
    if (isUnlocked) {
      if (this.sound) {
        this.sound.play('click');
        this.sound.stopAllMusic();
      }
      this.setScreen('game');
      if (this.onStartLevel) this.onStartLevel(level);
    } else {
      // Попытка разблокировки локации за монеты
      const res = economy.unlockLevel(level.id);
      if (res.success) {
        if (this.sound) this.sound.play('merge');
        this.showToast(`🎉 Локация «${level.title}» разблокирована!`);
        this.initDeck();
        this.updateCoinsDisplay();
      } else {
        if (this.sound) this.sound.play('locked');
        const activeCard = this.cardElements[this.currentCardIndex];
        if (activeCard) {
          activeCard.classList.remove('card-locked-shake');
          void activeCard.offsetWidth; // перезапуск анимации
          activeCard.classList.add('card-locked-shake');
          setTimeout(() => {
            activeCard.classList.remove('card-locked-shake');
          }, 400);
        }
        this.showToast(`Нужно еще ${res.needed} 🪙 для разблокировки!`);
      }
    }
  }

  initDeckGestures() {
    if (this._deckGesturesBound || !this.tinderDeck) return;
    this._deckGesturesBound = true;

    let startX = 0;
    let startY = 0;
    let currentX = 0;
    let currentY = 0;
    let isDragging = false;
    let isAnimatingSwipe = false;
    let activeCard = null;
    let movedDistance = 0;
    let startTime = 0;

    const getPoint = (e) => {
      if (typeof e.clientX === 'number' && typeof e.clientY === 'number') {
        return { x: e.clientX, y: e.clientY };
      }
      const t = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]);
      return t ? { x: t.clientX, y: t.clientY } : { x: currentX, y: currentY };
    };

    const onPointerDown = (e) => {
      if (isAnimatingSwipe) return;
      // Если клик пришелся на отдельную кнопку «ИГРАТЬ», не запускаем жест колоды
      if (e.target && e.target.closest && e.target.closest('.card-play-btn')) return;

      // Если кликнули по выступающей следующей карточке (diff === 1), листаем к ней
      const targetCard = e.target && e.target.closest ? e.target.closest('.deck-card') : null;
      if (targetCard && targetCard !== this.cardElements[this.currentCardIndex]) {
        const targetIdx = parseInt(targetCard.dataset.index, 10);
        const total = this.cardElements.length;
        const diff = (targetIdx - this.currentCardIndex + total) % total;
        if (diff === 1) {
          this.nextCard();
          return;
        }
      }

      activeCard = this.cardElements[this.currentCardIndex];
      if (!activeCard) return;

      const pt = getPoint(e);
      isDragging = true;
      movedDistance = 0;
      startTime = performance.now();
      startX = pt.x;
      startY = pt.y;
      currentX = startX;
      currentY = startY;

      activeCard.style.transition = 'none';
      if (e.pointerId !== undefined) {
        try {
          activeCard.setPointerCapture(e.pointerId);
        } catch (err) {}
      }
    };

    const onPointerMove = (e) => {
      if (!isDragging || !activeCard) return;
      const pt = getPoint(e);
      currentX = pt.x;
      currentY = pt.y;

      const dx = currentX - startX;
      const dy = currentY - startY;
      movedDistance = Math.hypot(dx, dy);

      const rot = dx * 0.055;
      activeCard.style.transform = `translate3d(${dx}px, ${dy * 0.22}px, 0) rotate(${rot}deg) scale(1)`;

      // Предпросмотр масштабирования следующей карточки в стопке
      const nextIdx = (this.currentCardIndex + 1) % this.cardElements.length;
      const nextCard = this.cardElements[nextIdx];
      if (nextCard && Math.abs(dx) > 10) {
        const factor = Math.min(Math.abs(dx) / 120, 1);
        const scale = 0.93 + factor * 0.05;
        const tx = 24 - factor * 16;
        nextCard.style.transform = `translate3d(${tx}px, ${12 - factor * 8}px, 0) scale(${scale}) rotate(${2.8 - factor * 2.2}deg)`;
      }
    };

    const onPointerUp = (e) => {
      if (!isDragging || !activeCard) return;
      isDragging = false;

      const pt = getPoint(e);
      currentX = pt.x;
      currentY = pt.y;

      const dx = currentX - startX;
      const dt = Math.max(performance.now() - startTime, 1);
      const vx = dx / dt; // скорость свайпа (px/ms)
      const threshold = 50;
      const isFastFlick = Math.abs(vx) > 0.35 && movedDistance > 16;

      // Если почти не сдвинули и тап был быстрым — это клик/выбор карточки
      if (movedDistance < 18 && dt < 650) {
        const activeLevel = this.levels[this.currentCardIndex];
        this.handleLevelSelect(activeLevel);
        this.renderDeck();
      } else if (dx < -threshold || (isFastFlick && vx < 0)) {
        // Свайп / флик влево -> следующая карточка
        isAnimatingSwipe = true;
        const flyDuration = Math.max(0.18, Math.min(0.28, 0.26 / Math.max(Math.abs(vx), 0.5)));
        activeCard.style.transition = `transform ${flyDuration}s ease-out, opacity ${flyDuration}s ease-out`;
        activeCard.style.transform = `translate3d(-390px, 35px, 0) rotate(-24deg) scale(0.88)`;
        activeCard.style.opacity = '0';
        setTimeout(() => {
          try {
            this.nextCard();
          } finally {
            isAnimatingSwipe = false;
          }
        }, 110);
      } else if (dx > threshold || (isFastFlick && vx > 0)) {
        // Свайп / флик вправо -> предыдущая карточка
        isAnimatingSwipe = true;
        const flyDuration = Math.max(0.18, Math.min(0.28, 0.26 / Math.max(Math.abs(vx), 0.5)));
        activeCard.style.transition = `transform ${flyDuration}s ease-out, opacity ${flyDuration}s ease-out`;
        activeCard.style.transform = `translate3d(390px, 35px, 0) rotate(24deg) scale(0.88)`;
        activeCard.style.opacity = '0';
        setTimeout(() => {
          try {
            this.prevCard();
          } finally {
            isAnimatingSwipe = false;
          }
        }, 110);
      } else {
        // Пружинный отскок в центр
        this.renderDeck();
      }

      if (e.pointerId !== undefined) {
        try {
          activeCard.releasePointerCapture(e.pointerId);
        } catch (err) {}
      }
      activeCard = null;
    };

    if (this.tinderDeck) {
      if (typeof window !== 'undefined' && window.PointerEvent) {
        this.tinderDeck.addEventListener('pointerdown', onPointerDown);
        this.tinderDeck.addEventListener('pointermove', onPointerMove);
        this.tinderDeck.addEventListener('pointerup', onPointerUp);
        this.tinderDeck.addEventListener('pointercancel', onPointerUp);
      } else {
        this.tinderDeck.addEventListener('touchstart', onPointerDown, { passive: true });
        this.tinderDeck.addEventListener('touchmove', onPointerMove, { passive: true });
        this.tinderDeck.addEventListener('touchend', onPointerUp);
        this.tinderDeck.addEventListener('touchcancel', onPointerUp);
      }
    }
  }

  showToast(message) {
    let toast = document.getElementById('appToast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'appToast';
      toast.className = 'app-toast';
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add('visible');
    clearTimeout(this._toastTimeout);
    this._toastTimeout = setTimeout(() => {
      toast.classList.remove('visible');
    }, 2200);
  }

  bindEvents() {
    // Главное меню: кнопка «ИГРАТЬ»
    const menuPlayBtn = document.getElementById('menuPlayBtn');
    if (menuPlayBtn) {
      menuPlayBtn.addEventListener('click', () => {
        if (this.sound) this.sound.play('click');
        this.setScreen('levels');
      });
    }

    // Открытие магазина бустеров
    const openShop = () => {
      if (this.sound) this.sound.play('click');
      const shopModal = document.getElementById('shopModal');
      if (shopModal) {
        this.updateCoinsDisplay();
        shopModal.classList.add('visible');
      }
    };
    const menuShopBtn = document.getElementById('menuShopBtn');
    const menuCoinPill = document.getElementById('menuCoinPill');
    const levelsCoinPill = document.getElementById('levelsCoinPill');
    if (menuShopBtn) menuShopBtn.addEventListener('click', openShop);
    if (menuCoinPill) menuCoinPill.addEventListener('click', openShop);
    if (levelsCoinPill) levelsCoinPill.addEventListener('click', openShop);

    // Главное меню: «КОЛЛЕКЦИЯ»
    const menuCollectionBtn = document.getElementById('menuCollectionBtn');
    if (menuCollectionBtn) {
      menuCollectionBtn.addEventListener('click', () => {
        if (this.sound) this.sound.play('click');
        if (this.onOpenCollection) {
          this.onOpenCollection();
        } else {
          const modal = document.getElementById('collectionModal');
          if (modal) modal.classList.add('visible');
        }
      });
    }

    // Главное меню: «ДОСТИЖЕНИЯ»
    const menuAchievementsBtn = document.getElementById('menuAchievementsBtn');
    if (menuAchievementsBtn) {
      menuAchievementsBtn.addEventListener('click', () => {
        if (this.sound) this.sound.play('click');
        if (this.onOpenAchievements) {
          this.onOpenAchievements();
        } else {
          const modal = document.getElementById('achievementsModal');
          if (modal) modal.classList.add('visible');
        }
      });
    }

    // Экран уровней: Назад в главное меню
    const levelsBackBtn = document.getElementById('levelsBackBtn');
    if (levelsBackBtn) {
      levelsBackBtn.addEventListener('click', () => {
        if (this.sound) this.sound.play('click');
        this.setScreen('menu');
      });
    }

    // Экран уровней: стрелки навигации
    const deckPrevBtn = document.getElementById('deckPrevBtn');
    const deckNextBtn = document.getElementById('deckNextBtn');
    if (deckPrevBtn) deckPrevBtn.addEventListener('click', () => {
      if (this.sound) this.sound.play('click');
      this.prevCard();
    });
    if (deckNextBtn) deckNextBtn.addEventListener('click', () => {
      if (this.sound) this.sound.play('click');
      this.nextCard();
    });

    // В игре: кнопка выхода в выбор уровней
    const gameHomeBtn = document.getElementById('gameHomeBtn');
    if (gameHomeBtn) {
      gameHomeBtn.addEventListener('click', () => {
        if (this.onExitToLevels) {
          this.onExitToLevels();
        }
        if (this.sound) {
          this.sound.play('click');
          this.sound.stopAllMusic();
          this.sound.playMusic('menu');
        }
        this.setScreen('levels');
      });
    }
  }
}
