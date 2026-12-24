# Automatic group status

Date: 2026-12-24. Status: Implemented, awaiting user review.

Plan: [Plan 11 — Node progress and overlay fixes](../plans/11_node-progress-and-overlay-fixes.md) (related roll-up work).

## Request

- **User-reported.** When a step fails in a long run, finished group steps turn red. A photo of a host app showed red front cards with green step cards behind them.
- **User-reported decision.** The library should handle this automatically, so hosts need no roll-up code of their own.

## Finding

- **Code-verified.** The viewer coloured a drillable node only from the status the host sent. Step cards used the steps' own statuses, so the two could disagree.
- **Open.** The host's code was not available. That it marks unfinished groups failed when the run stops is a guess.

## What changed

- `resolveSubgraphStatus` and `correctSubgraphStatuses` ([source](../../projects/mermaid-runtime/src/lib/graph-canvas/subgraph-status.utils.ts)) apply the rule in the [README](../../README.md#automatic-group-status). They never change host data.
- New `subgraphStatus` input: `'auto'` (default), `'resolved'` or `'host'`. It is on the viewer, canvas, preview and card.
- Run counts, the banner, `runSettled`, arrows, minimap and inspector use the corrected status.
- Demo: Subgraphs & groups, scenario **Stopped run** (`/graph-interactions/subgraphs?scenario=stopped`).

## Choices

| Choice | Reason |
| --- | --- |
| `running` is never corrected | A host may add steps later. Turning it green early could fire `runSettled` too soon |
| A failed group with its own `error` stays red | The group itself can fail although every step passed |
| A failed group with unfinished steps stays red | The run stopped inside it |
| Resolver graphs are not trusted by default | A resolver may return a linked task's graph from another run |
| Replay is not corrected | Steps hold their final statuses, which would show results too early |

## Impact on existing hosts

**This changes default output.** Drillable nodes with inline steps can change from `failed` or `undone`. `[subgraphStatus]="'host'"` restores the old output. Daxur Daemon's task pages use a resolver, so they are unchanged by default. Its workflow scenarios use inline subgraphs and follow the new rule.

## Limits

- A host that copies the run's error onto every group keeps them red.
- In `'resolved'` mode, a resolver corrects the visible level and the one below. Deeper levels use inline steps.
- `mr-graph-preview-simple` and `mr-graph-preview-mermaid`, used directly, show statuses as given. `mr-graph-preview` corrects them.

## Validation

- **Code-verified.** Library and demo builds passed. Unit tests passed: 206 library, 33 demo.
- **Code-verified.** The new [browser test](../../e2e/subgraph-status.spec.ts) passed, including no Mermaid re-render when the mode changes.
- **Code-verified.** The full browser run passed 102 of 104. Two live checks in `browser-preview.spec.ts` failed on a shared, busy machine. One passed on a rerun. The immediate retry test failed again under load, then passed 3 of 3 on both `main` and this branch with the machine to itself. Its deadlines are sensitive to load.
- **Open.** Not tried in the reporting host app.
