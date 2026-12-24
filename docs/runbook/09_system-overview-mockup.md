# System overview mockup

Date: 2026-10-08. Status: mockup built in the demo; no library change. Source: user asked whether the current renderer can draw a microservice-style system overview (web apps, APIs, databases, Kafka, consumers, producers, queues) with health and descriptions, "a bit like a CMDB". Plan: [07 System visualisations](../plans/07_system-visualisation-options.md) (option A, with the shapes from [plan 12](../plans/12_node-kind-registry-options.md)).

## What was built (code-verified)

Demo page `/system-overview` ([page](../../projects/demo/src/app/pages/system-overview.page.ts), [synthetic data](../../projects/demo/src/app/system-overview-data.ts)): 22 items, 25 links, no library edits.

| Idea | Mapped onto |
| --- | --- |
| Item (service, topic, DB) | `Node`; description in `detail`, version/owner in `subtitle` |
| Kind of item | `Node.type` + `nodeKinds` (shape, icon, chip, tone), per-node chip via `decorations` |
| Health | `Node.status` (`healthy`, `degraded`, `down`, `maintenance`) via `statusStyles`; `degraded` needs one host CSS rule in [styles.scss](../../projects/demo/src/styles.scss) |
| Call / event | `Transition`, label = protocol (`REST`, `gRPC`, `produce`) |
| Layer or domain | `NodeGroup`; three views regroup the same inventory (by layer, by domain, async-only) |
| Consumer lag | `progressPercent` + `progressLabel` on a degraded consumer |
| Blast radius | Demo-side `simulateHealth`: a failed item degrades its sync callers and the consumers of a failed topic; async edges stop the spread toward producers |

## Findings

- **Current renderer is enough for a mockup** (user question answered: no new Mermaid diagram type needed to start). Status colours, kind shapes, health roll-up counts and the failure cascade all work.
- **By domain reads well** (checked in headless Playwright, 1600×1000): groups hold a mix of web, API, topic and DB, so Mermaid places them as a 2-D cluster map.
- **By layer reads badly**: one tall column of tiny boxes; group `direction: 'LR'` is ignored because nearly every node links outside its group (the limit in [runbook 05](05_group-layout-spike.md)). The group packing in `'auto'` is built for process steps, not architecture lanes. **Open:** a real swimlane arrangement (fixed rows or columns per group) would be a library feature.
- **Event flow view is only half useful**: dropping sync edges leaves the APIs group with two nodes. It needs "show neighbours of async edges" or edge styling rather than a node filter.
- **Zoom**: opens far out, so only chips show (far-zoom text). Items need their titles at that zoom for a map this size; `farLabel` can supply them (not tried).

## Gaps for a CMDB-style view (proposed)

| Gap | Why it matters | Cheapest next step |
| --- | --- | --- |
| Edge styling (dashed for async, colour by health) | Sync vs async is the main thing to read | Edge classes from a `Transition` field |
| Layer swimlanes | The classic architecture picture | Group arrangement `'lanes'` |
| Inspector fields (owner, version, SLO, links) | CMDB records are key/value, not one description | Host-supplied key/value rows |
| Group-level health roll-up | Collapse a domain to one box coloured by its worst child | Existing `subgraph` drill-down plus a roll-up helper (see [plan 11](../plans/11_node-progress-and-overlay-fixes.md)) |
| Legend | Kinds and health colours are unexplained | Generate from `nodeKinds` and `statusStyles` |
| Scale (hundreds of nodes) | Dagre degrades, per plan 07 | Aggregate by domain, drill into services |

## Validation

`npm run build` OK, `npm run demo:build` OK. Unit and e2e tests not run: no library code changed. Visual check by headless Playwright screenshots; no e2e spec added. Not committed.

## 2026-12-19 · Consumer styling experiment (in progress)

- **Proposed:** compare an atlas, an illustrated manuscript and an evolving material treatment on the same synthetic technology graph. Game meaning belongs to the demo fixture, not this library.
- **Code-verified:** existing shape, icon, chip, status, selection and far-label inputs can be composed by a consumer without changing defaults. The demo compiles; a queued headless run rendered three graphs and a denser fixture.
- **Open:** the captured fitted graph hides names behind era chips and the styles need more differentiation. A subsequent far-label change has not been visually verified. Camera continuity, status readability, mobile, trace interaction and narration remain unverified. The comparison is not ready for visual acceptance.
- **Local evidence:** `artifacts/tech-tree/` contains the uncommitted browser script and screenshots. Run the script through the machine test queue with the isolated host running to regenerate them.

## 2026-12-19 · Illustrated technology views

**User-reported.** Fitting a long graph into each narrow column made the first comparison illegible. Standard node borders and direction abbreviations felt like development tools.

**Code-verified.** The demo at `/tech-tree` measures one offscreen graph with GraphCanvas. After renderSettled, the demo uses minimapNodes to space fixed-size buttons by rank and lane. Each visible row uses GraphCamera, custom SVG connections and host controls. The direction icon shows the target orientation. The graph data, choices and artwork stay in the demo. No package or library defaults changed.

| Proposed direction | How | Cost and tradeoff |
| --- | --- | --- |
| Atlas | Map contours and restrained circular symbols | Easiest to scan, little sense of changing eras |
| Manuscript | Illustrated seals on parchment with dotted trails | More artwork per subject and less width for titles |
| Eras | Change plates, type and finishes by era | More styles to maintain, strongest sense of progression |

**Proposed.** Prefer Eras with the same status symbols throughout. For reuse, test an opt-in scene template with a fixed node footprint and measured node centres and edge routes. This would remove the extra measuring canvas and the demo's simplified routing. Keep the existing host control placement. Verify that a second consumer can draw different content, that cross-rank edges avoid nodes, and that changing status leaves layout and focus intact before exposing an API.

**Code-verified.** Production demo build passed with existing style budget and dependency warnings. All 105 browser tests passed on the isolated host, including wheel synchronisation, camera retention, a fork and join, 29 nodes, direction, fit and phone inspection. Compare uses the same horizontal slice in three rows. At 1540 × 944 the opening view shows five columns at 0.893 scale, compared with 0.496 for the whole 11-node tree. Below 0.35 scale the overview prioritises status symbols.

**Local evidence.** Rehearsed and rendered a 39.8 s narrated walkthrough. Reproduce with the installed Stop Motion UI CLI using `run demos/tech-tree.demo.mjs --fps 10 --out artifacts/videos/tech-tree --json` and a working local speech command. Set `DEMO_BASE_URL` to reuse a running host. This machine used a local speech adapter after the older helper produced no WAV. The 30 fps export exceeded temporary frame storage. The retained scenario rendered at 10 fps.

**Open.** Visual review, physical phone use and routing beyond this layered fixture. The example does not implement a game economy or general-purpose layout engine.

## 2026-12-19 · Theme selection and seals

**User-reported.** Keep all three themes if the upkeep stays small. Prefer Eras, then Atlas, then Manuscript. Vary the seal border by era and give the label more room.

**Code-verified.** The demo starts in Eras and remembers the last single theme in browser storage when available. Compare is temporary. All views use one fixture, selection, research choice and layout. Seven enamel colours and radial patterns distinguish Manuscript eras, independently of the status badge. New eras need a pattern and a colour. The 11 labels have a 7 px gap at unit scale. The connection SVG remains 2484 × 228 in the horizontal sample. No library API or package changed.

**Code-verified.** Production demo built with existing budget and dependency warnings. All 106 Chromium checks passed, including theme recall after Compare, distinct seal patterns, spacing, linked cameras, dense layout and phone-sized navigation. Local evidence only, regenerate with the Stop Motion UI command above for the updated six-scene, 34.4 s narrated walkthrough. The recipe now focuses on theme selection.

**Open.** Review the revised artwork. Physical devices and arbitrary graph layouts remain outside this sample.

## 2026-12-19 · Custom flowchart scenes

**User-reported.** All three themes were approved. Keep them visually stable and make the node and connector templates reusable.

**Code-verified.** [Custom scenes](../../README.md#custom-flowchart-scenes) share one structural Mermaid render. The layout directive reads node translations from detached SVG. The scene places Angular controls and SVG links. Removed the demo's hidden canvas, minimap measurements and route builder. An editable test host keeps focus and unsaved text across status changes. Existing viewers and package requirements are unchanged.

**Code-verified.** Matched 12 local captures against the preceding demo. The link SVG stayed 2484 × 228 and 2760 × 570 dense, or 584 × 1026 and 1500 × 1140 top-down. Measured node centres shifted less than 0.001 CSS px. Small raster differences remain. Repeat at 1540 × 944 with the chapter, fit, direction and density controls and at 390 × 844 in Manuscript. The recording command above produced a new 34.4 s narrated walkthrough.

**Code-verified.** Library and demo built with existing demo budget and dependency warnings. The strict consumer example and agent sync check passed. 187 library tests passed using system Chrome. One live preview expired during the shared browser run. All 106 passed in isolation with unchanged timeouts.

**Open.** Targets flat graphs with a common cell size. Long links clear intervening nodes but can share the same outside lane. The [interactive controls trial](../plans/01_interactive-e2e-slice.md) and use in a separate application remain open. Reverting this change restores the previous demo and removes the opt-in exports.

## 2026-12-24 · Garden example

**User-reported.** Asked for a nature-inspired custom node example with flowers and vines, plus a video.

**Code-verified.** `/custom-nodes/garden` draws ten flowers as Angular buttons and twelve links as twisted vines sampled along `edge.smooth`. Opening a bud grows its vines. A flower unlocks once all of its incoming vines arrive. Growth keeps all 22 existing elements, checked by the [garden tests](../../e2e/garden.spec.ts). A **Custom nodes** menu now leads to the garden and the technology tree. No library code changed.

**Code-verified.** `(settled)` fires before Angular draws the scene, so an immediate `fitAll()` could measure nothing. The page fits after the next render and the README says so. Phones flow downwards, with the card and camera buttons outside the map.

**Evidence.** Narrated recording with real motion. Run [garden.video.mjs](../../demos/garden.video.mjs) with Stop Motion UI 0.8 or newer. The installed 0.2.0 captures stills only.

**Open.** User review of the artwork. Physical phones untested.
