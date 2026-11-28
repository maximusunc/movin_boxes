// Plays a Timeline: a clock that advances ticks and calls back with each frame.
import type { Frame, Timeline } from "@movin/engine";

export class Playback {
  private tl: Timeline | null = null;
  private t = 0;
  private playing = false;
  private last = 0;
  private raf = 0;
  /** Ticks per second during the search phase. The drive phase is capped so moves stay readable. */
  speed = 15;

  private readonly onFrame: (f: Frame | null, tick: number, playing: boolean) => void;

  constructor(onFrame: (f: Frame | null, tick: number, playing: boolean) => void) {
    this.onFrame = onFrame;
  }

  load(tl: Timeline | null, autoplay: boolean): void {
    this.pause();
    this.tl = tl;
    this.t = 0;
    if (tl && autoplay && !matchMedia("(prefers-reduced-motion: reduce)").matches) this.play();
    else if (tl && autoplay) this.seek(tl.length - 1);
    else this.emit();
  }

  get length(): number { return this.tl?.length ?? 0; }
  get tick(): number { return Math.floor(this.t); }
  get isPlaying(): boolean { return this.playing; }

  play(): void {
    if (!this.tl || this.playing) return;
    if (this.t >= this.tl.length - 1) this.t = 0;
    this.playing = true;
    this.last = 0;
    this.raf = requestAnimationFrame(this.step);
    this.emit();
  }

  pause(): void {
    this.playing = false;
    cancelAnimationFrame(this.raf);
    this.emit();
  }

  seek(tick: number): void {
    if (!this.tl) return;
    this.t = Math.max(0, Math.min(this.tl.length - 1, tick));
    this.emit();
  }

  private step = (ts: number) => {
    if (!this.playing || !this.tl) return;
    const dt = this.last ? Math.min(0.1, (ts - this.last) / 1000) : 0;
    this.last = ts;
    const rate = this.t < this.tl.searchTicks ? this.speed : Math.min(this.speed, 8);
    this.t = Math.min(this.tl.length - 1, this.t + dt * rate);
    if (this.t >= this.tl.length - 1) this.playing = false;
    this.emit();
    if (this.playing) this.raf = requestAnimationFrame(this.step);
  };

  private emit(): void {
    this.onFrame(this.tl ? this.tl.frame(this.t) : null, this.tick, this.playing);
  }
}
