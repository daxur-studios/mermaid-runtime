const { readFileSync } = require('node:fs');
const { createServer } = require('node:http');
const { setTimeout: delay } = require('node:timers/promises');
const { join } = require('node:path');
const { chromium } = require('@playwright/test');

const fixture = readFileSync(join(__dirname, 'trip-entry.html'), 'utf8');
/** Leave each completed action visible long enough to read in the small inspector. */
const FRAME_HOLD_MS = 1500;
/** Limit the lifetime of an abandoned or stalled check. */
const CHECK_TIMEOUT_MS = 20_000;
/** Give Chromium a chance to paint a new frame after a transient capture failure. */
const FRAME_RETRY_MS = 125;

/** Retry only the screenshot, never the preceding action or a cancelled check. */
async function captureFrame(page, signal) {
  signal.throwIfAborted();
  try {
    return await page.screenshot({ type: 'png' });
  } catch (error) {
    if (!error.message?.includes('Protocol error (Page.captureScreenshot): Unable to capture screenshot')) throw error;
    await delay(FRAME_RETRY_MS, undefined, { signal });
    signal.throwIfAborted();
    return page.screenshot({ type: 'png' });
  }
}

/** Run a fixed local check. No host URL, browser profile or user input enters the captured page. */
async function checkTrip(page, send, signal) {
  await page.setContent(fixture);
  const field = page.getByLabel('Departure depot');
  const submit = page.getByRole('button', { name: 'Check route' });
  let sequence = 0;
  async function capture(action) {
    const png = await captureFrame(page, signal);
    signal.throwIfAborted();
    send('frame', { sequence: ++sequence, action, capturedAt: Date.now(), png: png.toString('base64') });
    await delay(FRAME_HOLD_MS, undefined, { signal });
  }

  await field.waitFor();
  if (await submit.isEnabled()) throw new Error('Empty form accepted');
  await capture('Open trip entry');
  await field.fill('North depot');
  await submit.waitFor();
  if (!await submit.isEnabled()) throw new Error('Route check unavailable');
  await capture('Fill departure depot');
  await submit.click();
  await page.getByRole('status').filter({ hasText: 'Route available' }).waitFor();
  await page.getByText('North depot', { exact: true }).waitFor();
  await capture('Verify route availability');
}

/** Run in a fresh context and close only that. Exiting Chromium can take many seconds on Windows. */
async function runCheck(getBrowser, headless, send, signal) {
  signal.throwIfAborted();
  const browser = await getBrowser(headless);
  signal.throwIfAborted();
  const context = await browser.newContext({ viewport: { width: 512, height: 320 }, offline: true });
  let closing;
  const close = () => closing ??= context.close();
  // The finally block below handles any close error, including on abort.
  const interrupt = () => { void close().catch(() => {}); };
  try {
    signal.throwIfAborted();
    signal.addEventListener('abort', interrupt, { once: true });
    await checkTrip(await context.newPage(), send, signal);
  } finally {
    signal.removeEventListener('abort', interrupt);
    await close();
  }
}

/**
 * Serve one ephemeral, origin-bound stream at a time. Checks share one browser per mode until the server closes.
 * @param {string} origin
 * @param {(options: import('@playwright/test').LaunchOptions) => Promise<Pick<import('@playwright/test').Browser, 'newContext' | 'close' | 'isConnected'>>} [launch]
 */
async function startTripBrowser(origin, launch = options => chromium.launch(options)) {
  const url = new URL(origin);
  if (url.protocol !== 'http:' || !/^(?:127[.]0[.]0[.]1|(?:[a-z0-9-]+[.])*localhost)$/.test(url.hostname) ||
      url.origin !== origin) throw new Error('Expected a local demo origin, e.g. http://localhost:4200');

  const browsers = new Map();
  /** Reuse the open browser, or launch one if there is none, it failed to start or its window was closed. */
  async function getBrowser(headless) {
    const open = await browsers.get(headless)?.catch(() => null);
    if (open?.isConnected()) return open;
    const opening = launch({ headless, timeout: CHECK_TIMEOUT_MS });
    browsers.set(headless, opening);
    return opening;
  }

  let active = null;
  const server = createServer(async (request, response) => {
    if (request.method !== 'GET' || request.headers.origin !== origin ||
        request.headers.host !== '127.0.0.1:' + server.address().port ||
        request.headers.accept !== 'text/event-stream' || !/^\/check\?headed=[01]$/.test(request.url)) {
      response.writeHead(403).end();
      return;
    }
    response.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Access-Control-Allow-Origin': origin,
      'Cache-Control': 'no-store',
    });
    response.flushHeaders();
    const send = (event, data) => response.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    const previous = active;
    if (previous && !previous.signal.aborted) {
      send('busy', {});
      response.end();
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;
    const timer = setTimeout(() => controller.abort(), CHECK_TIMEOUT_MS);
    response.on('close', () => controller.abort());
    // A rapid retry can arrive while the cancelled attempt is closing its page.
    // Reserve the single slot now, then wait for that before starting.
    const done = Promise.resolve(previous?.done)
      .then(() => runCheck(getBrowser, request.url.endsWith('0'), send, signal))
      .then(() => signal.throwIfAborted())
      .then(() => 'passed', error => {
        if (!response.destroyed) console.error('Trip check failed:', error.message);
        return 'failed';
      });
    active = { signal, done };
    try {
      const result = await done;
      if (!response.destroyed) send(result, {});
    } finally {
      clearTimeout(timer);
      if (active?.signal === signal) active = null;
      response.end();
    }
  });
  server.on('close', () => {
    for (const opening of browsers.values()) opening.then(browser => browser.close()).catch(() => {});
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  return server;
}

module.exports = { captureFrame, startTripBrowser };

if (require.main === module) {
  const origin = process.argv[2] ?? 'http://localhost:4200';
  startTripBrowser(origin).then(server => {
    console.log(`Open ${origin}/workflows/trip?previewPort=${server.address().port} and choose Run live check.`);
  });
}
