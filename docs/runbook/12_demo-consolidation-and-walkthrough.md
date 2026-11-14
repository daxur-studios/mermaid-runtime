# Demo consolidation and narrated walkthrough

Date: 2026-11-05. Status: Complete; Option B implemented and walkthrough verified.

Source: User request to simplify the demo and generate a narrated Stop Motion UI MP4. Related: [Plan 17](../plans/17_demo-consolidation-options.md), [Plan 03](../plans/03_work-style-demos.md), [Runbook 04](04_work-style-demos.md), [Runbook 09](09_system-overview-mockup.md), [Runbook 10](10_estate-map-poc.md), [Runbook 11](11_graph-card-component.md).

## Findings

- **user-reported:** Reduce the demo's top-level destinations, preserve capabilities and deep links, and produce a short narrated walkthrough.
- **code-verified:** The shell lists nine routes. `/work-e2e` and `/large-flow` load the same `WorkE2ePage`; `large-flow` only sets `data.stress`. Both routes have E2E dependencies across work-demo, grouping, labels, shapes, selection, banners, random graph and timing specs.
- **code-verified:** `/testing/layout-regression` is used by layout/rendering E2E. Preserve it as a test-only route.
- **code-verified:** Fullscreen, Constrained, Subgraphs & groups, and Replay are separate interaction examples. System overview already has three view tabs; Estate has feature/environment controls; Cards has its own comparison controls.
- **code-verified:** Inspected the running demo at its supplied URL. The initial Work E2E page shows the nine-link navigation and its configuration, simulation, and graph controls together.
- **proposed:** Plan 17 compared grouped navigation, four curated areas, and a single explorer; Option B was recommended.
- **user-reported:** The user selected Option B: four curated areas with presets and tabs, preserving old URLs.

## Package and capture setup

- **code-verified:** The supplied Stop Motion UI 0.2.0 archive matched SHA256 `218a6be5aa4a6dc43813a7c7d35dbd69f96f855262970177a0829108f9f81adf`. It was copied to ignored `ignore/packages/stop-motion-ui-0.2.0-sha256-218a6be5.tgz`, installed as a dev dependency, and recorded in `package-lock.json`.
- **code-verified:** Read the installed `adopt-stop-motion-capture` skill and CLI guide. The API supports `defineDemo`, `daxurSpeech({ voice: 'Fola' })`, Playwright locators/assertions, explicit `reuseExistingServer`, and isolated runs.
- **code-verified:** The E2E fixture waits for `mr-graph-canvas[data-render-phase="stable"]` and an increased `data-render-generation`; the capture recipe will use those readiness signals, not fixed sleeps.
- **code-verified:** `npm run capture:check` found Chromium, ffmpeg, ffprobe, and the bundled renderer.
- **code-verified:** The selected workflow route is `/workflows/trip`; `/work-e2e` remains its compatibility route.
- **code-verified:** Initial diagnostic captures exposed a routed-layout issue and incomplete graph framing. Those ignored runs were retained; the final isolated pair is documented below.

## Implementation (code-verified)

- The header now has four areas: Workflow lab, Graph interactions, System maps, and Cards & lists. Trip/Scale, graph interaction, and system map tabs stay separate within their area.
- `/work-e2e`, `/large-flow`, `/fullscreen`, `/constrained`, `/subgraphs`, `/replay`, `/system-overview`, and `/estate` redirect to their matching new tab. `/testing/layout-regression` remains a dedicated test route. Cards remains at `/cards`; the root opens Trip E2E.
- A headless screenshot exposed a routed-page layout issue: the nested `router-outlet` placeholder occupied the available row and pushed its route component below the viewport. Styling the outlet with `display: contents` keeps the child page at the content origin. After the fix, the route host measured 1,280 × 686 px beneath the tab row in the 1,280 × 800 capture viewport.
- The E2E web server now owns its test port and does not reuse an unrelated existing process. The first run reused an existing local app response; it was stopped before interaction. The walkthrough uses a direct Node CLI entry and starts its own server with reuse disabled.
- Added a route coverage test for all eight compatibility paths and the four primary navigation links. Added a maintained Stop Motion recipe with stable-generation checks, selection, subflow drill-down, a repeatable one-tick status update, and return to the overview.

## Implementation and validation

- **code-verified:** Full Playwright E2E passed 35/35, including layout, selection, workflow, large-flow, and compatibility-route coverage. `/testing/layout-regression` remains available and passed with the rendering suite.
- **code-verified:** `npm run demo:build`, `npm run check:agent-instructions`, `npm run capture:check`, and `git diff --check` passed. The demo build reported a graph canvas SCSS budget overage of 525 bytes (20.52 kB against a 20 kB budget) and Mermaid CommonJS optimization warnings.
- **code-verified:** Two isolated captures used the same recipe and output-root audio cache. Both are 27.1 seconds, 1,280 × 800, 30 fps, 813 frames, H.264 video plus mono 24 kHz AAC audio, with five narration clips and identical five-line transcripts. All five cached narration WAVs retained identical SHA256 hashes and modification timestamps after the second capture, confirming cache reuse. Three of five screenshot files are byte-identical between runs; the first and final screenshot hashes differ with minor pixel and elapsed-time label changes. The inspected contact sheets show the same content sequence.
- **code-verified:** Inspected the second run's contact sheet. It shows the workflow overview, readiness details and four-check subflow, deterministic completion status, and return to the overview. The capture uses reconstructed screenshots with generated cursor movement; it is not continuous animation or performance evidence. Visual review was through the contact sheet; the audio was not auditioned.
- **code-verified:** Deliverable: `ignore/stop-motion-runs/run-qxWaVy/demo.mp4`; transcript: `ignore/stop-motion-runs/run-qxWaVy/transcript.txt`; contact sheet: `ignore/stop-motion-runs/run-qxWaVy/contact-sheet.jpg`. The matching first isolated capture is retained alongside it at `ignore/stop-motion-runs/run-opiUAf/`.
- **code-verified:** No capture or E2E server remains listening on the job-owned test port. The supplied live demo process was left untouched; E2E and capture ran against their own server. Package installation reported 53 dependency audit findings; no automated dependency fixes were applied.
