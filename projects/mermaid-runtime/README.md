# @daxur-studios/mermaid-runtime

An Angular library for an interactive, pan/zoom task-graph viewer built on Mermaid. It ships a
status-coloured flowchart with a follow-execution camera, subgraph drill-down, an optional
inspector sidebar, and a pluggable ref-loader seam.

## Install

```bash
npm install @daxur-studios/mermaid-runtime
```

Peer dependencies: `@angular/common`, `@angular/core` (`^20.3.0`), `@angular/cdk` (`^20.0.0`),
`@angular/material` (`^20.0.0`), `mermaid` (`^11.16.0`) and `rxjs` (`~7.8.0`). Both viewers
use Mermaid directly. Neither requires `ngx-markdown`.

## Upgrading to 0.3.0

Use [`MediaPreviewComponent`](https://github.com/daxur-studios/mermaid-runtime#media-previews)
for screenshots, animated GIFs and recorded video in activity cards or sidebars.
Existing templates and peer requirements are unchanged from 0.2.0.

### Also upgrading from 0.1.0

New layouts fit automatically. Use `[viewKey]="run.id"` to remember manual zoom per
subgraph and `[followParallel]="true"` alongside execution follow for concurrent steps.
Long titles wrap, progress follows the border and replay uses recorded attempt times.
See the [upgrade checklist](https://github.com/daxur-studios/mermaid-runtime#upgrade-from-010-to-020).

For coding agents, the installed guide is at
`node_modules/@daxur-studios/mermaid-runtime/skills/mermaid-runtime/SKILL.md`.

## Quick start

```typescript
import { Component, signal } from '@angular/core';
import { TaskGraphComponent, MermaidRuntime } from '@daxur-studios/mermaid-runtime';

@Component({
  imports: [TaskGraphComponent],
  template: `
    <mr-task-graph [nodes]="nodes()" [transitions]="transitions()" [followExecution]="true" />
  `,
})
export class MyPage {
  readonly nodes = signal<MermaidRuntime.Node[]>([
    { id: 'a', title: 'Fetch data', status: 'complete' },
    { id: 'b', title: 'Process', status: 'running' },
    { id: 'c', title: 'Save result', status: 'undone' },
  ]);
  readonly transitions = signal<MermaidRuntime.Transition[]>([{ from: 'a', to: 'b' }, { from: 'b', to: 'c' }]);
}
```

## Theming

The canvas paints status colours through CSS custom properties — set at least `--app-color-pass`,
`--app-color-fail` and `--app-color-warn` (plus their `-bg` variants) for outlines and minimap dots.
Progress defaults to spring green. Override `--mr-progress-color` on the viewer to change it.
Apply Angular Material's M3 theme with `mat.theme(...)` and load the Material Icons font
for the camera buttons.

## Other components

For custom HTML nodes and SVG connectors, the [custom flowchart example](https://github.com/daxur-studios/mermaid-runtime#custom-flowchart-scenes)
shows how `FlowchartDirective` shares one layout between `FlowchartSceneComponent` views.

`GraphCanvasComponent` (canvas only, with `[overlay]` / `[detail]` slots), `GraphCameraComponent`
(generic pan/zoom), `TaskGraphReplayComponent` (timeline playback), `GraphCardComponent` and
`GraphCardListComponent` (run lists and boards).

`ActivityPreviewsComponent` shows host-provided content beside active nodes or in
a sidebar. Use the [floating and inline example](https://github.com/daxur-studios/mermaid-runtime#activity-previews)
to keep unplaced steps visible when the graph is crowded.
Import [`MediaPreviewComponent`](https://github.com/daxur-studios/mermaid-runtime#media-previews)
for screenshots, animated GIFs or recorded video. Bind a `MermaidRuntime.PreviewMedia`
object to `<mr-media-preview [media]="media" />` in the card's content template.

## Documentation

The full guide — groups, stacked subgraph cards, drill-down, the inspector ref loader and every
token — is in the repository README:
[github.com/daxur-studios/mermaid-runtime](https://github.com/daxur-studios/mermaid-runtime#readme).
