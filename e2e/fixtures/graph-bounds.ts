import { expect, type Page } from '@playwright/test';

/** Check the real node bounds, including clipping by the outer canvas on phones. */
export async function expectWholeGraph(page: Page): Promise<void> {
  await expect.poll(() => page.locator('mr-graph-canvas').evaluate(canvas => {
    const host = canvas.getBoundingClientRect();
    const viewport = canvas.querySelector('.graph-camera__viewport')!.getBoundingClientRect();
    const nodes = [...canvas.querySelectorAll('.graph-camera__scene .graph-canvas__mermaid g.node')];
    const left = Math.max(host.left, viewport.left);
    const top = Math.max(host.top, viewport.top);
    const right = Math.min(host.right, viewport.right);
    const bottom = Math.min(host.bottom, viewport.bottom);
    if (!nodes.length || !viewport.width || !viewport.height) return ['empty graph'];
    return nodes.filter(node => {
      const r = node.getBoundingClientRect();
      return !r.width || !r.height || r.left < left - 1 || r.right > right + 1 ||
        r.top < top - 1 || r.bottom > bottom + 1;
    }).map(node => node.textContent?.trim());
  }), { message: 'Nodes outside the visible camera' }).toEqual([]);
}
