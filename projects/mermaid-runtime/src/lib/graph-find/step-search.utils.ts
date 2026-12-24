import type { MermaidRuntime } from "../task-graph-model";

/**
 * A step and where it lives in the nested graphs.
 *
 * VALUE: `path` and `node.id` are what `revealStep` needs, and `trail` is what a
 * person needs to recognise the step in a list.
 */
export interface StepLocation {
  node: MermaidRuntime.Node;
  /** Ids of the drillable steps to open, outermost first. Empty for the top level. */
  path: readonly string[];
  /** Names of those drillable steps, in the same order. */
  trail: readonly string[];
  /** Label of the group box around the step, if it has one. */
  groupLabel: string | null;
}

/** Returns the child graph to look inside, or null to stop at this step. */
export type ChildGraphLookup = (node: MermaidRuntime.Node) => MermaidRuntime.Graph | null | undefined;

/** Deepest nesting searched, so a resolver that keeps returning new graphs cannot run forever. */
export const MAX_SEARCH_DEPTH = 8;

/** Most steps visited in one pass, which bounds the work for a self-referencing resolver. */
export const MAX_SEARCHED_STEPS = 10_000;

/** Match quality of a search result, best first. */
const MATCH_RANK = { titleStart: 0, title: 1, details: 2 } as const;

/** Lists every step in the graph's own order, each parent before the steps inside it. */
export function collectSteps(root: MermaidRuntime.Graph, lookup: ChildGraphLookup): StepLocation[] {
  const steps: StepLocation[] = [];
  const visit = (graph: MermaidRuntime.Graph, path: readonly string[], trail: readonly string[], openIds: readonly string[]): void => {
    const groupLabels = new Map((graph.groups ?? []).flatMap((group) => group.nodeIds.map((id) => [id, group.label] as const)));
    for (const node of graph.nodes) {
      if (steps.length >= MAX_SEARCHED_STEPS) return;
      steps.push({ node, path, trail, groupLabel: groupLabels.get(node.id) ?? null });
      if (path.length >= MAX_SEARCH_DEPTH) continue;
      // A task that calls itself reuses its subgraph id at every level.
      if (node.subgraphId && openIds.includes(node.subgraphId)) continue;
      const child = lookup(node);
      if (!child) continue;
      visit(child, [...path, node.id], [...trail, node.subgraphLabel ?? node.title],
        node.subgraphId ? [...openIds, node.subgraphId] : openIds);
    }
  };
  visit(root, [], [], []);
  return steps;
}

/** Identifies a step across levels, since two subgraphs may reuse an id. */
export function buildStepKey(path: readonly string[], nodeId: string): string {
  return JSON.stringify([...path, nodeId]);
}

/**
 * Lists the steps that really failed.
 *
 * PURPOSE: A failed parent only says that something inside it went wrong.
 *
 * VALUE: Names the innermost failed steps, and the parent itself only when nothing
 * inside it failed. A parent that finished anyway has dealt with its failures, so
 * they are left out.
 */
export function findFailedSteps(root: MermaidRuntime.Graph, lookup: ChildGraphLookup): StepLocation[] {
  const failed = collectSteps(root, (node) => (node.status === "complete" || node.status === "skipped" ? null : lookup(node)))
    .filter(({ node }) => node.status === "failed");
  const explained = new Set(failed.flatMap(({ path }) => path.map((id, depth) => buildStepKey(path.slice(0, depth), id))));
  return failed.filter(({ node, path }) => !explained.has(buildStepKey(path, node.id)));
}

/**
 * Finds steps by any words in their name or details.
 *
 * VALUE: Words may appear in any order and across fields, so `sql failed` finds a
 * failed SQL step. Matches in the title come first, then the graph's own order.
 */
export function searchSteps(steps: readonly StepLocation[], query: string): StepLocation[] {
  const text = query.trim().toLowerCase();
  if (!text) return [];
  const words = text.split(/\s+/);
  const ranked: { step: StepLocation; rank: number }[] = [];
  for (const step of steps) {
    const { node } = step;
    const title = node.title.toLowerCase();
    const details = [title, node.subtitle, node.type, node.status, node.error, node.id, step.groupLabel].join("\n").toLowerCase();
    if (!words.every((word) => details.includes(word))) continue;
    const inTitle = words.every((word) => title.includes(word));
    ranked.push({ step, rank: title.startsWith(text) ? MATCH_RANK.titleStart : inTitle ? MATCH_RANK.title : MATCH_RANK.details });
  }
  return ranked.sort((a, b) => a.rank - b.rank).map(({ step }) => step);
}
