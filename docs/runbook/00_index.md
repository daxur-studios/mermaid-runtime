# Mermaid Runtime runbook

Started: 2026-10-05. Purpose: retain compact context, findings, decisions, and evidence as the library evolves.

## Read next

| Document | Purpose |
| --- | --- |
| [01 Context and use cases](01_context-and-use-cases.md) | The systems this library needs to serve; user-reported requirements |
| [02 Repository baseline](02_repository-baseline.md) | What the code supports today and the gaps we observed |
| [03 Direction and open questions](03_direction-and-open-questions.md) | Initial proposals, tradeoffs, and unresolved decisions |
| [04 Work-style demos](04_work-style-demos.md) | User clarification, demo walkthrough, and implementation evidence |
| [05 Group layout spike](05_group-layout-spike.md) | Why groups render as one long strip; measured Mermaid source variants that fix it |
| [06 Agent setup and daemon inventory](06_agent-setup-and-daemon-inventory.md) | Synced agent instructions and standards; which daemon graph parts are in the library |
| [07 Progress and background fixes](07_progress-and-background-fixes.md) | Background zoom fade, progress rings only on unfinished nodes, `NN%` border badge, tooltip removed |
| [08 Outstanding requests](08_outstanding-requests.md) | Backlog from the lab review: zoomed-out node detail, centred reset, "back to graph" prompt, node shapes, custom HTML nodes, "run complete" banner, title centring |
| [09 System overview mockup](09_system-overview-mockup.md) | Demo page mapping an architecture/CMDB view onto nodes, groups and status; what works and what is missing |
| [10 Estate map PoC](10_estate-map-poc.md) | Plan 15 contract built in the demo: feature selection, sync links with outbox hops, environments, simulated health run, copy links |
| [11 Graph card component](11_graph-card-component.md) | Reusable mermaid runtime card & list component with mini preview header; option paper plan 16 |
| [12 Demo consolidation and narrated walkthrough](12_demo-consolidation-and-walkthrough.md) | Route/E2E inventory, three navigation options, Stop Motion UI setup and walkthrough evidence |
| [13 Subgraph stacked cards](13_subgraph-stacked-cards.md) | Planning a receding stacked-card outer view for subgraph nodes; option paper plan 18 |
| [14 Automatic group status](14_group-status.md) | Finished subgraph steps stay green when a later step fails; rule, limits and host impact |
| [15 Jump to failure and step search](15_find-steps.md) | Buttons that open each failed step and a search over every level; choices, limits and host impact |
| [ER 019 Runner review](../engineering-records/019_runner-review.md) | Reproductions, test results and [plan 019](../plans/019_runner-review.md) for runner, camera, packaging and demo improvements |
| [Plan index](../plans/00_index.md) | Proposed sequence of work and acceptance criteria |

Two sessions drafted docs concurrently on 2026-10-05; they were merged into this single sequence the same day (the other session's kickoff/conventions drafts were folded into this index and [02 Repository baseline](02_repository-baseline.md); its option papers became plans 04–07).

## Working convention

Agents get these duties from [AGENTS.md](../../AGENTS.md#runbook-and-plans) (synced to every tool's instruction file); this section is the full version.

- Use `NN_short-name.md`, starting at `00`, independently in each directory. Keep existing filenames stable when linking to them.
- Runbook entries record what was discussed, discovered, tried, or decided. Plans describe work still to do.
- Each new entry includes a date, status, and links to its source discussion or runbook entry and related plan. Links back to the relevant runbook belong in every plan.
- Distinguish **user-reported**, **code-verified**, **proposed**, and **open**. A proposal is not an accepted decision or a supported API.
- **Option papers** (plans that explore a design question rather than schedule work) present 3–4 genuinely different options, each with how / cost / what it gives up, then one recommendation and open questions. Don't collapse to a single refined path before the user picks.
- Update the indexes when adding documents. When a decision changes, link to its replacement and retain a short explanation.
- On implementation, record the actual change, validation, limitations, and commit/PR if available. Update plan status from `Draft` to `Ready`, `In progress`, `Done`, or `Deferred` as appropriate; do not mark work done from documentation alone.
- Keep work examples synthetic or anonymized. Link to host contracts when available rather than copying an entire external system into these docs.

## Session ledger

| Date | Work | Outcome | Next |
| --- | --- | --- | --- |
| 2026-10-05 | Captured initial discussion and inspected repository at `41f7844` | Context, code baseline, and draft plans created | Gather concrete UX feedback |
| 2026-10-05 | User clarified grouping, navigation, and smooth large-flow interaction; requested realistic demos | [Two demos, a live-subgraph fix, and passing checks](04_work-style-demos.md) | Try the demo pages, then choose the next library improvement |
| 2026-10-05 | Merged two concurrently drafted doc sets into one numbering | Kickoff/conventions folded into this index and [02](02_repository-baseline.md); option papers renumbered to [plans 04–07](../plans/00_index.md#option-papers) | Use the option papers when picking the next step after demo feedback |
| 2026-10-05 | User tried Large-flow lab: #1 issue is groups laid out in one long strip | [Cause found and fixes measured](05_group-layout-spike.md) | Pick an option in [plan 08](../plans/08_group-layout-options.md) |
| 2026-10-05 | Implemented automatic packing of independent groups; fixed two camera-fit bugs | [Results and validation](05_group-layout-spike.md#implementation-same-day) | User review in Large-flow lab, then compact connected chains (plan 08 C) |
| 2026-10-05 | Set up synced agent instructions (`AGENTS.md` → Claude/Copilot/Codex, CI check) and Angular/agent standards; checked daemon Kanban mini-flows | [Setup, standards check, config-cache bug, daemon inventory](06_agent-setup-and-daemon-inventory.md) | Pick from [plan 09](../plans/09_daemon-extraction-candidates.md); fix config cache |
| 2026-10-05 | Checked multi-ring subgraph progress; user reported background dots flooding the canvas when zoomed out | Rings drawn by the library, roll-up daemon-only ([06](06_agent-setup-and-daemon-inventory.md#daemon-inventory-code-verified)); two background bugs found ([plan 10](../plans/10_canvas-theme-and-background-options.md#cause-code-verified)) | Pick from plan 10 |
| 2026-10-05 | User tried the theme preview; confirmed progress-text overlap, finished-node ring; reported dark-mode tooltip | [Plan 10 decision](../plans/10_canvas-theme-and-background-options.md#decision-user-2026-10-05): B + D, dots, neon dropped, hex/triangles parked. Progress and tooltip issues collected in [plan 11](../plans/11_node-progress-and-overlay-fixes.md) | Confirm default preset; pick label placement; start with plan 10 bug fixes and plan 11 ring/tooltip |
| 2026-10-05 | Moved `ensureMermaidConfigured` and its cache into one shared `mermaid-config.ts`; added A→B→A unit test | [Config-cache bug fixed; build, unit 12/12, e2e 12/12](06_agent-setup-and-daemon-inventory.md#fix-code-verified) | Pick from [plan 09](../plans/09_daemon-extraction-candidates.md) |
| 2026-10-05 | Fixed background flooding (zoom fade), rings on finished/0% nodes, `NN%` overlap (now a border badge), dark-mode tooltip, unnamed constants | [Changes and validation: build, unit 21/21, e2e 12/12, checked in the lab](07_progress-and-background-fixes.md) | User review in Large-flow lab; then plan 10 B + D or plan 11 roll-up helper |
| 2026-10-05 | User: the stopgap still showed neon dots and lines, not the agreed preview | [Default is now dots only, midnight colours, the preview's adaptive levels; unit 26/26, e2e 12/12](07_progress-and-background-fixes.md#correction-background-matches-the-agreed-preview-same-day) | User review; then presets (`blueprint`, `paper`, `material`) |
| 2026-10-05 | User: arrows cross group titles; asked for a background or blur. Mermaid draws titles under arrows, so option A picked: raise titles + pill | [Titles in a layer above arrows, with a tokenised pill; unit 31/31, e2e 13/13](07_progress-and-background-fixes.md#group-titles-above-arrows-same-day) | User review; then presets |
| 2026-10-05 | User: title pill is more readable; listed new requests (zoomed-out node detail, centred reset, "back to graph" prompt, shapes, custom HTML nodes, a "run complete" top banner); titles look off-centre | [Backlog recorded; titles measured 20–25 units left of centre, cause found](08_outstanding-requests.md) | Fix title centring; pick next item |
| 2026-10-06 | User: at work a long grouped process still renders as one column (plan 08 option C was never built) | [Chains measured, then corrected: an explicit group direction compacts connected chains 3–4× with real step arrows; wrapping only helps past ~15 phases; ELK ruled out](05_group-layout-spike.md#connected-chains-measured-2026-10-06) | Pick an option in [plan 08](../plans/08_group-layout-options.md#connected-chains-options-2026-10-06) |
| 2026-10-06 | User challenged the "Mermaid can't do it" finding; re-tested, found the real cause (group direction never set for connected groups) and built it | [Connected groups now compact in `'auto'`; build OK, unit 32/32, e2e 14/14](05_group-layout-spike.md#implementation-option-1-direction-for-connected-groups-2026-10-06). Arrows between phases still run border to border | Draw those arrows from the real steps (plan 08 option 2) |
| 2026-10-06 | User picked both looks, default alternating, with fan-out and fan-in covered | [Arrows between phases redrawn step to step; `groupFlow` `'alternate'`/`'same'`; unit 53/53, e2e 15/15](05_group-layout-spike.md#implementation-exact-arrows-between-phases-and-groupflow-2026-10-06) | User review of both looks in the Large-flow lab; decide elbow arrows everywhere, skip-phase arrows, wrapping long chains |
| 2026-10-06 | User reviewed shapes ("looking good") and asked to proceed | Rounded, hexagon and parallelogram built with exact rings and arrows; [unit 68/68, e2e 18/18](08_outstanding-requests.md#rounded-hexagon-and-parallelogram-shapes-2026-10-06). Kind-registry options written up as [plan 12](../plans/12_node-kind-registry-options.md) | Built slices 1–3 of plan 12 (next row) |
| 2026-10-06 | User: "do the low ones"; dropped the stacked outline | Icon, chip, `nodeKinds` registry and tone built; [unit 78/78, e2e 19/19, build OK](08_outstanding-requests.md#kind-registry-icon-chip-and-tone-2026-10-06). Not committed | Cylinder shape (path shapes), then pre-made kinds and a legend |
| 2026-10-07 | User: icons and shapes good, parked Material icons and the database shape; asked for a re-center prompt, a completed state, step and group times, and far-zoom text | [Plan 13](../plans/13_run-banner-timing-and-far-zoom-options.md) written; all recommendations picked and built: [banner, pill, `runSettled`, times, far text; unit 115/115, e2e 26/26, build OK](08_outstanding-requests.md#run-banner-step-times-and-far-zoom-text-2026-10-07). Not committed | Try it in the work app (needs pack and a go-ahead); then pre-made kinds and legend |
| 2026-10-08 | User asked if the library can draw a system overview (services, APIs, DBs, Kafka, consumers; health, descriptions, CMDB-like) | [Demo page `/system-overview`; works today as nodes + groups + status; by-domain reads well, by-layer does not; gap list](09_system-overview-mockup.md). Build OK, not committed | User review at `npm run demo`; pick gaps (lanes, edge styling, key/value inspector) |
| 2026-10-08 | User described the real estate (≈500 repos, Kafka consoles, outbox, feature files, envs) and asked what is worth visualising now that agents do most work | [Option paper plan 14](../plans/14_estate-map-options.md) | User picks an option; then answer the open questions on edges and health |
| 2026-10-08 | User: estate details may change; asked for the ideal approach to match at work | [Plan 15: target data contract, library mapping, health via the runner, adoption ladder, checklist](../plans/15_ideal-estate-model.md) | User compares with work data; answer the checklist |
| 2026-10-08 | User asked for a PoC of plan 15 | [`/estate` demo built on the contract; adapter tests 13/13, demo build OK; one adapter bug found and fixed](10_estate-map-poc.md). Not committed | User review at `npm run demo`; then a loader for real files and one real feature |
| 2026-10-10 | Built `<mr-graph-card>` and `<mr-graph-card-list>` components with mini flowchart headers and customizable slots | [Runbook 11](11_graph-card-component.md) and [Plan 16](../plans/16_graph-card-options.md); demo `/cards`; unit tests 134/134, build OK | User review at `npm run demo`; try in consumer apps |
| 2026-10-18 | Owner standardized local package archives | [Pack/deploy scripts and agent guidance use ignored `ignore/packages/`](../local-packages.md); library pack command and deploy-script syntax checked | Restore local archives before installing a fresh clone |
| 2026-11-05 | Consolidated demo navigation and added narrated Stop Motion UI walkthrough | [Runbook 12](12_demo-consolidation-and-walkthrough.md): four areas, legacy routes retained, E2E 35/35, build and instruction checks pass, two MP4 captures with narration-cache reuse | User review of the generated walkthrough; run outputs remain ignored |
| 2026-12-04 | Planned and built 3D stacked-card outer view for subgraph nodes (`[showSubgraphStack]`) | [Runbook 13](13_subgraph-stacked-cards.md) and [Plan 18](../plans/18_subgraph-stacked-cards-options.md): build OK, unit 141/141, E2E 36/36, instruction check OK; interactive 2/4/10/50-step demo on `/graph-interactions/subgraphs` | User review at `npm run demo` (dark/light, `TD`/`LR`, ring clearance) |
| 2026-12-12 | Reviewed runner, demo, tests, docs and agent setup | [ER 019](../engineering-records/019_runner-review.md) records defects and new replay coverage. Library 143/143, demo 13/13, Chromium 37/37 | [Plan 019](../plans/019_runner-review.md) starts with replay isolation and navigation |
| 2026-12-12 | Fixed runner navigation, replay and thumbnail updates. Simplified Trip with reproducible failures | [ER 019](../engineering-records/019_runner-review.md#2026-12-12--runner-fixes-and-reproducible-examples) · library 146/146, demo 14/14, Chromium 43/43 | [Plan 019](../plans/019_runner-review.md) · verify in a downstream host and consider per-path camera memory |
| 2026-12-12 | Reproduced host styling overflow, compared title layouts and added per-level views and step cards | [ER 019](../engineering-records/019_runner-review.md#2026-12-12--long-titles-saved-views-and-live-step-details) · measured label fix, navigation and narrated comparison | [Review the title options](../plans/019_runner-review.md#5-long-node-titles) against a representative host example |
| 2026-12-12 | Changed single progress traces and measured title wrapping | [ER 019](../engineering-records/019_runner-review.md#2026-12-12--progress-and-title-guidance) · spring green border, 2 px minimum and guidance for two-line labels | [Plan 019](../plans/019_runner-review.md#6-progress-visibility) · check the consuming theme |
| 2026-12-12 | Kept overall progress on the border, strengthened child rings and added the drillable SQL and Kafka comparison | [ER 019](../engineering-records/019_runner-review.md#2026-12-12--child-progress-rings) covers measurements, badge paint and inspector fixes | [Plan 019](../plans/019_runner-review.md#6-progress-visibility) · check dense parallel runs in a consuming host |
| 2026-12-12 | Compared completed stack cards with live progress in both themes | [ER 019](../engineering-records/019_runner-review.md#2026-12-12--stack-colours) · eight previews and a light-theme contrast issue | [Choose a stack colour](../plans/019_runner-review.md#stack-colours) |
| 2026-12-12 | Preserved the green finish and added optional stack CSS controls | [ER 019](../engineering-records/019_runner-review.md#2026-12-12--preserving-the-green-finish) · four demo styles and a finished state in both themes | [Compare filled layers and dimmed outlines](../plans/019_runner-review.md#stack-colours) before changing defaults |
| 2026-12-12 | Made dimmed completed layers the default and previewed a darker front | [ER 019](../engineering-records/019_runner-review.md#2026-12-12--front-card-and-last-step) · the last active child can move emphasis to the front | [Review the front card](../plans/019_runner-review.md#front-card) |
| 2026-12-12 | Compared status-only and measured subgraph runs in both themes | [ER 019](../engineering-records/019_runner-review.md#2026-12-12--subgraph-loops) · four local GIF loops, unchanged defaults | [Camera links and history](../plans/019_runner-review.md#2-keep-the-users-place) proposed next |
| 2026-12-12 | Kept the last running layer visible | [ER 019](../engineering-records/019_runner-review.md#2026-12-12--last-layer) · the front no longer takes over the last child | [Camera links and history](../plans/019_runner-review.md#2-keep-the-users-place) |
| 2026-12-12 | Added optional camera links, browser navigation and parallel follow | [ER 019](../engineering-records/019_runner-review.md#2026-12-12--camera-links-and-parallel-follow) · checked history, resizing and simultaneous steps | [Live browser evidence](../plans/019_runner-review.md#3-show-one-useful-run) |
| 2026-12-12 | Added real Playwright action screenshots to Trip and checked stale frame handling | [ER 019](../engineering-records/019_runner-review.md#2026-12-12--local-browser-check) · local form, cancellation, stable SVG and camera test timing | [Plan 019](../plans/019_runner-review.md#3-show-one-useful-run) · make SQL polling and Kafka waits easier to distinguish |
| 2026-12-13 | Reviewed live previews beside active nodes and host-owned sidebars | [ER 019](../engineering-records/019_runner-review.md#2026-12-13--live-card-placement) · placement options and current cancellation behaviour | [Plan 019](../plans/019_runner-review.md#live-card-placement) · compare a focused bubble with details during parallel runs |
| 2026-12-13 | Tried separate and grouped previews for two concurrent steps | [ER 019](../engineering-records/019_runner-review.md#2026-12-13--parallel-previews) · standalone pointer, scroll and camera checks | [Plan 019](../plans/019_runner-review.md#parallel-previews) · test grouping on a real graph in Trip |
| 2026-12-13 | Brought adaptive previews into Trip | [ER 019](../engineering-records/019_runner-review.md#2026-12-13--trip-preview-trial) · parallel example, live check and details fallback | [Plan 019](../plans/019_runner-review.md#parallel-previews) · review before generalising the overlay |
| 2026-12-13 | Exercised three to five parallel checks in Trip | [ER 019](../engineering-records/019_runner-review.md#2026-12-13--five-parallel-checks) · nested navigation, separate tab groups and a wide table | [Plan 019](../plans/019_runner-review.md#parallel-previews) · extract reusable placement and host templates |
| 2026-12-13 | Made activity previews reusable in the library | [ER 019](../engineering-records/019_runner-review.md#2026-12-13--reusable-activity-previews) · floating cards, standalone sidebar, strict Angular example | [Plan 019](../plans/019_runner-review.md#parallel-previews) · check dense seeded graphs and host controls |
| 2026-12-13 | Exercised previews in generated workflows | [ER 019](../engineering-records/019_runner-review.md#2026-12-13--generated-activity-previews) · busy moments, edge clearance, projected controls and a screenshot gallery | [Plan 019](../plans/019_runner-review.md#parallel-previews) · evaluate dismissal and crowding |
| 2026-12-13 | Added Trip diagnostics | [ER 019](../engineering-records/019_runner-review.md#2026-12-13--trip-diagnostics) · CLI, log matching, depot verification and final evidence | [Plan 019](../plans/019_runner-review.md#parallel-previews) · per-attempt dismissal |
| 2026-12-13 | Moved individual live previews to Step details | [ER 019](../engineering-records/019_runner-review.md#2026-12-13--moving-a-preview-to-step-details) · opt-in dismissal and restore for a single attempt | [Plan 019](../plans/019_runner-review.md#parallel-previews) · evaluate more than five visible attempts |
| 2026-12-13 | Tried six to eight concurrent checks | [ER 019](../engineering-records/019_runner-review.md#2026-12-13--crowded-previews) · opt-in placement of up to five eligible previews | [Plan 019](../plans/019_runner-review.md#parallel-previews) · check clearance around curved paths |
| 2026-12-13 | Checked [space inside bends](../engineering-records/019_runner-review.md#2026-12-13--space-inside-bends) and starter examples | [ER 019](../engineering-records/019_runner-review.md#2026-12-13--copyable-viewer-and-adapter) · strict viewer, adapter and peer checks | [Plan 019](../plans/019_runner-review.md#1-protect-the-runner) · exercise retry and pause behaviour |
| 2026-12-13 | Fixed replay timing and tested reversed thumbnail responses | [ER 019](../engineering-records/019_runner-review.md#2026-12-13--replay-retries-and-pause) · retry, pause, seek, recorded time and parallel focus | [Plan 019](../plans/019_runner-review.md#3-show-one-useful-run) · delayed browser frames across retries |
| 2026-12-13 | Protected the live browser check across stalls and immediate retries | [ER 019](../engineering-records/019_runner-review.md#2026-12-13--live-browser-retries) · capture deadlines, separate attempts and serial browser cleanup | [Plan 019](../plans/019_runner-review.md#3-show-one-useful-run) · follow a selected step on small screens |
| 2026-12-13 | Exercised a desktop Angular consumer | [ER 019](../engineering-records/019_runner-review.md#2026-12-13--angular-consumer-checks) · card previews, 24-node fit, parallel follow and zoom restoration | [Plan 019](../plans/019_runner-review.md#3-show-one-useful-run) · live evidence in the host |
| 2026-12-14 | Prepared 0.2.0 and the [upgrade guide](../../README.md#upgrade-from-010-to-020) | [ER 019](../engineering-records/019_runner-review.md#2026-12-14--release-preparation) · clean install, strict npm example and packaged skill | [Plan 019](../plans/019_runner-review.md#1-protect-the-runner) · verify hosted CI and registry |
| 2026-12-14 | Published [0.2.0](https://www.npmjs.com/package/@daxur-studios/mermaid-runtime/v/0.2.0) | [ER 019](../engineering-records/019_runner-review.md#2026-12-14--release-preparation) · 310 hosted tests passed, package integrity matched, Angular 20 resolution verified | [Plan 019](../plans/019_runner-review.md#1-protect-the-runner) · extend consumer examples |
| 2026-12-14 | Added [media previews](../../README.md#media-previews) to the library and demo | [ER 019](../engineering-records/019_runner-review.md#2026-12-14--media-previews) · live screenshots, offline GIF and recorded video in cards and tabs | [Plan 019](../plans/019_runner-review.md#parallel-previews) · include in the next release |
| 2026-12-14 | Published [0.3.0](https://www.npmjs.com/package/@daxur-studios/mermaid-runtime/v/0.3.0) | [ER 019](../engineering-records/019_runner-review.md#2026-12-14--media-previews) · 319 hosted tests passed and npm integrity matched | [Plan 019](../plans/019_runner-review.md#parallel-previews) · verify previews in a production run |
| 2026-12-17 | Aligned [local commit review](06_agent-setup-and-daemon-inventory.md#local-commit-review-2026-12-17) | Generated instruction checks passed | Keep source and copies together |
| 2026-12-19 | Compared a synthetic technology graph with existing styling hooks | [Early demo fixture; readability and visual design still open](09_system-overview-mockup.md#2026-12-19--consumer-styling-experiment-in-progress) | Fix far labels and verify styles and interactions |
| 2026-12-19 | Reworked the technology demo as three synchronised rows | [Illustrated views](09_system-overview-mockup.md#2026-12-19--illustrated-technology-views) · 105 browser tests passed, narrated walkthrough captured | Review the art and the proposed scene template |
| 2026-12-19 | Made Eras the initial theme and varied Manuscript seals by era | [Theme selection and seals](09_system-overview-mockup.md#2026-12-19--theme-selection-and-seals) · 106 browser checks passed | Review the updated artwork |
| 2026-12-19 | Migrated the three approved themes to [custom flowchart scenes](09_system-overview-mockup.md#2026-12-19--custom-flowchart-scenes) | 12 matched views, 187 unit and 106 browser checks passed | Review the opt-in API and trial it in a consuming app |
| 2026-12-24 | User: finished groups turn red when a later step fails; asked for the library to handle it | [Group status now follows inline steps by default](14_group-status.md) | User review of the Stopped run demo, then release |
| 2026-12-24 | Combined [custom flowchart scenes](09_system-overview-mockup.md#2026-12-19--custom-flowchart-scenes) with main | A consuming app already runs a local build of that branch, so the next release must include it | User approval to land, then release and update the app's dependency |
| 2026-12-24 | User asked for a flower and vine example of custom nodes | [Garden demo and Custom nodes menu](09_system-overview-mockup.md#2026-12-24--garden-example) | User review of the video, then land with the custom scenes |
| 2026-12-24 | User approved the garden; landed it with the custom scenes, then built jump to failure and search | [Failure buttons on by default, search opt-in](15_find-steps.md) | User review of the video, then keyboard movement and reduced motion |
| 2026-12-26 | Angular 22 workspace trial | [Builds and Garden labels](#angular-22-trial) | Verify packaged consumers before changing peers |
| 2026-12-26 | Picked up find-in-graph and merged Angular 22 | [Checks pass apart from live preview tests that also fail on main](15_find-steps.md#angular-22-merge-check) | User review of the video, then land |
| 2026-12-26 | [Vitest pilot](#vitest-pilot) | 180 tests passed under both runners. Affected runs caught a deliberate break and followed indirect imports. | Keep 63 tests in Chrome and trial targeted runs during edits |
| 2026-12-26 | [Vitest migration](#vitest-migration) | 180 Node and 63 Chrome tests passed. CI runs both together. | Keep affected runs local to edits and run the full gate before merging |
| 2026-12-27 | [Optional case timings](#optional-case-timings) | Recorded each executed test once | Keep default output |
| 2026-12-27 | [Vitest browser tests](#vitest-browser-tests) | Migrated 65 Chromium tests and covered two late preview renders | Keep end-to-end checks separate |
| 2026-12-27 | Fixed the live preview test failures | [Checks now reuse one browser](15_find-steps.md#angular-22-merge-check) instead of waiting for Chromium to exit · 14 of 14 at full CPU load | Release decision |
| 2026-12-27 | [Angular 22 package](#angular-22-package) | Aligned peer metadata, pnpm commands and CI | Verify remote CI before release |
| 2026-12-28 | [Type-check the timing reporter](#optional-case-timings) | Shared the optional reporter configuration with the Node suite. The test type-check passes without global Node types. | Check both suites after runner changes |
| 2026-12-28 | Local type checks moved to TypeScript 7 | **User-reported:** TypeScript 7 is the standard. **Code-verified:** library, its browser tests, demo and logic tests pass on 7.1.2 and 6.0.3, and `test:unit` rejects a deliberate type error. Angular 22 tools and CI stay on 6.0.3 | **Open:** add a type check for `e2e/` (needs Node types) |
| 2026-12-28 | [Stepped recording](#stepped-recording) | Verified the default capture clock with the local archive | Check individual walkthroughs before sharing |

This is an evolving engineering runbook, not an operational procedure for executing or resetting an environment.

## Angular 22 trial

2026-12-26 · Pilot only · [Baseline](02_repository-baseline.md)

**Code-verified.** Library and demo builds passed on 20 (2c9c755), 21 (5a36858) and 22 (6a9587c). The demo imports sibling source, so both demo configs use the projects directory as their root. The Angular 22 migration changed three test components to Eager. Keeping strict template checks exposed an untyped Garden template lookup. Compute the growth label alongside the state and reuse it for the button name and text.

**Code-verified.** On 22, Chrome passed 210 library tests and 33 demo tests before the Garden fix. After the fix, all four TypeScript projects passed with 6.0.3 and separately with 7.1.2. The demo also built using an extracted partial Angular 20 library. All four Garden browser tests passed on that production build, including the accessible label after opening a bud.

**Open.** Verify real consumer installs, coverage and the full end-to-end suite. The published package still declares Angular 20. Do not release the pilot build with those peers.

## Vitest pilot

2026-12-26 · Exploratory · [Angular 22 trial](#angular-22-trial)

**Code-verified.** At `8342b08`, Karma passed 210 library and 33 demo tests. Splitting by file gave 147 library tests in 18 Node candidates, all 33 demo tests in six candidates and 63 library tests in 11 browser files. Keep TestBed, DOM and SVG checks in Chrome, including `node-kind.utils.spec.ts` whose implementation parses SVG.

**Code-verified.** In an isolated copy, Vitest 5.1.2 ran the same 24 candidate files directly in Node 22 with Vite 8 and three worker threads. The copies used explicit Vitest imports, equivalent matchers, stubbed spies and fake timers. One centring assertion failed at 0.05000000000000426 px. Preserving Jasmine's inclusive check after rounding the difference to hundredths fixed it. TypeScript passed separately. The original tests and project dependencies stayed unchanged.

| Test group | Karma with Chrome | Direct Vitest |
| --- | ---: | ---: |
| Route geometry, 18 tests | 27.9 s first, 15.0 s repeat | 1.33–1.42 s over three runs |
| Library candidates, 147 tests | 15.9 s | 4.4 s |
| Demo, 33 tests | 10.4 s | 2.1 s |

Process times exclude queue waits. The 180 tests together took 4.56–5.92 s in Vitest across three runs. Karma's repeat for route geometry spent 7.3 s building and 0.026 s executing tests. The full 210-test library took 12.8 s later in the Karma sequence. CPU samples before runs ranged from 81% to 100%. Load and caches varied. Direct Vitest omits Angular compilation and type checking, so these timings only describe edit feedback.

**Code-verified.** After a full run with `vitest run --since-last-run`, unchanged runs selected zero files. Breaking the route path prefix selected only the geometry file, failed three tests, retried them without another edit and passed all 18 after repair. Touching `trip-diagnostics.ts` selected nine tests across diagnostics, work data and random data through indirect imports. Both edits were confined to the copy and reversed.

**Open.** Keep the full Karma checks during migration. The experiment does not establish browser parity, detection of every dependency or reuse between worktrees.

## Vitest migration

2026-12-26 · [Pilot](#vitest-pilot) · [Commands](../../README.md#testing-rendering-and-layout)

**Code-verified.** Moved 18 library and six demo files to Vitest 5.1.2 with explicit imports. The existing 11 Chrome files stayed on Karma. The library and demo builds passed, as did the individual test commands (147 + 63 library, 33 demo). The combined `npm test` passed type checking, all 180 logic tests and all 63 browser tests. The Windows launcher also worked with the Program Files environment variable missing. Existing stylesheet budget, CommonJS and Zone.js warnings remain.

**Code-verified.** The first affected run selected all 24 files. The second skipped all of them. An intentional failure in the diagnostics test selected only that file, returned a failure twice, then passed all four tests after repair. The route geometry filter selected 18 tests. The next unchanged run skipped all files.

**Open.** Selection depends on local run history. Browser, end-to-end and type checks still need their own gates. No cross-checkout reuse or complete detection of dynamic inputs has been established.

## Vitest browser tests

2026-12-27 · [Commands](../../README.md#testing-rendering-and-layout)

**Code-verified.** The previous run passed 190 logic and 65 Karma tests. Angular now runs the same 11 browser files in headless Chromium through Vitest 5.1.2 and its Playwright provider. Both projects select only `*.spec.ts` for browser tests. The library tests run without Zone.js. Two graph-card host updates needed an explicit change notification.

**Code-verified.** Both preview modes tried to schedule work on a destroyed view when Mermaid finished late. Two new tests reproduced the errors and passed after both components began discarding those results. The library and demo built, `npm test` passed 190 Node and 67 browser tests, and all 117 separate end-to-end tests passed. Existing build warnings remain.

**Open.** Affected selection still covers only Node logic. No browser speedup or cross-checkout cache reuse has been established.

## Optional case timings

**Code-verified.** Set `VITEST_TIMING_REPORTER` to add a reporter alongside the default in Node and both Angular test targets. The test queue recorded 190 Node and 67 library Chromium cases with their source files. The demo has no browser specs yet.

## Angular 22 package

**Code-verified.** The workspace already used Angular 22. The library still requested Angular 20. The local package now requests Angular 22 and optional ngx-markdown 22.1. A frozen pnpm install, library and demo builds, consumer compilation without ngx-markdown, instruction sync check, and Vitest in Node (190) and Chromium (67) passed locally.

**Open.** Publishing, hosted CI and the separate Playwright end-to-end suite were outside this check.

## Stepped recording

**Code-verified.** The optional Stop Motion UI package now uses the 0.8.0 archive from 664ad8320af6. A Chrome recording without a mode override advanced four frames at 100 ms each. The frozen offline install, TypeScript 7 checks, library build and 257 unit tests passed. The walkthroughs and end-to-end suite were outside this dependency change.
