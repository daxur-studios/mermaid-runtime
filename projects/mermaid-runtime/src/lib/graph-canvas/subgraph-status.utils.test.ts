import { describe, expect, it, vi } from 'vitest';
import type { MermaidRuntime } from '../task-graph-model';
import { correctSubgraphStatuses, resolveSubgraphStatus } from './subgraph-status.utils';

const steps = (...statuses: string[]) => statuses.map((status) => ({ status }));
const node = (id: string, status: string, children?: MermaidRuntime.Node[]): MermaidRuntime.Node =>
  ({ id, title: id, status, ...(children ? { subgraph: { nodes: children } } : {}) });

describe('resolveSubgraphStatus', () => {
  const cases: [host: string, steps: string[], expected: string][] = [
    ['failed', ['complete', 'complete'], 'complete'],
    ['failed', ['complete', 'skipped'], 'complete'],
    ['failed', ['skipped', 'skipped'], 'skipped'],
    ['failed', ['complete', 'failed'], 'failed'],
    ['failed', ['complete', 'undone'], 'failed'],
    ['failed', ['complete', 'running'], 'failed'],
    ['failed', ['undone', 'undone'], 'failed'],
    ['failed', [], 'failed'],
    ['undone', ['undone', 'undone'], 'undone'],
    ['undone', ['complete', 'undone'], 'running'],
    ['undone', ['failed', 'running'], 'running'],
    ['undone', ['complete', 'failed', 'undone'], 'failed'],
    ['undone', ['complete', 'complete'], 'complete'],
    ['undone', ['complete', 'queued'], 'undone'],
    ['running', ['complete', 'complete'], 'running'],
    ['complete', ['complete', 'failed'], 'complete'],
    ['blocked', ['complete'], 'blocked'],
  ];
  for (const [host, children, expected] of cases) {
    it(`${host} with [${children.join(', ')}] is ${expected}`, () => {
      expect(resolveSubgraphStatus({ status: host }, steps(...children))).toBe(expected);
    });
  }

  it('keeps a failure the parent explains with its own error', () => {
    expect(resolveSubgraphStatus({ status: 'failed', error: 'Setup failed' }, steps('complete'))).toBe('failed');
  });
});

describe('correctSubgraphStatuses', () => {
  it('corrects nested levels first without changing the host data', () => {
    const graph = { nodes: [node('outer', 'failed', [node('inner', 'failed', [node('step', 'complete')])])] };
    const before = structuredClone(graph);
    const outer = correctSubgraphStatuses(graph).nodes[0];
    expect(outer.status).toBe('complete');
    expect(outer.subgraph!.nodes[0].status).toBe('complete');
    expect(graph).toEqual(before);
  });

  it('returns the same graph when nothing needs correcting', () => {
    const graph = { nodes: [node('group', 'complete', [node('step', 'complete')]), node('plain', 'failed')] };
    expect(correctSubgraphStatuses(graph)).toBe(graph);
  });

  it('asks a resolver only about the level it is given', () => {
    const lookup = vi.fn(() => ({ nodes: [node('self', 'complete')] }));
    expect(correctSubgraphStatuses({ nodes: [node('self', 'failed')] }, lookup).nodes[0].status).toBe('complete');
    expect(lookup).toHaveBeenCalledTimes(1);
  });
});
