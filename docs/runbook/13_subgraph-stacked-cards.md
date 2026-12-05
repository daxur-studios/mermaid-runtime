# Subgraph stacked cards

Date: 2026-12-04. Status: Implemented (ready for user review in demo).

Plan: [Plan 18 — Subgraph stacked cards options](../plans/18_subgraph-stacked-cards-options.md).

## Request (user-reported)

The user asked to plan a **stacked view for subgraph nodes** in the outer graph view: stacked cards behind the main node, each progressively smaller (for example, a 4-step subgraph appearing as a 4-card stack).

## Code-verified baseline

- Subgraphs are resolved per node via `GraphCanvasComponent.resolveSubgraph(node)` (`subgraphResolver` input or inline `node.subgraph`).
- Outer-view subgraph affordances today are:
  - Corner `+` badge (`mr-node-subgraph-badge`).
  - Optional inline `54×54` mini-flowchart preview (`showSubgraphPreview`, default `true`).
- Shape overlays (`mr-node-decoration`) are added directly inside each `<g class="node">` and excluded from status/hover `!important` selectors, so inserting a stack `<g>` before the main shape (`insertBefore`) renders cleanly behind the node without triggering Mermaid re-renders.

## Locked-in design (user, 2026-12-04)

- **Front card:** Only card with text; keeps overall status styling, corner badge, and progress/selection rings tracing its shape.
- **Behind cards (1 per child step, up to ~50):** Empty cards styled identically to normal nodes (`done`, `running`, `failed`, `skipped`, default) — running child steps match normal running cards.
- **Back-to-front propagation:** Step 1 is the backmost (smallest, deepest) card, propagating forward toward the front card as execution progresses.
- **Real layout height + 3D perspective decay:** Exact stack height reserved in Mermaid's HTML label (zero clipping; arrows connect to the bottom of the stack). Deeper cards take progressively less height and taper narrower, naturally converging around ~69px for 50 steps.
- **Zero Mermaid re-renders on live status updates:** Post-render, `.label-container` shrinks to the front card height while stacked cards fill the reserved space underneath; live status changes only toggle CSS classes on the behind-card rects.

## Implementation (2026-12-04, code-verified)

- **Pure geometry & mapping:** Added `projects/mermaid-runtime/src/lib/graph-canvas/subgraph-stack.utils.ts` and `subgraph-stack.utils.spec.ts` (`SUBGRAPH_STACK_BASE_STEP_PX = 7`, `SUBGRAPH_STACK_DECAY_RATIO = 0.88`, `SUBGRAPH_STACK_MIN_SLICE_PX = 0.5`, `SUBGRAPH_STACK_MAX_CARDS = 50`, `SUBGRAPH_STACK_INSET_TO_STEP_RATIO = 0.55`, `SUBGRAPH_STACK_MIN_WIDTH_RATIO = 0.52`). Reserved heights: 2 steps = 14px, 4 steps = 24px, 10 steps = 43px, 50 steps = 69px.
- **Layout reservation & SVG rendering:**
  - Added opt-in `[showSubgraphStack]` input (default `false`) on `GraphCanvasComponent` and `TaskGraphComponent`.
  - Added `.nodeLabel:has(.mr-node-stack-spacer)` CSS Grid layout in `mermaid-theme.ts` so the bottom spacer reserves exact height below the label (with or without inline preview) without affecting width or vertical alignment of the front-card text.
  - Added `applySubgraphStack()` in `GraphCanvasComponent`: idempotently shrinks `.label-container` back to front-card height (recording original height in `data-mr-stack-original-height`), inserts `<g class="mr-node-subgraph-stack mr-node-decoration">` before `.label-container`, paints opaque `--mr-surface` backdrops behind each card and the front card so translucent status fills never bleed through, and updates behind-card status classes in place during `applyStatusClasses()` with zero Mermaid re-renders.
  - Updated `readNodeShapeBox()` to query `.label-container` before generic shapes so far-zoom overlays still measure the front card.
  - Added `--mr-stack-card-fill` and `--mr-stack-card-stroke` tokens and `.mr-stack-card` status rules in `graph-canvas.component.scss`.
- **Demo & tests:** Upgraded `/graph-interactions/subgraphs` (`subgraphs.page.ts`/`.html`/`.scss`) with a 2-, 4-, 10-, and 50-step stacked-cards showcase, live back-to-front `Step forward` / `Reset`, and toggles for stacked cards, inline preview, `TD`/`LR`, and dark/light themes. Added `e2e/subgraph-stack.spec.ts`.
- **Docs:** Updated `README.md` and `.claude/agents/use-mermaid-runtime.md`, and ran `npm run sync:agent-instructions`.

## Validation

- `npm run build` — passed.
- `npm run demo:build` — passed (note: pre-existing SCSS budget warning on `graph-canvas.component.scss`, now 21.51 kB vs 20 kB).
- `npm run test:unit` — **141/141 passed** (includes 6 new unit tests in `subgraph-stack.utils.spec.ts`).
- `npm run test:e2e` — **36/36 passed** (includes `e2e/subgraph-stack.spec.ts` verifying 2/4/10/50 card counts, 3D taper, zero node-envelope overlap, back-to-front status propagation with identical SVG id, and clean toggle-off).
- `npm run check:agent-instructions` — passed.

## Limits & open items

- Rectangular node shapes (`rect`, `rounded`, default) only; non-rectangular shapes (`diamond`, `hexagon`, `parallelogram`, `subroutine`) skip the stack rather than distorting their polygons.
- Subgraphs with >50 steps bucket into 50 cards (prioritising `running` > `failed` > `done` > `skipped` per bucket).
- Not yet tested in Daxur Daemon (consumer app) or visually reviewed by the user in light mode / `LR` direction.

## Default changed to `true` (2026-12-04, user-requested)

- User requested stacked cards to be enabled by default (`showSubgraphStack = input<boolean>(true)` on `GraphCanvasComponent` and `TaskGraphComponent`).
- **Consumer impact:** Existing hosts (including Daxur Daemon) that render drillable rectangular subgraph nodes will now automatically show the 3D stacked-cards view (with Mermaid reserving the stack height) unless they pass `[showSubgraphStack]="false"`. Non-rectangular shapes and nodes without subgraphs are unaffected.

## Next

User review at `npm run demo` (`/graph-interactions/subgraphs`) — check dark/light themes, `TD`/`LR`, and progress ring clearance over the top behind-card edge.
