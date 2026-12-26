import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { previewPort, TripBrowserPreview } from './trip-browser-preview';

describe('live browser check', () => {
  let preview: TripBrowserPreview;
  let connections: Array<EventTarget & { close: Mock<() => void>, url: string }>;
  let end: Mock<(passed: boolean) => void>;
  let progress: Mock<(sequence: number) => void>;

  function start(headed = false) {
    preview.start(50000, headed, progress, end);
    return connections.at(-1)!;
  }

  function send(stream: EventTarget, sequence: number, capturedAt = Date.now()) {
    const data = JSON.stringify({ action: 'Test', sequence, capturedAt, png: 'iVBORw0KGgoAAAAA' });
    stream.dispatchEvent(new MessageEvent('frame', { data }));
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
    connections = [];
    progress = vi.fn<(sequence: number) => void>();
    end = vi.fn<(passed: boolean) => void>();
    preview = new TripBrowserPreview(url => {
      const stream = Object.assign(new EventTarget(), { close: vi.fn(), url });
      connections.push(stream);
      return stream as unknown as EventSource;
    });
  });

  afterEach(() => {
    preview.clear();
    vi.useRealTimers();
  });

  it('limits the optional helper to local hosts and explicit valid ports', () => {
    expect(previewPort('localhost', '50000')).toBe(50000);
    expect(previewPort('127.0.0.1', '5023')).toBe(5023);
    expect(previewPort('demo.localhost', '61000')).toBe(61000);
    expect(previewPort('example.com', '50000')).toBeNull();
    for (const value of [null, '1', '65536', '50000/path', '0000']) expect(previewPort('localhost', value)).toBeNull();
  });

  it('accepts fresh actions in order and drops delayed callbacks across retries', () => {
    const previous = start();
    expect(previous.url).toMatch(/headed=0$/);
    send(previous, 1);
    const active = start(true);
    expect(active.url).toMatch(/headed=1$/);
    expect(previous.close).toHaveBeenCalledTimes(1);
    expect(preview.frame()).toBeNull();
    send(previous, 3);
    previous.dispatchEvent(new Event('passed'));
    expect(end).not.toHaveBeenCalled();
    expect(preview.frame()).toBeNull();
    send(active, 2);
    send(active, 1);
    send(active, 3, Date.now() - 6000);
    expect(preview.frame()?.sequence).toBe(2);
    expect(progress.mock.calls).toEqual([[1], [2]]);
    active.dispatchEvent(new Event('passed'));
    send(active, 3);
    expect(preview.frame()).toBeNull();
    expect(end).toHaveBeenCalledExactlyOnceWith(true);
    expect(active.close).toHaveBeenCalledTimes(1);
  });

  it('expires a stalled frame, closes the stream and never reconnects', () => {
    const stream = start();
    send(stream, 1);
    vi.advanceTimersByTime(2000);
    expect(preview.age()).toBe(2);
    vi.advanceTimersByTime(3000);
    expect(preview.message()).toContain('expired');
    expect(preview.frame()).toBeNull();
    expect(end).toHaveBeenCalledExactlyOnceWith(false);
    expect(stream.close).toHaveBeenCalledTimes(1);
    expect(connections.length).toBe(1);
  });

  it('expires from capture time even when the frame arrives between clock ticks', () => {
    const stream = start();
    vi.advanceTimersByTime(250);
    const captured = Date.now();
    vi.advanceTimersByTime(4500);
    send(stream, 1, captured);
    expect(preview.age()).toBe(4);
    vi.advanceTimersByTime(499);
    expect(preview.running()).toBe(true);
    vi.advanceTimersByTime(1);
    expect(preview.frame()).toBeNull();
    expect(end).toHaveBeenCalledExactlyOnceWith(false);
  });

  it('rejects late frames and success when a suspended tab processes events before timers', () => {
    // Jump wall time without draining the pending timer queue.
    const suspend = (ms: number) => vi.setSystemTime(new Date(Date.now() + ms));
    const launch = start();
    suspend(12000);
    send(launch, 1);
    expect(preview.message()).toContain('timed out');
    const stale = start();
    send(stale, 1);
    suspend(5000);
    send(stale, 2);
    expect(preview.message()).toContain('expired');
    const latePass = start();
    send(latePass, 1);
    suspend(5000);
    latePass.dispatchEvent(new Event('passed'));
    expect(preview.message()).toContain('expired');
    expect(end.mock.calls).toEqual([[false], [false], [false]]);
    expect(progress.mock.calls).toEqual([[1], [1]]);
  });

  it('keeps a retry alive past the old deadline and ignores queued terminal events', () => {
    const old = start();
    send(old, 3);
    vi.advanceTimersByTime(4500);
    const retry = start();
    send(retry, 1);
    vi.advanceTimersByTime(1000);
    send(old, 4);
    for (const event of ['busy', 'passed', 'failed', 'error']) old.dispatchEvent(new Event(event));
    expect(end).not.toHaveBeenCalled();
    expect(preview.frame()?.sequence).toBe(1);
    expect(preview.age()).toBe(1);
    retry.dispatchEvent(new Event('passed'));
    expect(end).toHaveBeenCalledExactlyOnceWith(true);
  });

  it('ends a stalled launch, disconnection, invalid frame or failed check without passing', () => {
    start();
    vi.advanceTimersByTime(12000);
    expect(preview.message()).toContain('timed out');
    start().dispatchEvent(new Event('error'));
    expect(preview.message()).toContain('unavailable');
    start().dispatchEvent(new MessageEvent('frame', { data: '{}' }));
    expect(preview.message()).toContain('Invalid');
    start().dispatchEvent(new Event('failed'));
    expect(preview.message()).toContain('failed');
    expect(end.mock.calls).toEqual([[false], [false], [false], [false]]);
    expect(preview.running()).toBe(false);
  });

  it('discards a cancelled attempt even if an error and a final frame arrive later', () => {
    const stream = start();
    send(stream, 1);
    preview.clear();
    stream.dispatchEvent(new Event('error'));
    send(stream, 2);
    expect(preview.message()).toBe('');
    expect(preview.frame()).toBeNull();
    expect(end).not.toHaveBeenCalled();
  });
});
