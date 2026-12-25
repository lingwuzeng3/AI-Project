import { GoddessMood } from './types';

export class TavernAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private cachedVoice: SpeechSynthesisVoice | null = null;
  public enabled = true;
  public volume = 0.78;

  public configure(enabled: boolean, volume: number): void {
    this.enabled = enabled;
    this.volume = volume;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(enabled ? volume : 0, this.ctx.currentTime);
    }
    if (!enabled && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? this.volume : 0;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.initVoice();
  }

  private initVoice(): void {
    if (this.cachedVoice || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const voices = window.speechSynthesis.getVoices();
    if (!voices.length) return;
    // Prefer Chinese female voices (e.g. Microsoft Xiaoxiao / Huihui / Google zh-CN)
    const zh = voices.filter((v) => v.lang.toLowerCase().startsWith('zh'));
    this.cachedVoice =
      zh.find((v) => /xiaoxiao|xiaoyi|huihui|yaoyao|female|google/i.test(v.name)) ??
      zh[0] ??
      voices[0] ??
      null;
  }

  public speak(text: string, mood: GoddessMood = 'smug'): void {
    if (!this.enabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    this.initVoice();
    try {
      window.speechSynthesis.cancel();
      const cleaned = text.replace(/[～~！!。…]/g, ' ').trim();
      if (!cleaned) return;
      const utter = new SpeechSynthesisUtterance(cleaned);
      if (this.cachedVoice) utter.voice = this.cachedVoice;
      utter.lang = 'zh-CN';
      utter.volume = Math.min(1, this.volume);
      if (mood === 'wasted') {
        utter.pitch = 1.48;
        utter.rate = 0.88;
      } else if (mood === 'flustered') {
        utter.pitch = 1.45;
        utter.rate = 1.15;
      } else if (mood === 'yandere') {
        utter.pitch = 1.08;
        utter.rate = 0.94;
      } else {
        utter.pitch = 1.3;
        utter.rate = 1.06;
      }
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore speech synthesis errors on unsupported browsers
    }
  }

  public stopSpeech(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  private tone(type: OscillatorType, f0: number, f1: number, dur: number, vol: number): void {
    if (!this.enabled) return;
    if (!this.ctx) this.unlock();
    if (!this.ctx || !this.masterGain) return;
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, now);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(24, f1), now + dur);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  public playClick(): void {
    this.tone('triangle', 520, 680, 0.05, 0.16);
  }

  public playShuffle(): void {
    [320, 420, 360, 480].forEach((f, idx) => {
      setTimeout(() => this.tone('sine', f, f * 0.8, 0.06, 0.16), idx * 65);
    });
  }

  public playCard(): void {
    this.tone('triangle', 680, 960, 0.08, 0.22);
  }

  public playCardGain(): void {
    this.tone('sine', 740, 1120, 0.12, 0.2);
  }

  public playForbidden(): void {
    this.tone('sawtooth', 160, 75, 0.35, 0.32);
    setTimeout(() => this.tone('sawtooth', 480, 240, 0.25, 0.22), 70);
  }

  public playClink(): void {
    this.tone('sine', 1480, 1420, 0.18, 0.24);
    setTimeout(() => this.tone('sine', 1960, 1880, 0.14, 0.16), 45);
  }

  public playHeavyHit(): void {
    this.tone('sawtooth', 180, 65, 0.26, 0.32);
  }

  public playExecution(overdrunk: boolean): void {
    // Deep dramatic bass impact + glass shatter chimes + victory chord
    this.tone('sawtooth', 140, 38, 0.55, 0.45);
    [2200, 2850, 3400, 1950].forEach((f, i) => {
      setTimeout(() => this.tone('triangle', f, f * 0.7, 0.09, 0.18), 90 + i * 45);
    });
    const chord = overdrunk ? [440, 554.37, 659.25, 880, 1108.73] : [392, 493.88, 587.33, 783.99];
    chord.forEach((n, idx) => {
      setTimeout(() => this.tone('triangle', n, n * 1.02, 0.28, 0.26), 240 + idx * 85);
    });
  }

  public playBlackout(): void {
    // Heartbeat thud + descending eerie drone
    this.tone('sine', 95, 42, 0.25, 0.45);
    setTimeout(() => this.tone('sine', 85, 36, 0.35, 0.42), 260);
    setTimeout(() => this.tone('sawtooth', 260, 72, 0.75, 0.3), 420);
  }

  public playWin(overdrunk = false): void {
    this.playExecution(overdrunk);
  }

  public playLose(): void {
    this.playBlackout();
  }
}
