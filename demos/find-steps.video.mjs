import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

// Camera moves need continuous recording. Point STOP_MOTION_UI_ROOT at Stop Motion UI 0.8 or newer
// and DEMO_BASE_URL at a running demo.
const root = process.env.STOP_MOTION_UI_ROOT;
const { defineVideo, kokoroSpeech } = await import(root
  ? pathToFileURL(join(root, 'lib/index.mjs')).href : '@daxur-studios/stop-motion-ui');
const baseURL = process.env.DEMO_BASE_URL ?? 'http://127.0.0.1:4200';

/** The first page load compiles Mermaid's dependencies, which is slow on a busy machine. */
const FIRST_LOAD_TIMEOUT_MS = 90_000;

/** Slow enough to read the letters as they appear. */
const TYPING_DELAY_MS = 140;
const failures = name => page => page.getByRole('group', { name: 'Failed steps' }).getByRole('button', { name });
const search = page => page.getByRole('combobox', { name: 'Find a step' });
const result = name => page => page.getByRole('option').filter({ hasText: name });
const shown = title => page => page.locator('.graph-camera__scene .node.selected').filter({ hasText: title }).waitFor();

export default defineVideo({
  viewport: { width: 1440, height: 900 },
  pointer: { x: 700, y: 760 },
  audioProvider: kokoroSpeech({ voice: 'af_heart' }),
  async ready(page) {
    await page.goto(`${baseURL}/graph-interactions/subgraphs?scenario=failures`, { timeout: FIRST_LOAD_TIMEOUT_MS });
    await page.locator('mr-graph-canvas[data-render-phase=stable]').waitFor();
  },
  steps: [
    { id: 'intro', narration: 'Three steps failed in this run, and two of them are hidden inside other steps.' },
    {
      id: 'first', target: failures('Show 3 failures'), label: 'Show 3 failures', click: true, ready: shown('Charge the card'),
      narration: 'One click opens the first real failure, two levels down, with its error beside it.',
    },
    {
      id: 'second', target: failures('Next failure'), label: 'Next failure', click: true, ready: shown('Compare totals'),
      narration: 'The arrow goes straight to the next failure, in a different group.',
    },
    {
      id: 'third', target: failures('Next failure'), label: 'Next failure', click: true, ready: shown('Send summary'),
      narration: 'The last one is back on the main graph, so it takes you there.',
    },
    {
      id: 'search', target: search, label: 'Find a step', click: true,
      async ready(page) {
        await search(page).pressSequentially('card', { delay: TYPING_DELAY_MS });
        await result('Refund the card')(page).waitFor();
      },
      narration: 'You can also search. Results come from every level, and show where each step lives.',
    },
    {
      id: 'pick', target: result('Refund the card'), label: 'Pick a result', click: true, ready: shown('Refund the card'),
      narration: 'Pick one, and the graph opens the right group and centres that step.',
    },
  ],
});
