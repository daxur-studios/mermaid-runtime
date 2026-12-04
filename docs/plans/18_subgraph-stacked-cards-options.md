# Subgraph stacked cards — options & plan

Date: 2026-12-04. Status: Done.

Source: [Runbook 13 — Subgraph stacked cards](../runbook/13_subgraph-stacked-cards.md). Related: [11 Node progress and overlay fixes](11_node-progress-and-overlay-fixes.md), [12 Node kinds](12_node-kind-registry-options.md).

## TL;DR

Show subgraph nodes in the outer view as a **3D perspective stack of empty receding cards** behind the main node, with real layout height reserved in Mermaid so nothing clips. Only the front card carries text, overall status, and progress/selection rings; each child step gets an empty behind-card styled identically to normal nodes, ordered **back-to-front** so status propagates from the deepest card toward the front.

## Question

How should a node that drills into a subgraph visually communicate its nested steps in the outer view using a stacked-cards look, without colliding with edges, neighboring nodes, or existing overlays (progress rings, selection outline, corner badge)?

## What exists today (code-verified)

- `GraphCanvasComponent.resolveSubgraph(node)` resolves a node's child `MermaidRuntime.Graph` via `subgraphResolver` or inline `node.subgraph`.
- In the outer view, a subgraph node currently shows:
  - A small `+` circle badge at top-right (`mr-node-subgraph-badge`).
  - An optional `54×54` inline mini-flowchart preview (`showSubgraphPreview`, default `true`), reserved in the label HTML before Mermaid measures the node.
  - Optional progress ring (`+5px` outward) and per-running-child rings (`+4px` each), plus selection/current outline (`+12px` outward).
- All SVG overlays carry `mr-node-decoration` (`NODE_DECORATION_CLASS`) so node-level status/hover CSS (`:not(.mr-node-decoration)`) does not accidentally repaint them.
- Status updates toggle DOM classes in `applyStatusClasses()` and **never** re-render Mermaid.

## Options

### A — Tapered SVG card stack behind the node (neutral depth cue)

Insert `k` tapered SVG shapes behind the node's main shape (`nodeElement.insertBefore(stackGroup, shapeEl)`), where `k` reflects the subgraph's step count up to a cap (e.g. max 4–5 cards). Each deeper card is slightly narrower and stepped further out, with gently fading opacity in the active theme's neutral surface/border tokens.

- **How:** Pure helper computes the stacked rects/polygons from the main shape's geometry; rendered in `applyStatusClasses()` / post-render decoration pass with `mr-node-decoration`.
- **Cost:** Small–medium. One geometry helper, SVG insertion + update, SCSS tokens (light/dark), unit + E2E tests, demo toggle.
- **Gives up:** Doesn't show which child steps are done/running/failed from the outer view — purely communicates "this is a subgraph of ~N steps".

### B — Status-tinted tapered SVG card stack (live per-step colours)

Same receding tapered SVG stack behind the main node as Option A, except each card carries the status class (`done`, `running`, `failed`, `skipped`, or undone) of its corresponding child step (or a proportional/representative slice when step count exceeds the visual cap, plus an optional `+N` indicator or count badge).

- **How:** Same geometry helper as A, plus a small pure mapper from `subgraph.nodes` → stack card descriptors (count, status class per layer). Status changes update card classes in place during `applyStatusClasses()` — zero Mermaid re-renders.
- **Cost:** Small–medium (marginal extra over A).
- **Gives up:** Slightly busier visually if a subgraph has mixed statuses; may need a subtle border/tint balance so cards don't overpower the main node's own status fill. (Neutral mode from Option A can still be a simple styling option.)

### C — Layout-reserved stack (Mermaid measures the full stack envelope)

Bake extra bottom/top padding into the node's Mermaid label (similar to `RESERVED_LABEL_CONTENT_SIZE` for `subgraph-preview`) so Mermaid/dagre reserves layout space for the full stack and attaches edges to the outer envelope.

- **How:** Structural Mermaid source changes when a subgraph's step count changes; inner card is drawn smaller inside the padded box.
- **Cost:** High. Coupling stack depth to Mermaid source means adding/removing a child step triggers a full structural re-render; breaks `shape-offset.utils` assumptions (progress rings and selection outlines would wrap the whole stack instead of the main card); inflates node footprints in dense graphs.
- **Gives up:** Compact layout, clean ring alignment around the main card, and cheap non-structural updates.

### D — Fixed 2-card "deck" silhouette + count pill

Always draw a fixed 2-card silhouette behind any subgraph node regardless of step count, paired with a small numeric pill (e.g. `4`).

- **How:** Fixed 2-layer SVG group behind the main shape + text pill.
- **Cost:** Small.
- **Gives up:** Loses the at-a-glance visual feel of "a 4-step subgraph looks deeper than a 2-step subgraph" that the user specifically asked for.

## Locked-in Spec (user, 2026-12-04)

- **Front card:** Carries the subgraph node's text (title, subtitle, chip, icon), overall status styling, corner badge, and progress / selection rings tracing the front card's shape.
- **Behind cards (1 per child step, up to ~50):** Empty `<rect>` cards behind the main shape, styled with the **exact same status classes** (`done`, `running`, `failed`, `skipped`, default) as normal nodes so currently running child steps look just like running nodes.
- **Back-to-front propagation:** Child step 1 maps to the **backmost** (smallest, deepest) card; execution visibly propagates forward toward the front card as steps complete.
- **Real layout height in Mermaid:** Reserve the stack's exact height via an empty bottom spacer `<div>` inside the node's Mermaid HTML label (same pattern as `subgraph-preview`). Mermaid/dagre arranges neighboring nodes and attaches arrows cleanly to the bottom of the stack — **zero clipping**.
- **3D perspective decay (no small cap):** Each deeper card takes progressively less height and tapers narrower (geometric decay, e.g. `step_k = baseStep * r^(k-1)` with `r ≈ 0.86`, naturally converging toward a ~50px horizon for 50 steps; stop adding DOM layers once a slice drops below ~1px or at 50).
- **Front-card rings & live updates:** Post-render, `.label-container` shrinks back to the front card's own height while the stacked SVG cards fill the reserved space underneath. Progress rings (`fill: none`) and selection outlines trace the front card automatically, and live child status updates toggle SVG classes in `applyStatusClasses()` with **zero Mermaid re-renders**.
- **Additive input:** New opt-in input on `GraphCanvasComponent` and `TaskGraphComponent` (e.g. `showSubgraphStack`, default `false` initially so existing hosts are unaffected; independent of `showSubgraphPreview`).

## Minor visual checks during demo review

- Verify how the thin bottom stroke of the progress ring (`+5px`) and selection outline (`+12px`) looks over the top behind-card edge in dark and light themes.
- Confirm whether `showSubgraphPreview` should default off when `showSubgraphStack` is enabled in the demo, or stay independently toggleable.

## Proposed implementation slices (after decisions)

1. **Pure geometry & stack-model helper** (`subgraph-stack.utils.ts` + unit tests): computes tapered card rects/polygons (direction, step offset, width shrink, opacity, cap, optional per-card status class) from the main node shape geometry.
2. **SVG rendering & live status sync** in `GraphCanvasComponent` + `graph-canvas.component.scss`: insert `<g class="mr-node-subgraph-stack mr-node-decoration">` before the main shape; update on render and `applyStatusClasses()`; expose additive input on `GraphCanvasComponent` and `TaskGraphComponent`.
3. **Demo & visual verification**: add a toggle/showcase in the demo app (`npm run demo`) with 1-, 2-, 4-, and 10-step subgraphs in both `TD` and `LR`, dark and light themes; add Playwright E2E checks verifying DOM geometry, status class sync, and non-overlap.
4. **Docs & consumer check**: update `README.md`, `.claude/agents/use-mermaid-runtime.md`, run `npm run sync:agent-instructions`, and record measured visuals in [Runbook 13](../runbook/13_subgraph-stacked-cards.md).
