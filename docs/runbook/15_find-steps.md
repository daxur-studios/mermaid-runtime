# Jump to failure and step search

Date: 2026-12-24. Status: Implemented, awaiting user review.

Plan: [Plan 019, runner review](../plans/019_runner-review.md) (camera and navigation work).

## Request

- **User-reported.** Long end-to-end runs have many steps inside groups. Finding the step that failed takes too long. The user asked for jump to failure and search before the next release.

## What changed

- `findFailedSteps` and `searchSteps` ([source](../../projects/mermaid-runtime/src/lib/graph-find/step-search.utils.ts)) look through every level of nested steps.
- `<mr-graph-find>` shows failure buttons and a search box. Inputs on both viewers: `showFailures` (default true), `showSearch` (default false) and `findPlacement`.
- The canvas gained `failures()`, `failureIndex()`, `showFailure()`, `showNextFailure()`, `showPreviousFailure()`, `searchSteps()` and `revealStep()`.
- The result banner of a failed run now offers **Show failure**.
- Demo: Subgraphs & groups, scenario **Several failures** (`/graph-interactions/subgraphs?scenario=failures`). Search is also on in Trip, Random and the Scale lab.

## Choices

| Choice | Reason |
| --- | --- |
| Name the innermost failed step, not its parents | A failed parent only says that something inside it went wrong |
| Skip failures inside a finished parent | A retry or cleanup recovered from them |
| Failure buttons on by default, search off | Buttons appear only after a failure. A permanent search button would change every host's layout |
| Search rests as an icon and widens on focus | An open box took the last free space for a live preview beside its step, so the preview moved to the side panel |
| Pause follow when showing a step | Otherwise the camera would leave as the run continues |
| Zoom to at most 100% | The text is readable and the steps around it stay in view |
| Ask a resolver about failed steps only, unless `subgraphStatus` is `'resolved'` | A resolver may return a linked task's graph from another run |
| No failures during replay | A recorded step can fail and recover as the time moves |
| Drop the minimap in a small view while these controls show | At 390 px wide it covered the failure buttons. Views at least 640 px wide or 310 px tall keep it |

## Impact on existing hosts

**This changes default output.** A host with a failed step sees the failure buttons at the top right. Pressing the failed-run banner opens the step instead of only hiding the banner. The result pill says `Failed` without its count, because that count covers top-level steps only. `[showFailures]="false"` restores all three.

## Limits

- Failures follow the graph's own order, not the time they happened.
- Only the `failed` status counts. A host's own failure states do not.
- Search covers 8 levels and 10,000 steps, and lists 30 results at once.
- Custom flowchart scenes are drawn by the host, so they have no failure buttons or search.

## Angular 22 merge check

2026-12-26. **Code-verified.** `main` (Angular 22.3.4) is merged into the branch. Build, demo build, 222 library tests, 33 demo tests and the agent instruction check pass. The full browser run passed 113 and failed 4. Rerunning those 4 files, the branch failed 2 live preview tests in `browser-preview.spec.ts`; plain `main` failed the same 2 plus 2 page-load timeouts. The machine was busy with other work.

**Code-verified.** After merging the [Vitest migration](00_index.md#vitest-migration), the step search tests run in Vitest. Both builds, 190 logic tests, 65 Karma tests and the 6 `find-steps` browser tests pass. The full browser suite was not rerun.

**Code-verified.** The live preview failures came from machine load, not the preview or this feature. The preview stops itself if the first screenshot takes 12 seconds or a later one is 5 seconds old. With other jobs holding the CPU at about 100%, those limits expired and a different test failed each time. Run alone, both tests passed 3 out of 3. A lone browser reached its first screenshot in under a second. The limits and tests are unchanged. Run `browser-preview.spec.ts` without other heavy jobs before treating a failure as a bug.

**Open.** The demo script needs Stop Motion UI 0.8, newer than the installed package (`STOP_MOTION_UI_ROOT`).

