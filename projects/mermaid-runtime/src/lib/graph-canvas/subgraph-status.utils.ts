import type { MermaidRuntime } from "../task-graph-model";

/**
 * Finds the child graph whose steps may correct a node's status.
 *
 * VALUE: Keeps the rule independent of where a host stores its subgraphs.
 */
export type SubgraphLookup = (node: MermaidRuntime.Node) => MermaidRuntime.Graph | null | undefined;

/** Reads the child graph a host stored on the node itself. */
const readInlineSubgraph: SubgraphLookup = (node) => node.subgraph;

/**
 * Corrects a drillable node's status when its own steps show it is wrong.
 *
 * PURPOSE: Hosts often mark every unfinished parent `failed` when a run stops, or
 * never update a parent at all, although its steps report the right result.
 *
 * VALUE: Only `failed` and `undone` are corrected. `running` stays, because the host
 * may still add steps or finish up; a host's own states stay too. A `failed` parent
 * with its own `error`, or with an unfinished or failed step, stays failed.
 */
export function resolveSubgraphStatus(
  node: Pick<MermaidRuntime.Node, "status" | "error">,
  steps: ReadonlyArray<Pick<MermaidRuntime.Node, "status">>,
): MermaidRuntime.NodeStatus {
  if (steps.length === 0 || (node.status !== "failed" && node.status !== "undone")) return node.status;

  const counts = new Map<MermaidRuntime.NodeStatus, number>([["undone", 0], ["running", 0], ["complete", 0], ["failed", 0], ["skipped", 0]]);
  for (const { status } of steps) {
    const count = counts.get(status);
    // A state only the host understands could mean anything, so trust the host's parent status.
    if (count === undefined) return node.status;
    counts.set(status, count + 1);
  }
  const count = (status: MermaidRuntime.NodeStatus) => counts.get(status) ?? 0;

  const settled = count("complete") + count("skipped") === steps.length;
  const settledStatus = count("complete") > 0 ? "complete" : "skipped";
  if (node.status === "failed") return settled && !node.error ? settledStatus : "failed";
  if (count("undone") === steps.length) return "undone";
  if (settled) return settledStatus;
  if (count("running") > 0) return "running";
  return count("failed") > 0 ? "failed" : "running";
}

/**
 * Corrects every drillable node in a graph, innermost level first.
 *
 * VALUE: Never changes the host's objects, and returns the same graph when nothing
 * needed correcting. `lookup` applies to this level; deeper levels use inline
 * subgraphs only, so a resolver for self-referencing tasks cannot recurse forever.
 */
export function correctSubgraphStatuses(
  graph: MermaidRuntime.Graph,
  lookup: SubgraphLookup = readInlineSubgraph,
): MermaidRuntime.Graph {
  let changed = false;
  const nodes = graph.nodes.map((node) => {
    const child = lookup(node);
    if (!child) return node;
    const corrected = correctSubgraphStatuses(child);
    const status = resolveSubgraphStatus(node, corrected.nodes);
    const inlineChanged = child === node.subgraph && corrected !== child;
    if (status === node.status && !inlineChanged) return node;
    changed = true;
    return { ...node, status, ...(inlineChanged ? { subgraph: corrected } : {}) };
  });
  return changed ? { ...graph, nodes } : graph;
}
