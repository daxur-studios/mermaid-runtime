# @daxur-studios/mermaid-runtime

An Angular library providing an interactive, pan/zoom task-graph viewer built on Mermaid. Ships a status-coloured flowchart with follow-execution camera, subgraph drill-down, an optional inspector sidebar, and a pluggable ref-loader seam.

## Next release

Drillable nodes marked `failed` or `undone` now take their status from their inline steps when those
steps show otherwise. Set `[subgraphStatus]="'host'"` to keep the old output. See
[automatic group status](#automatic-group-status).

A failed step now brings up buttons that open it, and pressing the failed-run banner opens the step.
The result pill no longer repeats the failure count. Set `[showFailures]="false"` to keep the old
output. See [jump to failure and search](#jump-to-failure-and-search).

## Upgrade to 0.3.0

```bash
npm install @daxur-studios/mermaid-runtime@0.3.0
```

Required [peers](#installation) are unchanged. For an agent working in your app, point it to
`node_modules/@daxur-studios/mermaid-runtime/skills/mermaid-runtime/SKILL.md`
or the [source skill](projects/mermaid-runtime/.agents/skills/mermaid-runtime/SKILL.md).

Run the install inside your Angular 20 app. If npm reports `ERESOLVE` mentioning
`@angular/forms@21`, align `@angular/forms` and `@angular/platform-browser` with
the app's `@angular/core` and `@angular/common` version before retrying.

Coming from 0.2.0, existing templates keep working. To display screenshots, animated GIFs
or recorded video in cards and sidebars, import [`MediaPreviewComponent`](#media-previews).
Your runner supplies the media. No peer upgrades are required.

### Upgrade from 0.1.0 to 0.2.0

If you're upgrading directly from 0.1.0, also check these changes introduced in 0.2.0.

1. **Check the camera.** Switch between a small and a large flow, then enter and leave a subgraph.
   The viewer now fits new layouts. Remove any repeated Fit workaround that overrides manual zoom.
   Add `[viewKey]="run.id"` to remember each level and `[followParallel]="true"` to include
   concurrent steps when following execution.
2. **Check the appearance.** Long titles wrap in full. Progress now traces the border in spring green.
   To keep the previous colour and completed layer brightness, set `--mr-progress-color: var(--app-color-pass)`
   and `--mr-stack-progress-opacity: 1` on the viewer. Load the Material Icons font for the camera buttons.
3. **Check [replay](#taskgraphreplaycomponent--execution-timeline-playback).** Pass the player's
   `isReplaying` and `currentEvent` to `[replayActive]` and `[replayEvent]`. Scrub to the end and
   verify live completion actions stay silent. Keep the same event array during playback.
4. **Optional [activity previews](#activity-previews).** Your runner supplies sanitised screenshots,
   messages or query results. Use the overlay with a sidebar for crowded graphs, or the sidebar alone.

## Development runbook and plans

The [runbook](docs/runbook/00_index.md) records context, code findings, and design
discussions. The linked [plans](docs/plans/00_index.md) describe proposed work on
interactive E2E nodes, observed activity, and feature-scoped system views.
Draft plans are not implemented capabilities.

Coding agents (Claude Code, Codex, Copilot, Cursor, Antigravity) follow [`AGENTS.md`](AGENTS.md),
which links the [agent](docs/agent-standards.md) and [Angular](docs/angular-standards.md) standards.
Edit `AGENTS.md` or `.claude/agents/*.md` only, then run `npm run sync:agent-instructions`;
CI fails if the generated copies are stale.

Start with the [runner review](docs/engineering-records/019_runner-review.md)
for known issues and [plan 019](docs/plans/019_runner-review.md) for proposed changes.

Run `npm run demo` and open [Trip E2E](http://localhost:4200/workflows/trip).
Choose **SQL timeout**, run the simulation and double-click **Parallel synchronization**
to see the successful message wait alongside the failed database poll. Select the poll
to inspect the reason. To see real Chromium screenshots, try the
[local browser check](#local-browser-check). Use the [Scale lab](http://localhost:4200/workflows/scale) to compare layouts
with up to 240 steps.

### Reproduce a generated workflow

Click **Random graph** on Trip E2E. Pick a size and compact, grouped or flat view.
**Preview activity** pauses at the busiest reachable moment with simulated browser,
Kafka and SQL polling evidence. Compact view opens the busiest single group.
Try [two checks](http://localhost:4200/workflows/trip?seed=4242&size=small&view=subflows)
or [four checks](http://localhost:4200/workflows/trip?seed=43&size=large&view=subflows).
Use **Reset** to try another scenario. The button is disabled if no eligible step
runs before the selected outcome. **Options → Previews near steps** switches
between floating previews with fallback and the sidebar alone.

Choose a failure for a tool present in that graph, then **Run simulation** or **Jump to result**.
Open the red group and select the red step to see the cause. **Options** holds
layout, speed, pulses, long labels, command lines, icons, timing, the minimap and the inspector.
Scale lab starts with the same options expanded.

Copy the address to share the seed, size, view, direction and scenario.
[Try seed 4242 with a missing Playwright locator](http://localhost:4200/workflows/trip?seed=4242&size=small&view=subflows&direction=LR&scenario=Playwright).
Links open at the beginning of the simulation. Zoom, drill-down, timing and advanced styling are local.

## Packages

| Package | Description |
|---|---|
| `@daxur-studios/mermaid-runtime` | The Angular library |

## Installation

```bash
npm install @daxur-studios/mermaid-runtime
```

Peer dependencies you need in your project:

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

The canvas renders directly through Mermaid. Version 0.2.0 exports
`MermaidRuntimeConfig` from Mermaid's configuration schema. Both viewers
work without `ngx-markdown` or `MarkdownModule`. The earlier 0.1.0 release
references the optional Markdown peer in its declarations.

## Theming

Set these host status colours for node outlines, minimap dots and inspector rows.

| Variable (+ `-bg` variant) | Used for | Fallback if unset |
|---|---|---|
| `--app-color-pass` | complete/success outline, minimap dot | required for both |
| `--app-color-fail` | failed outline, minimap dot, failed progress trace | required for outlines and dots, `#f44336` for the trace |
| `--app-color-warn` | warn/skipped outline | node fill/background rules fall back to a built-in colour; a few stroke rules don't |
| `--app-color-active` | running/current-node outline | yes, built-in default |

Also relies on Angular Material's M3 design tokens (`--mat-sys-primary`, `--mat-sys-surface`, `--mat-sys-outline`, `--mat-sys-outline-variant`, `--mat-sys-on-surface`, `--mat-sys-on-surface-variant`, `--mat-sys-surface-container(-high)`) for outlines, badges, and chrome. If your project already applies Angular Material's theme (`@include mat.theme(...)`), these exist already — nothing extra to do.

Optional decorative variables (grid/background effect colours, sizes, hover overlay, and stacked subgraph card defaults `--mr-stack-card-fill` / `--mr-stack-card-stroke`) all ship with sane defaults — see `graph-canvas.component.scss` if you want to override them.

On `mr-activity-previews`, set `--mr-activity-surface`, `--mr-activity-text` and
`--mr-activity-accent` for the card background, text and outline. They default to
Material surface-container, on-surface and primary tokens with dark-theme fallbacks.

## Core components

### `TaskGraphComponent` — drop-in viewer

The all-in-one component: canvas + optional inspector sidebar. Use this for the common case.

```typescript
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

This example displays a snapshot. The host starts and cancels work, supplies a
fresh node array for each update and keeps ids stable. Accept only updates for
the current run and attempt, redact evidence and close subscriptions on completion,
cancellation or teardown. Listen to `(nodeSelected)` for a node id and
`(graphPathChange)` for the path when the app needs those events.

### `GraphCanvasComponent` — canvas only

Use when you want to compose your own inspector, toolbar, or context menu around
the canvas. Chrome is projected via two attribute-selector slots — `[overlay]`
for viewport-anchored controls, `[detail]` for a side panel — bound to the
canvas's exposed signals through a template ref (`#canvas`):

```html
<mr-graph-canvas #canvas [nodes]="nodes()" [followExecution]="true">
  <div overlay>
    <!-- breadcrumb / toolbar chrome here -->
  </div>
  <my-custom-inspector detail [node]="canvas.selectedNode()" />
</mr-graph-canvas>
```

### Custom flowchart scenes

Use this optional API for HTML controls, illustrated nodes and custom SVG links.
Available in this source tree after 0.3.0. The canvas and task graph defaults are unchanged.

```typescript
import { Component, signal } from '@angular/core';
import { FlowchartDirective, FlowchartSceneComponent } from '@daxur-studios/mermaid-runtime';

@Component({
  selector: 'app-process',
  imports: [FlowchartDirective, FlowchartSceneComponent],
  template: `
    <section [mrFlowchart]="steps" [transitions]="links" [cell]="cell" #chart="mrFlowchart">
      <ng-template #card let-step>
        <button [attr.aria-pressed]="selected() === step.id" (click)="selected.set(step.id)">
          {{ step.title }}
        </button>
      </ng-template>
      <ng-template #wire let-edge>
        <svg:path [attr.d]="edge.elbow" [attr.stroke-width]="edge.from === selected() ? 3 : 1" />
      </ng-template>
      <mr-flowchart-scene [graph]="chart" [nodeTemplate]="card" [connectorTemplate]="wire" />
      @if (chart.error(); as error) { <p role="alert">{{ error.message }}</p> }
    </section>
  `,
})
export class ProcessComponent {
  readonly steps = [{ id: 'draft', title: 'Draft' }, { id: 'review', title: 'Review' }];
  readonly links = [{ from: 'draft', to: 'review' }];
  readonly cell = { width: 180, height: 80 };
  readonly selected = signal('draft');
}
```

- Supply immutable records with unique string IDs. The optional title influences Mermaid spacing.
  Use explicit links and `direction="LR"` (default) or `direction="TD"`. Keep artwork smaller
  than the cell so connectors have a clear gutter. Set `cell.curveInset` between zero (default)
  and half the cell's length along the flow axis to delay the bend.
- The node receives your record and `let-centre="point"`. Omit `connectorTemplate` for a
  smooth stroke. For custom links use Angular's `svg:` prefix, `edge.smooth` or `edge.elbow`,
  marker coordinates `edge.x` and `edge.y`, and `let-link="transition"` for the original link.
  Links are decorative and run behind nodes, centre to centre. Shortcuts use an outside
  lane and can overlap one another. This layout targets flat, layered graphs.
- Wrap the scene in a sized `mr-graph-camera` for pan and zoom. Multiple scenes can share
  `chart`. Read `chart.layout()` or handle `(settled)` for unscaled dimensions, positions
  and connectors. Geometry is null during layout or on failure. Structural changes can
  recreate views. Status and caption updates preserve controls and focus. The host owns
  selection, controls and accessible descriptions. `(settled)` fires just before the scene
  is drawn, so call `fitAll()` from `afterNextRender`. See the demos under **Custom nodes**:
  a [garden](projects/demo/src/app/pages/garden/garden.page.ts) of flowers and growing vines,
  and three technology tree themes at `/tech-tree`.

### Activity previews

Import `ActivityPreviewsComponent` and `GraphCanvasComponent` in your Angular component.
In this example the graph contains a node with id `check`. The app keeps a single
source of evidence even when the user pans the node out of view.

```typescript
readonly items = signal<readonly MermaidRuntime.ActivityPreview<{ message: string }>[]>([
  { id: 'run/1', nodeId: 'check', label: 'Rows', size: 'list', data: { message: 'Waiting' } },
]);
readonly dismissed = signal<readonly string[]>([]);
```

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

- The `overlay` attribute projects into the viewport. `[canvas]` enables floating cards.
  Omit both and bind all items to render an inline list anywhere, without a graph.
  Give the enclosing sidebar a height and `overflow: auto` for long lists.
- Supply one item per active attempt in graph order. Use a unique stable `id` for the
  attempt and a fresh id on retry. `nodeId` defaults to `id` and refers to the current
  graph level. Keep `label` short and distinct. Optional `title` supplies the tab tooltip.
  Pick `image`, `list`, `table` or `compact` (default) for the preferred size.
- Nearby previews can share a card. Tab selection moves the pointer. Use
  `live.select(attemptId)` to bring a tab forward. `(itemSelected)` emits the item
  on selection or enlargement. Enlarge opens a dialog when the card cannot grow in place.
- Share `[(dismissedIds)]` between both instances to let users move the selected
  preview to the sidebar. Only an explicit move changes this list. The attempt stays
  live in `unplaced()` across updates, panning and resizing. The sidebar button lets
  it float again when its node is visible and space allows. Omit both bindings
  to hide the controls. Have the host prune finished ids from the signal, even
  when the sidebar is closed.
- `live.unplaced()` returns items without a card or tab, including missing, partially
  visible and crowded anchors. Inline lists have no limit.
- With more than five fully visible, undismissed attempts, the default `overflow="sidebar"`
  sends all of them to `unplaced()`. The example opts into `overflow="subset"` to try
  the first four eligible attempts in input order plus one more. To bring a later
  attempt forward, map a node click to its attempt id and call `live.select(attemptId)`.
  An enlarged attempt outside the first four keeps the fifth place while enlarged.
  Otherwise the fifth candidate is the most recently selected eligible attempt
  outside those four, falling back to the next in input order. Displaced attempts and those
  without room stay in `unplaced()`. Every node still blocks cards and pointers.
- Use `[reserved]` for extra
  obstacles as `GraphRect[]` relative to the viewport in CSS pixels. The overlay never
  pans or zooms. It avoids edge labels and the breadcrumb. Cards can now fit inside
  bends because the overlay checks individual line and curve segments. Unrecognised
  paths and connections with more than 32 segments still reserve their entire bounds.
- `[content]` receives the host data implicitly. Add `let-item="item"` for metadata
  and `let-inline="inline"` for sidebar styling. An optional `[heading]` template
  receives the item for custom icons and labels. Keep subscriptions in the host
  because templates can remount. Supply immutable updates with sanitised content,
  reject stale frames and remove items on completion or cancellation.

See [Trip](projects/demo/src/app/pages/work-e2e.page.html) for images, tables,
simultaneous checks and a switch between floating and sidebar presentation.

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

Available from 0.3.0. With 0.2.0, keep your own image or video template.
Try **Workflow lab → Media previews** at `/workflows/media` for three offline samples.
Use **Group previews** to switch tabs and **Finish checks** to remove all three cards.
The [Trip example](projects/demo/src/app/pages/work-e2e.page.html) also passes live PNG frames
to the same component. The video example plays a recording supplied by the host.

### Custom context menu

A right-click on a node emits `(nodeContextMenu)` — `{ nodeId, x, y }`, with `x`/`y`
already relative to the canvas viewport — and the canvas exposes the resolved
node as `contextMenuTarget()`. The library ships no menu UI; project your own
standalone component into `[overlay]`, positioned with the emitted coordinates:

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

`<mr-task-graph>` re-emits the same `(nodeContextMenu)` event for convenience,
but only `<mr-graph-canvas>` exposes `contextMenuTarget()`/`closeContextMenu()`
and the `[overlay]` slot — use the canvas directly for a custom menu.

### Node groups

Cluster related nodes into a bordered, labelled box using Mermaid's native
layout clustering — useful when a long chain doesn't fit the viewport. This is
unrelated to the `subgraph`/`subgraphId` drill-down above: a group stays
visible in the same view (it never replaces it), while drill-down swaps in a
separate child graph.

```typescript
const groups: MermaidRuntime.NodeGroup[] = [
  { id: 'batch-1', label: 'Batch 1', nodeIds: ['a', 'b', 'c', 'd', 'e'], direction: 'LR' },
  { id: 'batch-2', label: 'Batch 2', nodeIds: ['f', 'g', 'h', 'i', 'j'], direction: 'LR' },
];
```

```html
<mr-task-graph [nodes]="nodes()" [transitions]="transitions()" [groups]="groups" />
```

A node belongs to at most one group. `direction` sets the group's *internal*
layout direction independently of the outer flowchart direction — e.g. an
overall `TD` flow where each group flows `LR` internally turns one long column
into a compact stack of short rows. Omit `direction` and the viewer picks one for you (see the two sections below).
`groups` works on `<mr-graph-canvas>` too, and on any nested `subgraph`'s own
`Graph.groups` for drill-down levels.

Group titles are drawn above the arrows, on a small pill, so an arrow entering
a group passes behind its title instead of across the text. In the rendered SVG
each title sits in a `g.mr-group-labels` layer (not inside its `g.cluster`) and
carries `data-mr-group-label-for="<cluster id>"`. Tokens:
`--mr-group-label-fill` (default the canvas surface), `--mr-group-label-fill-opacity`
(`0.9`), `--mr-group-label-stroke` and `--mr-group-label-radius` (`6px`).

#### Packing independent groups

Groups with **no edges to nodes outside themselves** (parallel trips, one
subflow per item, …) are packed automatically: each group's nodes flow in the
graph's direction, groups line up *across* it, and they wrap into lines sized
so the whole graph fits the viewport at the largest zoom. In `TD`, trips become
side-by-side columns; in `LR`, stacked rows.

```html
<mr-task-graph [groups]="groups" groupArrangement="auto" />            <!-- default -->
<mr-task-graph [groups]="groups" [groupArrangement]="{ groupsPerLine: 3 }" />
<mr-task-graph [groups]="groups" groupArrangement="mermaid" />         <!-- legacy: Mermaid's own placement -->
```

`auto` re-evaluates only when the viewport's aspect ratio changes by more than
30%, so ordinary resizes never re-layout the graph. A group's own `direction`
always wins.

#### Chains of connected groups

Groups wired into each other (a long process split into phases, each phase's last
step feeding the next) are compacted too: unless you set `direction`, the steps
inside each group run *across* the flow. In `TD`, the phases become a stack of
short rows; in `LR`, a row of short columns, instead of one long strip.
`groupArrangement="mermaid"` turns this off along with the packing above.

`groupFlow` picks which way each group runs relative to the one before it:

```html
<mr-task-graph [groups]="groups" groupFlow="alternate" />  <!-- default: a snake -->
<mr-task-graph [groups]="groups" groupFlow="same" />       <!-- every row reads left to right -->
```

- `'alternate'` — each group runs the opposite way to the one before it (`LR`,
  `RL`, `LR`, … in `TD`; `TB`, `BT`, … in `LR`). The last steps of one group sit
  next to the first steps of the next, so the arrow between them is short and
  straight. Groups at the same position in the chain run the same way.
- `'same'` — every group runs the same way, so every row reads the same way. The
  arrow between groups drops into the gap and sweeps back to the start of the next.

Mermaid draws an arrow between two such groups from group border to group border
(and can loop it at the border), so the canvas redraws those arrows from the step
they leave to the step they enter. Steps on one side of their group use a lane in
that side's margin, so parallel steps are never crossed, and arrows between the
same two groups share the lane: one step feeding several, or several feeding one,
read as a single line that branches. Redrawn arrows keep their classes, status
colours and labels (a label moves to the middle of the arrow's longest run) and
are marked `data-mr-routed="true"`. An arrow between groups that sit side by side
(not one after the other along the flow) is left as Mermaid drew it, and an arrow
that skips over a phase runs down its source's lane without avoiding the groups
in between.

### Subgraph stacked cards

Enabled by default (`[showSubgraphStack]="true"` on `<mr-task-graph>` and `<mr-graph-canvas>`; set `[showSubgraphStack]="false"` to opt out). Drillable rectangular subgraph nodes render as a 3D receding stack of empty behind-cards in the outer view — one slice per child step (up to 50, with geometric perspective decay so deeper steps take less height). Only the front card carries the node label, overall status, corner `+` badge, and progress/selection rings. Behind-cards mirror normal node status styling (`running`, `done`, `failed`, `skipped`) and map child steps back-to-front so execution propagates forward toward the front card with zero Mermaid re-renders. Mermaid reserves the stack's exact vertical height so neighboring nodes and arrows never clip. Override idle behind-card colours with `--mr-stack-card-fill` and `--mr-stack-card-stroke`. Existing hosts that render drillable subgraphs will automatically get stacked cards unless they pass `[showSubgraphStack]="false"`.

### Automatic group status

A drillable node is often marked `failed` when a run stops, although all of its steps finished.
The viewer, `<mr-graph-preview>` and `<mr-graph-card>` correct this from the node's inline `subgraph`:

| Status you send | Steps inside | Shown |
| --- | --- | --- |
| `failed` | All complete or skipped, and the node has no `error` | `complete` (`skipped` if every step was) |
| `failed` | Anything else | `failed` |
| `undone` | Any step started | `running`, `failed` or `complete`, read from the steps |
| `running`, `complete`, `skipped` or your own | Any | Unchanged |

Set the group's own `error` when the group itself failed, for example during setup. It then stays red.
A step with a custom status leaves the parent unchanged. Run counts, the banner, `runSettled` and the
nodes passed to your outputs use the corrected status. Replay always shows the recorded one.

`[subgraphStatus]` chooses the behaviour: `'auto'` (default), `'host'` (show exactly what you send) or
`'resolved'`, which also trusts graphs from `[subgraphResolver]`. Use `'resolved'` only when the
resolver always returns steps from the same run. Cards and previews have no resolver, so there it
behaves like `'auto'`.

### Jump to failure and search

Both help in long runs, where the step you need is off screen or inside a subgraph.

| Input | Default | What it adds |
| --- | --- | --- |
| `[showFailures]` | `true` | Buttons that open and centre each failed step. They appear once a step fails |
| `[showSearch]` | `false` | A search button that finds a step by words in its name, subtitle, type, status, error, id or group |
| `[findPlacement]` | `'built-in'` | `'host'` hides both, so you can place `<mr-graph-find>` yourself |

Both look at every level of nested steps. The failure buttons go to the innermost failed step, and to
a parent only when nothing inside it failed. Failures inside a `complete` or `skipped` parent are left
out, because the parent recovered from them. Showing a step selects it and pauses follow.

To build your own controls, use the canvas directly:

```html
<mr-graph-canvas #canvas [nodes]="nodes()" findPlacement="host" />
<mr-graph-find [canvas]="canvas" />

<!-- Or your own buttons and links -->
<button (click)="canvas.showNextFailure()">{{ canvas.failures().length }} failed</button>
<button (click)="canvas.revealStep('charge-card', ['checkout'])">Open the payment step</button>
```

`revealStep(id, path)` opens the drillable steps in `path`, outermost first, then selects and centres
the step. Without a path it looks at the level on screen. It returns `false` if the step does not exist.
With `<mr-task-graph #viewer>`, reach the same methods through `viewer.canvas()`.

A `subgraphResolver` is asked for the steps inside a failed node. For other nodes it is used for
failures only when `[subgraphStatus]` is `'resolved'`. Search always uses it, so keep it quick.

### `GraphCameraComponent` — generic pan/zoom wrapper

Content-agnostic pan/zoom camera. Not Mermaid-specific — use it to wrap any SVG or DOM content.

### Built-in chrome & relocating it

`<mr-graph-canvas>`/`<mr-task-graph>` render three pieces of chrome automatically: a corner **minimap**, floating **camera controls** (zoom/pan/direction toggle), and a **breadcrumb** trail while inside a subgraph. Turn any off (`showMinimap`, `showBreadcrumb`), or set its placement input to `'host'` and render the standalone component yourself, wherever your layout needs it:

| Chrome | Placement input | Standalone component | Bind to |
|---|---|---|---|
| Minimap | `minimapPlacement` | `<mr-minimap>` | `canvas.minimapContentRect()` / `minimapViewportRect()` / `minimapNodes()`, `(jump)="canvas.centerOnPoint($event)"` |
| Camera controls | `cameraControlsPlacement` | `<mr-graph-camera-controls [canvas]="canvas">` | pass the `#canvas` template ref directly |
| Breadcrumb | `breadcrumbPlacement` | `<mr-graph-breadcrumb [breadcrumbs]="canvas.breadcrumb()" (depthSelected)="...">` | canvas's `breadcrumb()` signal |
| Failure buttons and search | `findPlacement` | `<mr-graph-find [canvas]="canvas">` | pass the `#canvas` template ref directly |
| Inspector | `inspectorPlacement` | `<mr-graph-inspector>` | project into `[detail]` yourself instead of relying on `<mr-task-graph>`'s slot |

`[direction]` (`'TD' | 'LR'`, two-way via `model()`) sets flow direction; `[backgroundEffect]` (`'dots'` default, `'grid' | 'grid-dots' | 'none' | 'custom'`) controls the viewport background. Built-in patterns adapt to zoom: dot or line spacing never drops below 12 px on screen (zoomed out, it switches to every 4th point, with every 4th point slightly brighter), so the canvas never floods. Style it with `--mr-pattern-ink`, `--mr-pattern-opacity`, `--mr-pattern-size` (world px, default 24), `--mr-pattern-dot-radius` and `--mr-pattern-line-width` on `mr-task-graph`; the older `--app-*graph-grid-*` tokens still apply when those are unset; `[mermaidConfig]` lets advanced hosts override the whole Mermaid render config instead of just `[mermaidTheme]`.

**Camera behaviour in 0.2.0.** The canvas fits each new structural SVG
after it swaps into view, including replacement flows, direction changes and
subgraph returns. A fitted overview adapts to viewport size changes. A manual
pan or zoom stays put during status updates. Active follow frames the running
step and its neighbours. Hosts can remove extra Fit calls on `renderSettled`.
For a very long flow, Fit can go below 10% zoom.

**Remember a view per subgraph.** Set `[viewKey]="run.id"` on either
`mr-task-graph` or `mr-graph-canvas`. Keep this string stable across ticks and
navigation. A different key clears the previous run, even when both runs have
identical steps. The default `null` disables memory. The viewer stores up to
32 manually framed paths in memory until destroyed. An unseen level, changed
Mermaid definition or lost view fits again. Follow takes priority while active.

For a portable bookmark, read `canvas.readView()` before leaving. A manual
`MermaidRuntime.GraphView` holds `centerX` and `centerY` as fractions of the
scene and an absolute `scale`. A fitted, lost or actively followed view returns
`null`. Store the graph version, layout and path alongside it in the host.
After loading that same layout, apply `canvas.restoreView(view)` once when
`renderSettled` reports the matching path. It clamps zoom and returns false
for a lost or invalid position, during a swap or while following an active step.
The wrapper exposes its inner viewer via `canvas()`. No URL or storage writes
are performed by the library.

**Try a camera link.** In Trip, Random or the Scale lab, enable **Options → Keep view in URL**.
Pan or zoom, open a subflow, and copy the address. Back and Forward restore each
level independently. Manual moves replace the current entry after a short pause.
A fresh link opens the synthetic graph at that location without replaying the run.
The demo validates the version, graph identity, layout and path before restoring
the camera. See [the link format](projects/demo/src/app/demo-bookmark.ts) and
[the host integration](projects/demo/src/app/pages/work-e2e.page.ts).

**Follow simultaneous steps.** Set `[followExecution]="true" [followParallel]="true"`
on either viewer. The second option defaults to false and only affects follow mode.
With two or more running nodes on the displayed level, the camera frames them together
with the explicit current node if present. The group must fit at the near-text threshold
(0.72× with the default settings). Otherwise the camera keeps the current node or a
stable running step in focus. The banner counts other running steps when no higher
priority message is showing. A single running step retains its one-hop context.
Pan or zoom to pause, then choose **Re-center on running** to resume.
In **Subgraphs & groups**, enable **Follow execution** and resize the window to compare.
Automatic follow positions stay out of manual bookmarks even after the last step.

For direct camera use, `GraphCameraComponent.followElements(elements, options)` returns
false without moving if the group is empty or falls below `options.minScale`.
It also accepts `maxScale` and `animate`.

### `TaskGraphReplayComponent` — execution timeline playback

Scrubs/plays through a recorded `MermaidRuntime.ExecutionEvent[]` history and reconstructs node status/progress at each point in time, so a finished run can be replayed without re-executing it:

```html
<mr-task-graph-replay
  [events]="executionEvents()"
  [baseNodes]="nodes()"
  [transitions]="transitions()"
  (stateChange)="onReplayState($event)"
/>
```

Bind the emitted `nodes`, `currentNodeId`, `currentEvent` and `isReplaying` to
`[nodes]`, `[currentNodeId]`, `[replayEvent]` and `[replayActive]` respectively.
Both viewers default to live mode. Replay mutes live pulses, result banners,
pills and `runSettled` notifications. Restore live data when leaving replay.
To mute pulses alone during a real run, set `[activityPulses]="false"` (default true).

Provide events in execution order with consecutive `seq` values starting at 1.
Replacing the events array resets the player to the beginning. For a live run,
freeze the events, nodes and transitions together on entry. Hide live evidence
until exit. When switching runs, recreate the player and clear host replay state
so a new run opens live. A retry starts
with fresh timing and clears downstream results. List nodes in forward order
so the player can distinguish forward transitions from loopbacks. If multiple
steps are running, focus returns to the most recently started one still running.

The player now ignores final timestamps, duration, error and progress fields on
the supplied nodes. Each attempt gets its own recorded start and end times and
the duration between them. While replay is active, running node and group times
advance only when the recorded event timestamp changes. Use `currentEvent.detail`
for recorded failure context.
Optional `[progressNodeIds]` animates **simulated** progress. It advances 50
percentage points per event interval, capped at 90% until completion. Pausing
freezes both the fill and the time left until the next event. Scrubbing restores
the fill at the selected event. In the Replay demo, step 14 fails review and
step 16 retries the build.

### `GraphCardComponent` & `GraphCardListComponent` — run lists & boards

Render collections or arrays of task graphs as cards in a responsive grid or list, complete with a mini flowchart header, automatic progress derivation, live status badges, and content projection slots:

```html
<mr-graph-card-list [layout]="'grid'" [columns]="'auto'">
  @for (run of runs(); track run.id) {
    <mr-graph-card
      [graph]="run.graph"
      [title]="run.name"
      [subtitle]="run.description"
      [previewMode]="'simple'"
      (cardClick)="onSelectRun(run.id)"
    >
      <!-- Header actions overlay -->
      <button header-actions (click)="onTune(run.id, $event)">⚙</button>

      <!-- Custom badge override -->
      <span badge class="priority-pill">{{ run.priority }}</span>

      <!-- Metadata chips -->
      <div meta>
        <span>Branch: {{ run.branch }}</span>
        <span>Duration: {{ run.duration }}</span>
      </div>

      <!-- Action buttons -->
      <div actions>
        <button (click)="onInspect(run.id, $event)">Inspect</button>
      </div>
    </mr-graph-card>
  }

  <!-- Empty state slot -->
  <div empty class="empty-state">No workflows found.</div>
</mr-graph-card-list>
```

- **Mini preview header:** Renders either a live mini graph via `[graph]` (in `'simple'` or `'mermaid'` mode, `'LR'` direction by default) or a static image via `[headerImageSrc]`.
- **Progress bar:** Automatically derived from node settlement (`complete`, `done`, `skipped`), or manually passed via `[progress]`.
- **Pure helpers:**
  - `computeGraphProgress(graph)`: returns `{ total, done, running, failed, percent }`.
  - `resetGraphStatuses(graph, status?)`: clones a graph with all node statuses reset to `'undone'` (or target status) for template/catalog views.
- **Card custom properties:** `--mr-card-bg`, `--mr-card-border`, `--mr-card-border-radius`, `--mr-card-header-bg`, `--mr-card-header-height` (default: 56px), `--mr-card-padding`, `--mr-card-title-color`, `--mr-card-subtitle-color`, `--mr-card-hover-border`, `--mr-card-selected-border`, `--mr-card-selected-bg`, `--mr-card-progress-track-bg`, `--mr-card-progress-fill-color`.
- **List container custom properties:** `--mr-card-list-gap` (default: 16px), `--mr-card-min-width` (default: 280px).

## Data model


Everything lives in the `MermaidRuntime` namespace:

```typescript
import { MermaidRuntime } from '@daxur-studios/mermaid-runtime';

// A renderable node
const node: MermaidRuntime.Node = {
  id: 'step-1',
  title: 'Process files',
  status: 'running',         // 'undone' | 'running' | 'complete' | 'failed' | 'skipped' | string
  progressPercent: 42,
  progressLabel: 'Scanning…',
  detail: 'Optional subtitle',
  error: null,
  subgraph: { nodes: [...], transitions: [...] },  // optional inline child graph
};

// A directed edge
const edge: MermaidRuntime.Transition = { from: 'step-1', to: 'step-2', label: 'on success' };

// A self-contained graph (also used for subgraphs)
const graph: MermaidRuntime.Graph = { nodes: [...], transitions: [...] };
```

### Status values

The five built-in statuses (`undone`, `running`, `complete`, `failed`, `skipped`) have default colour classes. Pass `[statusStyles]` to override or extend them:

```typescript
const myStyles: MermaidRuntime.StatusStyleMap = {
  running:  { className: 'running', label: 'Running' },
  complete: { className: 'done',    label: 'Done'    },
  queued:   { className: 'queued',  label: 'Queued'  },  // custom extension
};
```

### Per-node decorations

Override display title or shape without touching the node data:

```typescript
const decorations: Record<string, MermaidRuntime.NodeDecoration> = {
  'decision-node': { shape: 'diamond' },
  'step-1':        { displayTitle: 'Custom label' },
};
```

**Node titles.** Aim for about 30–35 English characters including spaces for one or two lines at the default 200 px wrap width. Start with an action and the distinguishing object, e.g. “Verify order status in the cache”. Check the rendered label with its actual font, language and icon. Keep longer names intact and let them wrap. Put extra context in `detail`. Never truncate a title to meet the guideline.

**Long titles.** Try `/workflows/trip?titles=wrap` and switch **Title style**.
Compare the standard 200 px wrap width, a 320 px `flowchart.wrappingWidth`,
and a short action via `decorations[id].displayTitle`. The original `node.title`
stays available in details. Keep distinguishing words such as the target table
in short actions. The demo keeps text visible at far zoom during this comparison.
Label paragraphs now inherit the measured font and wrapping mode to prevent
host paragraph styles from causing overflow after rendering. For intentional
changes use `mermaidConfig.themeCSS` so Mermaid measures them too.

**Activity previews.** In Trip, choose **Preview parallel steps** in Step details.
This opens a paused example with a simulated Playwright check alongside a SQL
poll. Enlarge a card or zoom out to try tabs. Arrow keys switch the pointer and
outline between steps. Scroll the SQL list and restore the card. **Advance tick**
twice to finish both checks. **Reset** restores the ordinary Kafka and SQL pair.

In Trip and Random graph, use the sidebar icon beside Enlarge to move just
the current tab to **Step details**. Its evidence keeps updating there even
when the graph has room again. Use the reverse arrow in Step details to let
the preview float again. This choice lasts for the current attempt only.

Select **3 steps** through **8 steps** beside the button before opening
the example to try nested checks. At five steps, compare the cache list with
the wide routes table, enlarge Playwright and switch tabs with the arrow keys,
Home or End. The first tick finishes one Kafka wait. The next finishes the
remaining checks. Previews that cannot fit beside their nodes appear in Step
details. The sample uses simulated data and never opens a browser. With
**Keep view in URL** enabled, a copied link opens the same sample size and
camera position at the initial paused tick.

At **8 steps**, find the receipt export, log and depot checks in Step details.
Select **Verify depot** (labelled **Check** at distant zoom) on the graph to bring its evidence forward when space
permits. The displaced preview stays live in Step details.

**Trip diagnostics.** Choose **Preview diagnostics** in Step details to pause
three checks on the same trip. Advance three ticks to see command output, a
saved event filtered by trip number and a comparison with the submitted depot.
Select a finished node to inspect its result. To reproduce a failure, reset,
pick **CLI exit code 1**, **Log timeout** or **Depot mismatch** under **Trip
diagnostics** in Scenario and preview again. The
[mismatch example](http://localhost:4200/workflows/trip?camera=v1~diagnostics-check~LR~subflows~alternate~normal~10~trip-1-phase-4/trip-1-phase-4-checks~fit)
uses [synthetic observations](projects/demo/src/app/trip-diagnostics.ts).
No command runs and no service logs are read.

For one simulated check, choose **Preview browser step**, open **Feature readiness**
and advance three ticks. **Show simulated frames** enables browser previews during
playback. Collapse the group, pan the steps out of view or turn off **Options →
Previews near steps** to use Step details. When an enlarged preview cannot fit
beside a node it opens in a dialog. Press Escape to return. Trip uses the public
[activity previews component](#activity-previews) for both layouts.

### Local browser check

With the demo open and Playwright Chromium available locally, run this in another
terminal. Pass the exact local origin if you use a different host or port.

```sh
npm run demo:browser
# Example for a demo using a different port
npm run demo:browser -- http://127.0.0.1:4201
```

Open the Trip URL printed by the helper. Double-click **Feature readiness** to
see **Check legacy UI** beside the preview, or stay on the overview. In Step
details, choose **Run live check**. **Headed Playwright** opens a visible Chromium
window. Screenshots work in both modes. The first three steps are simulated.
Only the fourth step runs in Playwright. It checks the empty form, fills a depot,
then verifies the route. The simulation pauses after the check.

The [local helper](scripts/trip-browser.cjs) allows one check at a time on an
ephemeral loopback port. It accepts only the configured local demo origin. The
browser uses an offline [sample form](scripts/trip-entry.html) and fixed data.
No user-entered values, target URLs or browser profiles are sent to it. Close the
terminal with Ctrl+C when finished. Restarting the helper prints a fresh link.

The [demo host](projects/demo/src/app/trip-browser-preview.ts) allows 12 seconds
for launch and keeps only the latest action screenshot. It expires five seconds
after capture. A late update or success message cannot revive an expired check,
even when the browser delayed its timers in a background tab.

Opening the running readiness group or moving the preview to the sidebar keeps
the same stream. Cancellation, Reset or leaving readiness closes it. A retry
waits for the cancelled browser to close. It gets a fresh connection and
preview `id` while `nodeId` still points to the same step. Switching to the
simulation clears live images. A production host must redact sensitive content
before sending screenshots and correlate each stream with its run, path, step
and attempt. The library has no browser service or Playwright dependency.

### Built-in node overlays

These paint automatically from data you already pass — no extra inputs — but need the [Theming](#theming) CSS variables to show up in the right colour:

- **Selected ring** — around whichever node `[selectedNodeId]` (or a user click) points to.
- **Current ring** — a separate ring around `[currentNodeId]`, the live execution focus. Both rings use the same offset today, so a node that's simultaneously selected *and* current shows overlapping rather than nested rings.
- **Progress trace** — visible overall progress stays on the node border even when child steps start or finish. It matches the border width with a **2 CSS px minimum** on screen. Child rings are now 2.5 scene pixels wide at 70% opacity. The inspector uses the same child opacity for its bars. Its copy and drill-down icons are self-contained SVGs. When only one child is visible and overall progress is hidden, that child uses the border at full opacity. The percentage badge remains on the bottom right.
  - The trace, badge outline and inspector progress bar now use spring green (`#00ff7f`). Set `--mr-progress-color: var(--app-color-pass)` to reuse the previous palette or choose a darker colour on light backgrounds. Set `--mr-progress-min-width` to a CSS length to tune the border trace. Failed traces and their badge outlines use `--app-color-fail` (fallback `#f44336`).
  - By default rings show only on nodes that haven't finished (not `complete`, `failed` or `skipped`) and are above 0%. `[progressRings]="'always'"` draws every node with a progress value; `[childProgressRings]="false"` keeps only the overall ring.
  - Tokens: `--mr-progress-child-ring-opacity`, `--mr-progress-badge-fill`, `--mr-progress-badge-stroke`, `--mr-progress-badge-text`, `--mr-progress-badge-font-size`.
- **Subgraph corner badge** — a drillable node (resolved subgraph) gets a solid accent border plus a small "+" badge in its top-right corner, instead of a dashed outline.

Try **Subgraphs & groups → Child progress** at `/graph-interactions/subgraphs?scenario=progress`.
Compare the **Style** presets, then choose **Last step** and **Finished** to see the full success colour return.
Append `&style=front` for a darker front while child layers run. Other choices are `dim` (default),
`original`, `fill`, `pulse` and `gold`.
The optional pulse changes child ring brightness only and respects reduced motion.

To distinguish progress from completed layers, set these CSS variables on the viewer or an ancestor.

```css
mr-task-graph {
  --mr-progress-color: springgreen;
  --mr-progress-child-ring-opacity: 0.7;
  --mr-stack-progress-opacity: 0.32;
}
```

**Changed default.** While a running node has a visible progress ring, completed layers behind
it now use 32% opacity. Set `--mr-stack-progress-opacity: 1` for the previous full intensity.
Use `--mr-stack-progress-fill` and `--mr-stack-progress-stroke` to change the colours.
Failed layers and the finished stack keep their normal status colours.

**Optional front treatment.** The labelled front represents the whole subgraph. Each step has
a layer behind it. Set `--mr-stack-secondary-opacity: 0.32` (default 1) to dim the running
front shape only while a child layer is running. Each child keeps its highlight for its
entire turn, including the last one. The front returns to full intensity when no child
layer is running. Labels and progress rings
stay legible. Both opacity settings accept 0–1 and assume the standard status classes.

Double-click **Sync order** to see the same percentages inside. In Trip and Random graph,
the compact view also reports running children. Supply these fields on the parent node
in stable step order. The viewer draws the supplied values from the inside out.

```ts
const sync: MermaidRuntime.Node = {
  id: 'sync', title: 'Sync order', status: 'running',
  progressPercent: 50,                 // two of four steps complete
  activeChildNodeProgresses: [75, 25], // SQL on the inner ring, Kafka on the outer
};
```

## Subgraph drill-down

Nodes with an `subgraph` field (or resolved via `[subgraphResolver]`) are double-clickable to drill in. The viewer maintains a breadcrumb trail and emits `(graphPathChange)` so the host can mirror depth into browser history:

```typescript
onGraphPathChange(path: string[]): void {
  this.graphPath.set(path);
  window.history.pushState({ graphPath: path }, '');
}

// Restore on back/forward:
window.addEventListener('popstate', (event) => {
  const path = event.state?.graphPath ?? [];
  this.graphPath.set(path);
});
```

Then bind `[path]="graphPath()"` on `<mr-task-graph>` so the viewer reconciles to the restored depth.

## Inspector ref loader

To enable ref previews (inputs/outputs/logs/artifacts) in the inspector, provide `TASK_GRAPH_REF_LOADER`:

```typescript
import { TASK_GRAPH_REF_LOADER, TaskGraphRefLoader, TaskGraphRefRequest, MermaidRuntime } from '@daxur-studios/mermaid-runtime';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class MyRefLoader implements TaskGraphRefLoader {
  loadRef(request: TaskGraphRefRequest): Observable<MermaidRuntime.RefContent> {
    // fetch from your API
    return this.http.get<MermaidRuntime.RefContent>(`/api/refs/${request.runId}/${request.nodeId}/${request.refId}`);
  }
}

// In app.config.ts providers:
{ provide: TASK_GRAPH_REF_LOADER, useExisting: MyRefLoader }
```

When no loader is provided, the inspector hides the ref preview section gracefully.

## Building the library

The private [local capture archive](docs/local-packages.md) is optional for
building and testing. For narrated videos, restore the exact archive in
`ignore/packages/` before workspace installation. Capture also uses Chromium,
ffmpeg, ffprobe and local Kokoro speech through the configured CLI.
Run `npm run capture:check`, then `npm run capture:walkthrough`,
`npm run capture:random` or `npm run capture:titles`. Each run creates an isolated folder under
`ignore/stop-motion-runs/` with the MP4, contact sheet and transcript. Local review
exports can be kept in `artifacts/videos/`.

```bash
cd /path/to/mermaid-runtime
npm install
npm run build  # runs: ng build mermaid-runtime
```

Output lands in `dist/mermaid-runtime/`.

## Testing rendering and layout

During edits, use Node 22.12+ on the 22.x line and choose the smallest relevant check.

- `npm run test:logic -- group-route-geometry` runs the matching Vitest file. Omit the filter for all logic tests.
- `npm run test:affected` runs Vitest's experimental `--since-last-run` selection. The first run seeds the cache in this checkout. Subsequent runs select changed tests, tests that load changed modules and previous failures. An unchanged run can skip everything.
- `npm run ng -- test mermaid-runtime --watch=false --include=lib/graph-canvas/graph-canvas.component.spec.ts` targets a browser file relative to the project's source root. The Angular test builder uses Vitest with Playwright’s headless Chromium. Install the matching browser as in CI before the first run.

Import test helpers from `vitest` in both suites. Use `*.test.ts` for Node logic and `*.spec.ts` under the project's `src` directory for TestBed, DOM, SVG and rendering checks. The logic and affected commands omit type checking and browser tests. Run the full check before merging, especially after config, dependency or shared changes.

- `npm test` type-checks the logic tests and runs Vitest in Node and Chromium for both projects. CI uses this command.
- `npm run test:unit` runs the library tests. `npm run test:demo` runs the demo tests. Both type-check the shared logic tests.
- `npm run check:consumer` after a build compiles both viewer types with the optional peer hidden.
- `npm run test:e2e` starts the demo app and runs Playwright against the demo pages
  and the deterministic `/testing/layout-regression` route. Three local workers
  leave room for the live checks to launch a second browser. CI uses one worker.
- `npm run test:e2e -- media-previews.spec.ts browser-preview.spec.ts` checks GIF
  animation, video playback across tabs and sidebar moves, and live Playwright screenshots.
- `npm run test:regression` runs both unit targets and Playwright.
- `npm run test:e2e -- random-graph.spec.ts` runs fixed and fresh generated cases.
  Set `GRAPH_ROUNDS` to increase the five fresh large graphs in the loop.
  Use `npx --no-install playwright show-report` for the seeded screenshot attachments.
  Bounds, node counts, icons and outcomes are asserted independently of the images.
- `npm run test:e2e -- random-previews.spec.ts` checks concurrent steps across
  sizes and layouts. Set `PREVIEW_ROUNDS` to add consecutive seeds starting at zero.
  Run `node scripts/preview-gallery.mjs` afterwards and open `artifacts/graphs/previews.html`
  to compare saved screenshots. Pass the local demo origin as the first argument
  if it differs from `http://localhost:4200`. The gallery includes previous captures.

Install Playwright's Chromium build once after `npm install`:

```bash
npx playwright install chromium
```

The browser suite samples every animation frame during direction changes and
subgraph navigation. It fails on transient document/host scroll changes, host or
viewport movement, missing/duplicate visible SVGs, stale rapid renders, and a
render generation that never reaches `stable`. Failed CI runs retain the
Playwright report, screenshots, video, trace, and sampled DOM diagnostics.

For interactive debugging:

```bash
npm run test:e2e:ui
npm run test:e2e:debug
```

## Local development (build → pack → deploy)

Consumers install this library from a packed tgz (`file:./ignore/packages/daxur-studios-mermaid-runtime-<version>.tgz`
in their `package.json`), not a `file:` link to `dist/`, so a version-less tarball
change still needs its package-lock integrity hash updated.

`scripts/deploy.ps1` does the whole cycle — build, pack, copy the tgz into the
consumer, patch its lockfile integrity, reinstall, and verify the built package
contains the expected `mr-*` selectors:

```bash
npm run deploy                       # uses scripts/deploy.local.json if present
npm run deploy -- -ConsumerDir <path>  # or pass it explicitly
```

Create `scripts/deploy.local.json` (gitignored) for local convenience:

```json
{ "consumerDir": "D:\\path\\to\\your\\consumer-app" }
```

See `scripts/deploy.local.json.example` for the template.

## Repository

[github.com/daxur-studios/mermaid-runtime](https://github.com/daxur-studios/mermaid-runtime)
