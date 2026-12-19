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
    await expect(button('Eras')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.epochs [data-id="gather"]')).toBeInViewport({ ratio: .98 });
    await demo.capture({
      id: 'eras',
      narration: 'Eras opens first. Stone, bronze, paper and steel mark the passage of time.',
    });
    await demo.click(button('Atlas'), {
      id: 'atlas',
      narration: 'Atlas keeps the routes easy to follow. Irrigation stays selected.',
      ready: async () => expect(page.locator('.atlas [data-id="irrigation"]')).toHaveAttribute('aria-pressed', 'true'),
    });
    await demo.click(button('Manuscript'), {
      id: 'seals',
      narration: 'In Manuscript, bronze stars give way to a printer’s rosette and an industrial gear. Each seal leaves room for the name.',
      ready: async () => expect(page.locator('.manuscript [data-id="power"] .ray')).toHaveCount(12),
    });
    await demo.click(page.locator('.choice button').last(), {
      id: 'winter',
      narration: 'Choose winter stores over trade. The hourglass moves, but both bronze stars stay the same.',
      ready: async () => {
        await expect(selected).toHaveText('Preservation');
        await expect(page.locator('.manuscript [data-id="preservation"]')).toHaveAttribute('data-state', 'running');
      },
    });
    await demo.click(button('Intelligence'), {
      id: 'future',
      narration: 'Later, circuit pins give way to violet starbursts. The little locks still mark technologies you need to unlock.',
      ready: async () => {
        await expect(selected).toHaveText('Artificial intelligence');
        await expect(page.locator('.manuscript [data-id="orbit"]')).toBeInViewport({ ratio: .98 });
      },
    });
    await demo.click(button('Compare'), {
      id: 'compare',
      narration: 'Compare lines up all three views. Reopen the tree and it remembers the last theme you picked.',
      ready: async () => {
        await expect(page.locator('.piece')).toHaveCount(33);
        await expect(page.locator('.manuscript [data-id="orbit"]')).toBeInViewport({ ratio: .98 });
      },
    });
  },
});
