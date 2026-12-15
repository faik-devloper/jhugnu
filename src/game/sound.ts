import { withBase } from '../utils/assets';

export interface ToneOptions {
  type?: OscillatorType;
  vol?: number;
  delay?: number;
  to?: number;
}

export const CUSTOM_MUSIC_SRC = withBase('audio/background-music.mp3');
export const HIT_SFX_SRC = withBase('audio/hit.mp3');

export const GAME_OVER_MEME_SRCS = [
  withBase(
    'assets/aistudio/MKB_Aag_Amitabh_Bachchan_Meme_Audio__Download_Link_In_Comments___-_Meme_Templates_Pro_0ec4dc8e.mp3',
  ),
  withBase(
    'assets/aistudio/El_Risitas_Laugh_Meme_template__5__Sec__-_Cyber_Trend_15640c82.mp3',
  ),
  withBase(
    'assets/aistudio/Chicken_on_tree_screaming_viral_sound_effect__Meme_sound_-_Shaashy_Sound_Effects_1ce198aa.mp3',
  ),
] as const;

export const GAME_OVER_MEME_INDEX_KEY = 'jugnu_udaan_game_over_meme_index';

const BGM_DUCK_FACTOR = 0.2;

export interface SoundEngineOptions {
  muted?: boolean;
  musicVolume?: number;
  sfxVolume?: number;
}

function readStoredMemeIndex(): number {
  try {
    const raw = localStorage.getItem(GAME_OVER_MEME_INDEX_KEY);
    const parsed = raw !== null ? Number.parseInt(raw, 10) : 0;
    if (Number.isInteger(parsed) && parsed >= 0 && parsed < GAME_OVER_MEME_SRCS.length) {
      return parsed;
    }
    return 0;
  } catch {
    return 0;
  }
}

function saveStoredMemeIndex(index: number): void {
  try {
    localStorage.setItem(GAME_OVER_MEME_INDEX_KEY, String(index));
  } catch {
    // Ignore storage write failures
  }
}

export class SoundEngine {
  private audio: AudioContext | null = null;
  private noise: AudioBuffer | null = null;

  private bgm: HTMLAudioElement | null = null;
  private bgmUnavailable = false;

  private memeAudios: (HTMLAudioElement | null)[] = GAME_OVER_MEME_SRCS.map(() => null);
  private memeUnavailable: boolean[] = GAME_OVER_MEME_SRCS.map(() => false);
  private activeMemeAudio: HTMLAudioElement | null = null;
  private nextMemeIndex = 0;

  private hitAudio: HTMLAudioElement | null = null;
  private hitUnavailable = false;

  private muted = false;
  private musicVolume = 0.55;
  private sfxVolume = 0.85;
  private musicStarted = false;
  private musicPausedByGame = false;
  private isDuckingBgm = false;
  private gameOverTriggeredForRun = false;
  private gameOverTimer: number | null = null;

  constructor({ muted = false, musicVolume = 0.55, sfxVolume = 0.85 }: SoundEngineOptions = {}) {
    this.muted = muted;
    this.musicVolume = this.clampVolume(musicVolume);
    this.sfxVolume = this.clampVolume(sfxVolume);
    this.nextMemeIndex = readStoredMemeIndex();
  }

  private clampVolume(value: number): number {
    if (!Number.isFinite(value)) return 0.5;
    return Math.max(0, Math.min(1, value));
  }

  private ensureBgmElement(): HTMLAudioElement | null {
    if (this.bgmUnavailable) return null;
    if (this.bgm) return this.bgm;
    if (typeof Audio === 'undefined') {
      this.bgmUnavailable = true;
      return null;
    }

    const element = new Audio(CUSTOM_MUSIC_SRC);
    element.loop = true;
    element.preload = 'auto';
    element.volume = this.musicVolume;
    element.addEventListener('error', () => {
      this.bgmUnavailable = true;
    });

    this.bgm = element;
    return element;
  }

  private ensureHitElement(): HTMLAudioElement | null {
    if (this.hitUnavailable) return null;
    if (this.hitAudio) return this.hitAudio;
    if (typeof Audio === 'undefined') {
      this.hitUnavailable = true;
      return null;
    }

    const element = new Audio(HIT_SFX_SRC);
    element.loop = false;
    element.preload = 'auto';
    element.addEventListener('error', () => {
      this.hitUnavailable = true;
    });

    this.hitAudio = element;
    return element;
  }

  private ensureMemeElement(index: number): HTMLAudioElement | null {
    const safeIndex = ((index % GAME_OVER_MEME_SRCS.length) + GAME_OVER_MEME_SRCS.length) % GAME_OVER_MEME_SRCS.length;
    if (this.memeUnavailable[safeIndex]) return null;
    const existing = this.memeAudios[safeIndex];
    if (existing) return existing;

    if (typeof Audio === 'undefined') {
      this.memeUnavailable[safeIndex] = true;
      return null;
    }

    const element = new Audio(GAME_OVER_MEME_SRCS[safeIndex]);
    element.loop = false;
    element.preload = 'auto';

    const handleComplete = () => {
      if (this.activeMemeAudio === element) {
        this.activeMemeAudio = null;
        this.isDuckingBgm = false;
        this.syncMusicPlayback();
      }
    };

    element.addEventListener('ended', handleComplete);
    element.addEventListener('error', () => {
      this.memeUnavailable[safeIndex] = true;
      handleComplete();
    });

    this.memeAudios[safeIndex] = element;
    return element;
  }

  private syncMusicPlayback(): void {
    const bgm = this.bgm;
    if (!bgm || this.bgmUnavailable) return;

    const effectiveVolume = this.isDuckingBgm
      ? this.musicVolume * BGM_DUCK_FACTOR
      : this.musicVolume;
    bgm.volume = this.clampVolume(effectiveVolume);

    const shouldPlay =
      this.musicStarted && !this.musicPausedByGame && !this.muted && this.musicVolume > 0;

    if (shouldPlay) {
      if (bgm.paused) {
        void bgm.play().catch(() => {
          // Browser blocked playback or file unavailable; retry on next user interaction
        });
      }
    } else if (!bgm.paused) {
      bgm.pause();
    }
  }

  private stopHitSound(): void {
    if (this.hitAudio && !this.hitAudio.paused) {
      this.hitAudio.pause();
      this.hitAudio.currentTime = 0;
    }
  }

  public stopGameOverVoice(): void {
    if (this.gameOverTimer !== null) {
      clearTimeout(this.gameOverTimer);
      this.gameOverTimer = null;
    }
    if (this.activeMemeAudio && !this.activeMemeAudio.paused) {
      this.activeMemeAudio.pause();
      this.activeMemeAudio.currentTime = 0;
    }
    this.activeMemeAudio = null;
    if (this.isDuckingBgm) {
      this.isDuckingBgm = false;
      this.syncMusicPlayback();
    }
  }

  public resetRunAudio(): void {
    this.gameOverTriggeredForRun = false;
    if (this.gameOverTimer !== null) {
      clearTimeout(this.gameOverTimer);
      this.gameOverTimer = null;
    }
    this.stopHitSound();
  }

  public preloadGameOverAudio(): void {
    this.ensureHitElement();
    for (let i = 0; i < GAME_OVER_MEME_SRCS.length; i++) {
      this.ensureMemeElement(i);
    }
  }

  public getNextMemeIndex(): number {
    return this.nextMemeIndex;
  }

  private playHitFile(): void {
    if (this.muted || this.sfxVolume <= 0) return;
    const hit = this.ensureHitElement();
    if (!hit || this.hitUnavailable) {
      this.crashSound();
      return;
    }

    hit.volume = this.sfxVolume;
    hit.currentTime = 0;
    void hit.play().catch(() => {
      this.crashSound();
    });
  }

  private playMemeAtIndex(index: number): void {
    if (this.muted || this.sfxVolume <= 0) return;

    this.stopHitSound();

    if (this.activeMemeAudio && !this.activeMemeAudio.paused) {
      this.activeMemeAudio.pause();
      this.activeMemeAudio.currentTime = 0;
    }

    const voice = this.ensureMemeElement(index);
    if (!voice || this.memeUnavailable[index]) {
      this.activeMemeAudio = null;
      this.isDuckingBgm = false;
      this.syncMusicPlayback();
      return;
    }

    this.activeMemeAudio = voice;
    this.isDuckingBgm = true;
    this.syncMusicPlayback();

    voice.volume = Math.min(1, Math.max(0.2, this.sfxVolume));
    voice.currentTime = 0;
    void voice.play().catch(() => {
      if (this.activeMemeAudio === voice) {
        this.activeMemeAudio = null;
        this.isDuckingBgm = false;
        this.syncMusicPlayback();
      }
    });
  }

  public triggerGameOverSequence(hitObstacle: boolean): void {
    if (this.gameOverTriggeredForRun) return;
    this.gameOverTriggeredForRun = true;

    const currentIndex = this.nextMemeIndex % GAME_OVER_MEME_SRCS.length;
    this.nextMemeIndex = (currentIndex + 1) % GAME_OVER_MEME_SRCS.length;
    saveStoredMemeIndex(this.nextMemeIndex);

    if (this.muted || this.sfxVolume <= 0) return;

    if (hitObstacle) {
      this.playHitFile();
      this.gameOverTimer = window.setTimeout(() => {
        this.gameOverTimer = null;
        this.playMemeAtIndex(currentIndex);
      }, 420);
    } else {
      this.crashSound();
      this.playMemeAtIndex(currentIndex);
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.stopHitSound();
      this.stopGameOverVoice();
    }
    this.syncMusicPlayback();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMusicVolume(volume: number): void {
    this.musicVolume = this.clampVolume(volume);
    this.syncMusicPlayback();
  }

  public getMusicVolume(): number {
    return this.musicVolume;
  }

  public setSfxVolume(volume: number): void {
    this.sfxVolume = this.clampVolume(volume);
    if (this.activeMemeAudio && !this.activeMemeAudio.paused) {
      this.activeMemeAudio.volume = Math.min(1, Math.max(0.2, this.sfxVolume));
    }
  }

  public getSfxVolume(): number {
    return this.sfxVolume;
  }

  public isReady(): boolean {
    return this.audio !== null;
  }

  public init(): void {
    if (this.audio) {
      if (this.audio.state === 'suspended') {
        void this.audio.resume();
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.audio = new AudioCtx();
    this.noise = this.audio.createBuffer(1, this.audio.sampleRate, this.audio.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
  }

  public startMusic(): void {
    this.init();
    this.musicStarted = true;
    this.musicPausedByGame = false;
    this.ensureBgmElement();
    this.preloadGameOverAudio();
    this.syncMusicPlayback();
  }

  public pauseMusic(): void {
    this.musicPausedByGame = true;
    this.syncMusicPlayback();
  }

  public resumeMusic(): void {
    if (!this.musicStarted) {
      this.startMusic();
      return;
    }
    this.musicPausedByGame = false;
    this.syncMusicPlayback();
  }

  public stopMusic(): void {
    this.musicStarted = false;
    this.musicPausedByGame = false;
    this.isDuckingBgm = false;
    if (this.bgm) {
      this.bgm.pause();
      this.bgm.currentTime = 0;
    }
  }

  public tone(
    freq: number,
    dur: number,
    { type = 'sine', vol = 0.12, delay = 0, to = freq }: ToneOptions = {},
  ): void {
    if (this.muted || this.sfxVolume <= 0 || !this.audio) return;
    const scaledVol = Math.max(0.001, vol * this.sfxVolume);
    const t = this.audio.currentTime + delay;
    const osc = this.audio.createOscillator();
    const gain = this.audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t + dur);
    gain.gain.setValueAtTime(scaledVol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(this.audio.destination);
    osc.start(t);
    osc.stop(t + dur);
  }

  public whoosh(freq: number, dur: number, vol: number): void {
    if (this.muted || this.sfxVolume <= 0 || !this.audio || !this.noise) return;
    const scaledVol = Math.max(0.001, vol * this.sfxVolume);
    const t = this.audio.currentTime;
    const source = this.audio.createBufferSource();
    const filter = this.audio.createBiquadFilter();
    const gain = this.audio.createGain();
    source.buffer = this.noise;
    filter.frequency.value = freq;
    gain.gain.setValueAtTime(scaledVol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    source.connect(filter).connect(gain).connect(this.audio.destination);
    source.start(t);
    source.stop(t + dur);
  }

  public playClick(): void {
    this.init();
    this.tone(620, 0.055, { type: 'triangle', vol: 0.07, to: 780 });
  }

  public playFlap(): void {
    this.whoosh(900, 0.11, 0.18);
    this.tone(360, 0.09, { type: 'sine', vol: 0.04, to: 540 });
  }

  public scoreChime(): void {
    this.tone(880, 0.1, { vol: 0.09 });
    this.tone(1320, 0.18, { delay: 0.08, vol: 0.09 });
  }

  public milestoneChime(): void {
    this.tone(784, 0.11, { type: 'triangle', vol: 0.1 });
    this.tone(987.77, 0.12, { type: 'triangle', vol: 0.1, delay: 0.08 });
    this.tone(1174.66, 0.16, { type: 'triangle', vol: 0.11, delay: 0.16 });
    this.tone(1567.98, 0.24, { type: 'sine', vol: 0.11, delay: 0.25 });
  }

  public crashSound(): void {
    this.whoosh(500, 0.3, 0.5);
    this.tone(160, 0.25, { type: 'square', vol: 0.09, to: 50 });
  }

  public cricket(): void {
    for (let i = 0; i < 4; i++) {
      this.tone(4200, 0.03, { vol: 0.009, delay: i * 0.06 });
    }
  }

  public dispose(): void {
    this.resetRunAudio();
    this.stopGameOverVoice();
    if (this.bgm) {
      this.bgm.pause();
      this.bgm.src = '';
      this.bgm = null;
    }
    if (this.hitAudio) {
      this.hitAudio.pause();
      this.hitAudio.src = '';
      this.hitAudio = null;
    }
    for (let i = 0; i < this.memeAudios.length; i++) {
      const el = this.memeAudios[i];
      if (el) {
        el.pause();
        el.src = '';
        this.memeAudios[i] = null;
      }
    }
    if (this.audio) {
      void this.audio.close();
      this.audio = null;
      this.noise = null;
    }
  }
}
