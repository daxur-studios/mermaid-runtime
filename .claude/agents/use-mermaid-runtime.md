---
name: use-mermaid-runtime
description: Guide for adding or updating @daxur-studios/mermaid-runtime usage in an Angular project. Use when wiring TaskGraphComponent, GraphCanvasComponent, or the ref-loader seam, or when debugging the interactive graph viewer.
metadata:
  type: reference
---

# Using @daxur-studios/mermaid-runtime

## Import surface

Everything is re-exported from the package root:

```typescript
import {
  TaskGraphComponent,         // drop-in viewer (canvas + inspector)
  GraphCanvasComponent,       // canvas only — compose your own chrome
  GraphInspectorComponent,    // inspector sidebar — project into canvas [detail] slot
  GraphCameraComponent,       // generic pan/zoom wrapper
  MinimapComponent,           // <mr-minimap> — relocatable corner minimap
  GraphCameraControlsComponent, // <mr-graph-camera-controls> — relocatable zoom/pan/direction buttons
  GraphBreadcrumbComponent,   // <mr-graph-breadcrumb> — relocatable subgraph-depth trail
  GraphBreadcrumbEntry,       // { label, depth } — breadcrumb input shape
  TaskGraphReplayComponent,   // <mr-task-graph-replay> — timeline playback for recorded runs
  GraphCardComponent,         // <mr-graph-card> — run card with mini preview header
  GraphCardListComponent,     // <mr-graph-card-list> — responsive card list/grid container
  computeGraphProgress,       // pure helper: { total, done, running, failed, percent }
  resetGraphStatuses,         // pure helper: clones graph with reset node statuses
  MermaidRuntime,             // data model namespace
  TaskGraphRefLoader,         // interface for the ref-loader seam
  TaskGraphRefRequest,        // request shape passed to loadRef()
  TASK_GRAPH_REF_LOADER,      // DI token
  TaskGraphNodeDecoration,    // type alias for MermaidRuntime.NodeDecoration
  SubgraphNavEvent,           // payload emitted on subgraph enter/leave
  NodeContextMenuEvent,       // payload emitted on a node right-click
} from '@daxur-studios/mermaid-runtime';

// MermaidRuntime.NodeGroup — node-cluster shape — lives on the MermaidRuntime
// namespace, not a top-level export (see "Node groups" below).
```

## Drop-in viewer

```typescript
// In your component:
imports: [TaskGraphComponent]

// Template:
<mr-task-graph
  [nodes]="nodes()"
  [transitions]="transitions()"
  [selectedNodeId]="selectedNodeId()"
  [currentNodeId]="currentNodeId()"
  [runId]="runId()"
  [showInspector]="true"
  [decorations]="decorations()"
  [statusStyles]="statusStyles()"
  [rootLabel]="'My Graph'"
  [showBreadcrumb]="true"
  [showSubgraphPreview]="true"
  [showSubgraphStack]="true"
  [subgraphResolver]="subgraphResolver()"
  [path]="graphPath()"
  [followExecution]="true"
  [groups]="groups()"
  (nodeSelected)="onNodeSelected($event)"
  (subgraphEntered)="onSubgraphEntered($event)"
  (subgraphLeft)="onSubgraphLeft($event)"
  (graphPathChange)="onGraphPathChange($event)"
  (nodeContextMenu)="onNodeContextMenu($event)"
/>
```

## Theming (required, not optional)

The canvas paints all status colours, outlines, and progress traces via CSS custom properties — it ships no colours of its own. The host **must** define, somewhere global:

```scss
--app-color-pass: #4caf50;    --app-color-pass-bg: rgba(76, 175, 80, 0.15);
--app-color-fail: #f44336;    --app-color-fail-bg: rgba(244, 67, 54, 0.15);
--app-color-warn: #ffc107;    --app-color-warn-bg: rgba(255, 193, 7, 0.15);
--app-color-active: #2196f3; --app-color-active-bg: rgba(33, 150, 243, 0.15);
```

Most fill/background rules fall back to a built-in colour if you skip this, but a few stroke rules — the **progress trace** and the **minimap node dots** — have no fallback and render invisible without `--app-color-pass`/`--app-color-fail` defined. Also relies on Angular Material's M3 tokens (`--mat-sys-primary`, `--mat-sys-surface`, `--mat-sys-outline(-variant)`, `--mat-sys-on-surface(-variant)`, `--mat-sys-surface-container(-high)`) for outlines/badges/chrome — already present if the host app applies Angular Material's `mat.theme(...)`.

## Built-in overlays (automatic, no inputs)

Paint from data you already pass — nothing to wire up beyond the theming vars above:

- **Selected ring** (`[selectedNodeId]`) and **current ring** (`[currentNodeId]`) are two separate rings, same offset today — a node that's both shows overlapping, not nested, rings.
- **Progress trace** grows along the node border with `progressPercent`, with an `NN%` badge on the bottom-right border; green (`--app-color-pass`) normally, red (`--app-color-fail`) once `status: 'failed'`. `activeChildNodeProgresses` adds one fainter ring per running child. Rings show only on unfinished nodes above 0% unless `[progressRings]="'always'"`; `[childProgressRings]="false"` hides the child rings.
- **Subgraph corner badge & stacked cards**: drillable nodes get a solid accent border + a small "+" badge top-right, not a dashed outline, and by default (`[showSubgraphStack]="true"`; set `false` to opt out) draw a 3D receding stack of empty behind-cards beneath each drillable rectangular node — one per child step (up to 50), styled identically to normal nodes and updated back-to-front on live status changes without re-rendering Mermaid (tokens: `--mr-stack-card-fill`, `--mr-stack-card-stroke`).

## Relocating built-in chrome (minimap / camera controls / breadcrumb)

Three pieces of chrome render built-in by default: corner minimap, floating zoom/pan/direction controls, and the subgraph breadcrumb. Set the matching `*Placement` input to `'host'` and render the standalone component yourself if your layout needs them elsewhere (e.g. a shared app-shell overlay):

```html
<mr-graph-canvas #canvas [nodes]="nodes()" [minimapPlacement]="'host'" [cameraControlsPlacement]="'host'" [breadcrumbPlacement]="'host'">
  ...
</mr-graph-canvas>

<!-- Rendered wherever your layout wants them, outside the canvas: -->
<mr-minimap
  [contentRect]="canvas.minimapContentRect()"
  [viewportRect]="canvas.minimapViewportRect()"
  [nodes]="canvas.minimapNodes()"
  (jump)="canvas.centerOnPoint($event)"
/>
<mr-graph-camera-controls [canvas]="canvas" />
<mr-graph-breadcrumb [breadcrumbs]="canvas.breadcrumb()" (depthSelected)="canvas.goToDepth($event)" />
```

`showMinimap`/`showBreadcrumb` turn each off entirely instead of relocating it. `[direction]` (`model<'TD'|'LR'>`) sets flow direction; `[backgroundEffect]` (`'dots'` default, `'grid'|'grid-dots'|'none'|'custom'`) controls the viewport background (zoom-adaptive; style via `--mr-pattern-ink`/`-opacity`/`-size`/`-dot-radius`/`-line-width`); `[mermaidConfig]` overrides the whole Mermaid render config for hosts that need custom `themeVariables` beyond `[mermaidTheme]`.

## Replaying a recorded run

`TaskGraphReplayComponent` scrubs/plays a recorded `MermaidRuntime.ExecutionEvent[]` and reconstructs node status/progress at each point, without re-executing anything:

```html
<mr-task-graph-replay
  [events]="executionEvents()"
  [baseNodes]="nodes()"
  [transitions]="transitions()"
  (stateChange)="onReplayState($event)"
/>
```

`(stateChange)` emits `{ nodes, currentNodeId, currentEvent, isReplaying }` — feed `nodes`/`currentNodeId` straight into `<mr-task-graph>`'s `[nodes]`/`[currentNodeId]`.

## Node shape

```typescript
const node: MermaidRuntime.Node = {
  id: 'unique-id',
  title: 'Human label',
  status: 'undone',           // 'undone' | 'running' | 'complete' | 'failed' | 'skipped' | string
  detail: 'Optional subtitle',
  error: 'Error message if failed',
  type: 'supervisor',
  startedAt: '2025-01-01T00:00:00.000Z',
  endedAt: null,
  durationMs: null,
  progressPercent: 42,
  progressLabel: 'Processing…',
  dependencies: ['other-id'],           // OR use transitions
  transitions: [{ from: 'id', to: 'other-id', label: 'on success' }],
  inputRefs: [],
  outputRefs: [],
  contextRefs: [],
  logRefs: [],
  artifactRefs: [],
  subgraphId: null,                     // daemon-style: host resolves via subgraphResolver
  subgraphLabel: 'Child graph label',
  subgraph: { nodes: [...], transitions: [...] },  // inline child graph
};
```

## Status styles

```typescript
const statusStyles: MermaidRuntime.StatusStyleMap = {
  running:  { className: 'running', label: 'Running'  },
  complete: { className: 'done',    label: 'Complete' },
  failed:   { className: 'failed',  label: 'Failed'   },
  skipped:  { className: 'skipped', label: 'Skipped'  },
  // Add custom states:
  queued:   { className: 'queued',  label: 'Queued'   },
};
```

## Node decorations

```typescript
const decorations: Record<string, MermaidRuntime.NodeDecoration> = {
  'decision-id': { shape: 'diamond' },
  'step-id':     { displayTitle: 'Override label' },
  'llm-step-id': { badge: { position: 'topLeft', pulse: true } }, // generic per-node dot; meaning is host-defined
};
```

`badge` paints a small corner dot (`position: 'topLeft' | 'topRight'`, optional `color` CSS value, optional `pulse` to animate) — the library only draws it, the host decides what it means (a live LLM call, a stale cache, anything). The built-in subgraph badge already owns `'topRight'`, so prefer `'topLeft'` unless you want the two to overlap.

## Subgraph history wiring

```typescript
protected readonly graphPath = signal<string[]>([]);

onGraphPathChange(path: string[]): void {
  this.graphPath.set(path);
  window.history.pushState({ graphPath: path }, '');
}

// Restore on popstate:
const onPop = (e: PopStateEvent) => {
  this.graphPath.set(e.state?.graphPath ?? []);
};
window.addEventListener('popstate', onPop);
this.destroyRef.onDestroy(() => window.removeEventListener('popstate', onPop));
```

## Ref loader

```typescript
// 1. Implement the interface:
@Injectable({ providedIn: 'root' })
export class MyRefLoader implements TaskGraphRefLoader {
  loadRef(req: TaskGraphRefRequest): Observable<MermaidRuntime.RefContent> {
    return this.http.get<MermaidRuntime.RefContent>(
      `/api/runs/${req.runId}/nodes/${req.nodeId}/refs/${req.refId}`
    );
  }
}

// 2. Register in providers (app.config.ts or route providers):
{ provide: TASK_GRAPH_REF_LOADER, useExisting: MyRefLoader }
```

The inspector omits the preview section gracefully when no loader is provided.

## Canvas-only (custom chrome)

Chrome is projected via two attribute-selector slots on `mr-graph-canvas` —
`[overlay]` (viewport-anchored: toolbars, minimaps, a context menu) and
`[detail]` (side panel) — bound to the canvas's exposed signals through a
template ref (`#canvas`). There is no `ng-template appGraphOverlay`/`appGraphDetail`
directive; the slots are plain content-projection selectors.

```typescript
imports: [GraphCanvasComponent, GraphInspectorComponent]
```

```html
<mr-graph-canvas #canvas [nodes]="nodes()" [followExecution]="true">
  <mr-graph-inspector
    detail
    [node]="canvas.selectedNode()"
    [runId]="runId()"
    [hasSubgraph]="canvas.selectedNodeHasSubgraph()"
    (enterSubgraph)="canvas.enterSelectedSubgraph()"
  />
</mr-graph-canvas>
```

## Node context menu

A right-click on a node is intercepted (browser default suppressed) and emits
`(nodeContextMenu): NodeContextMenuEvent` — `{ nodeId, x, y }`, `x`/`y` already
relative to the canvas viewport. The canvas also exposes the resolved node as
`contextMenuTarget()`, the same idiom as `selectedNode`. The library ships **no**
menu component — project your own into `[overlay]`:

```html
<mr-graph-canvas #canvas [nodes]="nodes()" (nodeContextMenu)="onCtx($event)">
  @if (canvas.contextMenuTarget(); as node) {
    <my-context-menu
      overlay
      [node]="node"
      [style.left.px]="ctxPos().x"
      [style.top.px]="ctxPos().y"
      (closed)="canvas.closeContextMenu()"
    />
  }
</mr-graph-canvas>
```

```typescript
protected readonly ctxPos = signal({ x: 0, y: 0 });

protected onCtx(event: NodeContextMenuEvent): void {
  this.ctxPos.set({ x: event.x, y: event.y });
}
```

`contextMenuTarget()` auto-clears on a left-click elsewhere, a pan/zoom, or
subgraph navigation — your menu component should still handle its own
outside-click/Escape dismissal (call `canvas.closeContextMenu()`, or just stop
rendering it) since the canvas only tracks *what* was right-clicked, not
whether your menu is currently open.
`<mr-task-graph>` re-emits `(nodeContextMenu)` too, but only the canvas exposes
`contextMenuTarget()`/`closeContextMenu()` and the `[overlay]` slot needed to
place a menu — use `<mr-graph-canvas>` directly for this.

## Node groups

Cluster related nodes into a bordered, labelled box via Mermaid's native
`subgraph` layout clustering — not to be confused with `Node.subgraph`/
`subgraphId` drill-down above. A group stays visible in the same view (nodes
never leave it); drill-down swaps in a separate child graph entirely.

```typescript
protected readonly groups = signal<MermaidRuntime.NodeGroup[]>([
  { id: 'batch-1', label: 'Batch 1', nodeIds: ['a', 'b', 'c', 'd', 'e'], direction: 'LR' },
  { id: 'batch-2', label: 'Batch 2', nodeIds: ['f', 'g', 'h', 'i', 'j'], direction: 'LR' },
]);
```

Bind `[groups]="groups()"` on `<mr-task-graph>` or `<mr-graph-canvas>`. A node
belongs to at most one group (first group listed wins if `nodeIds` overlap).
`direction` sets the group's *internal* layout direction independent of the
outer flowchart direction — this is what actually compacts a long chain (e.g.
an overall `TD` flow with each group flowing `LR` internally turns one long
column into a stack of short rows), not just a colour/border overlay. Omit
`direction` and the viewer picks one (see below). For a nested subgraph level,
set `groups` directly on that level's `MermaidRuntime.Graph` object instead of
the component input.

**Chains of connected groups** (a long process split into phases): with
`groupArrangement` left at `'auto'`, the steps inside each group run *across*
the flow, so a `TD` chain becomes a stack of short rows and an `LR` chain a row
of short columns. `[groupFlow]` (on both components) picks which way each group
runs relative to the one before it: `'alternate'` (default, a snake: the last
steps of one group sit next to the first steps of the next, so the hand-off
arrow is short and straight) or `'same'` (every row reads the same way; the
arrow sweeps back to the start of the next group). Mermaid draws an arrow between
two such groups from group border to group border, so the canvas redraws those
arrows from the step they leave to the step they enter (parallel steps use a lane
in the group's margin; fan-out and fan-in share it; labels move with the arrow;
redrawn paths carry `data-mr-routed="true"`). Arrows between groups that sit side
by side are left as Mermaid drew them, and an arrow that skips a phase does not
avoid the groups in between. `groupArrangement="mermaid"` turns the compaction
and the redraw off.

Group titles are drawn above the arrows on a pill. Style it with
`--mr-group-label-fill`, `--mr-group-label-fill-opacity`,
`--mr-group-label-stroke` and `--mr-group-label-radius`. In the SVG the title
sits in `g.mr-group-labels` with `data-mr-group-label-for="<cluster id>"`, not
inside `g.cluster`.

**Packing independent groups** — `[groupArrangement]` (on both components)
controls where groups with no edges to the rest of the graph sit relative to
each other (e.g. parallel trips or subflows):

- `'auto'` (default): steps flow in the outer direction, groups line up across
  it and wrap into the grid that fits the viewport at the largest zoom.
  Re-packs only when the viewport aspect changes by more than 30%.
- `{ groupsPerLine: 3 }`: fixed wrap, for a specific look.
- `'mermaid'`: Mermaid's own placement (one long strip of groups).

Groups with an explicit `direction` are left alone. Connected groups are not
wrapped, only compacted as described above.

## Common mistakes

- **Selectors are `mr-*`**, not `app-*` (e.g. `mr-task-graph`, `mr-graph-canvas`, `mr-graph-inspector`).
- **Slots are attribute selectors, not directives** — project with `<div overlay>`/`<div detail>` (or an attribute on your own component), not `<ng-template appGraphOverlay>`.
- **Do not import from sub-paths** like `@daxur-studios/mermaid-runtime/graph-canvas` — everything is at the package root.
- **`transitions` vs `dependencies`**: prefer `transitions` (explicit directed edges). `dependencies` is a fallback (reversed direction: `dependencies: ['a', 'b']` on node C draws A→C and B→C).
- **`subgraph` vs `subgraphResolver`**: use inline `subgraph` for self-contained nested data; use `subgraphResolver` when the host resolves graphs lazily (e.g. by `subgraphId`).
- **`groups` vs `Node.subgraph`**: a group (`NodeGroup`) is a visual cluster that stays in the same view; `Node.subgraph`/`subgraphId` is drill-down that swaps in a different view. They're unrelated despite Mermaid using the keyword `subgraph` for clustering under the hood.
- **`runId`**: pass it to `<mr-task-graph>` (or the inspector) so the ref loader can build its HTTP route. Without it, ref previews fail with "No task run id".
- **Status updates do not re-render Mermaid** — the canvas applies status colours as DOM classes on the existing SVG. Only structural changes (new nodes, new edges) trigger a Mermaid re-render.
