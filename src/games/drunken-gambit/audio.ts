export class TavernAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  public enabled = true;
  public volume = 0.78;

  public configure(enabled: boolean, volume: number): void {
    this.enabled = enabled;
    this.volume = volume;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(enabled ? volume : 0, this.ctx.currentTime);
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
      setTimeout(() => this.tone('sine', f, f * 0.8, 0.06, 0.15), idx * 65);
    });
  }

  public playCard(): void {
    this.tone('triangle', 680, 960, 0.08, 0.22);
  }

  public playForbidden(): void {
    this.tone('sawtooth', 160, 75, 0.35, 0.3);
    setTimeout(() => this.tone('sawtooth', 480, 240, 0.25, 0.22), 70);
  }

  public playClink(): void {
    this.tone('sine', 1480, 1420, 0.18, 0.24);
    setTimeout(() => this.tone('sine', 1960, 1880, 0.14, 0.16), 45);
  }

  public playHeavyHit(): void {
    this.tone('sawtooth', 180, 65, 0.26, 0.32);
  }

  public playWin(overdrunk = false): void {
    const notes = overdrunk ? [440, 554.37, 659.25, 880, 1108.73] : [392, 493.88, 587.33, 783.99];
    notes.forEach((n, idx) => {
      setTimeout(() => this.tone('triangle', n, n * 1.02, 0.2, 0.24), idx * 80);
    });
  }

  public playLose(): void {
    const notes = [320, 260, 200, 130];
    notes.forEach((n, idx) => {
      setTimeout(() => this.tone('sawtooth', n, n * 0.9, 0.22, 0.22), idx * 100);
    });
  }
}
