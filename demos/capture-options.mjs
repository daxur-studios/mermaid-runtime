import { expect } from '@playwright/test';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const GRAPH_SELECTOR = 'mr-graph-canvas';
const ANGULAR_CLI_ENTRY = fileURLToPath(new URL('../node_modules/@angular/cli/bin/ng.js', import.meta.url));

/** Waits for the visible graph's real render generation to settle. */
export async function waitForStableGraph(page, afterGeneration = -1) {
  const canvas = page.locator(GRAPH_SELECTOR);
  await expect(canvas).toBeVisible();
  await page.waitForFunction(minimumGeneration => {
    const graph = document.querySelector('mr-graph-canvas');
    if (!graph) return false;
    if (graph.getAttribute('data-render-phase') === 'error') {
      throw new Error(`Graph render failed: ${graph.getAttribute('data-render-message') ?? 'unknown error'}`);
    }
    const generation = Number(graph.getAttribute('data-render-generation'));
    return graph.getAttribute('data-render-phase') === 'stable'
      && Number.isFinite(generation)
      && generation > minimumGeneration;
  }, afterGeneration, { timeout: 8_000 });

  await expect(canvas).toHaveAttribute('data-render-phase', 'stable');
  await expect(canvas.locator('.graph-canvas__viewport .graph-canvas__mermaid > svg')).toHaveCount(1);
  return Number(await canvas.getAttribute('data-render-generation'));
}

/** Waits until every overview node fits inside the graph viewport after a camera fit. */
export async function waitForWholeGraphInView(page, expectedNodeCount) {
  await page.waitForFunction(count => {
    const viewport = document.querySelector('.graph-canvas__viewport');
    const nodes = Array.from(document.querySelectorAll('.graph-canvas__mermaid .node'));
    if (!viewport || nodes.length !== count) return false;
    const viewportRect = viewport.getBoundingClientRect();
    return nodes.every(node => {
      const rect = node.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0
        && rect.left >= viewportRect.left - 1
        && rect.right <= viewportRect.right + 1
        && rect.top >= viewportRect.top - 1
        && rect.bottom <= viewportRect.bottom + 1;
    });
  }, expectedNodeCount, { timeout: 8_000 });
}

/** Narrate locally. Keep the text out of shell commands, including on Windows. */
const localSpeech = {
  id: 'daxur-kokoro', version: '1', options: { voice: 'af_heart' },
  async synthesize({ text, options, outputPath, signal }) {
    const run = promisify(execFile);
    const args = ['tts', '--engine', 'kokoro', '--voice', options.voice, '--out', outputPath, text];
    if (process.platform === 'win32') {
      await run('pwsh', ['-NoProfile', '-Command', '$a = ConvertFrom-Json $env:DEMO_TTS_ARGS; daxur @a; exit $LASTEXITCODE'], {
        signal, windowsHide: true, env: { ...process.env, DEMO_TTS_ARGS: JSON.stringify(args) },
      });
    } else {
      await run('daxur', args, { signal });
    }
    return outputPath;
  },
};

/** Each recipe owns a separate port so it can run alongside browser tests. */
export function captureOptions(port) {
  const baseURL = 'http://127.0.0.1:' + port;
  return {
    baseURL,
    viewport: { width: 1280, height: 800 },
    audioProvider: localSpeech,
    webServer: {
      command: [process.execPath, ANGULAR_CLI_ENTRY, 'serve', 'demo', '--host', '127.0.0.1', '--port', String(port)],
      url: baseURL + '/workflows/trip',
      timeoutMs: 120_000,
      reuseExistingServer: false,
    },
  };
}
