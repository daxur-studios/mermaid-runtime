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
  ActivityPreviewsComponent,  // floating evidence or an inline list
  MediaPreviewComponent,      // screenshot, animated GIF or recorded video (0.3.0+)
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

## Runner integration

- Bind replay state to `[replayActive]` (default false) and the current event to `[replayEvent]`. This suppresses live pulses, result notifications and `runSettled` during playback. Restore live nodes when leaving replay. To mute live animation alone use `[activityPulses]="false"` on either viewer.
- By default each new structural SVG fits after the swap. Status updates retain manual framing. Avoid scheduling another Fit on every render.
- Optional on both viewers: bind `[viewKey]="run.id"` to remember manual pan and zoom separately for up to 32 paths in this viewer instance. Use a stable string across levels and ticks. Changing it clears all remembered views. Null disables memory. Active follow takes priority over restore.
- With `[followExecution]="true"`, add `[followParallel]="true"` (default false) to frame concurrent running steps on the displayed level. When they would shrink below near zoom, the camera keeps the current or a running step in focus and counts the others if the banner is free. Pan or zoom pauses follow. Choose **Re-center on running** to resume.
- A failed step brings up buttons that open the innermost failed step at any depth. `[showFailures]="false"` turns them off. For long runs add `[showSearch]="true"` (default false) to find a step by name, type, status, error or group. For your own links call `canvas.revealStep(id, path)`, where `path` lists the drillable steps to open.
- For bookmarks, capture `canvas.readView()` before leaving (null means fit or follow). Restore the matching graph and path first. Call `canvas.restoreView(view)` once on the matching `renderSettled` event. The wrapper exposes `canvas()`. See the README for validation and lifetime.
- Import `MermaidRuntimeConfig` from the package root for custom configuration. Both viewers use Mermaid directly and need no Markdown module.

## Theming (required, not optional)

Set the host status palette globally for node outlines, minimap dots and inspector rows.

```scss
--app-color-pass: #4caf50;    --app-color-pass-bg: rgba(76, 175, 80, 0.15);
--app-color-fail: #f44336;    --app-color-fail-bg: rgba(244, 67, 54, 0.15);
--app-color-warn: #ffc107;    --app-color-warn-bg: rgba(255, 193, 7, 0.15);
--app-color-active: #2196f3; --app-color-active-bg: rgba(33, 150, 243, 0.15);
```

The viewer also uses Angular Material's M3 tokens (`--mat-sys-primary`, `--mat-sys-surface`, `--mat-sys-outline(-variant)`, `--mat-sys-on-surface(-variant)`, `--mat-sys-surface-container(-high)`) for outlines/badges/chrome — already present if the host app applies Angular Material's `mat.theme(...)`.

## Built-in overlays (automatic, no inputs)

Paint from data you already pass — nothing to wire up beyond the theming vars above:

- **Selected ring** (`[selectedNodeId]`) and **current ring** (`[currentNodeId]`) are two separate rings, same offset today — a node that's both shows overlapping, not nested, rings.
- **Progress trace** keeps visible `progressPercent` on the border (minimum 2 CSS px on screen). `--mr-progress-color` defaults to spring green. Failed traces use `--app-color-fail` (fallback `#f44336`). Supply running children in stable step order via `activeChildNodeProgresses: [75, 25]` for fainter rings from inner to outer. Only when overall progress is hidden does a lone visible child use the border. By default only unfinished nodes above 0% show progress. Use `[progressRings]="'always'"` for all reported values and `[childProgressRings]="false"` to hide child rings.
- **Subgraph corner badge & stacked cards**. Drillable nodes get a solid border and a "+" badge. Rectangular nodes show up to 50 layers, updated back-to-front without re-rendering Mermaid. Set `[showSubgraphStack]="false"` to hide them. Idle layers use `--mr-stack-card-fill` and `--mr-stack-card-stroke`.
- **Automatic group status.** A drillable node sent as `failed` or `undone` is corrected from its inline `subgraph` steps, so don't roll statuses up yourself. Set the node's own `error` when the group itself failed. `[subgraphStatus]="'resolved'"` also trusts `[subgraphResolver]` graphs (same run only); `'host'` turns correction off.
- **Completed layers** behind a running node with visible progress now dim to 32%. Set `--mr-stack-progress-opacity: 1` on the viewer for the previous full intensity. The finished stack returns to full colour.
- **Running layers** stay highlighted through the last step. Set `--mr-stack-secondary-opacity: 0.32` (default 1) on the viewer to dim the running parent shape only while a child layer is running. The front then returns to full intensity.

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
<mr-graph-find [canvas]="canvas" /> <!-- with [findPlacement]="'host'" -->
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

`(stateChange)` emits `{ nodes, currentNodeId, currentEvent, isReplaying }`. Bind these to
`[nodes]`, `[currentNodeId]`, `[replayEvent]` and `[replayActive]` respectively.
Use consecutive event sequence numbers starting at 1. Freeze events, nodes and transitions
together during playback. Replacing the events array resets the playhead. Hide live previews
until exit. Recreate the player and clear host replay state on a run change. Each retry uses
its own recorded times. Look in `currentEvent.detail` for failure context.

## Node shape

**Node titles.** Aim for about 30–35 English characters including spaces for one or two lines at the default 200 px wrap width. Start with an action and the distinguishing object, e.g. “Verify order status in the cache”. Check the rendered label with its actual font, language and icon. Keep longer names intact and let them wrap. Put extra context in `detail`. Never truncate a title to meet the guideline.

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

## Custom flowchart scenes

In source after 0.3.0, `FlowchartDirective` and `FlowchartSceneComponent` support flat graphs.
A container with `[mrFlowchart]="nodes" [transitions]="links" [cell]="cell" #chart="mrFlowchart"`
shares one layout across `<mr-flowchart-scene [graph]="chart" [nodeTemplate]="card" [connectorTemplate]="wire" />`
instances. Each node template receives its record. The optional SVG template receives
`edge.smooth`, `edge.elbow` and marker coordinates. The cell includes width, height and space
around the artwork. See the README's custom flowchart example and the `/tech-tree` demo.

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

## Live evidence

Import `ActivityPreviewsComponent` from `@daxur-studios/mermaid-runtime` in the standalone host.
Use a `readonly MermaidRuntime.ActivityPreview<T>[]` signal for active attempts in graph order.
For example, supply `{ id: 'run/1', nodeId: 'check', label: 'Rows', size: 'list', data: { message: 'Waiting' } }`.

```html
<ng-template #evidence let-data>{{ data.message }}</ng-template>
<mr-graph-canvas #canvas [nodes]="nodes()" [showDetail]="true">
  <mr-activity-previews #live overlay overflow="subset" [canvas]="canvas" [items]="items()" [content]="evidence"
    [(dismissedIds)]="dismissed" />
  <aside detail>
    <mr-activity-previews [items]="live.unplaced()" [content]="evidence" [(dismissedIds)]="dismissed" />
  </aside>
</mr-graph-canvas>
```

`overlay` projects into the viewport. `[canvas]` enables floating cards. Omit both and pass
all items for a sidebar alone. Missing, offscreen and crowded anchors go to `unplaced()`.
With more than five fully visible, undismissed attempts, the default `overflow="sidebar"`
puts them all there. Set `overflow="subset"` on the overlay to try the first four in
input order plus one more. Map a selected node to its attempt and call
`live.select(attemptId)`. The fifth candidate is the most recently selected eligible
attempt outside the first four, falling back to the next in input order. Displaced
attempts and those without room stay in `unplaced()`. Inline lists have no cap.
Share `readonly dismissed = signal<readonly string[]>([])` across both instances, or omit
both `[(dismissedIds)]` bindings to hide the controls. Moving a card or selected tab to
the sidebar keeps it live in `unplaced()` until explicitly restored or finished. Restore
allows it to float when space permits. The host prunes finished ids and uses fresh ids on retry.

Give each attempt a unique stable id. `nodeId` defaults to that id. Size options are
`image`, `list`, `table` and `compact` (default). The template receives `data` implicitly
and exposes `let-item="item"` and `let-inline="inline"`. The host owns the subscription,
replaces sanitised data on each update and removes finished attempts. Templates can remount.

#### Media previews

Import `MediaPreviewComponent` alongside `ActivityPreviewsComponent` from the package root.
Use this template as `[content]="evidence"` on both the overlay and sidebar above.

```typescript
readonly items = signal<readonly MermaidRuntime.ActivityPreview<MermaidRuntime.PreviewMedia>[]>([
  { id: 'run/1', nodeId: 'check', label: 'Video', size: 'image',
    data: { kind: 'video', src: '/checks/route.webm', alt: 'Checking the route', autoplay: true } },
]);
```

```html
<ng-template #evidence let-media>
  <mr-media-preview [media]="media" />
</ng-template>
```

- For screenshots, replace `data` with a new `{ kind: 'screenshot', src, alt }` per frame.
  Keep the attempt id stable. For a GIF use `{ kind: 'gif', src, alt }` for the full animation.
- Use a separate, stable video object per attempt to preserve playback position and pause
  across tabs, enlargement and sidebar moves. New attempts get fresh objects.
  Native controls start muted. Optional `autoplay` and `loop` default to false.
  An optional `poster` URL supplies a still. Reduced motion leaves GIFs and video waiting for Play.
- Supply trusted URL strings and meaningful alt text. The host captures and redacts evidence.
  Revoke object URLs you created only when the source is retired, including after retries.
  Loading and retry UI are built in. Browser codec and autoplay policies apply.

If the installed package lacks this export (including 0.2.0), keep a custom image or video template.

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
