---
name: mermaid-runtime
description: Add, theme, and debug the interactive Mermaid task-graph viewer from @daxur-studios/mermaid-runtime in an Angular app. Use when rendering a task, run, or workflow graph, wiring TaskGraphComponent or GraphCanvasComponent, colouring node statuses and progress, grouping nodes, drilling into subgraphs, replaying a recorded run, showing run cards, or providing the inspector ref loader.
---

# @daxur-studios/mermaid-runtime

An Angular 20 library that renders a live, pan/zoomable **task graph** (a Mermaid flowchart)
with status colours, progress traces, node grouping, subgraph drill-down, timeline replay,
run cards and a pluggable ref-loader seam. It depends on nothing daemon-specific — the host
adapts its own data to the `MermaidRuntime.*` model.

## 1. When to apply

- Rendering a task / run / workflow graph in an Angular app.
- Wiring `TaskGraphComponent` (drop-in) or `GraphCanvasComponent` (canvas-only, custom chrome).
- Colouring node statuses, drawing progress, or decorating/grouping nodes.
- Drilling into a node's subgraph, or replaying a recorded execution history.
- Showing a list/grid of runs (`GraphCardComponent`), or wiring the inspector ref loader.

## 2. Install and peers

```bash
npm install @daxur-studios/mermaid-runtime@0.3.0
```

Required peers (unchanged from 0.1.0)

```json
{
  "@angular/common": "^20.3.0",
  "@angular/core": "^20.3.0",
  "@angular/cdk": "^20.0.0",
  "@angular/material": "^20.0.0",
  "mermaid": "^11.16.0",
  "rxjs": "~7.8.0"
}
```

Both viewers render with Mermaid directly. Neither requires `ngx-markdown`.
Import `MermaidRuntimeConfig` from the package root. The host app must apply Angular
Material's theme (`@include mat.theme(...)`) so the M3 design tokens the chrome uses exist.
Load the Material Icons font for the camera buttons. If they show words such as
`add` or `remove`, check the font request and the host's offline font setup.

## 3. Public entry points

Everything is re-exported from the **package root**:

```ts
import {
  TaskGraphComponent,           // <mr-task-graph>       — drop-in viewer (canvas + inspector)
  GraphCanvasComponent,         // <mr-graph-canvas>     — canvas only; compose your own chrome
  ActivityPreviewsComponent,    // <mr-activity-previews> — floating or inline live evidence
  GraphInspectorComponent,      // <mr-graph-inspector>  — sidebar; project into canvas [detail]
  GraphCameraComponent,         // <mr-graph-camera>     — generic pan/zoom wrapper (any content)
  MinimapComponent,             // <mr-minimap>          — relocatable corner minimap
  GraphCameraControlsComponent, // <mr-graph-camera-controls> — zoom/pan/direction buttons
  GraphBreadcrumbComponent,     // <mr-graph-breadcrumb> — subgraph-depth trail
  TaskGraphReplayComponent,     // <mr-task-graph-replay> — timeline playback
  GraphCardComponent,           // <mr-graph-card>       — run card with mini preview
  GraphCardListComponent,       // <mr-graph-card-list>  — responsive grid/list container
  computeGraphProgress,         // helper → { total, done, running, failed, percent }
  resetGraphStatuses,           // helper → clone a graph with node statuses reset
  MermaidRuntime,               // the data-model namespace
  TaskGraphRefLoader,           // interface for the ref-loader seam
  TaskGraphRefRequest,          // request shape passed to loadRef()
  TASK_GRAPH_REF_LOADER,        // DI token
} from '@daxur-studios/mermaid-runtime';
```

**Do not import from sub-paths** (e.g. `.../graph-canvas`). All selectors use the `mr-`
prefix, not `app-`.

## 4. API reference

### 4.1 Data model — the `MermaidRuntime` namespace

```ts
MermaidRuntime.Node       // { id, title, status, subtitle?, detail?, error?, type?, timing?,
                          //   dependencies?, transitions?, progressPercent?, progressLabel?,
                          //   activeChildNodeProgresses?, inputRefs?, outputRefs?, contextRefs?,
                          //   logRefs?, artifactRefs?, subgraphId?, subgraphLabel?, subgraph? }
MermaidRuntime.Transition // { from, to, label?, condition? }
MermaidRuntime.Graph      // { nodes, transitions?, groups? } — the recursive graph/subgraph type
MermaidRuntime.NodeGroup  // { id, label, nodeIds, direction? } — a visual cluster
MermaidRuntime.ExecutionEvent // { seq, at, kind: 'node-started'|'node-ended'|'edge-traversed', nodeId?, … }
MermaidRuntime.NodeStatus = 'undone' | 'running' | 'complete' | 'failed' | 'skipped' | (string & {})
MermaidRuntime.StatusStyleMap // Partial<Record<NodeStatus, { className, label? }>>
MermaidRuntime.NodeDecoration // { displayTitle?, shape?, icon?, chip?, tone?, badge? }
MermaidRuntime.NodeKindStyle  // { shape?, icon?, chip?, tone? } — style a whole kind by node.type
```

**Node titles.** Aim for about 30–35 English characters including spaces for one or two lines at the default 200 px wrap width. Start with an action and the distinguishing object, e.g. “Verify order status in the cache”. Check the rendered label with its actual font, language and icon. Keep longer names intact and let them wrap. Put extra context in `detail`. Never truncate a title to meet the guideline.

An inline `subgraph` carries its own `nodes`/`transitions` for arbitrary nesting; a
`subgraphId` is resolved lazily by the host via `[subgraphResolver]`. This is unrelated to
`NodeGroup` (see Troubleshooting).

### 4.2 `TaskGraphComponent` (`<mr-task-graph>`) — drop-in viewer

The all-in-one: canvas + optional inspector. Key inputs (all optional except `nodes`):

- `[nodes]` (required), `[transitions]`, `[groups]`, `[groupArrangement]` (`'auto'` default),
  `[groupFlow]` (`'alternate'` default).
- `[selectedNodeId]`, `[currentNodeId]`, `[runId]`, `[showInspector]`.
- `[decorations]`, `[nodeKinds]`, `[statusStyles]`, `[mermaidTheme]` (`'dark'` default).
- `[direction]` (two-way `model<'TD' | 'LR'>`), `[backgroundEffect]` (`'dots'` default).
- `[progressRings]` (`'active'` default), `[childProgressRings]`, `[showTimes]`.
- `[rootLabel]`, `[showBreadcrumb]`, `[showSubgraphPreview]`, `[showMinimap]`.
- `[subgraphResolver]`, `[path]`, `[followExecution]`, `[banner]`, `[mermaidConfig]`.
- With `[followExecution]="true"`, add `[followParallel]="true"` (default false) to frame concurrent running steps on the displayed level. When they would shrink below near zoom, the camera keeps the current or a running step in focus and counts the others if the banner is free. Pan or zoom pauses follow. Choose **Re-center on running** to resume.
- `[subgraphStatus]` (`'auto'` by default) corrects a `failed` or `undone` drillable node from its inline steps.
  Set the node's own `error` when the group itself failed. `'resolved'` also trusts `[subgraphResolver]`
  graphs from the same run. `'host'` shows exactly what you send.
- `[showSubgraphStack]` (true by default) draws stacked cards for rectangular drillable nodes.
- `[replayActive]` (false by default), `[replayEvent]`, `[activityPulses]` (true by default), `[farZoomScale]`, `[farLabel]`.

Both viewers fit new structural renders unless restoring a view or following an active step.
On upgrade, test flow switches and subgraph returns without any extra Fit call.
Manual framing survives status ticks. Replay suppresses live pulses and completion notifications.
Restore live nodes on exit. To mute pulses alone, set `[activityPulses]="false"`.

For separate zoom and pan per subgraph on either viewer, bind `[viewKey]="run.id"`.
Keep this string stable across levels and ticks. Changing it clears memory. The default
`null` disables memory. Each viewer keeps the last 32 saved manual paths until destroyed.
An evicted path or a changed graph definition fits again. Active follow takes priority.

For URL bookmarks the host owns storage and validation. Read `canvas.readView()`
before leaving. Skip null results. Save the graph version, layout and path with the
view. After the matching `renderSettled` event, call `canvas.restoreView(view)` once
to override local framing. Ignore mismatched bookmarks and handle a false return
by leaving the camera alone. The wrapper exposes its canvas through `canvas()`.

Outputs: `(nodeSelected)`, `(selectionCleared)`, `(nodeContextMenu)`, `(subgraphEntered)`,
`(subgraphLeft)`, `(graphPathChange)`, `(runSettled)`.

### 4.3 `GraphCanvasComponent` (`<mr-graph-canvas>`) — canvas only

Same core graph inputs as above, minus the inspector slot. Two **attribute-selector** content
slots (plain projection selectors, not directives) bound through a template ref `#canvas`:

- `[overlay]` — viewport-anchored chrome (toolbars, minimaps, context menus).
- `[detail]` — a side panel (e.g. your own `<mr-graph-inspector>`).

Exposes signals for host chrome: `selectedNode()`, `contextMenuTarget()`,
`minimapContentRect()` / `minimapViewportRect()` / `minimapNodes()`, `breadcrumb()`, and
methods `zoomIn()` / `zoomOut()` / `fitAll()` / `resetCamera()` / `centerOnPoint()` /
`goToDepth()` / `enterSelectedSubgraph()` / `closeContextMenu()`.

#### Live evidence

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

`overlay` projects into the viewport. `[canvas]` enables floating cards. For custom
toolbars or handles, pass `[reserved]` an array of `{ x, y, width, height }` rectangles
in CSS pixels relative to the canvas viewport. Update on resize. Omit overlay and canvas and pass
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

### 4.4 Relocatable built-in chrome

Three pieces render built-in by default; set the matching `*Placement` input to `'host'` and
render the standalone component where your layout needs it (or turn it off with
`showMinimap`/`showBreadcrumb`):

| Chrome          | Placement input           | Standalone component                     | Bind to                                                        |
| --------------- | ------------------------- | ---------------------------------------- | ------------------------------------------------------------- |
| Minimap         | `minimapPlacement`        | `<mr-minimap>`                           | `canvas.minimapContentRect()` / `minimapViewportRect()` / `minimapNodes()` |
| Camera controls | `cameraControlsPlacement` | `<mr-graph-camera-controls [canvas]="…">`| pass the `#canvas` template ref                               |
| Breadcrumb      | `breadcrumbPlacement`     | `<mr-graph-breadcrumb [breadcrumbs]="…">`| `canvas.breadcrumb()`                                         |
| Inspector       | `inspectorPlacement`      | `<mr-graph-inspector>`                   | project into `[detail]` yourself                              |

### 4.5 Replay and run cards

- `<mr-task-graph-replay [events] [baseNodes] [transitions] (stateChange)>` scrubs/plays a
  recorded `MermaidRuntime.ExecutionEvent[]`; `(stateChange)` emits
  `{ nodes, currentNodeId, currentEvent, isReplaying }`. Bind these respectively to
  `[nodes]`, `[currentNodeId]`, `[replayEvent]` and `[replayActive]`.
- Supply events in order with consecutive `seq` starting at 1. Freeze events, nodes and
  transitions together during playback. A new event array resets the playhead. Hide live
  previews until exit. When switching runs, recreate the player and clear host replay state.
  Each retry uses its own recorded times. Use `currentEvent.detail` for recorded failures.
- `<mr-graph-card [graph] [title] [subtitle] [previewMode] (cardClick)>` renders one run with
  a mini preview header; project slots `[header-actions]`, `[badge]`, `[meta]`, `[actions]`.
  `<mr-graph-card-list [layout] [columns]>` lays cards out in a grid or list with an `[empty]` slot.

### 4.6 Ref loader (inspector previews)

```ts
@Injectable({ providedIn: 'root' })
export class MyRefLoader implements TaskGraphRefLoader {
  loadRef(req: TaskGraphRefRequest): Observable<MermaidRuntime.RefContent> {
    return this.http.get<MermaidRuntime.RefContent>(`/api/runs/${req.runId}/nodes/${req.nodeId}/refs/${req.refId}`);
  }
}
// providers: { provide: TASK_GRAPH_REF_LOADER, useExisting: MyRefLoader }
```

Without a loader the inspector hides the preview section gracefully. Pass `[runId]` so the
loader can build its route.

## 5. Examples

Map a runner snapshot to a fresh array while keeping node ids stable. For example,
use `nodes.set(toGraphNodes(snapshot.steps))` in the host after checking the run
and attempt ids against the current execution. This example expects a safe display
label and an optional measured percentage from 0 to 100.

```ts
import type { MermaidRuntime } from '@daxur-studios/mermaid-runtime';

interface RunStep {
  key: string;
  label: string;
  state: 'queued' | 'active' | 'passed' | 'failed';
  percent?: number;
}

const statuses = {
  queued: 'undone', active: 'running', passed: 'complete', failed: 'failed',
} satisfies Record<RunStep['state'], MermaidRuntime.NodeStatus>;

export function toGraphNodes(steps: readonly RunStep[]): MermaidRuntime.Node[] {
  return steps.map(step => ({
    id: step.key,
    title: step.label,
    status: statuses[step.state],
    progressPercent: step.state === 'active' ? step.percent : undefined,
  }));
}
```

The host runs and cancels work, redacts evidence before display, rejects late
updates and closes subscriptions on completion, cancellation or teardown.
For an unknown duration, omit the percentage. For a lazy child, map its key to
`subgraphId` and supply a resolver.

`subgraphResolver` must answer **synchronously**, so prefetch the resolved child graphs into a
map up front and read from it in the resolver, rather than fetching per click.

Minimal drop-in:

```ts
import { Component, signal } from '@angular/core';
import { TaskGraphComponent, type MermaidRuntime } from '@daxur-studios/mermaid-runtime';

@Component({
  selector: 'app-run-viewer',
  imports: [TaskGraphComponent],
  template: `
    <mr-task-graph [nodes]="nodes()" [transitions]="transitions()"
      [showInspector]="true" [followExecution]="true" />
  `,
})
export class RunViewer {
  readonly nodes = signal<MermaidRuntime.Node[]>([
    { id: 'a', title: 'Fetch data', status: 'complete' },
    { id: 'b', title: 'Process', status: 'running', progressPercent: 42 },
    { id: 'c', title: 'Save result', status: 'undone' },
  ]);
  readonly transitions = signal<MermaidRuntime.Transition[]>([
    { from: 'a', to: 'b' },
    { from: 'b', to: 'c' },
  ]);
}
```

Canvas-only with your own inspector:

```html
<mr-graph-canvas #canvas [nodes]="nodes()" [followExecution]="true">
  <mr-graph-inspector detail [node]="canvas.selectedNode()" [runId]="runId()" />
</mr-graph-canvas>
```

Grouping a long chain, then mirroring subgraph depth into history:

```html
<mr-task-graph [nodes]="nodes()" [groups]="groups()" groupArrangement="auto" groupFlow="alternate" />
```

```ts
onGraphPathChange(path: string[]): void {
  this.graphPath.set(path);
  window.history.pushState({ graphPath: path }, '');
}
```

## 6. Troubleshooting

- **Missing progress trace.** Check `progressPercent`, status and `progressRings`. The default hides zero and settled values.
- **Missing minimap dots or inspector row colours.** Define the global status palette and `--app-color-running-bg` under Theming below.
- **Nothing renders / it looks unstyled.** Cause: Angular Material's M3 tokens
  (`--mat-sys-*`) are missing. Fix: apply Material's theme in the host (`@include mat.theme(...)`).
- **Selectors/imports not found.** Fix: selectors are `mr-*`; import everything from the
  package root, never a sub-path.
- **`<ng-template appGraphOverlay>` does nothing.** Cause: slots are attribute selectors, not
  directives. Fix: project a real element with the `overlay` / `detail` attribute.
- **Edges point the wrong way.** Cause: `dependencies: ['a','b']` on node C is a fallback that
  draws A→C and B→C. Fix: prefer explicit `[transitions]`.
- **Subgraph drill-down not working.** Fix: give the node an inline `subgraph`, or a
  `subgraphId` plus a `[subgraphResolver]`.
- **Ref previews say "No task run id".** Fix: pass `[runId]` to `<mr-task-graph>` / the inspector.
- **Status change did not repaint the graph.** This is by design: status updates toggle classes
  on the existing SVG; only structural changes (nodes, edges, groups, direction, arrangement)
  re-render Mermaid. New nodes/edges must arrive as new arrays.

### Theming (required, not optional)

Define status colours globally so the minimap, nodes and inspector share a palette.

```scss
--app-color-pass: #4caf50;    --app-color-pass-bg: rgba(76, 175, 80, 0.15);
--app-color-fail: #f44336;    --app-color-fail-bg: rgba(244, 67, 54, 0.15);
--app-color-warn: #ffc107;    --app-color-warn-bg: rgba(255, 193, 7, 0.15);
--app-color-active: #2196f3;  --app-color-active-bg: rgba(33, 150, 243, 0.15);
--app-color-idle: #94a3b8;    --app-color-idle-bg: rgba(148, 163, 184, 0.12);
--app-color-idle-text: rgba(255, 255, 255, 0.7);
--app-color-running-bg: rgba(33, 150, 243, 0.08);  // inspector running row (no fallback)
```

| Variable (`-bg`/`-text` variants where shown) | Painted on | Fallback if unset |
| --------------------------------------------- | ---------- | ----------------- |
| `--app-color-pass` / `-bg`                    | completed nodes and minimap dots | required for minimap dots and outlines |
| `--app-color-fail` / `-bg`                    | failed nodes, error traces and minimap dots | required for minimap dots and outlines, failed trace defaults to `#f44336` |
| `--app-color-warn` / `-bg`                    | skipped/warn node outline, minimap dots | built-in on node rules; **none** on the minimap |
| `--app-color-active` / `-bg`                  | running / current-node outline, cards | built-in `#2196f3` |
| `--app-color-idle` / `-bg` / `-text`          | undone node fill + outline, idle cards | falls back to Material M3 tokens (`--mat-sys-*`) |
| `--app-color-running-bg`                      | inspector running-row background | **none** |

Visible `progressPercent` stays on the border with a 2 CSS px minimum on screen.
Pass `activeChildNodeProgresses: [75, 25]` in stable step order for two running children
(inner then outer ring). After filtering, a lone child uses the border only when overall
progress is hidden. Set `[childProgressRings]="false"` for overall progress alone. Override `--mr-progress-color` (spring green, `#00ff7f`)
or `--mr-progress-min-width` on the viewer if needed. Failed traces use `--app-color-fail`.

On a running stack with visible progress, completed layers dim to 32%. Set
`--mr-stack-progress-opacity: 1` for the previous brightness. To distinguish the
running child from its parent, set `--mr-stack-secondary-opacity: 0.32` (default 1).
This dims the parent shape only while a child layer runs. Each child keeps its
highlight through its turn, including the last. The finished stack returns to full colour.

The chrome also relies on Angular Material's M3 tokens. Optional decorative variables
(background pattern `--mr-pattern-ink` / `-opacity` / `-size` / `-dot-radius` / `-line-width`,
group labels `--mr-group-label-*`, cards `--mr-card-*`) all ship with defaults.

## 7. Version notes

- Current: `0.3.0`. Peers `@angular/{common,core} ^20.3.0`, `@angular/{cdk,material} ^20.0.0`,
  `mermaid ^11.16.0`, `rxjs ~7.8.0`; `ngx-markdown ^20.1.0` optional.
- Single entry point: everything is at the package root (`selectors mr-*`).
- Status values are an open union — extend the five built-ins with `[statusStyles]` and
  `[nodeKinds]` rather than forking the component.
