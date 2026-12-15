const MUTE_KEY = 'ludosalon_muted';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === 'true';
    } catch {
      this.muted = false;
    }
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    try {
      localStorage.setItem(MUTE_KEY, String(mute));
    } catch {
      // ignore storage errors
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume: number = 0.12,
    freqEnd?: number,
    delay: number = 0
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playClick(): void {
    this.playTone(540, 0.06, 'triangle', 0.08, 420);
  }

  public playMove(): void {
    this.playTone(320, 0.08, 'sine', 0.12, 220);
  }

  public playCapture(): void {
    this.playTone(240, 0.11, 'triangle', 0.16, 110);
    this.playTone(520, 0.08, 'sine', 0.1, 680, 0.04);
  }

  public playCard(): void {
    this.playTone(460, 0.07, 'triangle', 0.1, 720);
  }

  public playDice(): void {
    this.playTone(280, 0.04, 'square', 0.05, 190, 0);
    this.playTone(360, 0.04, 'square', 0.05, 250, 0.05);
    this.playTone(310, 0.05, 'square', 0.06, 220, 0.1);
  }

  public playWater(): void {
    this.playTone(420, 0.14, 'sine', 0.1, 210);
  }

  public playExplosion(): void {
    this.playTone(150, 0.22, 'sawtooth', 0.14, 48);
    this.playTone(95, 0.26, 'triangle', 0.12, 35, 0.03);
  }

  public playError(): void {
    this.playTone(200, 0.14, 'sawtooth', 0.09, 140);
  }

  public playWin(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.22, 'triangle', 0.12, undefined, idx * 0.09);
    });
  }

  public playLose(): void {
    const notes = [392.0, 349.23, 311.13, 261.63];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.24, 'sine', 0.11, undefined, idx * 0.11);
    });
  }
}

export const sound = new SoundEngine();
