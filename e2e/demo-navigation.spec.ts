import { expect, test } from '@playwright/test';
import { waitForStableGraph } from './fixtures/layout-probe';

test('groups demos into five areas and keeps legacy URLs on their matching tabs', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', error => pageErrors.push(error.message));

  await page.goto('/');
  await expect(page).toHaveURL(/\/workflows\/trip$/);
  const primaryNavigation = page.getByRole('navigation', { name: 'Demo scenarios' });
  await expect(primaryNavigation.getByRole('link')).toHaveCount(5);
  await expect(primaryNavigation.getByRole('link', { name: 'Workflow lab' })).toBeVisible();
  await expect(primaryNavigation.getByRole('link', { name: 'Graph interactions' })).toBeVisible();
  await expect(primaryNavigation.getByRole('link', { name: 'System maps' })).toBeVisible();
  await expect(primaryNavigation.getByRole('link', { name: 'Custom nodes' })).toBeVisible();
  await expect(primaryNavigation.getByRole('link', { name: 'Cards & lists' })).toBeVisible();

  const legacyRoutes = [
    { path: '/work-e2e', destination: '/workflows/trip', area: 'Workflow lab demos', tab: 'Trip E2E', heading: 'Trip creation E2E' },
    { path: '/large-flow', destination: '/workflows/scale', area: 'Workflow lab demos', tab: 'Scale lab', heading: 'Large-flow lab' },
    { path: '/fullscreen', destination: '/graph-interactions/fullscreen', area: 'Graph interactions demos', tab: 'Fullscreen' },
    { path: '/constrained', destination: '/graph-interactions/constrained', area: 'Graph interactions demos', tab: 'Constrained', heading: 'Constrained container' },
    { path: '/subgraphs', destination: '/graph-interactions/subgraphs', area: 'Graph interactions demos', tab: 'Subgraphs & groups', heading: 'Subgraphs & groups' },
    { path: '/replay', destination: '/graph-interactions/replay', area: 'Graph interactions demos', tab: 'Replay', heading: 'Execution replay' },
    { path: '/system-overview', destination: '/system-maps/overview', area: 'System maps demos', tab: 'System overview', heading: 'System overview' },
    { path: '/estate', destination: '/system-maps/estate', area: 'System maps demos', tab: 'Estate map', heading: 'Estate map' },
  ];

  for (const route of legacyRoutes) {
    await page.goto(route.path);
    await expect(page).toHaveURL(new RegExp(`${route.destination.replaceAll('/', '\\/')}$`));
    await waitForStableGraph(page);
    const areaTabs = page.getByRole('navigation', { name: route.area });
    await expect(areaTabs.getByRole('link', { name: route.tab, exact: true })).toHaveClass(/\bactive\b/);
    if (route.heading) await expect(page.getByRole('heading', { name: route.heading, exact: true })).toBeVisible();
  }

  expect(pageErrors).toEqual([]);
});
