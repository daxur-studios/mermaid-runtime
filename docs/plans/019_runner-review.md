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

Status: In progress. Completed layers now dim during progress. The optional [dark front](#front-card) now leaves every active layer visible through completion. Full title wrapping selected. Overall and child progress verified locally in the [comparison](../engineering-records/019_runner-review.md#2026-12-12--child-progress-rings). The runner fixes, per-path view memory, synthetic activity cards, long-title comparison and three narrated walkthroughs passed local checks. Live browser capture and automatic camera links are still proposed. [Review evidence and reproductions](../engineering-records/019_runner-review.md) · [Session ledger](../runbook/00_index.md)

**Recommendation.** Fix the defects that can mislead a runner or block a new installation. Then make the existing Trip page demonstrate one run, including a failed wait and its evidence. Keep the other examples accessible for focused experiments.

## 1. Protect the runner

- [x] Prevent historical playback from triggering live completion actions. Separate pulse suppression from replay mode in the demo. Test end, rewind, end again, then a real run that must settle exactly once.
- [x] Fix returning to an oversized overview even with no manual zoom. Compare rendered bounds to the usable viewport after the camera settles. Cover both directions, nested returns and the clipped phone layout before adding view persistence.
- [x] Make capture tooling optional and add the strict consumer, demo build and demo tests to CI.
- [ ] Verify a fresh install and the hosted CI workflow with no private archive.
- [x] Use the Mermaid configuration schema from a required peer. Check both viewers and the config in a strict TypeScript consumer without the optional Markdown peer.
- [ ] Compile full Angular template examples from the README and shipped skill in a downstream project.
- [x] Reconcile breadcrumbs, selection, menu, rendered graph and path when the root changes. Test switching scenarios while two levels deep, stale paths, and valid paths that arrive before graph data. Keep status ticks free of navigation events.
- [x] Retain each inline thumbnail SVG across status changes. Apply classes to the correct Mermaid IDs and discard stale asynchronous results. Test child SVG identity, colours and hiding the preview.
- [x] Settle an empty canvas without a parser error and clear stale SVG and minimap state when asynchronous data is removed.
- [ ] Force out-of-order preview responses during rapid switches.
- [x] Give replay demo edges stable IDs. Show fallback text for missing metadata.
- [ ] Check retry timestamps and pause behaviour.

## 2. Keep the user's place

Existing inputs and outputs cover the path. The inner camera supports transforms. A host using the viewer needs a supported way to read and restore them after a render. Three options are open.

| Option | How | Cost | Gives up |
| --- | --- | --- | --- |
| A. Fit each level | Fit on enter and exit, optionally centre the returning parent node | Low | Manual framing is lost |
| B. Remember each path | Opt-in session memory by graph identity, full path, layout and direction. Host can read and restore view state | Medium | Cross-device sharing requires a host adapter |
| C. Host controls every view | Host stores all path and camera snapshots, keyed by history entry | High | Each host owns timing, validation and feedback-loop prevention |

**Selected B for local implementation.** Keep current defaults for existing consumers. Save the view before leaving. Fit a new flow or unseen child once after layout settles. Restore a known view on return, including breadcrumb jumps. Refit if bounds changed enough to hide the graph. Keep Pause or Resume in place. Treat a new execution separately from a status update.

- [x] Unit-test repeated IDs under different parents, eviction, invalid transforms, resized viewport and late path data. Test manual pan, zoom, return and reset in Trip and nested breadcrumb jumps on the Subgraphs page.
- [ ] Check browser Back and Forward and manual framing after resizing while away from the level.
- [ ] Offer URL support in the demo host. Encode a version, safe graph key, path segments, direction, normalized centre and clamped zoom. Push history on navigation, replace after manual movement settles, preserve unrelated parameters and skip automatic follow ticks. Reject stale or malformed views. Omit run data and sensitive labels.
- [ ] When following, frame concurrent waits together if readable. Otherwise keep a stable focus with a count of other active steps. A manual gesture pauses follow until resumed.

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

- [x] Start with a fixed preview slot in the existing details area and synthetic frames. Show both waits when SQL and Kafka run together.
- [ ] Compare with an anchored card and inline content using [plan 04](04_rich-node-content-options.md). Avoid reserving room on every node. Keep headed mode and capture availability independent.
- [ ] For real sessions the host supplies sanitised snapshots per action. Accept only the latest frame for the current run, path, step and attempt. Stop capture on exit, cancellation or completion. Hide the live image and clear stale frames. Replay uses recorded evidence only.
- [ ] Test parallel waits, timeouts, cancellation, retry, delayed frames, keyboard navigation and narrow screens. Verify no SVG replacement on frame or status changes. Use [plan 01](01_interactive-e2e-slice.md) for interactive controls and [plan 06](06_live-run-observability-options.md) for transport alternatives.

## 4. Keep agent guidance accurate

- [ ] Teach one minimal viewer and one host adapter, with explicit ownership of execution, subscriptions, redaction and cleanup. Check packaged examples against the public API, current defaults and actual peer requirements.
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
- [ ] Check dense graphs in a consuming host, especially many simultaneous steps. Continue the separate public helper and thumbnail work in [plan 11](11_node-progress-and-overlay-fixes.md).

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
