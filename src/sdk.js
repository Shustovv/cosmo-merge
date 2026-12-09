import { sound } from './audio.js';

// Универсальный адаптер рекламы и платформы:
// - Android (Capacitor): нативный Yandex Mobile Ads SDK
// - Яндекс Игры (web iframe): YaGames SDK v2
// - Локальный HTML / браузер: локальная эмуляция для тестирования

const LEVEL_SCORES_KEY = 'droptop_best_scores_by_level_v1';

export class YandexSDKAdapter {
  constructor() {
    this.ysdk = null;
    this.yandexAdsPlugin = null;
    this.isNativeAndroid = false;
    this.player = null;
    this.leaderboard = null;
    this.lastInterstitialTime = 0;
    this.lastRewardedTime = 0;
    this.interstitialCooldown = 120 * 1000; // Для YaGames Web iframe
    this.nativeInterstitialCooldown = 90 * 1000; // Временной кулдаун для Android (РСЯ)
    this.interstitialAfterRewardCooldown = 45 * 1000; // Иммунитет от межстраничной после просмотра Rewarded
    this.isShowingAd = false;

    this.onPauseCallbacks = [];
    this.onResumeCallbacks = [];
    this.onAdUnavailableCallbacks = [];

    this.setupVisibilityListeners();
  }

  getNativeAdsPlugin() {
    if (typeof window === 'undefined') return null;
    const cap = window.Capacitor;
    const isNative = !!(cap?.isNativePlatform?.());
    this.isNativeAndroid = isNative;
    if (!isNative) return null;
    return cap?.Plugins?.YandexAds || null;
  }

  async init() {
    this.yandexAdsPlugin = this.getNativeAdsPlugin();
    if (this.yandexAdsPlugin) {
      try {
        await this.yandexAdsPlugin.initializeAds();
      } catch (e) {
        console.warn('[YandexAds Native] Ошибка инициализации:', e);
      }
      return;
    }

    if (this.isNativeAndroid) {
      console.warn('[YandexAds Native] Capacitor плагин YandexAds не найден');
      return;
    }

    // Веб-режим: подключаем YaGames SDK только внутри iframe на http/https
    const timeoutPromise = new Promise((resolve) => setTimeout(resolve, 2500, null));

    const ysdkPromise = new Promise((resolve) => {
      const hasWindow = typeof window !== 'undefined';
      const isYandexIframe = hasWindow
        && /^https?:$/.test(window.location.protocol)
        && window.parent !== window;

      if (!isYandexIframe) {
        resolve(null);
        return;
      }

      const initWhenReady = () => {
        if (!window.YaGames) {
          resolve(null);
          return;
        }
        window.YaGames.init()
          .then((ysdk) => resolve(ysdk))
          .catch((err) => {
            console.warn('[YaGames SDK] Ошибка инициализации:', err);
            resolve(null);
          });
      };

      if (window.YaGames) {
        initWhenReady();
      } else {
        const script = document.createElement('script');
        script.src = 'https://yandex.ru/games/sdk/v2';
        script.async = true;
        script.onload = initWhenReady;
        script.onerror = () => resolve(null);
        document.head.appendChild(script);
      }
    });

    try {
      this.ysdk = await Promise.race([ysdkPromise, timeoutPromise]);
      if (this.ysdk) {
        this.setupYandexEvents();
        await this.initPlayer();
      }
    } catch (e) {
      console.warn('[YaGames SDK] Ошибка таймаута:', e);
    }
  }

  async initPlayer() {
    if (!this.ysdk) return;
    try {
      this.player = await this.ysdk.getPlayer({ scopes: false });
    } catch (e) {
      console.warn('[YaGames SDK] Гостевой режим игрока:', e);
    }
  }

  setupYandexEvents() {
    if (!this.ysdk) return;

    if (this.ysdk.onEvent) {
      this.ysdk.onEvent(this.ysdk.EVENTS.GAME_API_PAUSE, () => this.triggerPause());
      this.ysdk.onEvent(this.ysdk.EVENTS.GAME_API_RESUME, () => this.triggerResume());
    }
  }

  setupVisibilityListeners() {
    if (typeof document === 'undefined') return;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.triggerPause();
      } else {
        this.triggerResume();
      }
    });
  }

  onPause(cb) {
    this.onPauseCallbacks.push(cb);
  }

  onResume(cb) {
    this.onResumeCallbacks.push(cb);
  }

  onAdUnavailable(cb) {
    this.onAdUnavailableCallbacks.push(cb);
  }

  triggerAdUnavailable(reason) {
    this.onAdUnavailableCallbacks.forEach((cb) => {
      try { cb(reason); } catch (e) { console.error(e); }
    });
  }

  triggerPause() {
    if (sound?.ctx && sound.ctx.state === 'running') {
      try { sound.ctx.suspend(); } catch (e) {}
    }
    if (sound?.activeAudio && !sound.activeAudio.paused) {
      try { sound.activeAudio.pause(); } catch (e) {}
    }
    this.onPauseCallbacks.forEach(cb => {
      try { cb(); } catch (e) { console.error(e); }
    });
  }

  triggerResume() {
    if (sound?.ctx && sound.ctx.state === 'suspended' && !sound.muted) {
      try { sound.ctx.resume(); } catch (e) {}
    }
    if (sound?.activeAudio && sound.activeAudio.paused && !sound.muted && !sound.musicMuted && sound.currentTrackKey) {
      try { sound.activeAudio.play().catch(() => {}); } catch (e) {}
    }
    this.onResumeCallbacks.forEach(cb => {
      try { cb(); } catch (e) { console.error(e); }
    });
  }

  notifyLoaded() {
    if (this.ysdk?.features?.LoadingAPI?.ready) {
      try {
        this.ysdk.features.LoadingAPI.ready();
      } catch (e) {
        console.warn(e);
      }
    }
  }

  async getBestScore() {
    let localBest = 0;
    try {
      localBest = parseInt(localStorage.getItem('cosmo_merge_best_score') || '0', 10);
    } catch (e) {}

    if (this.player) {
      try {
        const data = await this.player.getData(['bestScore']);
        if (data && typeof data.bestScore === 'number') {
          const cloudBest = data.bestScore;
          if (cloudBest > localBest) {
            localBest = cloudBest;
            try {
              localStorage.setItem('cosmo_merge_best_score', String(localBest));
            } catch (e) {}
          }
        }
      } catch (e) {
        console.warn('[YaGames SDK] Ошибка получения рекорда из облака:', e);
      }
    }

    return localBest;
  }

  async saveBestScore(score) {
    try {
      localStorage.setItem('cosmo_merge_best_score', String(score));
    } catch (e) {}

    if (this.player) {
      try {
        await this.player.setData({ bestScore: score });
      } catch (e) {
        console.warn('[YaGames SDK] Ошибка сохранения в облако:', e);
      }
    }

    if (this.ysdk && this.ysdk.getLeaderboards) {
      try {
        const lb = await this.ysdk.getLeaderboards();
        await lb.setLeaderboardScore('mainLeaderboard', score);
      } catch (e) {
        console.warn('[YaGames SDK] Ошибка записи в лидерборд:', e);
      }
    }
  }

  getLevelBestScoresMap() {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const raw = window.localStorage.getItem(LEVEL_SCORES_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') return parsed;
        }
      }
    } catch (e) {}
    return {};
  }

  getLevelBestScore(levelId = 'space') {
    const map = this.getLevelBestScoresMap();
    const val = parseInt(map[levelId], 10);
    return !isNaN(val) && val > 0 ? val : 0;
  }

  saveLevelBestScore(levelId, score) {
    if (!levelId) return;
    const numeric = Math.max(0, Math.floor(Number(score) || 0));
    const map = this.getLevelBestScoresMap();
    if (numeric > (parseInt(map[levelId], 10) || 0)) {
      map[levelId] = numeric;
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.setItem(LEVEL_SCORES_KEY, JSON.stringify(map));
        }
      } catch (e) {}
    }
  }

  resetAllBestScores() {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem('cosmo_merge_best_score', '0');
        window.localStorage.removeItem(LEVEL_SCORES_KEY);
      }
    } catch (e) {}
  }

  hasRecentRewarded() {
    return this.lastRewardedTime > 0 && (Date.now() - this.lastRewardedTime) < this.interstitialAfterRewardCooldown;
  }

  async showInterstitialAd() {
    if (this.isShowingAd) return false;
    if (this.hasRecentRewarded()) {
      return false;
    }

    const nativePlugin = this.yandexAdsPlugin || this.getNativeAdsPlugin();
    if (nativePlugin) {
      if (this.lastInterstitialTime > 0 && (Date.now() - this.lastInterstitialTime) < this.nativeInterstitialCooldown) {
        return false;
      }
      this.yandexAdsPlugin = nativePlugin;
      this.isShowingAd = true;
      this.triggerPause();
      try {
        const res = await nativePlugin.showInterstitial();
        if (res && res.shown) {
          this.lastInterstitialTime = Date.now();
          return true;
        }
        return false;
      } catch (err) {
        console.warn('[YandexAds Native] Ошибка показа Interstitial:', err);
        return false;
      } finally {
        this.isShowingAd = false;
        this.triggerResume();
      }
    }

    if (this.isNativeAndroid) {
      return false;
    }

    const now = Date.now();
    if (now - this.lastInterstitialTime < this.interstitialCooldown) {
      return false;
    }

    if (this.ysdk?.adv?.showFullscreenAdv) {
      this.isShowingAd = true;
      this.triggerPause();
      this.ysdk.adv.showFullscreenAdv({
        callbacks: {
          onClose: () => {
            this.lastInterstitialTime = Date.now();
            this.isShowingAd = false;
            this.triggerResume();
          },
          onError: (err) => {
            console.warn('[YaGames SDK] Ошибка FullscreenAdv:', err);
            this.isShowingAd = false;
            this.triggerResume();
          }
        }
      });
      return true;
    }

    this.lastInterstitialTime = now;
    return true;
  }

  async showRewardedAd(onReward, onUnavailable) {
    if (this.isShowingAd) return false;

    const nativePlugin = this.yandexAdsPlugin || this.getNativeAdsPlugin();
    if (nativePlugin) {
      this.yandexAdsPlugin = nativePlugin;
      this.isShowingAd = true;
      this.triggerPause();
      try {
        const res = await nativePlugin.showRewarded();
        if (res && res.rewarded) {
          this.lastRewardedTime = Date.now();
          if (onReward) onReward();
          return true;
        }
        const reason = res?.reason || 'not_ready';
        if (onUnavailable) {
          onUnavailable(reason);
        } else {
          this.triggerAdUnavailable(reason);
        }
        return false;
      } catch (err) {
        console.warn('[YandexAds Native] Ошибка показа Rewarded:', err);
        if (onUnavailable) {
          onUnavailable('error');
        } else {
          this.triggerAdUnavailable('error');
        }
        return false;
      } finally {
        this.isShowingAd = false;
        this.triggerResume();
      }
    }

    if (this.isNativeAndroid) {
      if (onUnavailable) {
        onUnavailable('plugin_missing');
      } else {
        this.triggerAdUnavailable('plugin_missing');
      }
      return false;
    }

    if (this.ysdk?.adv?.showRewardedVideo) {
      this.isShowingAd = true;
      this.triggerPause();
      let rewarded = false;
      this.ysdk.adv.showRewardedVideo({
        callbacks: {
          onOpen: () => {},
          onRewarded: () => {
            rewarded = true;
            this.lastRewardedTime = Date.now();
            if (onReward) onReward();
          },
          onClose: () => {
            this.isShowingAd = false;
            this.triggerResume();
            if (!rewarded) {
              if (onUnavailable) onUnavailable('dismissed_early');
              else this.triggerAdUnavailable('dismissed_early');
            }
          },
          onError: (e) => {
            console.warn('[YaGames SDK] Ошибка RewardedVideo:', e);
            this.isShowingAd = false;
            this.triggerResume();
            if (onUnavailable) onUnavailable('error');
            else this.triggerAdUnavailable('error');
          }
        }
      });
      return true;
    }

    this.lastRewardedTime = Date.now();
    if (onReward) onReward();
    return true;
  }

  showRewardedVideo(onReward, onUnavailable) {
    return this.showRewardedAd(onReward, onUnavailable);
  }
}

export const sdk = new YandexSDKAdapter();
