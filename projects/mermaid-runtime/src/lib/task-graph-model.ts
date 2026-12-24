/**
 * Self-owned view model for the interactive task-graph viewer.
 *
 * PURPOSE: Give the graph viewer (`TaskGraphComponent` + `GraphCameraComponent`)
 * its own data contract so it depends on nothing daemon-specific. Every type here
 * is a deliberate structural *subset* of the daemon's `DaxurDaemonAPI.TaskRun*`
 * shapes, so a daemon `TaskRunNode[]` is assignable to `Node[]` with no adapter,
 * while any other node/workflow project can satisfy the same contract from its
 * own model.
 *
 * VALUE: This namespace is the seam that lets the viewer ship as a standalone
 * library. Nothing in here imports the daemon API; the only place the two models
 * are tied together is the type-only conformance check in
 * `task-graph-model.conformance.ts`, which breaks the build if they ever drift.
 *
 * See `docs/draft/033_task-graph-library-extraction.md` for the extraction plan.
 */
export namespace MermaidRuntime {
  /** Minimum identity for a custom scene. The title is a layout hint only. */
  export interface FlowchartNode {
    id: string;
    title?: string;
  }

  /** Centre spacing in scene pixels, including a gutter on each side of the artwork. */
  export interface FlowchartCell {
    width: number;
    height: number;
    /** Straight lead into each curve along the flow axis. Defaults to zero. */
    curveInset?: number;
  }

  /** A centre in unscaled scene coordinates. */
  export interface FlowchartPoint {
    x: number;
    y: number;
  }

  /** SVG path alternatives and an on-path anchor for a badge or label. */
  export interface FlowchartConnector extends FlowchartPoint {
    from: string;
    to: string;
    smooth: string;
    elbow: string;
  }

  /** One settled geometry shared by any number of Angular views. */
  export interface FlowchartLayout {
    width: number;
    height: number;
    positions: ReadonlyMap<string, FlowchartPoint>;
    connectors: readonly FlowchartConnector[];
  }

  /** Host-supplied visual evidence. Keep one video object per attempt to resume on remount. */
  export type PreviewMedia = {
    /** Trusted browser URL, including host-owned blob URLs and image data URLs. */
    src: string;
    /** Describe the action or result for screen readers and failed requests. */
    alt: string;
  } & (
    | { kind: 'screenshot' | 'gif' }
    | {
        kind: 'video';
        /** Optional still to show before playback. */
        poster?: string;
        /** Request muted playback unless reduced motion is preferred. Defaults to false. */
        autoplay?: boolean;
        /** Repeat a short recording. Defaults to false. */
        loop?: boolean;
      }
  );

  /** One active attempt and its host-owned content, independent of the graph model. */
  export interface ActivityPreview<T = unknown> {
    /** Stable and unique for the lifetime of this attempt, including across frame updates. */
    id: string;
    /** Anchor in the current graph level. Defaults to the attempt id. */
    nodeId?: string;
    /** Short, distinct tab label. */
    label: string;
    /** Longer description for the tab tooltip. Defaults to the label. */
    title?: string;
    /** Preferred screen-space shape. Defaults to compact. */
    size?: 'image' | 'list' | 'table' | 'compact';
    /** Supplied to the host's content template as its implicit value. */
    data: T;
  }

  /** Viewport centre as fractions of the graph dimensions, plus absolute zoom. */
  export interface GraphView {
    centerX: number;
    centerY: number;
    scale: number;
  }

  /**
   * Host theme family used to choose Mermaid's built-in render theme.
   *
   * PURPOSE: Keep the runtime independent from any one app's theme service while
   * still letting hosts tell the graph renderer whether it sits on a light or dark surface.
   *
   * VALUE: Daxur and other hosts can theme Mermaid output with one stable input, and
   * future custom themes can map down to the same light/dark contrast family.
   */
  export type MermaidThemeId = 'light' | 'dark';

  /**
   * Built-in graph canvas background effect, or a host-supplied CSS variable effect.
   *
   * PURPOSE: Keep decorative viewport backgrounds optional and host-controlled without
   * coupling the runtime to one product's visual design.
   *
   * VALUE: Library users can turn the effect off, choose a shipped preset, or set
   * `custom` and provide layered CSS through the `--mr-background-*` variables.
   */
  export type GraphBackgroundEffect = 'none' | 'grid-dots' | 'grid' | 'dots' | 'custom';

  /**
   * Which nodes draw their progress ring.
   *
   * PURPOSE: A ring on a finished node reads as a second border, and a 0% ring
   * shows a label with nothing to say.
   *
   * VALUE: `active` (default) draws rings only on nodes that haven't settled
   * (not complete, failed or skipped) and are above 0%; `always` keeps the
   * older behaviour of drawing any node with a progress value.
   */
  export type ProgressRingVisibility = 'active' | 'always';

  /**
   * Execution state of a single graph node.
   *
   * PURPOSE: Drive per-node status colouring without binding the viewer to one
   * project's fixed set of states.
   *
   * VALUE: The five built-in states autocomplete and match the daemon defaults,
   * while `(string & {})` keeps the union open so a consuming project can supply
   * its own states (e.g. `queued`, `blocked`) and map them via `statusStyles`.
   */
  export type NodeStatus =
    | 'undone'
    | 'running'
    | 'complete'
    | 'failed'
    | 'skipped'
    | (string & {});

  /**
   * Visual treatment for one execution status.
   *
   * PURPOSE: Let a host map its own status vocabulary to a CSS class (and label)
   * instead of the viewer hardcoding a fixed set of states.
   *
   * VALUE: A consuming project supplies a `statusStyles` map and the viewer
   * colours nodes accordingly; the built-in five are merely the default map, so
   * projects with extra states (`queued`, `blocked`, …) style them without
   * touching the library.
   */
  export interface StatusStyle {
    /** CSS class added to the rendered node element for nodes in this status. */
    className: string;
    /** Optional human-readable label for legends/inspectors. */
    label?: string;
  }

  /**
   * Map of execution status → visual treatment.
   *
   * VALUE: Open like {@link NodeStatus} — a host can override the defaults and add
   * its own states in the same object.
   */
  export type StatusStyleMap = Partial<Record<NodeStatus, StatusStyle>>;

  /**
   * How a drillable node's status is decided.
   *
   * VALUE: `auto` corrects a `failed` or `undone` parent whose inline `subgraph` steps
   * show otherwise. `resolved` also trusts graphs from `subgraphResolver`, for hosts whose
   * resolver always returns the same run. `host` shows exactly the status it was given.
   */
  export type SubgraphStatusMode = 'auto' | 'resolved' | 'host';

  /** A directed runtime edge between two nodes, with an optional label/condition. */
  export interface Transition {
    from: string;
    to: string;
    label?: string | null;
    condition?: string | null;
  }

  /** Outline shapes a node can be drawn with; see {@link NodeDecoration.shape}. */
  export type NodeShape = 'rect' | 'rounded' | 'diamond' | 'subroutine' | 'hexagon' | 'parallelogram';

  /**
   * How one kind of step looks: its shape, an icon, a chip and a tone.
   *
   * PURPOSE: Let a host say once what, for example, a database step looks like,
   * instead of building a {@link NodeDecoration} for every node of that kind.
   *
   * VALUE: The shape tells a reader the kind of step from far away; the icon and
   * chip tell the variant (poll or single call) up close. Status keeps the node
   * fill and ring, so a kind never competes with a status colour.
   */
  export interface NodeKindStyle {
    shape?: NodeShape;
    /**
     * A glyph drawn before the title. Either a Material icon name (for example
     * `'refresh'`, which needs the host to load the Material Icons font) or a
     * complete `<svg>` string, which is cleaned before it is drawn and takes the
     * text colour through `fill="currentColor"` or `stroke="currentColor"`.
     */
    icon?: string;
    /** A short word shown as a pill beside the command line, for example `'poll 5s'`. */
    chip?: string;
    /**
     * Colours the chip and icon. A name from the built-in set (`accent`, `violet`,
     * `teal`, `green`, `amber`, `rose`, `slate`), or any name the host defines with a
     * `.mr-tone-<name> { --mr-tone: <colour>; }` rule. Letters, digits and
     * hyphens only; anything else is ignored.
     */
    tone?: string;
  }

  /**
   * Per-node visual override supplied by the host.
   *
   * PURPOSE: Let a caller relabel a node or render it as a decision diamond
   * without polluting the execution model with view concerns.
   *
   * VALUE: Hosts keep their domain titles/shapes out of the node data and pass
   * them as a separate decoration map.
   */
  export interface NodeDecoration {
    displayTitle?: string;
    /**
     * 'subroutine' renders Mermaid's double-bracket "predefined process" shape —
     * the idiomatic fit for a node that calls out to another task/execution
     * rather than doing its own work.
     *
     * 'rounded', 'hexagon' and 'parallelogram' are for telling kinds of step
     * apart at a glance (e.g. a call vs an assertion vs a data step). They size
     * to the label like any other shape; the slanted ones lose a little text
     * width to their sides.
     */
    shape?: NodeShape;
    /** Overrides the kind's icon for this node; see {@link NodeKindStyle.icon}. */
    icon?: string;
    /** Overrides the kind's chip for this node; see {@link NodeKindStyle.chip}. */
    chip?: string;
    /** Overrides the kind's tone for this node; see {@link NodeKindStyle.tone}. */
    tone?: string;
    /**
     * A small corner dot the host can use for any per-node live cue (e.g. "this
     * node has an LLM call in flight") without the library knowing what the cue
     * means — see `GraphCanvasComponent.applyNodeBadge`.
     */
    badge?: NodeBadge;
  }

  /**
   * A small corner dot painted on a node's own shape, independent of `status`.
   *
   * PURPOSE: `status` is coarse (running/complete/failed/...) and shared across
   * every node in the graph via `StatusStyleMap`; a badge is a host-defined,
   * per-node overlay for anything finer-grained the host wants to signal —
   * the library only knows how to draw a dot, not what it represents.
   *
   * VALUE: One generic primitive instead of a growing list of single-purpose
   * boolean flags on `NodeDecoration` (`thinking`, `stale`, `blocked`, ...).
   */
  export interface NodeBadge {
    /**
     * Corner to anchor on. The built-in subgraph badge already owns `'topRight'`
     * (see `GraphCanvasComponent.applySubgraphBadge`); prefer `'topLeft'` to
     * avoid the two overlapping on a node that has both.
     */
    position: 'topLeft' | 'topRight';
    /** Any valid CSS `fill` value. Defaults to `--app-color-active` when omitted. */
    color?: string;
    /** Animates opacity/scale in a loop instead of rendering as a static dot. */
    pulse?: boolean;
  }

  /** Reference to structured input/output/context data stored outside the node. */
  export interface DataRef {
    id: string;
    kind: 'input' | 'output' | 'context';
    path: string;
    contentType?: 'application/json' | 'text/markdown' | 'text/plain' | string | null;
    summary?: string | null;
  }

  /** Reference to logs correlated with a specific node. */
  export interface LogRef {
    id: string;
    path?: string | null;
    eventId?: string | null;
    label?: string | null;
    summary?: string | null;
  }

  /** Reference to an artifact produced or inspected by a node. */
  export interface ArtifactRef {
    id: string;
    path: string;
    label?: string | null;
    kind?: string | null;
    summary?: string | null;
  }

  /** Ref group names the inspector can request a preview for. */
  export type InspectableRefKind = 'input' | 'output' | 'context' | 'log' | 'artifact';

  /** Any node ref that can point at a loadable preview. */
  export type InspectableRef = DataRef | LogRef | ArtifactRef;

  /**
   * Preview payload returned for a clicked node ref.
   *
   * PURPOSE: Carry bounded ref content into the inspector.
   *
   * VALUE: The viewer renders previews from this shape regardless of how the host
   * loads them (daemon HTTP route today, any `RefLoader` once the inspector seam
   * is cut — see the extraction plan).
   */
  export interface RefContent {
    refKind: InspectableRefKind;
    ref: InspectableRef;
    path: string | null;
    contentType: string | null;
    content: string;
    sizeBytes: number;
    truncated: boolean;
  }

  /**
   * A renderable graph node — the only required input shape for the viewer.
   *
   * PURPOSE: Describe a node with just the fields the viewer reads (identity,
   * status, edges, progress, optional drill-down refs, and optional nested graph).
   *
   * VALUE: A deliberate subset of `DaxurDaemonAPI.TaskRunNode`, so daemon nodes
   * pass straight in, while a leaner host can satisfy it without the daemon's
   * extra execution-record fields (timing, attempts, …).
   */
  export interface Node {
    id: string;
    title: string;
    status: NodeStatus;

    /**
     * Optional second line shown under the title, in a smaller monospace face.
     *
     * PURPOSE: Carry a short machine-readable line, such as a CLI call
     * (`mycli db-poll {{tripId}}`), that would make the title hard to scan.
     *
     * VALUE: Hosts keep a readable title and still show exactly what the step runs.
     * It is plain text: it is escaped, wraps like the title, and appears in full
     * in the inspector.
     */
    subtitle?: string | null;
    detail?: string | null;
    error?: string | null;

    /**
     * Optional display metadata shown in the inspector (kind + timing).
     *
     * VALUE: Mirrors the daemon's `TaskRunNode` fields so its nodes render full
     * detail, while leaner hosts may omit them — the inspector hides absent rows.
     */
    type?: string | null;
    startedAt?: string | null;
    endedAt?: string | null;
    durationMs?: number | null;

    dependencies?: string[] | null;
    transitions?: Transition[] | null;
    progressPercent?: number | null;
    progressLabel?: string | null;
    activeChildNodeProgresses?: number[] | null;
    inputRefs?: DataRef[] | null;
    outputRefs?: DataRef[] | null;
    contextRefs?: DataRef[] | null;
    logRefs?: LogRef[] | null;
    artifactRefs?: ArtifactRef[] | null;

    /**
     * Id of a subgraph this node drills into (host-resolved, daemon-compatible).
     *
     * VALUE: Lets a high-level node point at a child graph the host supplies
     * separately (via a resolver), matching the daemon's existing `subgraphId`.
     */
    subgraphId?: string | null;

    /** Optional label for the referenced/inline subgraph (e.g. shown on the node). */
    subgraphLabel?: string | null;

    /**
     * Inline child graph for self-contained, arbitrarily-nested subgraphs.
     *
     * PURPOSE: Allow a node to carry its own nested nodes/transitions directly,
     * so the viewer can enter/leave and minify-preview it without a separate
     * resolver call.
     *
     * VALUE: Hosts that already hold the full nested structure (the common case
     * outside the daemon) get nesting for free; the daemon path can keep using
     * `subgraphId` + a resolver instead. Optional, so daemon nodes (which omit
     * it) still satisfy this contract.
     */
    subgraph?: Graph | null;
  }

  /**
   * A named cluster of nodes rendered as a bordered box via Mermaid's native
   * layout clustering.
   *
   * PURPOSE: Let a host visually differentiate related nodes (e.g. every 5th node
   * of a long chain) and, via `direction`, let the layout engine actually compact
   * them into rows/columns instead of one long line.
   *
   * VALUE: Membership lives here, not on `Node`, so grouping is a pure view
   * concern — consistent with `NodeDecoration`/`StatusStyleMap`. This is
   * deliberately unrelated to `Node.subgraph`/`subgraphId` below: a group stays
   * visible in the same view (it never replaces it), while a node's `subgraph` is
   * a separate child graph the viewer drills into.
   */
  export interface NodeGroup {
    id: string;
    label: string;
    /** Ids of the member nodes, at this graph's level. A node belongs to at most one group. */
    nodeIds: string[];
    /**
     * Internal layout direction for this group's members. When omitted, the
     * viewer picks one (see {@link GroupArrangement}): the outer flow direction
     * for independent groups, across the flow for groups chained to others.
     *
     * NOTE: Mermaid/dagre draws an edge that crosses into or out of a cluster
     * whose `direction` differs from its parent's from the cluster's border, not
     * from the actual node. The viewer redraws those edges from step to step
     * (unless `groupArrangement` is `'mermaid'`), whether the direction came
     * from here or was chosen by the viewer.
     */
    direction?: 'TB' | 'BT' | 'LR' | 'RL';
  }

  /**
   * How the viewer arranges *independent* groups — groups with no edges to
   * nodes outside themselves (e.g. parallel trips, one-subflow-per-item runs).
   *
   * PURPOSE: Mermaid's default lays independent groups out in one long strip
   * (and flips each group's inner direction). This setting packs them so the
   * graph uses the viewport in two dimensions.
   *
   * - `'auto'` (default): each group's nodes flow in the graph's direction,
   *   groups line up across it, and wrap into lines sized so the whole graph
   *   fits the viewport at the largest zoom. Re-evaluated only when the
   *   viewport's aspect ratio changes substantially.
   * - `{ groupsPerLine: n }`: same, but always `n` groups per line.
   * - `'mermaid'`: legacy behaviour — Mermaid's own placement, no wrapping, and
   *   no direction chosen for groups.
   *
   * Groups wired into each other (a chain of phases) are not wrapped, but with
   * `'auto'` or `{ groupsPerLine }` their steps run across the flow so the chain
   * stacks as short rows/columns instead of one long strip (see {@link GroupFlow}
   * for which way each group runs), and the arrows between them are redrawn from
   * step to step.
   *
   * VALUE: A group's own `direction` always wins, so hosts can still pin a
   * specific look.
   */
  export type GroupArrangement = 'auto' | 'mermaid' | { groupsPerLine: number };

  /**
   * Which way the steps inside each group of a chain run, from one group to the next.
   *
   * PURPOSE: Groups wired one after another stack as short rows (or columns).
   * This chooses between a snake and a repeating sweep.
   *
   * - `'alternate'` (default): each group runs the opposite way to the group
   *   before it (a snake). The last steps of one group sit next to the first steps
   *   of the next, so the arrow between groups is short and straight.
   * - `'same'`: every group runs the same way, so every row reads left to right
   *   (or every column top to bottom). The arrow between groups sweeps back to
   *   the start of the next one.
   *
   * VALUE: Both keep the arrows between groups on the real steps (see
   * `GroupArrangement`); hosts pick the look that suits how their users read the
   * flow. Has no effect with `groupArrangement: 'mermaid'`, or on a group that
   * sets its own `direction`.
   */
  export type GroupFlow = 'alternate' | 'same';

  /**
   * A self-contained graph: the top-level viewer input and the shape of any
   * nested subgraph.
   *
   * PURPOSE: Give nesting one recursive type, so a subgraph is just another graph.
   *
   * VALUE: The viewer's enter/leave navigation and minified subgraph preview both
   * operate on `Graph` at any depth without special-casing levels.
   */
  export interface Graph {
    nodes: Node[];
    transitions?: Transition[] | null;
    /** Optional node groups at this graph's level (see {@link NodeGroup}). */
    groups?: NodeGroup[] | null;
  }

  /** The kind of timeline events recorded during a graph execution. */
  export type ExecutionEventKind = 'node-started' | 'node-ended' | 'edge-traversed';

  /**
   * One timeline event in a graph's execution history.
   *
   * VALUE: Deliberate structural subset of DaxurDaemonAPI.TaskGraphExecutionEvent.
   */
  export interface ExecutionEvent {
    /** 1-based position in execution order. */
    seq: number;
    /** ISO timestamp the event occurred. */
    at: string;
    kind: ExecutionEventKind;
    nodeId?: string | null;
    edgeId?: string | null;
    status?: NodeStatus | null;
    detail?: string | null;
  }
}
