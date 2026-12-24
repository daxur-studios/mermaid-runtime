import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

// Growth needs continuous recording. Point STOP_MOTION_UI_ROOT at Stop Motion UI 0.8 or newer
// and DEMO_BASE_URL at a running demo.
const root = process.env.STOP_MOTION_UI_ROOT;
const { defineVideo, kokoroSpeech } = await import(root
  ? pathToFileURL(join(root, 'lib/index.mjs')).href : '@daxur-studios/stop-motion-ui');
const baseURL = process.env.DEMO_BASE_URL ?? 'http://127.0.0.1:4200';

/** The first page load compiles Mermaid's dependencies, which is slow on a busy machine. */
const FIRST_LOAD_TIMEOUT_MS = 90_000;
const flower = id => page => page.locator(`.flower[data-id=${id}]`);
const button = name => page => page.getByRole('button', { name, exact: true });
const grown = count => page => page.locator('.vine.grown').nth(count - 1).waitFor();
const state = (id, growth) => page => page.locator(`.flower[data-id=${id}][data-growth=${growth}]`).waitFor();

export default defineVideo({
  viewport: { width: 1440, height: 900 },
  pointer: { x: 1180, y: 760 },
  audioProvider: kokoroSpeech({ voice: 'af_heart' }),
  async ready(page) {
    await page.goto(`${baseURL}/custom-nodes/garden`, { timeout: FIRST_LOAD_TIMEOUT_MS });
    await page.locator('.flower').nth(9).waitFor();
    await grown(4)(page);
  },
  steps: [
    { id: 'intro', narration: 'This is a flowchart. Every step is its own flower, and every link is a twisting vine.' },
    {
      id: 'daisy', target: flower('daisy'), label: 'Open the daisy', click: true, ready: grown(6),
      narration: 'Open the daisy, and its vines grow towards the next two flowers.',
    },
    {
      id: 'locked', target: flower('wildrose'), label: 'Still waiting', click: true,
      ready: page => page.getByText('Open Violet first.').waitFor(),
      narration: 'The wild rose is still a seed. It needs the violet as well.',
    },
    {
      id: 'violet', target: flower('violet'), label: 'Open the violet', click: true, ready: state('wildrose', 'bud'),
      narration: 'Open the violet, and once both vines arrive, the rose turns into a bud.',
    },
    {
      id: 'all', target: button('Open all'), label: 'Open all', click: true, ready: grown(12),
      narration: 'Now let the whole garden bloom, right through to the sunflower, dahlia and moonflower.',
    },
    {
      id: 'direction', target: button('Switch to top-to-bottom layout'), label: 'Turn it around', click: true,
      ready: page => page.getByRole('button', { name: 'Switch to left-to-right layout' }).waitFor(),
      narration: 'The library handles the layout, so the same flowers can also climb down the page.',
    },
  ],
});
