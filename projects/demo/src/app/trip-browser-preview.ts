import { signal } from '@angular/core';

/** A slow browser launch can take longer than the gap between actions. */
const START_TIMEOUT_MS = 12_000;
/** Discard a screenshot once it no longer represents the running action. */
const FRAME_TIMEOUT_MS = 5_000;
/** Bound the PNG payload from the local 512 × 320 fixture. */
const MAX_FRAME_CHARS = 256_000;

interface BrowserFrame {
  action: string;
  sequence: number;
  capturedAt: number;
  png: string;
}

/** Enable the local helper only for an explicit port on a loopback demo page. */
export function previewPort(hostname: string, value: string | null): number | null {
  if (!/^(?:127\.0\.0\.1|(?:[a-z0-9-]+\.)*localhost)$/.test(hostname) || !value || !/^\d{4,5}$/.test(value)) return null;
  const port = Number(value);
  return port >= 1024 && port <= 65535 ? port : null;
}

/**
 * Own one live check of the first trip's readiness step.
 * Each attempt has a separate connection. Closing it invalidates even queued callbacks.
 */
export class TripBrowserPreview {
  readonly running = signal(false);
  readonly frame = signal<BrowserFrame | null>(null);
  readonly message = signal('');
  readonly age = signal(0);
  private stream: EventSource | null = null;
  private clock?: ReturnType<typeof setInterval>;

  constructor(private readonly connect = (url: string) => new EventSource(url)) {}

  start(port: number, headed: boolean, onFrame: (sequence: number) => void, onEnd: (passed: boolean) => void): void {
    this.clear();
    const stream = this.connect('http://127.0.0.1:' + port + '/check?headed=' + Number(headed));
    this.stream = stream;
    this.running.set(true);
    const started = Date.now();
    const finish = (message: string, passed = false) => {
      if (this.stream !== stream) return;
      this.clear();
      this.message.set(message);
      onEnd(passed);
    };
    stream.addEventListener('frame', event => {
      if (this.stream !== stream) return;
      let frame: BrowserFrame;
      try {
        frame = JSON.parse((event as MessageEvent).data);
      } catch {
        finish('Unreadable browser frame. Try again.');
        return;
      }
      if (!frame || !Number.isSafeInteger(frame.sequence) || typeof frame.action !== 'string' ||
          !Number.isSafeInteger(frame.capturedAt) || typeof frame.png !== 'string' ||
          frame.png.length > MAX_FRAME_CHARS || !/^iVBORw0KGgo[A-Za-z0-9+/]+=*$/.test(frame.png)) {
        finish('Invalid browser frame. Try again.');
        return;
      }
      const previous = this.frame();
      if (frame.sequence <= (previous?.sequence ?? 0) || frame.capturedAt < (previous?.capturedAt ?? started)) return;
      const age = Date.now() - frame.capturedAt;
      if (age < 0 || age >= FRAME_TIMEOUT_MS) return;
      this.frame.set(frame);
      this.age.set(Math.floor(age / 1000));
      onFrame(frame.sequence);
    });
    stream.addEventListener('passed', () => finish('Browser check passed.', true));
    stream.addEventListener('busy', () => finish('Another browser check is running. Try again shortly.'));
    stream.addEventListener('failed', () => finish('Browser check failed. Check the local runner.'));
    stream.addEventListener('error', () => finish('Preview unavailable. Check that the local runner is still open.'));
    this.clock = setInterval(() => {
      if (this.stream !== stream) return;
      const frame = this.frame();
      const elapsed = Date.now() - (frame?.capturedAt ?? started);
      if (elapsed >= (frame ? FRAME_TIMEOUT_MS : START_TIMEOUT_MS)) {
        finish(frame ? 'Preview expired. Check stopped.' : 'Browser launch timed out.');
      } else {
        this.age.set(Math.floor(elapsed / 1000));
      }
    }, 1000);
  }

  clear(): void {
    const stream = this.stream;
    this.stream = null;
    stream?.close();
    clearInterval(this.clock);
    this.running.set(false);
    this.frame.set(null);
    this.message.set('');
    this.age.set(0);
  }
}
