import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: 'tech-tree', loadComponent: () => import('./pages/tech-tree.page').then(m => m.TechTreePage) },
  {
    path: 'workflows',
    loadComponent: () => import('./pages/demo-area.page').then(m => m.DemoAreaPage),
    data: { areaTitle: 'Workflow lab', tabs: [
      { path: '/workflows/trip', label: 'Trip E2E' },
      { path: '/workflows/media', label: 'Media previews' },
      { path: '/workflows/scale', label: 'Scale lab' },
    ] },
    children: [
      { path: 'trip', loadComponent: () => import('./pages/work-e2e.page').then(m => m.WorkE2ePage) },
      { path: 'media', loadComponent: () => import('./pages/media.page').then(m => m.MediaPage) },
      { path: 'scale', data: { stress: true }, loadComponent: () => import('./pages/work-e2e.page').then(m => m.WorkE2ePage) },
      { path: '', pathMatch: 'full', redirectTo: 'trip' },
    ],
  },
  {
    path: 'graph-interactions',
    loadComponent: () => import('./pages/demo-area.page').then(m => m.DemoAreaPage),
    data: { areaTitle: 'Graph interactions', tabs: [
      { path: '/graph-interactions/fullscreen', label: 'Fullscreen' },
      { path: '/graph-interactions/constrained', label: 'Constrained' },
      { path: '/graph-interactions/subgraphs', label: 'Subgraphs & groups' },
      { path: '/graph-interactions/replay', label: 'Replay' },
    ] },
    children: [
      { path: 'fullscreen', loadComponent: () => import('./pages/fullscreen.page').then(m => m.FullscreenPage) },
      { path: 'constrained', loadComponent: () => import('./pages/constrained.page').then(m => m.ConstrainedPage) },
      { path: 'subgraphs', loadComponent: () => import('./pages/subgraphs.page').then(m => m.SubgraphsPage) },
      { path: 'replay', loadComponent: () => import('./pages/replay.page').then(m => m.ReplayPage) },
      { path: '', pathMatch: 'full', redirectTo: 'fullscreen' },
    ],
  },
  {
    path: 'system-maps',
    loadComponent: () => import('./pages/demo-area.page').then(m => m.DemoAreaPage),
    data: { areaTitle: 'System maps', tabs: [
      { path: '/system-maps/overview', label: 'System overview' },
      { path: '/system-maps/estate', label: 'Estate map' },
    ] },
    children: [
      { path: 'overview', loadComponent: () => import('./pages/system-overview.page').then(m => m.SystemOverviewPage) },
      { path: 'estate', loadComponent: () => import('./pages/estate.page').then(m => m.EstatePage) },
      { path: '', pathMatch: 'full', redirectTo: 'overview' },
    ],
  },
  {
    path: 'custom-nodes',
    loadComponent: () => import('./pages/demo-area.page').then(m => m.DemoAreaPage),
    data: { areaTitle: 'Custom nodes', tabs: [
      { path: '/custom-nodes/garden', label: 'Garden' },
      { path: '/tech-tree', label: 'Technology tree' },
    ] },
    children: [
      { path: 'garden', loadComponent: () => import('./pages/garden/garden.page').then(m => m.GardenPage) },
      { path: '', pathMatch: 'full', redirectTo: 'garden' },
    ],
  },
  { path: 'testing/layout-regression', loadComponent: () => import('./testing/layout-regression.page').then(m => m.LayoutRegressionPage) },
  { path: 'cards', loadComponent: () => import('./pages/cards/cards.page').then(m => m.CardsPage) },
  { path: 'work-e2e', pathMatch: 'full', redirectTo: '/workflows/trip' },
  { path: 'large-flow', pathMatch: 'full', redirectTo: '/workflows/scale' },
  { path: 'fullscreen', pathMatch: 'full', redirectTo: '/graph-interactions/fullscreen' },
  { path: 'constrained', pathMatch: 'full', redirectTo: '/graph-interactions/constrained' },
  { path: 'subgraphs', pathMatch: 'full', redirectTo: '/graph-interactions/subgraphs' },
  { path: 'replay', pathMatch: 'full', redirectTo: '/graph-interactions/replay' },
  { path: 'system-overview', pathMatch: 'full', redirectTo: '/system-maps/overview' },
  { path: 'estate', pathMatch: 'full', redirectTo: '/system-maps/estate' },
  { path: '', pathMatch: 'full', redirectTo: '/workflows/trip' },
  { path: '**', redirectTo: '/workflows/trip' },
];
