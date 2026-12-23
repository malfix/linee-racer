/**
 * The centre-screen messages, one at a time. The HUD has a single slot that
 * a new message overwrites, so two messages at the line (best lap, then the
 * lap counter) left the first on screen for one frame. Here each message
 * stays long enough to be read (longer when it is longer) and the next ones
 * wait their turn.
 *
 * - messages with the same tag replace each other at once (toggling the
 *   camera or TC repeatedly must not queue up);
 * - at most MAX_WAITING wait: older ones are dropped;
 * - `now()` skips the queue (the countdown).
 */
const MIN_MS = 1200;
const PER_CHAR_MS = 40;
const MAX_MS = 4500;
const MAX_WAITING = 3;
/** the HUD hides a message after 1.2 s: longer ones are shown again before that */
const REFRESH_MS = 1000;

interface Message { text: string; tag?: string }

export class FlashQueue {
  private current: (Message & { since: number; shownAt: number; ms: number }) | null = null;
  private waiting: Message[] = [];

  constructor(private show: (text: string) => void, private clock: () => number = () => performance.now()) {}

  static duration(text: string): number {
    return Math.min(MAX_MS, MIN_MS + PER_CHAR_MS * text.length);
  }

  private display(m: Message): void {
    const t = this.clock();
    this.current = { ...m, since: t, shownAt: t, ms: FlashQueue.duration(m.text) };
    this.show(m.text);
  }

  /** show a message, after the ones before it */
  push(text: string, tag?: string): void {
    const m = { text, tag };
    this.tick();
    if (!this.current || (tag !== undefined && this.current.tag === tag)) { this.display(m); return; }
    if (tag !== undefined) {
      const i = this.waiting.findIndex((w) => w.tag === tag);
      if (i >= 0) { this.waiting[i] = m; return; }
    }
    this.waiting.push(m);
    if (this.waiting.length > MAX_WAITING) this.waiting.shift();
  }

  /** show a message at once, dropping whatever was shown or waiting */
  now(text: string): void {
    this.waiting = [];
    this.display({ text });
  }

  /** forget everything (the message on screen fades by itself) */
  clear(): void {
    this.waiting = [];
    this.current = null;
  }

  /** call every frame */
  tick(): void {
    const c = this.current;
    if (!c) return;
    const t = this.clock();
    if (t - c.since >= c.ms) {
      this.current = null;
      const next = this.waiting.shift();
      if (next) this.display(next);
    } else if (t - c.shownAt >= REFRESH_MS && c.ms - (t - c.since) > 500) {
      c.shownAt = t;
      this.show(c.text);
    }
  }
}
