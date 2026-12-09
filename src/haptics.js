// Модуль тактильного виброотклика (Android Capacitor Native + браузерный fallback)
const STORAGE_KEY_HAPTICS = 'droptop_haptics_enabled';

class HapticsManager {
  constructor() {
    this.enabled = true;
    this.lastVibrateTime = 0;
    this.load();
  }

  load() {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const saved = window.localStorage.getItem(STORAGE_KEY_HAPTICS);
        if (saved !== null) {
          this.enabled = saved === 'true';
        }
      }
    } catch (e) {}
  }

  save() {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(STORAGE_KEY_HAPTICS, String(this.enabled));
      }
    } catch (e) {}
  }

  setEnabled(val) {
    this.enabled = !!val;
    this.save();
  }

  toggle() {
    this.setEnabled(!this.enabled);
    if (this.enabled) {
      this.trigger(14, true);
    }
    return this.enabled;
  }

  trigger(durationMs = 12, force = false) {
    if (!this.enabled) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (!force && now - this.lastVibrateTime < 35) return;
    this.lastVibrateTime = now;

    if (typeof window === 'undefined') return;
    const nativePlugin = window.Capacitor?.isNativePlatform?.() ? window.Capacitor?.Plugins?.YandexAds : null;
    if (nativePlugin && typeof nativePlugin.vibrate === 'function') {
      nativePlugin.vibrate({ duration: durationMs }).catch(() => {});
      return;
    }

    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(durationMs);
      }
    } catch (e) {}
  }

  triggerPattern(pattern = [0, 26, 45, 38]) {
    if (!this.enabled) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastVibrateTime < 35) return;
    this.lastVibrateTime = now;

    if (typeof window === 'undefined') return;
    const nativePlugin = window.Capacitor?.isNativePlatform?.() ? window.Capacitor?.Plugins?.YandexAds : null;
    if (nativePlugin && typeof nativePlugin.vibrate === 'function') {
      nativePlugin.vibrate({ pattern }).catch(() => {});
      return;
    }

    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch (e) {}
  }

  drop() {
    this.trigger(10);
  }

  merge(tier = 0) {
    if (tier >= 8) this.trigger(26);
    else if (tier >= 5) this.trigger(18);
    else if (tier >= 2) this.trigger(12);
    else this.trigger(8);
  }

  supernova() {
    this.triggerPattern([0, 28, 45, 40]);
  }

  booster(strong = false) {
    this.trigger(strong ? 26 : 16, true);
  }

  reward() {
    this.trigger(15, true);
  }
}

export const haptics = new HapticsManager();
