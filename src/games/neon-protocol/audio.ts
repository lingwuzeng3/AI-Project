export class SoundEngine {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private sfxGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private bgmPlaying = false;
  private lastShotTime = 0;
  private lastHitTime = 0;
  private lastXpTime = 0;

  public sfxEnabled = true;
  public sfxVolume = 0.85;
  public bgmEnabled = true;
  public bgmVolume = 0.65;

  public configure(
    sfxEnabled: boolean,
    sfxVolume: number,
    bgmEnabled: boolean,
    bgmVolume: number
  ): void {
    this.sfxEnabled = sfxEnabled;
    this.sfxVolume = sfxVolume;
    this.bgmEnabled = bgmEnabled;
    this.bgmVolume = bgmVolume;
    this.updateGains();
    if (!this.bgmEnabled) {
      this.stopBgmLoop();
    } else if (this.bgmPlaying && this.bgmTimer === null) {
      this.startBgmLoop();
    }
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -14;
      this.compressor.ratio.value = 6;
      this.compressor.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.bgmGain = this.ctx.createGain();
      this.sfxGain.connect(this.compressor);
      this.bgmGain.connect(this.compressor);
      this.sfxGain.gain.value = this.sfxEnabled ? this.sfxVolume : 0;
      this.bgmGain.gain.value = this.bgmEnabled ? this.bgmVolume * 0.55 : 0;
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private updateGains(): void {
    if (!this.ctx || !this.sfxGain || !this.bgmGain) return;
    const now = this.ctx.currentTime;
    this.sfxGain.gain.cancelScheduledValues(now);
    this.bgmGain.gain.cancelScheduledValues(now);
    this.sfxGain.gain.setValueAtTime(this.sfxEnabled ? this.sfxVolume : 0, now);
    this.bgmGain.gain.setValueAtTime(this.bgmEnabled ? this.bgmVolume * 0.55 : 0, now);
  }

  public startBgm(): void {
    this.bgmPlaying = true;
    this.unlock();
    if (this.bgmEnabled && this.bgmTimer === null) {
      this.startBgmLoop();
    }
  }

  public stopBgm(): void {
    this.bgmPlaying = false;
    this.stopBgmLoop();
  }

  private startBgmLoop(): void {
    if (this.bgmTimer !== null) return;
    const stepMs = 120; // 125 BPM 16th note
    const bassNotes = [55, 55, 65.41, 55, 73.42, 55, 82.41, 73.42];
    const arpNotes = [220, 261.63, 329.63, 392, 440, 392, 329.63, 261.63];

    this.bgmTimer = window.setInterval(() => {
      if (!this.ctx || !this.bgmGain || !this.bgmEnabled) return;
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
        return;
      }
      const now = this.ctx.currentTime;
      const step = this.bgmStep++;

      // Punchy Kick on 0, 4, 8, 12
      if (step % 4 === 0) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(140, now);
        osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
        g.gain.setValueAtTime(0.5, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
        osc.connect(g);
        g.connect(this.bgmGain);
        osc.start(now);
        osc.stop(now + 0.14);
      }

      // Crisp hi-hat tick on off-beats
      if (step % 4 === 2) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(6200, now);
        g.gain.setValueAtTime(0.06, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
        osc.connect(g);
        g.connect(this.bgmGain);
        osc.start(now);
        osc.stop(now + 0.04);
      }

      // Driving cyber bass
      if (step % 2 === 0) {
        const freq = bassNotes[Math.floor(step / 2) % bassNotes.length];
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(480, now);
        filter.frequency.exponentialRampToValueAtTime(150, now + 0.16);
        g.gain.setValueAtTime(0.26, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc.connect(filter);
        filter.connect(g);
        g.connect(this.bgmGain);
        osc.start(now);
        osc.stop(now + 0.19);
      }

      // Synth arp lead
      if (step % 2 === 1) {
        const barOffset = Math.floor(step / 32) % 2 === 0 ? 1 : 1.12246;
        const freq = arpNotes[step % arpNotes.length] * barOffset;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        g.gain.setValueAtTime(0.14, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        osc.connect(g);
        g.connect(this.bgmGain);
        osc.start(now);
        osc.stop(now + 0.12);
      }
    }, stepMs);
  }

  private stopBgmLoop(): void {
    if (this.bgmTimer !== null) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private playTone(
    type: OscillatorType,
    freqStart: number,
    freqEnd: number,
    duration: number,
    volume: number
  ): void {
    if (!this.sfxEnabled) return;
    if (!this.ctx) this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(24, freqEnd), now + duration);
    }
    g.gain.setValueAtTime(volume, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.015);
  }

  public playTestSound(): void {
    this.unlock();
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone('triangle', n, n * 1.02, 0.16, 0.32), idx * 80);
    });
  }

  public playShoot(evolved = false): void {
    const now = performance.now();
    if (now - this.lastShotTime < 55) return;
    this.lastShotTime = now;
    if (evolved) {
      this.playTone('sawtooth', 820, 260, 0.08, 0.22);
    } else {
      this.playTone('triangle', 620, 260, 0.065, 0.18);
    }
  }

  public playArc(): void {
    this.playTone('sawtooth', 1240, 340, 0.12, 0.22);
  }

  public playHit(crit = false): void {
    const now = performance.now();
    if (now - this.lastHitTime < 38) return;
    this.lastHitTime = now;
    if (crit) {
      this.playTone('square', 960, 440, 0.075, 0.2);
    } else {
      this.playTone('sine', 280, 120, 0.05, 0.14);
    }
  }

  public playKill(isBoss = false): void {
    if (isBoss) {
      this.playTone('sawtooth', 260, 45, 0.55, 0.45);
      setTimeout(() => this.playTone('triangle', 520, 880, 0.35, 0.35), 120);
      return;
    }
    this.playTone('square', 320, 95, 0.08, 0.16);
  }

  public playXp(): void {
    const now = performance.now();
    if (now - this.lastXpTime < 42) return;
    this.lastXpTime = now;
    this.playTone('sine', 780 + Math.random() * 220, 1180, 0.06, 0.16);
  }

  public playDash(): void {
    this.playTone('sawtooth', 320, 980, 0.14, 0.28);
  }

  public playNova(): void {
    this.playTone('sawtooth', 420, 70, 0.36, 0.42);
    setTimeout(() => this.playTone('triangle', 880, 220, 0.22, 0.3), 40);
  }

  public playOverclock(): void {
    const notes = [330, 440, 660, 880];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone('sawtooth', n, n * 1.1, 0.14, 0.24), idx * 45);
    });
  }

  public playPlayerHurt(): void {
    this.playTone('sawtooth', 190, 60, 0.2, 0.38);
  }

  public playLevelUp(): void {
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone('triangle', n, n * 1.03, 0.16, 0.28), idx * 65);
    });
  }

  public playEvolution(): void {
    const notes = [330, 440, 554.37, 659.25, 880, 1108.73];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone('sawtooth', n, n * 1.02, 0.22, 0.26), idx * 70);
    });
  }

  public playBossWarning(): void {
    this.playTone('sawtooth', 150, 110, 0.35, 0.36);
    setTimeout(() => this.playTone('sawtooth', 150, 110, 0.35, 0.36), 380);
  }

  public playUiClick(): void {
    this.playTone('sine', 660, 860, 0.045, 0.18);
  }
}
