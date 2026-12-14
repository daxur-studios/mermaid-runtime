---
type: Plan
title: Make the runner dependable and the demo easier to follow
description: Proposed order for package checks, navigation, live evidence and agent examples.
timestamp: 2026-12-12T18:00:00Z
status: in-progress
document_id: plan-019
record: /docs/engineering-records/019_runner-review.md
tags: [runner, demo, camera, testing]
---

# Runner reliability and demo direction

Status: In progress. [Release 0.2.0](../engineering-records/019_runner-review.md#2026-12-14--release-preparation) is on npm. [Media previews](../engineering-records/019_runner-review.md#2026-12-14--media-previews) are implemented locally after that release. [Desktop consumer checks](../engineering-records/019_runner-review.md#2026-12-13--angular-consumer-checks) used synthetic runs. Production evidence remains open. Mobile refinement is lower priority. [Session ledger](../runbook/00_index.md)

**Recommendation.** Fix the defects that can mislead a runner or block a new installation. Then make the existing Trip page demonstrate one run, including a failed wait and its evidence. Keep the other examples accessible for focused experiments.

## 1. Protect the runner

- [x] Prevent historical playback from triggering live completion actions. Separate pulse suppression from replay mode in the demo. Test end, rewind, end again, then a real run that must settle exactly once.
- [x] Fix returning to an oversized overview even with no manual zoom. Compare rendered bounds to the usable viewport after the camera settles. Cover both directions, nested returns and the clipped phone layout before adding view persistence.
- [x] Make capture tooling optional and add the strict consumer, demo build and demo tests to CI.
- [x] Verify a fresh install with an empty cache and no private archive.
- [x] Verify the hosted CI workflow with no private archive.
- [x] Use the Mermaid configuration schema from a required peer. Check both viewers and the config in a strict TypeScript consumer without the optional Markdown peer.
- [x] Compile the activity preview example from the README against the built package with strict Angular template checks. Check the shipped skill has the same template.
- [x] Compile the shared viewer and packaged host adapter separately and check the documented required peer ranges.
- [ ] Extend downstream compilation to the inspector, grouping and ref loader examples.
- [x] Reconcile breadcrumbs, selection, menu, rendered graph and path when the root changes. Test switching scenarios while two levels deep, stale paths, and valid paths that arrive before graph data. Keep status ticks free of navigation events.
- [x] Retain each inline thumbnail SVG across status changes. Apply classes to the correct Mermaid IDs and discard stale asynchronous results. Test child SVG identity, colours and hiding the preview.
- [x] Settle an empty canvas without a parser error and clear stale SVG and minimap state when asynchronous data is removed.
- [x] Force out-of-order inline thumbnail responses during rapid switches, including a return to the first structure.
- [x] Give replay demo edges stable IDs. Show fallback text for missing metadata.
- [x] Check retry timestamps, pause, speed changes, seeking, parallel focus and recorded elapsed time.

## 2. Keep the user's place

Existing inputs and outputs cover the path. The viewer now lets hosts read and restore a manual view after rendering. These were the alternatives.

| Option | How | Cost | Gives up |
| --- | --- | --- | --- |
| A. Fit each level | Fit on enter and exit, optionally centre the returning parent node | Low | Manual framing is lost |
| B. Remember each path | Opt-in session memory by graph identity, full path, layout and direction. Host can read and restore view state | Medium | Cross-device sharing requires a host adapter |
| C. Host controls every view | Host stores all path and camera snapshots, keyed by history entry | High | Each host owns timing, validation and feedback-loop prevention |

**Selected B for local implementation.** Keep current defaults for existing consumers. Save the view before leaving. Fit a new flow or unseen child once after layout settles. Restore a known view on return, including breadcrumb jumps. Refit if bounds changed enough to hide the graph. Keep Pause or Resume in place. Treat a new execution separately from a status update.

- [x] Unit-test repeated IDs under different parents, eviction, invalid transforms, resized viewport and late path data. Test manual pan, zoom, return and reset in Trip and nested breadcrumb jumps on the Subgraphs page.
- [x] Check browser Back and Forward and manual framing after resizing while away from the level.
- [x] Offer URL support in the demo host. Encode a version, safe graph key, path segments, direction, normalized centre and clamped zoom. Push history on navigation, replace after manual movement settles, preserve unrelated parameters and skip automatic follow ticks. Reject stale or malformed views. Omit run data and sensitive labels.
- [x] When following, frame concurrent waits together if readable. Otherwise keep a stable focus with a count of other active steps. A manual gesture pauses follow until resumed.

## 3. Show one useful run

Retain [the four demo areas](17_demo-consolidation-options.md) and existing URLs. Choose the first experience before implementing a layout.

| Option | How | Cost | Gives up |
| --- | --- | --- | --- |
| A. Simplify Trip | Keep scenario, Run/Pause, Reset and Follow in view. Move layout, cadence, random generation and styling into settings | Low | Some lab toggles need another click |
| B. Guided incident | Start at a failed SQL wait with a replayable lead-up and evidence | Medium | Less useful as an immediate live-run example |
| C. Recipe gallery | Start on selectable cards for browser, database, messaging and checks | Medium | Another decision before seeing a running graph |

**Selected approach (2026-12-12).** Simplify Trip while keeping Random graph one click away. Preserve the Scale lab, all routes and advanced controls. Pair manual exploration with reproducible cases, a generated browser loop, screenshot attachments and narrated demonstrations.

- [x] Keep size and seed visible. Add tool-specific failures and direct access to the result. Preserve the generated case in the demo URL.
- [x] Check generated step types, node bounds, status updates and thumbnail identity in the test suites.
- [x] Verify both narrated recipes with the new controls and publish local playback evidence in the session record.

**Remaining ideas for A.** Keep the graph and active step readable at laptop width. Use a dismissible details sheet on small screens. Keep a selected step pinned while other steps advance. Offer success, timeout and retry presets. Include a concise copyable Angular example for each with synthetic inputs, expected output and a test link.

| Step | On the graph | In details |
| --- | --- | --- |
| Playwright | Action and captured frame age | Temporary preview while running, explicit unavailable or stale state, failure trace link if supplied |
| SQL read or write | Operation, row count when known | Expected and actual counts, duration, redacted parameters |
| SQL poll | Attempt number and elapsed time against timeout | Condition, last observation, next retry. Use a percentage only for measured progress |
| Kafka | Subscribing, ready, waiting, matched or timed out | Correlation alias, matched count and last event time. Show readiness before the triggering action |
| CLI | Command name, duration and exit code | Redacted arguments and bounded output tail |
| Log check | Match count and window | Last matching line with context and source time |
| Assertion | Pass or fail and short reason | Expected versus actual values and the producing step |

- [x] Show synthetic CLI output, log matches and expected versus actual values in parallel. Keep final evidence in Step details after the previews close.
- [x] Start with a fixed preview slot in the existing details area and synthetic frames. Show both waits when SQL and Kafka run together.
- [ ] Compare [live card placement](#live-card-placement) with inline content using [plan 04](04_rich-node-content-options.md). Avoid reserving room on every node. Keep headed mode and capture availability independent.
- [x] Prove real screenshots in the existing details slot with a bounded, offline Playwright check. Keep simulated frames separate from headed mode. Exercise cancellation and out-of-order responses.
- [ ] For production sessions the host supplies sanitised snapshots per action. Accept only the latest frame for the current run, path, step and attempt. Stop capture on exit, cancellation or completion. Hide the live image and clear stale frames. Replay uses recorded evidence only.
- [x] Test the local demo's [parallel waits, keyboard navigation and narrow screens](../../e2e/parallel-previews.spec.ts) and [timeouts, cancellation, retry and delayed frames](../../e2e/browser-preview.spec.ts). Verify no SVG replacement on frame or status changes.
- [ ] Keep a selected step readable as other steps advance. Check a dismissible Step details view on phones. Use [plan 01](01_interactive-e2e-slice.md) for interactive controls and [plan 06](06_live-run-observability-options.md) for transport alternatives.

### Live card placement

**Proposed, 2026-12-13.** [Review](../engineering-records/019_runner-review.md#2026-12-13--live-card-placement) · [Rendering alternatives](04_rich-node-content-options.md). The viewer should help someone watching a run connect evidence to a step. A host with an existing sidebar should be able to show the same evidence there.

| Approach | How | Cost | Trade-off |
| --- | --- | --- | --- |
| Details only | Render a standalone activity card in the host's panel or the canvas detail slot | Low | Eyes travel between the node and the screenshot |
| Inside the node | Reserve a thumbnail area when laying out eligible nodes | Medium | Larger graphs even when idle, tiny text at low zoom |
| One bubble per active step | Place a fixed-size card by each node in the viewport overlay | High | Simultaneous steps compete for space and can obscure the flow |
| One focused bubble plus optional details | Anchor the watched step and use compact indicators for other activity. Let hosts reuse the card anywhere | Medium | Comparing full previews requires opening details |

**Recommendation for a demo trial.** Try [adaptive grouping](#parallel-previews) before defining a public API. Split rendering from execution. The host owns one stream per attempt and supplies content. The canvas handles positioning. A standalone Angular card or template can also render in an app's own panel without the canvas. Keep the existing details layout available.

- Show the current action and frame at a readable screen size. Start beside the running step. Prefer the user's chosen active step and hold it until it finishes or the user switches. Frame arrivals never move focus.
- Try above, below and either side. Avoid nodes, progress traces, graph controls and clipping. Prefer clear edges. Keep the last valid side during camera motion. Never move the graph to make room. Collapse to a small accessible indicator when crowded or zoomed out. Hide the bubble when the anchor leaves view. At a collapsed parent show a count with drill-down.
- Let keyboard and pointer users switch active previews. Keep controls and history available separately. A dismissed bubble stays dismissed for the attempt. Hiding a visual must leave execution alone. On completion, clear the live image and leave any failure evidence in details.
- Compare a single real browser step, two concurrent waits and a dense random graph. Check pan, zoom, resize, subgraph entry and return, focus retention, cancellation, stale frames, no duplicate streams and unchanged SVG identity. Test with and without a host panel.

**Trial.** Open automatically in Trip when there is space. **Options → Previews near steps** lets the viewer choose details only.

### Parallel previews

**Proposed after a [two-step experiment](../engineering-records/019_runner-review.md#2026-12-13--parallel-previews).** Both steps keep their running colour. An outline and a single pointer identify the selected tab's node.

| Approach | How | Cost | Trade-off |
| --- | --- | --- | --- |
| One preview | Show one step and clickable indicators on the others | Low | Can't watch two results at once |
| Always grouped | Use one fixed tab strip for all active previews | Medium | Wastes spare space and can group distant nodes |
| Adaptive grouping | Keep independent cards where they fit. Merge only nearby cards that compete for space | Higher, needs stable placement and focus management | A comparison may become a tab switch after a zoom |
| Host panel | Send displaced previews to the app's existing details area | Medium, needs a host slot | Makes the relationship to the step less obvious |

**Selected for the [Trip trial](../engineering-records/019_runner-review.md#2026-12-13--trip-preview-trial).** Adaptive grouping for two concurrent steps. Use the host panel when no clear anchor fits. The following are goals for wider adoption.

- A step without useful evidence gets no bubble or tab. Let content suggest a preferred and minimum size in screen pixels. Preserve image aspect ratio, cap a list's height and scroll inside it, and allow a wide table to scroll horizontally.
- Enlarging one preview gives it priority. Keep the group bounds and tab order stable while switching. Move the pointer and outline together. Use a short step label when tool names repeat. Keep scroll position per attempt.
- Follow the camera during a gesture. Reconsider grouping once movement settles. Require extra clearance to split again. Keep a manually enlarged group together until restored. Incoming frames and new rows never trigger regrouping.
- Avoid pointing at an unrelated node when targets separate or leave view. Prefer a labelled panel with a way back to the step. Do not pan automatically. Keep the selected tab through updates and move selection predictably when its step finishes.

**Trial extended.** [Five parallel checks](../engineering-records/019_runner-review.md#2026-12-13--five-parallel-checks) cover nested navigation, repeated tools, separate tab groups, wide tables, early completion and small screens. A direction preference keeps outgoing lines visible in this example.

**Implemented.** [Reusable activity previews](../engineering-records/019_runner-review.md#2026-12-13--reusable-activity-previews) accept host templates, optional reserved areas and independent attempt and node ids. The same component works in a sidebar without the canvas. Trip owns the sample camera, labels, evidence and execution.

- [x] Add [media previews](../engineering-records/019_runner-review.md#2026-12-14--media-previews) for screenshots, animated GIFs and recorded video. Exercise grouping, enlargement, sidebar moves, reduced motion, retry and cleanup.

**Implemented.** [Generated activity previews](../engineering-records/019_runner-review.md#2026-12-13--generated-activity-previews) jump to a reproducible busy point. The overlay checks rendered edge bounds and the breadcrumb. The demo reserves the projected actions menu.

**Implemented.** [Per-attempt dismissal](../engineering-records/019_runner-review.md#2026-12-13--moving-a-preview-to-step-details) keeps the chosen tab live in Step details. The viewer can allow it to float again. Apps opt in by sharing the dismissed attempt ids.

**Trial.** [Crowded previews](../engineering-records/019_runner-review.md#2026-12-13--crowded-previews) keep up to five attempts near their nodes. Select a later running node to try it in the fifth place. Compare six to eight concurrent checks with Step details open.

**Implemented.** [Space inside bends](../engineering-records/019_runner-review.md#2026-12-13--space-inside-bends) checks each supported line and curve segment while preserving the full bounds for unfamiliar paths.

## 4. Keep agent guidance accurate

- [x] Teach [one minimal viewer and one host adapter](../engineering-records/019_runner-review.md#2026-12-13--copyable-viewer-and-adapter), with explicit ownership of execution, subscriptions, redaction and cleanup. Check the examples against the public API and required peers.
- [ ] Audit remaining documented defaults against the public components.
- [ ] Migrate legacy records separately, preserving numbers and historical text. Map existing many-to-many plan links before moving files. Keep older links usable and update the repository instructions together.
- [ ] Reuse [plan 12](12_node-kind-registry-options.md) for optional kinds and a legend, and [plan 11](11_node-progress-and-overlay-fixes.md) for progress roll-up and preview progress. Theme presets and system-wide activity can wait.

**Demo behaviour.** Reset and Run again return to a fitted root. Resume keeps the current view. Active follow may then frame the running step.

## 5. Long node titles

**User-reported.** In a consuming application some titles extend into adjacent nodes. Preserve the full name for diagnosis, including distinguishing suffixes. First separate text escaping a measured box from a correct but inconveniently tall box. A typical example is a SQL check with a long schema identifier.

Try the three prototypes in Trip at `/workflows/trip?titles=wrap`. Change **Title style** in Options. Select **Check required tables** and compare the graph with Step details. The host deliberately keeps text visible at distant zoom for this comparison.

| Option | How | Cost | Trade-off |
| --- | --- | --- | --- |
| A. Wrap the full name | Break long tokens and let Mermaid measure the full height at the standard 200 px width | Low | Every word is on the graph, but a single verbose title can shrink a whole fitted diagram |
| B. Wider nodes | Use 320 px wrapping for a diagram with many long phrases | Low | Fewer lines, longer horizontal flows and smaller text at Fit |
| C. Short action and full details | Host supplies an action plus distinguishing object via `displayTitle`. Keep `title` intact for selection, copying and errors | Low for structured steps, medium for free text | A reader must select the step for extra context. Generic actions can hide differences |
| D. Automatic line limit | Measure a dedicated title region with a two- or three-line clamp. Keep icon, chip and subtitle separate. Provide full text on selection and keyboard focus | Medium to high | Works without authored labels, but similar titles can become indistinguishable. Needs testing with non-Latin scripts, fonts and different shapes |

**Selected A.** Keep full wrapping. Do not add automatic truncation. The short action prototype remains available for hosts that already have a separate meaningful action. Give authors a measured guideline of 30–35 English characters for one or two lines and keep longer names intact. See [the progress and title record](../engineering-records/019_runner-review.md#2026-12-12--progress-and-title-guidance).

- [x] Validate containment in actual graph units, with long tokens, icons and command subtitles. Check the selected full title and the size of the fitted diagram.
- [ ] Check host-specific styling and late font changes. Include narrow panels, subgraph stacks, inline previews and translated examples in expanded coverage.
- [x] Document the decision against automatic limits in the packaged skill.

## 6. Progress visibility

- [x] Use spring green for progress, retain failure colour and keep simultaneous rings distinct. Place a lone visible trace directly on the border with a zoom-aware minimum.
- [x] Check geometry, badge order, theme overrides, zoom and switching between one and multiple values.
- [x] Keep the overall trace on the border as active children change. Move the focus outline beyond child rings. Include a drillable SQL and Kafka comparison and pass running child values from Trip and Random graph.
- [x] Check dense graphs in a consuming host, including eight simultaneous steps.
- [ ] Continue the separate public helper and thumbnail work in [plan 11](11_node-progress-and-overlay-fixes.md).

### Stack colours

The [stack design](18_subgraph-stacked-cards-options.md) mirrors child status on each card. The [review](../engineering-records/019_runner-review.md#2026-12-12--stack-colours) found that completed cards can look like extra progress rings. Preserve running and failed card colours in all three options.

| Option | How | Cost | Trade-off |
| --- | --- | --- | --- |
| A. Slate cards | Use the theme outline and a muted fill on completed cards | Low, stack styles only | Completed cards look closer to waiting cards |
| B. Blue progress | Give the rings and badge a blue accent and match the inspector | Low, shared progress colour | Keeps current status colours but moves progress closer to the running outline and drops spring green |
| C. Tinted cards | Tint completed card faces with the host success colour and use neutral edges | Low, stack styles only | Keeps the success cue, but the tint can be hard to see on thin cards |

**Superseded proposal.** Permanent slate would remove the all-green finish. The [second comparison](../engineering-records/019_runner-review.md#2026-12-12--preserving-the-green-finish) keeps the front card, normal nodes and finished subgraphs in the host palette. Try each style in **Subgraphs & groups → Child progress**, then select **Finished**.

| Style | How | Cost | Trade-off |
| --- | --- | --- | --- |
| Dim completed layers | Lower opacity to 32% only during visible progress | One CSS variable | Thin edges can look like waiting steps on white |
| Solid green layers | Fill completed layers with 52% success colour and separate them with the surface colour | Two CSS variables | Fewer visible outlines at small scales |
| Pulse child rings | Vary only child brightness over 2.5 seconds | Demo CSS animation with reduced-motion fallback | Can distract on busy graphs and gives little benefit in a still frame |
| Gold progress | Set a shared ring, badge and inspector colour | One CSS variable per theme | Distinct in still frames but gives up green progress and may suggest warnings |

**Selected and implemented.** Dim completed layers during visible progress. The finished stack returns to full colour. [Implementation record](../engineering-records/019_runner-review.md#2026-12-12--front-card-and-last-step).

### Front card

The front summarises the parent. The same active colour can appear on both the parent and a running child.

| Option | How | Cost | Trade-off |
| --- | --- | --- | --- |
| Keep both | Leave the front and running layers bright | None | A single step can look like two |
| Move the highlight | Dim the front until one running step remains, then dim its layer | One CSS setting and a child status check | The last layer is harder to locate in the stack |
| Use the front as a step | Allocate the front to the last listed step and remove its rear layer | Changes geometry, status mapping and layout tests | Parallel work can finish out of order, making the front misleading |

**Revised after review.** In **Child progress → Highlight running layers**, keep the front dim while any child runs, including the final child. The original handoff made the last layer look skipped. [Verification](../engineering-records/019_runner-review.md#2026-12-12--last-layer). **Open.** Keep this optional or use it by default?
