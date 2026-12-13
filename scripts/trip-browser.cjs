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

/** Serve one ephemeral, origin-bound stream at a time. Tests use the same host as the demo. */
async function startTripBrowser(origin) {
  const url = new URL(origin);
  if (url.protocol !== 'http:' || !/^(?:127[.]0[.]0[.]1|(?:[a-z0-9-]+[.])*localhost)$/.test(url.hostname) ||
      url.origin !== origin) throw new Error('Expected a local demo origin, e.g. http://localhost:4200');

  let busy = false;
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
    if (busy) {
      send('busy', {});
      response.end();
      return;
    }

    busy = true;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CHECK_TIMEOUT_MS);
    response.on('close', () => controller.abort());
    let browser;
    try {
      browser = await chromium.launch({ headless: request.url.endsWith('0'), timeout: CHECK_TIMEOUT_MS });
      controller.signal.throwIfAborted();
      controller.signal.addEventListener('abort', () => void browser.close(), { once: true });
      const page = await browser.newPage({ viewport: { width: 512, height: 320 }, offline: true });
      await checkTrip(page, send, controller.signal);
      send('passed', {});
    } catch (error) {
      if (!response.destroyed) {
        console.error('Trip check failed:', error.message);
        send('failed', {});
      }
    } finally {
      clearTimeout(timer);
      await browser?.close();
      busy = false;
      response.end();
    }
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
