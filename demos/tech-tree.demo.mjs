import { expect } from '@playwright/test';
import { defineDemo } from '@daxur-studios/stop-motion-ui';
import { captureOptions } from './capture-options.mjs';

const options = captureOptions(4221);
const host = process.env['DEMO_BASE_URL'];

export default defineDemo({
  ...options,
  ...(host ? { baseURL: host, webServer: undefined } : {}),
  viewport: { width: 1540, height: 944 },
  async run({ page, demo }) {
    await page.goto('/tech-tree');
    await expect(page.locator('mr-graph-canvas')).toHaveAttribute('data-render-phase', 'stable');
    const selected = page.locator('aside h2');
    const button = name => page.getByRole('button', { name, exact: true });
    await expect(page.locator('.piece')).toHaveCount(33);
    await expect(page.locator('.manuscript [data-id="gather"]')).toBeInViewport({ ratio: .98 });
    await demo.capture({
      id: 'fork',
      narration: 'Compare the same choice three ways. Atlas keeps the routes clear. Manuscript gives each discovery a seal. Eras changes the material as you advance.',
    });
    await demo.click(page.locator('.choice button').last(), {
      id: 'winter',
      narration: 'Trade grain with irrigation, or choose preservation for winter. The hourglass moves to the new priority in every row.',
      ready: async () => {
        await expect(selected).toHaveText('Preservation');
        await expect(page.locator('.piece[data-id="preservation"][data-state="running"]')).toHaveCount(3);
      },
    });
    await demo.click(page.locator('.related button').last(), {
      id: 'markets',
      narration: 'Both routes lead to markets. Selecting it also lights the path to electric power.',
      ready: async () => expect(selected).toHaveText('Markets'),
    });
    await demo.click(button('Intelligence'), {
      id: 'future',
      narration: 'Jump ahead to artificial intelligence. In the bottom row, steel gives way to circuits and glass. The locks still mean the same thing.',
      ready: async () => {
        await expect(selected).toHaveText('Artificial intelligence');
        await expect(page.locator('.epochs [data-id="orbit"]')).toBeInViewport({ ratio: .98 });
      },
    });
    await demo.click(button('11 techs'), {
      id: 'density',
      narration: 'Add eighteen sample studies to test a busier tree.',
      ready: async () => expect(page.locator('.piece')).toHaveCount(87),
    });
    await demo.click(button('Fit whole tree'), {
      id: 'overview',
      narration: 'Fit shows the whole network. The medallions step aside so you can read the names and research states.',
      ready: async () => expect(page.locator('.world.far')).toHaveCount(3),
    });
  },
});
