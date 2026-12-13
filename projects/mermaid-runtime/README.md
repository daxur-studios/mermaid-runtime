# @daxur-studios/mermaid-runtime

An Angular library for an interactive, pan/zoom task-graph viewer built on Mermaid. It ships a
status-coloured flowchart with a follow-execution camera, subgraph drill-down, an optional
inspector sidebar, and a pluggable ref-loader seam.

## Install

```bash
npm install @daxur-studios/mermaid-runtime
```

Peer dependencies: `@angular/common`, `@angular/core` (`^20.3.0`), `@angular/cdk` (`^20.0.0`),
`@angular/material` (`^20.0.0`), `mermaid` (`^11.16.0`) and `rxjs` (`~7.8.0`). `ngx-markdown` is
optional and only needed when you use `GraphCanvasComponent` directly.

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
`--app-color-fail` and `--app-color-warn` (plus their `-bg` variants) or the progress trace and some
outlines render invisible. Angular Material M3 tokens (`--mat-sys-*`) provide the chrome; a project
that already applies `mat.theme(...)` has them.

## Other components

`GraphCanvasComponent` (canvas only, with `[overlay]` / `[detail]` slots), `GraphCameraComponent`
(generic pan/zoom), `TaskGraphReplayComponent` (timeline playback), `GraphCardComponent` and
`GraphCardListComponent` (run lists and boards).

`ActivityPreviewsComponent` shows host-provided content beside active nodes or in
a sidebar. Use the [floating and inline example](https://github.com/daxur-studios/mermaid-runtime#activity-previews)
to keep unplaced steps visible when the graph is crowded.

## Documentation

The full guide — groups, stacked subgraph cards, drill-down, the inspector ref loader and every
token — is in the repository README:
[github.com/daxur-studios/mermaid-runtime](https://github.com/daxur-studios/mermaid-runtime#readme).
