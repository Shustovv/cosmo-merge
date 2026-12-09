// Процедурный синтезатор звуков для всех 5 уровней DropTop на Web Audio API и плеер фоновой музыки
import { MUSIC_DATA } from './music_data.js';

class SoundSystem {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.sfxMuted = false;
    this.musicMuted = false;
    this.softImpact = true;
    this.currentTheme = 'space';
    this.lastCollisionSoundTime = 0;
    this.collisionPairTimes = new Map();
    this.recentCollisionTimes = [];

    // Фоновая музыка (6 треков: меню + 5 уровней)
    // Базовый потолок громкости (0.18) и комфортная пропорция (по умолчанию 50% = 0.09, наравне со звуками)
    this.musicBaseVolume = 0.18;
    this.maxMusicVolume = 0.18;
    this.musicVolumeRatio = 0.50;
    this.currentTrackKey = null;
    this.audioElements = {};
    this.activeAudio = null;
    this.fadeInterval = null;

    // Бесшовный Web Audio движок для 45-секундной музыки с плавными кроссфейдами
    this.targetMusicDurationSec = 45;
    this.musicLoopCrossfadeSec = 4.5;
    this.musicTrackFadeSec = 1.2;
    this.musicBuffers = {};
    this.musicLoading = {};
    this.musicMasterGain = null;
    this.activeDecks = [];
    this.musicDeckTimer = null;
    this.musicPlaySessionId = 0;
    this.musicUnlockBound = false;

    this.loadSettings();
    this.initAudioContext();
  }

  // Загрузка сохраненных настроек пользователя
  loadSettings() {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      const savedSfx = window.localStorage.getItem('droptop_sfx_muted');
      if (savedSfx !== null) {
        this.sfxMuted = savedSfx === 'true';
      }
      const savedMusic = window.localStorage.getItem('droptop_music_muted');
      if (savedMusic !== null) {
        this.musicMuted = savedMusic === 'true';
      }
      const savedVol = window.localStorage.getItem('droptop_music_volume');
      if (savedVol !== null) {
        const val = parseFloat(savedVol);
        if (!isNaN(val) && val >= 0 && val <= 1) {
          this.musicVolumeRatio = val;
        }
      }
    } catch (e) {}
  }

  // Эффективная громкость фоновой музыки с учетом мьюта и ползунка
  getEffectiveMusicVolume() {
    if (this.musicMuted || this.muted) return 0;
    const ratio = (typeof this.musicVolumeRatio === 'number') ? this.musicVolumeRatio : 0.5;
    return Math.max(0, Math.min(1, this.musicBaseVolume * ratio));
  }

  // Плавное обновление мастер-громкости музыки
  _syncMusicMasterGain(fadeSec = 0.08) {
    if (!this.ctx || !this.musicMasterGain) return;
    const target = this.getEffectiveMusicVolume();
    const now = this.ctx.currentTime;
    try {
      this.musicMasterGain.gain.cancelScheduledValues(now);
      this.musicMasterGain.gain.setValueAtTime(this.musicMasterGain.gain.value, now);
      this.musicMasterGain.gain.linearRampToValueAtTime(target, now + Math.max(0.02, fadeSec));
    } catch (e) {
      this.musicMasterGain.gain.value = target;
    }
  }

  // Управление звуковыми эффектами (SFX)
  setSfxMuted(muted) {
    this.sfxMuted = !!muted;
    try {
      localStorage.setItem('droptop_sfx_muted', String(this.sfxMuted));
    } catch (e) {}
    return this.sfxMuted;
  }

  toggleSfxMute() {
    return this.setSfxMuted(!this.sfxMuted);
  }

  // Управление фоновой музыкой (Music)
  setMusicMuted(muted) {
    this.musicMuted = !!muted;
    try {
      localStorage.setItem('droptop_music_muted', String(this.musicMuted));
    } catch (e) {}

    this._syncMusicMasterGain(0.25);

    if (!this.musicMuted && !this.muted && this.currentTrackKey && this.activeDecks.length === 0) {
      const key = this.currentTrackKey;
      this.currentTrackKey = null;
      this.playMusic(key);
    }

    if (this.activeAudio) {
      if (this.musicMuted || this.muted) {
        this.activeAudio.volume = 0;
        this.activeAudio.muted = true;
      } else {
        this.activeAudio.muted = false;
        this.activeAudio.volume = this.getEffectiveMusicVolume();
        if (this.activeAudio.paused && this.currentTrackKey) {
          this.activeAudio.play().catch(() => {});
        }
      }
    }
    return this.musicMuted;
  }

  toggleMusicMute() {
    return this.setMusicMuted(!this.musicMuted);
  }

  // Установка громкости музыки (пропорция от 0.0 до 1.0)
  setMusicVolume(ratio) {
    const clamped = Math.max(0, Math.min(1, Number(ratio) || 0));
    this.musicVolumeRatio = clamped;
    try {
      localStorage.setItem('droptop_music_volume', String(clamped));
    } catch (e) {}

    this._syncMusicMasterGain(0.06);

    if (this.activeAudio && !this.musicMuted && !this.muted) {
      this.activeAudio.volume = this.getEffectiveMusicVolume();
    }
    return clamped;
  }

  _pruneMusicBuffers(keepKey) {
    if (!this.musicBuffers) return;
    Object.keys(this.musicBuffers).forEach((k) => {
      if (k !== 'menu' && k !== keepKey) {
        delete this.musicBuffers[k];
      }
    });
  }

  // Декодирование base64 MP3 в AudioBuffer с кешированием и удлинением до ~45с
  async _loadMusicBuffer(key) {
    if (this.musicBuffers[key]) return this.musicBuffers[key];
    if (this.musicLoading[key]) return this.musicLoading[key];

    const dataUri = MUSIC_DATA && MUSIC_DATA[key];
    if (!dataUri || !this.ctx || typeof this.ctx.decodeAudioData !== 'function') return null;

    this.musicLoading[key] = (async () => {
      try {
        const base64 = dataUri.includes(',') ? dataUri.split(',')[1] : dataUri;
        const binStr = atob(base64);
        const bytes = new Uint8Array(binStr.length);
        for (let i = 0; i < binStr.length; i++) {
          bytes[i] = binStr.charCodeAt(i);
        }
        const decoded = await this.ctx.decodeAudioData(bytes.buffer.slice(0));
        const extended = this._buildExtendedLoopBuffer(decoded);
        this.musicBuffers[key] = extended;
        this._pruneMusicBuffers(this.currentTrackKey || key);
        return extended;
      } catch (e) {
        console.warn('[Sound] Ошибка декодирования трека:', key, e);
        return null;
      } finally {
        delete this.musicLoading[key];
      }
    })();

    return this.musicLoading[key];
  }

  // Обрезка MP3-тишины по краям и плавное расширение до ~45 секунд с equal-power кроссфейдом
  _buildExtendedLoopBuffer(decoded) {
    if (!decoded || !this.ctx) return decoded;
    const sr = decoded.sampleRate;
    const channels = decoded.numberOfChannels;
    const totalLen = decoded.length;
    const threshold = 0.0025;
    const maxTrimSamples = Math.floor(0.5 * sr);

    let startIdx = 0;
    outerStart: for (let i = 0; i < Math.min(totalLen, maxTrimSamples); i++) {
      for (let c = 0; c < channels; c++) {
        if (Math.abs(decoded.getChannelData(c)[i]) > threshold) {
          startIdx = Math.max(0, i - Math.floor(0.01 * sr));
          break outerStart;
        }
      }
    }

    let endIdx = totalLen;
    outerEnd: for (let i = totalLen - 1; i >= Math.max(startIdx + 1, totalLen - maxTrimSamples); i--) {
      for (let c = 0; c < channels; c++) {
        if (Math.abs(decoded.getChannelData(c)[i]) > threshold) {
          endIdx = Math.min(totalLen, i + Math.floor(0.01 * sr));
          break outerEnd;
        }
      }
    }

    const cleanLen = Math.max(1, endIdx - startIdx);
    const cleanDur = cleanLen / sr;

    // Если трек уже >= 40 секунд, достаточно очищенного буфера с микро-фейдом на краях
    if (cleanDur >= 40) {
      const out = this.ctx.createBuffer(channels, cleanLen, sr);
      const edgeFade = Math.min(Math.floor(0.03 * sr), Math.floor(cleanLen / 4));
      for (let c = 0; c < channels; c++) {
        const src = decoded.getChannelData(c);
        const dst = out.getChannelData(c);
        for (let i = 0; i < cleanLen; i++) {
          let s = src[startIdx + i];
          if (i < edgeFade) s *= i / edgeFade;
          else if (i >= cleanLen - edgeFade) s *= (cleanLen - 1 - i) / edgeFade;
          dst[i] = s;
        }
      }
      return out;
    }

    // Расширяем 25-секундный трек до ~45 секунд бесшовной склейкой двух секций (кроссфейд 4.5с)
    const crossfadeSamples = Math.min(Math.floor(this.musicLoopCrossfadeSec * sr), Math.floor(cleanLen * 0.3));
    const targetSamples = Math.floor(this.targetMusicDurationSec * sr);
    const secondLen = Math.min(cleanLen, Math.max(crossfadeSamples + Math.floor(4 * sr), targetSamples - cleanLen + crossfadeSamples));
    const secondStartOffset = Math.max(0, cleanLen - secondLen);
    const outLen = cleanLen + secondLen - crossfadeSamples;

    const out = this.ctx.createBuffer(channels, outLen, sr);
    const joinStart = cleanLen - crossfadeSamples;

    for (let c = 0; c < channels; c++) {
      const src = decoded.getChannelData(c);
      const dst = out.getChannelData(c);

      // 1) Основной проход [0 .. joinStart)
      for (let i = 0; i < joinStart; i++) {
        dst[i] = src[startIdx + i];
      }
      // 2) Равномощностный кроссфейд (cos/sin) между концом 1-го и началом 2-го сегмента
      for (let k = 0; k < crossfadeSamples; k++) {
        const ratio = k / crossfadeSamples;
        const fadeOut = Math.cos(ratio * Math.PI * 0.5);
        const fadeIn = Math.sin(ratio * Math.PI * 0.5);
        const s1 = src[startIdx + joinStart + k];
        const s2 = src[startIdx + secondStartOffset + k];
        dst[joinStart + k] = s1 * fadeOut + s2 * fadeIn;
      }
      // 3) Продолжение 2-го сегмента [crossfadeSamples .. secondLen)
      for (let k = crossfadeSamples; k < secondLen; k++) {
        dst[joinStart + k] = src[startIdx + secondStartOffset + k];
      }
    }

    return out;
  }

  // Плавное затухание и остановка конкретной деки или всех активных дек
  _fadeOutActiveDecks(fadeSec = 1.0) {
    if (this.musicDeckTimer) {
      clearTimeout(this.musicDeckTimer);
      this.musicDeckTimer = null;
    }
    if (!this.ctx || this.activeDecks.length === 0) {
      this.activeDecks = [];
      return;
    }

    const now = this.ctx.currentTime;
    const safeFade = Math.max(0.05, fadeSec);
    const decks = [...this.activeDecks];
    this.activeDecks = [];

    decks.forEach((deck) => {
      try {
        const currentVal = deck.gain.gain.value;
        deck.gain.gain.cancelScheduledValues(now);
        deck.gain.gain.setValueAtTime(currentVal, now);
        deck.gain.gain.linearRampToValueAtTime(0, now + safeFade);
        deck.source.stop(now + safeFade + 0.05);
      } catch (e) {
        try { deck.source.stop(); } catch (_) {}
      }
    });
  }

  // Планировщик бесшовного зацикливания с равным по мощности кроссфейдом (cos/sin)
  _scheduleMusicLoopDeck(key, buffer, sessionId, isFirstDeck = false) {
    if (!this.ctx || !this.musicMasterGain || sessionId !== this.musicPlaySessionId) return;
    if (this.currentTrackKey !== key) return;
    if (this.ctx.state === 'suspended') return;

    const fadeSec = Math.min(this.musicLoopCrossfadeSec, buffer.duration * 0.35);
    const startFadeIn = isFirstDeck ? Math.min(this.musicTrackFadeSec, buffer.duration * 0.25) : fadeSec;
    const now = this.ctx.currentTime;

    // Если есть старые деки: от того же трека уходят по длинному луп-кроссфейду, от другого — по trackFade
    const existing = [...this.activeDecks];
    this.activeDecks = [];
    existing.forEach((oldDeck) => {
      const outDur = oldDeck.key === key ? fadeSec : Math.min(this.musicTrackFadeSec, fadeSec);
      try {
        const steps = 48;
        const curve = new Float32Array(steps);
        const startGain = Math.max(0.0001, oldDeck.gain.gain.value);
        for (let i = 0; i < steps; i++) {
          curve[i] = startGain * Math.cos((i / (steps - 1)) * Math.PI * 0.5);
        }
        oldDeck.gain.gain.cancelScheduledValues(now);
        oldDeck.gain.gain.setValueCurveAtTime(curve, now, outDur);
        oldDeck.source.stop(now + outDur + 0.05);
      } catch (e) {
        try { oldDeck.source.stop(); } catch (_) {}
      }
    });

    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const deckGain = this.ctx.createGain();

    const inSteps = 48;
    const inCurve = new Float32Array(inSteps);
    for (let i = 0; i < inSteps; i++) {
      inCurve[i] = Math.sin((i / (inSteps - 1)) * Math.PI * 0.5);
    }
    deckGain.gain.setValueAtTime(0.0001, now);
    deckGain.gain.setValueCurveAtTime(inCurve, now, startFadeIn);

    source.connect(deckGain);
    deckGain.connect(this.musicMasterGain);
    source.start(now, 0);

    const deck = { source, gain: deckGain, key };
    this.activeDecks.push(deck);
    source.onended = () => {
      this.activeDecks = this.activeDecks.filter(d => d !== deck);
    };

    const scheduleNext = (delayMs) => {
      if (this.musicDeckTimer) clearTimeout(this.musicDeckTimer);
      this.musicDeckTimer = setTimeout(() => {
        if (sessionId !== this.musicPlaySessionId || this.currentTrackKey !== key) return;
        if (this.ctx && this.ctx.state === 'suspended') {
          scheduleNext(400);
          return;
        }
        this._scheduleMusicLoopDeck(key, buffer, sessionId, false);
      }, delayMs);
    };

    const nextScheduleMs = Math.max(1000, (buffer.duration - fadeSec) * 1000);
    scheduleNext(nextScheduleMs);
  }

  _bindMusicAutoplayUnlock() {
    if (this.musicUnlockBound || typeof window === 'undefined') return;
    this.musicUnlockBound = true;
    const unlock = () => {
      const tryStart = () => {
        if (!this.musicMuted && !this.muted && this.currentTrackKey && this.activeDecks.length === 0) {
          const key = this.currentTrackKey;
          this.currentTrackKey = null;
          this.playMusic(key);
        }
      };
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().then(tryStart).catch(() => {});
      } else {
        tryStart();
      }
    };
    const events = ['pointerdown', 'touchstart', 'mousedown', 'keydown'];
    events.forEach(evt => {
      window.addEventListener(evt, unlock, { passive: true, capture: true });
    });
  }

  // Получение или ленивая инициализация элемента аудио (fallback для сред без decodeAudioData)
  getTrackElement(key) {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (!this.audioElements[key]) {
      const src = MUSIC_DATA && MUSIC_DATA[key];
      if (!src) return null;
      try {
        const audio = new Audio();
        audio.src = src;
        audio.loop = true;
        audio.preload = 'none';
        audio.volume = this.getEffectiveMusicVolume();
        audio.muted = this.musicMuted || this.muted;
        this.audioElements[key] = audio;
      } catch (e) {
        return null;
      }
    }
    return this.audioElements[key];
  }

  // Остановка всех остальных HTML-треков для исключения наслоений (fallback)
  stopAllOtherTracks(exceptKey = null) {
    if (this.fadeInterval) {
      clearInterval(this.fadeInterval);
      this.fadeInterval = null;
    }
    if (this.audioElements) {
      Object.entries(this.audioElements).forEach(([k, audio]) => {
        if (k !== exceptKey && audio) {
          try {
            audio.pause();
            audio.currentTime = 0;
          } catch (e) {}
        }
      });
    }
  }

  // Полная остановка всей фоновой музыки (плавное затухание вместо резкого обрыва)
  stopAllMusic(immediate = false) {
    this.musicPlaySessionId += 1;
    this._fadeOutActiveDecks(immediate ? 0.05 : 0.7);
    this.stopAllOtherTracks(null);
    if (this.activeAudio) {
      try {
        this.activeAudio.pause();
        this.activeAudio.currentTime = 0;
      } catch (e) {}
    }
    this.activeAudio = null;
    this.currentTrackKey = null;
  }

  // Остановка музыки
  stopMusic(immediate = false) {
    this.stopAllMusic(immediate);
  }

  // Воспроизведение фоновой музыки с плавным кроссфейдом и ~45с бесшовной петлей
  playMusic(trackKey) {
    if (!trackKey || (MUSIC_DATA && !MUSIC_DATA[trackKey])) return;

    // Если этот трек уже активно играет на деках или HTML-элементе — ничего не перезапускаем
    const isDeckActive = this.activeDecks.some(d => d.key === trackKey);
    if (this.currentTrackKey === trackKey && (isDeckActive || (this.activeAudio && !this.activeAudio.paused))) {
      return;
    }

    this.currentTrackKey = trackKey;
    this._pruneMusicBuffers(trackKey);
    if (typeof window === 'undefined') return;

    this._bindMusicAutoplayUnlock();
    if (!this.ctx) this.initAudioContext();

    // Основной режим: Web Audio API с бесшовным 45с кроссфейдом
    if (this.ctx && typeof this.ctx.decodeAudioData === 'function') {
      if (!this.musicMasterGain) {
        this.musicMasterGain = this.ctx.createGain();
        this.musicMasterGain.gain.value = this.getEffectiveMusicVolume();
        this.musicMasterGain.connect(this.ctx.destination);
      }
      this.stopAllOtherTracks(null);
      if (this.activeAudio) {
        try {
          this.activeAudio.pause();
          this.activeAudio.currentTime = 0;
        } catch (e) {}
        this.activeAudio = null;
      }

      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }

      const sessionId = ++this.musicPlaySessionId;
      this._loadMusicBuffer(trackKey).then((buffer) => {
        if (!buffer || sessionId !== this.musicPlaySessionId || this.currentTrackKey !== trackKey) return;
        this._syncMusicMasterGain(0.15);
        this._scheduleMusicLoopDeck(trackKey, buffer, sessionId, true);
      });
      return;
    }

    // Резервный вариант (HTML Audio), если decodeAudioData недоступен
    if (typeof Audio === 'undefined') return;
    this.stopAllOtherTracks(trackKey);
    const nextAudio = this.getTrackElement(trackKey);
    if (!nextAudio) return;

    this.activeAudio = nextAudio;
    const isMuted = this.musicMuted || this.muted;
    nextAudio.volume = isMuted ? 0 : this.getEffectiveMusicVolume();
    nextAudio.muted = isMuted;
    if (!isMuted) {
      nextAudio.play().catch(() => {});
    }
  }

  setTheme(theme) {
    this.currentTheme = theme || 'space';
    this.setSoftImpact(this.currentTheme === 'space' || this.currentTheme === 'underwater');
  }

  setSoftImpact(enabled) {
    this.softImpact = !!enabled;
  }

  initAudioContext() {
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) {
      try {
        this.ctx = new AudioCtx();
      } catch (e) {}
    }
  }

  ensureContext() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      this.initAudioContext();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      try {
        this.ctx.resume();
      } catch (e) {}
    }

    if (!this.musicMuted && !this.muted && this.currentTrackKey) {
      const hasDeck = this.activeDecks.some(d => d.key === this.currentTrackKey);
      if (!hasDeck && !this.activeAudio) {
        const key = this.currentTrackKey;
        this.currentTrackKey = null;
        this.playMusic(key);
      } else if (this.activeAudio && this.activeAudio.paused) {
        this.activeAudio.muted = false;
        this.activeAudio.volume = this.getEffectiveMusicVolume();
        this.activeAudio.play().catch(() => {});
      }
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) {
      this.setSfxMuted(true);
      this.setMusicMuted(true);
    } else {
      this.setSfxMuted(false);
      this.setMusicMuted(false);
    }

    this._syncMusicMasterGain(0.15);

    if (this.activeAudio) {
      if (this.muted || this.musicMuted) {
        this.activeAudio.volume = 0;
        this.activeAudio.muted = true;
      } else {
        this.activeAudio.muted = false;
        this.activeAudio.volume = this.getEffectiveMusicVolume();
        if (this.activeAudio.paused && this.currentTrackKey) {
          this.activeAudio.play().catch(() => {});
        }
      }
    }

    return this.muted;
  }

  // Мягкий, приятный и тактильный звук отпускания / сброса предмета
  playDrop() {
    if (this.sfxMuted || this.muted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    // Плавная атака без кликов
    gain.gain.setValueAtTime(0.0001, now);

    if (this.currentTheme === 'underwater') {
      // Водяной «бульк» — отчётливый, но мягкий (строго тише совмещения)
      osc.type = 'sine';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(280, now + 0.03);
      osc.frequency.exponentialRampToValueAtTime(135, now + 0.10);
      gain.gain.linearRampToValueAtTime(0.20, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    } else if (this.currentTheme === 'fruit') {
      // Бархатный сход спелого плода с ветки
      osc.type = 'sine';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(105, now + 0.085);
      gain.gain.linearRampToValueAtTime(0.19, now + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
    } else if (this.currentTheme === 'lab') {
      // Чистый лабораторный импульс сброса
      osc.type = 'sine';
      osc.frequency.setValueAtTime(360, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.075);
      gain.gain.linearRampToValueAtTime(0.17, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
    } else if (this.currentTheme === 'garage') {
      // Чёткий мягкий щелчок пневмодержателя
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(195, now);
      osc.frequency.exponentialRampToValueAtTime(82, now + 0.075);
      gain.gain.linearRampToValueAtTime(0.19, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
    } else {
      // Космос — заметный мягкий кинетический импульс
      osc.type = 'sine';
      osc.frequency.setValueAtTime(215, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.085);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
    }

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + 0.12);
  }

  // Упругий стук соударения тел (per-pair + оконный анти-спам, строго тише playMerge 0.35)
  playCollision(speed = 1, idA = null, idB = null) {
    if (this.sfxMuted || this.muted) return;

    const perfNow = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (perfNow - this.lastCollisionSoundTime < 30) return;

    // Не даём одной и той же паре тел стучать в микро-дребезге чаще 130 мс
    if (idA != null && idB != null) {
      const lo = idA < idB ? idA : idB;
      const hi = idA < idB ? idB : idA;
      const key = `${lo}_${hi}`;
      const lastPair = this.collisionPairTimes.get(key) || 0;
      if (perfNow - lastPair < 130) return;
      this.collisionPairTimes.set(key, perfNow);
      if (this.collisionPairTimes.size > 160) {
        for (const [k, t] of this.collisionPairTimes) {
          if (perfNow - t > 1000) this.collisionPairTimes.delete(k);
        }
      }
    }

    // Не более 4 звуков столкновения в окне 100 мс
    while (this.recentCollisionTimes.length > 0 && perfNow - this.recentCollisionTimes[0] > 100) {
      this.recentCollisionTimes.shift();
    }
    if (this.recentCollisionTimes.length >= 4) return;

    this.lastCollisionSoundTime = perfNow;
    this.recentCollisionTimes.push(perfNow);

    this.ensureContext();
    if (!this.ctx) return;

    const intensity = Math.min(Math.max(speed / 5.5, 0.25), 1);
    const now = this.ctx.currentTime;

    if (this.currentTheme === 'lab') {
      // Изысканный кристально-стеклянный перезвон мензурок/колб (приятный чистый клинк)
      const baseFreq = 680 + Math.random() * 80; // Тонкий хрустальный тон
      const osc1 = this.ctx.createOscillator();
      const gain1 = this.ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(baseFreq, now);
      gain1.gain.setValueAtTime(0.0001, now);
      gain1.gain.linearRampToValueAtTime(0.20 * intensity, now + 0.003);
      gain1.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

      // Вторая тонкая гармоника для хрустального блеска
      const osc2 = this.ctx.createOscillator();
      const gain2 = this.ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(baseFreq * 2.4, now);
      gain2.gain.setValueAtTime(0.0001, now);
      gain2.gain.linearRampToValueAtTime(0.07 * intensity, now + 0.002);
      gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);

      osc1.connect(gain1);
      gain1.connect(this.ctx.destination);
      osc2.connect(gain2);
      gain2.connect(this.ctx.destination);

      osc1.start(now);
      osc1.stop(now + 0.15);
      osc2.start(now);
      osc2.stop(now + 0.07);
      return;
    }

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);

    if (this.currentTheme === 'underwater') {
      // Упругий всплеск в толще воды
      osc.type = 'sine';
      const baseFreq = 135 + Math.random() * 25;
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(64, now + 0.09);
      gain.gain.linearRampToValueAtTime(0.23 * intensity, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.10);
    } else if (this.currentTheme === 'fruit') {
      // Упругий сочный удар спелой мякоти
      osc.type = 'triangle';
      const baseFreq = 145 + Math.random() * 30;
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(68, now + 0.075);
      gain.gain.linearRampToValueAtTime(0.24 * intensity, now + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
    } else if (this.currentTheme === 'garage') {
      // Плотный упругий удар резиновой шины
      osc.type = 'triangle';
      const baseFreq = 125 + Math.random() * 22;
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(56, now + 0.085);
      gain.gain.linearRampToValueAtTime(0.25 * intensity, now + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
    } else {
      // Космос — бархатный, но отчётливый удар
      osc.type = 'sine';
      const baseFreq = 120 + Math.random() * 24;
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(54, now + 0.085);
      gain.gain.linearRampToValueAtTime(0.22 * intensity, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    }

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  // Мелодичный нарастающий «поп» при слиянии
  playMerge(tier = 0, combo = 1) {
    if (this.sfxMuted || this.muted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    const pentatonic = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25, 783.99, 880.00, 1046.50];
    const baseFreq = pentatonic[Math.min(tier, pentatonic.length - 1)];
    const comboMult = 1 + (combo - 1) * 0.08;
    const freq = baseFreq * comboMult;

    if (this.currentTheme === 'underwater') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * 0.75, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.45, now + 0.18);
    } else if (this.currentTheme === 'fruit') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * 0.9, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.3, now + 0.14);
    } else if (this.currentTheme === 'lab') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq * 0.8, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.5, now + 0.16);
    } else {
      osc.type = this.softImpact ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq * 0.85, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.35, now + 0.15);
    }

    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + 0.22);
  }

  // Финальное слияние ранга 10 (Сверхновая / Бугатти / Арбуз / Сокровище / Философский камень)
  playSupernova() {
    if (this.sfxMuted || this.muted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const chords = [523.25, 659.25, 783.99, 1046.50, 1318.51];
    chords.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.06);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.25, now + idx * 0.06 + 0.6);

      gain.gain.setValueAtTime(0.18, now + idx * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.65);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 0.65);
    });
  }

  // Лазер (Космос)
  playLaser() {
    if (this.sfxMuted || this.muted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.2);

    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + 0.2);
  }

  // Грави-удар (Космос)
  playGravityShock() {
    if (this.sfxMuted || this.muted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    // 1. Инфра-низкий вакуумный гул сингулярности
    const subOsc = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(65, now);
    subOsc.frequency.exponentialRampToValueAtTime(28, now + 0.3);
    subOsc.frequency.exponentialRampToValueAtTime(110, now + 0.42);
    subGain.gain.setValueAtTime(0.35, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    subOsc.connect(subGain);
    subGain.connect(this.ctx.destination);
    subOsc.start(now);
    subOsc.stop(now + 0.45);

    // 2. Втягивающийся космический свист горизонта событий
    const vortexOsc = this.ctx.createOscillator();
    const vortexGain = this.ctx.createGain();
    vortexOsc.type = 'sawtooth';
    vortexOsc.frequency.setValueAtTime(320, now);
    vortexOsc.frequency.exponentialRampToValueAtTime(95, now + 0.28);
    vortexOsc.frequency.exponentialRampToValueAtTime(440, now + 0.4);
    vortexGain.gain.setValueAtTime(0.12, now);
    vortexGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    vortexOsc.connect(vortexGain);
    vortexGain.connect(this.ctx.destination);
    vortexOsc.start(now);
    vortexOsc.stop(now + 0.45);
  }

  // Спас-импульс (Космос)
  playSecondChance() {
    if (this.sfxMuted || this.muted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(660, now + 0.3);

    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + 0.35);
  }

  // Гайковёрт (Гараж)
  playWrench() {
    if (this.sfxMuted || this.muted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    [0, 0.04, 0.08, 0.12].forEach((offset, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(580 - idx * 60, now + offset);
      osc.frequency.exponentialRampToValueAtTime(140, now + offset + 0.035);
      gain.gain.setValueAtTime(0.28, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.035);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.035);
    });
  }

  // Нитро / Удар кувалды (Гараж)
  playNitro() {
    if (this.sfxMuted || this.muted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    // 1. Металлический лязг наковальни / кувалды
    const clang = this.ctx.createOscillator();
    const clangGain = this.ctx.createGain();
    clang.type = 'triangle';
    clang.frequency.setValueAtTime(880, now);
    clang.frequency.exponentialRampToValueAtTime(180, now + 0.12);
    clangGain.gain.setValueAtTime(0.4, now);
    clangGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    clang.connect(clangGain);
    clangGain.connect(this.ctx.destination);
    clang.start(now);
    clang.stop(now + 0.25);

    // 2. Басовый удар наковальни
    const thud = this.ctx.createOscillator();
    const thudGain = this.ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(140, now);
    thud.frequency.exponentialRampToValueAtTime(35, now + 0.35);
    thudGain.gain.setValueAtTime(0.45, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    thud.connect(thudGain);
    thudGain.connect(this.ctx.destination);
    thud.start(now);
    thud.stop(now + 0.38);

    // 3. Пневматический сброс давления
    const pneu = this.ctx.createOscillator();
    const pneuGain = this.ctx.createGain();
    pneu.type = 'sawtooth';
    pneu.frequency.setValueAtTime(450, now + 0.08);
    pneu.frequency.exponentialRampToValueAtTime(90, now + 0.32);
    pneuGain.gain.setValueAtTime(0.08, now + 0.08);
    pneuGain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    pneu.connect(pneuGain);
    pneuGain.connect(this.ctx.destination);
    pneu.start(now + 0.08);
    pneu.stop(now + 0.35);
  }

  // Пит-стоп (Гараж)
  playPitStop() {
    if (this.sfxMuted || this.muted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.25);

    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + 0.3);
  }

  // Блендер (Фруктовый берег)
  playBlender() {
    if (this.sfxMuted || this.muted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.linearRampToValueAtTime(680, now + 0.12);
    osc.frequency.exponentialRampToValueAtTime(120, now + 0.28);

    gain.gain.setValueAtTime(0.25, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + 0.3);
  }

  // Тропический шторм (Фруктовый берег)
  playStorm() {
    if (this.sfxMuted || this.muted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(90, now);
    osc.frequency.exponentialRampToValueAtTime(380, now + 0.18);
    osc.frequency.exponentialRampToValueAtTime(60, now + 0.4);

    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + 0.42);
  }

  // Сбор урожая (Фруктовый берег)
  playHarvest() {
    if (this.sfxMuted || this.muted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    [0, 0.06, 0.12].forEach((offset, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(320 + idx * 80, now + offset);
      osc.frequency.exponentialRampToValueAtTime(580 + idx * 60, now + offset + 0.15);
      gain.gain.setValueAtTime(0.22, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.18);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.18);
    });
  }

  // Трезубец (Подводный мир)
  playTrident() {
    if (this.sfxMuted || this.muted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(740, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.22);

    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + 0.24);
  }

  // Океанический водоворот (Подводный мир)
  playVortex() {
    if (this.sfxMuted || this.muted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    // 1. Закручивающийся гидродинамический гул
    const osc1 = this.ctx.createOscillator();
    const gain1 = this.ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(75, now);
    osc1.frequency.exponentialRampToValueAtTime(140, now + 0.25);
    osc1.frequency.exponentialRampToValueAtTime(50, now + 0.48);
    gain1.gain.setValueAtTime(0.35, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    osc1.connect(gain1);
    gain1.connect(this.ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.5);

    // 2. Бурлящий каскад кавитационных пузырей
    [0.08, 0.16, 0.24, 0.32].forEach((offset, idx) => {
      const bOsc = this.ctx.createOscillator();
      const bGain = this.ctx.createGain();
      bOsc.type = 'sine';
      bOsc.frequency.setValueAtTime(220 + idx * 60, now + offset);
      bOsc.frequency.exponentialRampToValueAtTime(480 + idx * 80, now + offset + 0.06);
      bGain.gain.setValueAtTime(0.14, now + offset);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.06);
      bOsc.connect(bGain);
      bGain.connect(this.ctx.destination);
      bOsc.start(now + offset);
      bOsc.stop(now + offset + 0.06);
    });
  }

  // Морской прилив (Подводный мир)
  playTide() {
    if (this.sfxMuted || this.muted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(80, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.28);

    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + 0.35);
  }

  // Кислота (Лаборатория)
  playAcid() {
    if (this.sfxMuted || this.muted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    [0, 0.04, 0.08, 0.12].forEach((offset) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(650 + Math.random() * 200, now + offset);
      osc.frequency.exponentialRampToValueAtTime(200, now + offset + 0.05);
      gain.gain.setValueAtTime(0.2, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.06);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.06);
    });
  }

  // Реакторный взрыв / Квантовый резонанс (Лаборатория)
  playReactor() {
    if (this.sfxMuted || this.muted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    // 1. Электрический треск дуги Тесла
    const tesla = this.ctx.createOscillator();
    const teslaGain = this.ctx.createGain();
    tesla.type = 'sawtooth';
    tesla.frequency.setValueAtTime(540, now);
    tesla.frequency.exponentialRampToValueAtTime(140, now + 0.18);
    tesla.frequency.exponentialRampToValueAtTime(680, now + 0.32);
    teslaGain.gain.setValueAtTime(0.2, now);
    teslaGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    tesla.connect(teslaGain);
    teslaGain.connect(this.ctx.destination);
    tesla.start(now);
    tesla.stop(now + 0.38);

    // 2. Плазменный электромагнитный всплеск (EMP)
    const emp = this.ctx.createOscillator();
    const empGain = this.ctx.createGain();
    emp.type = 'square';
    emp.frequency.setValueAtTime(180, now + 0.06);
    emp.frequency.exponentialRampToValueAtTime(40, now + 0.42);
    empGain.gain.setValueAtTime(0.28, now + 0.06);
    empGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    emp.connect(empGain);
    empGain.connect(this.ctx.destination);
    emp.start(now + 0.06);
    emp.stop(now + 0.45);
  }

  // Квантовая откачка (Лаборатория)
  playQuantum() {
    if (this.sfxMuted || this.muted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(750, now + 0.3);

    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + 0.35);
  }

  // Клик кнопки UI
  playClick() {
    if (this.sfxMuted || this.muted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.05);

    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + 0.05);
  }

  // Звук заблокированного действия
  playLocked() {
    if (this.sfxMuted || this.muted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(90, now + 0.12);

    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + 0.12);
  }

  // Звук окончания игры (Game Over)
  playGameOver() {
    if (this.sfxMuted || this.muted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(90, now + 0.35);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.12, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + 0.36);
  }

  // Звук успешной покупки / начисления монет (звонкий двухтоновый перезвон)
  playBuy() {
    if (this.sfxMuted || this.muted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const notes = [880, 1318.5]; // A5 -> E6
    notes.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const start = now + idx * 0.065;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.11, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(start);
      osc.stop(start + 0.24);
    });
  }

  // Звук ошибки / отказа (мягкий нисходящий тон)
  playError() {
    if (this.sfxMuted || this.muted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(135, now + 0.16);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + 0.17);
  }

  // Универсальный вызов по имени
  play(name, ...args) {
    if (name === 'click') return this.playClick();
    if (name === 'locked') return this.playLocked();
    if (name === 'buy') return this.playBuy();
    if (name === 'error') return this.playError();
    if (name === 'drop') return this.playDrop();
    if (name === 'collision') return this.playCollision(...args);
    if (name === 'merge') return this.playMerge(...args);
    if (name === 'supernova') return this.playSupernova();
    if (name === 'laser') return this.playLaser();
    if (name === 'gravity') return this.playGravityShock();
    if (name === 'secondChance') return this.playSecondChance();
  }
}

export const sound = new SoundSystem();
