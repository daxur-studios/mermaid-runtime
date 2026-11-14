# Demo consolidation options

Date: 2026-11-05. Status: Done (Option B implemented and verified on 2026-11-05).

Source: [Runbook 12](../runbook/12_demo-consolidation-and-walkthrough.md). Related: [Plan 03 (work-style demos)](03_work-style-demos.md), [Plan 15 (ideal estate model)](15_ideal-estate-model.md), [Plan 16 (graph cards)](16_graph-card-options.md).

## Goal

Reduce the number of top-level demo choices while retaining distinct capabilities, deep links and regression fixtures. Keep changes within the demo app and its capture recipe.

## Options

### A — Group the existing routes

- **How:** Keep every page and route; replace the nine-link strip with a small set of expandable groups (Workflow, Graph layouts, System maps, Cards).
- **Cost:** Low; mostly shell navigation and responsive styling.
- **Gives up:** The nine destinations still exist as separate pages, and the duplicated Work/Scale entry remains visible inside its group.

### B — Curated demo areas (recommended)

- **How:** Use four primary areas: **Workflow lab** (Trip and Scale presets on the shared E2E page), **Graph interactions** (Fullscreen, Constrained, Subgraphs and Replay tabs), **System maps** (System overview and Estate tabs), and **Cards**. Keep current routes as compatibility entry points; `/testing/layout-regression` stays a test-only route.
- **Cost:** Medium; add area selectors around existing demonstrations, promote the Scale setting from route data, and cover the selectors and aliases in E2E.
- **Gives up:** One-click access to every demonstration; the new selectors need route-aware defaults so bookmarked pages still open the intended view.

### C — One Demo Explorer

- **How:** Put all demonstrations behind one scenario picker with presets and controls; keep Cards as a separate destination or a scenario inside the explorer.
- **Cost:** High; substantial shell and page-state rework, more dense controls, and broader route alias handling.
- **Gives up:** Some demonstrations' focused, full-screen presentation and the simple mental model of a dedicated page per capability.

## Recommendation

Choose **B**. It combines the related system views and graph interaction examples, promotes the existing Work/Scale route distinction into a meaningful preset, and keeps the card gallery focused. Compatibility routes and the layout-regression fixture preserve existing bookmarks and coverage.

## Decision

The user selected **Option B** on 2026-11-05. The four areas and compatibility routes are implemented, and the navigation/rendering suite and narrated walkthrough are verified; see [Runbook 12](../runbook/12_demo-consolidation-and-walkthrough.md).

## Open questions

- No route-organization decisions remain. The opening and closing screenshot hashes differ between captures, with minor pixel and elapsed-time label changes; the contact sheets show the same content sequence. The narration cache, transcript, and media metadata are stable. Revisit pixel-level frame identity only if that difference matters during user review.
