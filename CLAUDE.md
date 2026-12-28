<!-- Synced from AGENTS.md. Edit AGENTS.md only, then: npm run sync:agent-instructions -->

# Mermaid Runtime — agent instructions

Shared rules for every coding agent working in this repo: **Claude Code**, **Codex**, **GitHub Copilot**, **Cursor** and **Antigravity (`agy`)**.

`@daxur-studios/mermaid-runtime` is a public Angular 22 library that renders live task graphs (Mermaid flowcharts with pan/zoom, status colours, groups, drill-down, replay and previews). The repo holds the library, a demo app and the tests.

| Path | What it is |
| --- | --- |
| `projects/mermaid-runtime/` | The library. Public surface: `src/public-api.ts` |
| `projects/demo/` | Demo app (`pnpm run demo`), also the Playwright test host |
| `e2e/` | Playwright browser tests |
| `docs/runbook/`, `docs/plans/` | What happened and what's next (see below) |
| `.claude/agents/use-mermaid-runtime.md` | Guide for agents **consuming** the library in another app |

## Instruction files

| File | Read by | Edit? |
| --- | --- | --- |
| `AGENTS.md` (this file) | Codex, Cursor, Antigravity, Copilot | **Source of truth** |
| `CLAUDE.md`, `.github/copilot-instructions.md` | Claude Code, Copilot | Generated |
| `.claude/agents/*.md` | Claude Code subagents | **Source of truth** |
| `.codex/agents/*.toml` | Codex custom agents | Generated |
| `.cursor/rules/*.mdc` | Cursor | Short pointers to these docs |
| [`docs/agent-standards.md`](docs/agent-standards.md) | Everyone | Naming, JSDoc, constants, terminology |
| [`docs/angular-standards.md`](docs/angular-standards.md) | Everyone | Angular and styling rules |

After editing `AGENTS.md` or `.claude/agents/*.md`, run `pnpm run sync:agent-instructions`. Keep the source and generated files together in any permitted commit. CI runs `pnpm run check:agent-instructions` and fails when a copy is stale.

## Before you edit

1. Read the [runbook index](docs/runbook/00_index.md): its session ledger is the latest state of the work.
2. Open the plan that covers your task in the [plan index](docs/plans/00_index.md), if one exists.
3. Read [`docs/agent-standards.md`](docs/agent-standards.md) and [`docs/angular-standards.md`](docs/angular-standards.md).
4. Ask the user when terminology or the intended look is unclear. Don't guess on UX.

## Runbook and plans

The full convention is in the [runbook index](docs/runbook/00_index.md#working-convention). The rules you must follow:

- **Runbook** (`docs/runbook/NN_name.md`) records what was discussed, found, tried and decided. **Plans** (`docs/plans/NN_name.md`) describe work still to do. Numbering starts at `00` in each folder; never renumber existing files.
- **When a session finds or decides something**, write it down: a new runbook entry, or an added section in the active one. Label claims **user-reported**, **code-verified**, **proposed** or **open**.
- **When you implement plan work**, record in the runbook what changed, how it was validated, and its limits. Then update the plan's `Status` line. Never mark work done from docs alone.
- **Before you finish a session**, add a row to the runbook index's session ledger (date, work, outcome linked to the entry, next step) and add any new docs to both indexes.
- **Design questions get option papers**: 3–4 genuinely different options, each with how / cost / what it gives up, then one recommendation and open questions. Don't narrow to one path before the user picks.
- Every plan links back to its runbook source; runbook entries link to their plan. Keep docs compact: tables and short bullets over prose.
- This repo is **public**: keep examples synthetic. No private paths, hostnames, company names or real work data in docs, code or tests.

## Library rules

- **Host-agnostic.** No consumer-specific types or names in the library. Hosts adapt their data to `MermaidRuntime.*` (see the daemon's execution adapter pattern in [runbook 06](docs/runbook/06_agent-setup-and-daemon-inventory.md)).
- **Public API** is only what `src/public-api.ts` exports. Data types live in the `MermaidRuntime` namespace (`task-graph-model.ts`). Selectors use the `mr-` prefix.
- **Additive by default.** New behaviour arrives as an input with a safe default. If a default changes existing hosts' output, say so in the runbook entry and the README.
- **When the public API changes**, update the [README](README.md) and `.claude/agents/use-mermaid-runtime.md` in the same change, then run the sync.
- **Show it in the demo.** New capabilities get a demo page or control, so the user can try them at `pnpm run demo`.
- **Status updates never re-render Mermaid**: they toggle classes on the existing SVG. Only structural changes (nodes, edges, groups, direction, arrangement) re-render.

## Validate

| Command | When |
| --- | --- |
| `pnpm run build` | Every library change |
| `pnpm run demo:build` | Demo or public API changes |
| `pnpm run test:unit` | Every library change ([Vitest in Node and headless Chromium](README.md#testing-rendering-and-layout)) |
| `pnpm run test:e2e` | Rendering, layout, camera or navigation changes (Playwright starts the demo itself) |
| `pnpm run check:agent-instructions` | After touching agent instruction files |

- **Type checks use TypeScript 7.** With the owner's `ae` tool installed, run `ae app typecheck -p <tsconfig>` for each part you changed, and confirm it reports `ts7`:
  - Library: `projects/mermaid-runtime/tsconfig.lib.json`
  - Library browser tests: `projects/mermaid-runtime/tsconfig.spec.json`
  - Demo: `projects/demo/tsconfig.app.json`
  - Logic tests: `tsconfig.vitest.json` (`pnpm run test:unit` runs this one)
- Always pass `-p`. The root `tsconfig.json` also matches ignored folders. No config covers `e2e/` yet.
- That check skips Angular templates. The demo's shared app host (ngp) or `pnpm run demo:build` covers them.
- TypeScript 6 stays installed because Angular 22's build, packaging and browser tests require it. CI uses it too.
- Report results as they are: failing tests with their output, skipped steps as skipped.
- Rendering waits on `requestAnimationFrame`. A hidden or background browser pane never fires it, so renders stall in "settling". Check visuals with headless Playwright instead.
- Layout changes: record measured SVG sizes (before/after) in the runbook, as in [runbook 05](docs/runbook/05_group-layout-spike.md).

## Demo capture

- For maintained narrated UI walkthroughs, follow [`adopt-stop-motion-capture`](node_modules/@daxur-studios/stop-motion-ui/skills/adopt-stop-motion-capture/SKILL.md). Keep generated runs beneath ignored `ignore/` and use real Playwright locators and app readiness signals.

## Consumers

The main consumer is **Daxur Daemon** (zoneless). It installs a packed tarball via `pnpm run deploy` (consumer path in the gitignored `scripts/deploy.local.json`). Before changing a default or removing an API, search the consumer's usage and note the impact in the runbook. Daemon parts that may move into this library are tracked in [plan 09](docs/plans/09_daemon-extraction-candidates.md).

## Git safety — never destroy uncommitted work

Several agents and the human may share this working tree at the same time. Treat every file you didn't write this session as someone else's work in progress.

- **Forbidden:** `git stash` (any form), `git reset --hard`/`--merge`/`--keep`, `git checkout -- <path>`, `git checkout .`, `git restore` (any form), `git clean -f*`, `git rm` / recursive deletes of tracked files, `git push --force`/`--force-with-lease`, `git branch -D`/`-f`, `git rebase`, `git commit --amend` on shared branches, switching branches with a dirty tree.
- **Allowed:** read-only commands (`status`, `diff`, `log`, `show`, `blame`); `git add <specific paths>` + `git commit` for files **you** edited (never `git add .` or `-A`); `git switch -c <new-branch>`; `git pull --ff-only` on a clean tree.
- Follow the owner's global `work-practices/commits-and-review.md` for local staging, commits, worktrees and merges. If unavailable, leave changes unstaged for review. Push only on request.
- **If a dirty tree blocks you**, stop and ask the human. Don't tidy up.

## Local package archives

All local `.tgz` files go under `/ignore/packages/`, and `/ignore/` must be gitignored.
Follow [Local package archives](docs/local-packages.md) for packing, dependency paths and clone setup.
