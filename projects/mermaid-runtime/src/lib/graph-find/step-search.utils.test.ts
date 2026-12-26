import { describe, expect, it } from 'vitest';
import type { MermaidRuntime } from '../task-graph-model';
import { collectSteps, findFailedSteps, MAX_SEARCH_DEPTH, MAX_SEARCHED_STEPS, searchSteps } from './step-search.utils';

const step = (id: string, status = 'complete', extra: Partial<MermaidRuntime.Node> = {}): MermaidRuntime.Node => ({ id, title: id, status, ...extra });
const parent = (id: string, status: string, nodes: MermaidRuntime.Node[]) => step(id, status, { subgraph: { nodes } });
const inline = (node: MermaidRuntime.Node) => node.subgraph;
const failures = (nodes: MermaidRuntime.Node[]) => findFailedSteps({ nodes }, inline).map(({ path, node }) => [...path, node.id].join('/'));

describe('findFailedSteps', () => {
  it('names the innermost failure instead of the parents around it', () => {
    expect(failures([
      step('start'),
      parent('trip', 'failed', [parent('book', 'failed', [step('pay', 'failed'), step('mail', 'undone')]), step('log', 'failed')]),
      step('verify', 'failed'),
    ])).toEqual(['trip/book/pay', 'trip/log', 'verify']);
  });

  it('names the parent when no step inside it failed', () => {
    expect(failures([parent('setup', 'failed', [step('a'), step('b', 'undone')])])).toEqual(['setup']);
  });

  it('finds a failure inside a parent that is still running, and ignores one the parent recovered from', () => {
    expect(failures([
      parent('live', 'running', [step('x', 'failed'), step('y', 'running')]),
      parent('recovered', 'complete', [step('x', 'failed'), step('retry')]),
    ])).toEqual(['live/x']);
  });

  it('tells steps with the same id apart by their parents', () => {
    expect(failures([parent('a', 'failed', [step('check', 'failed')]), step('check', 'failed')])).toEqual(['a/check', 'check']);
  });
});

describe('collectSteps', () => {
  it('stops at a task that calls itself', () => {
    const loop: MermaidRuntime.Graph = { nodes: [step('again', 'running', { subgraphId: 'loop' })] };
    expect(collectSteps(loop, () => loop).length).toBe(2);
  });

  it('bounds a resolver that never runs out of graphs', () => {
    const chain: MermaidRuntime.Graph = { nodes: [step('one')] };
    expect(collectSteps(chain, () => chain).length).toBe(MAX_SEARCH_DEPTH + 1);
    const wide: MermaidRuntime.Graph = { nodes: Array.from({ length: 20 }, (_, index) => step(`n${index}`)) };
    expect(collectSteps(wide, () => wide).length).toBe(MAX_SEARCHED_STEPS);
  });
});

describe('searchSteps', () => {
  const steps = collectSteps({
    nodes: [
      step('one', 'complete', { title: 'Prepare SQL cache' }),
      step('two', 'failed', { title: 'Poll routes', type: 'SQL', error: 'Timed out' }),
      step('three', 'complete', { title: 'SQL cleanup' }),
      parent('four', 'complete', [step('five', 'complete', { title: 'Send receipt' })]),
    ],
    groups: [{ id: 'g', label: 'Reports', nodeIds: ['three'] }],
  }, inline);
  const search = (query: string) => searchSteps(steps, query).map(({ node }) => node.id);

  it('puts titles that start with the text first, then other titles, then details', () => {
    expect(search('sql')).toEqual(['three', 'one', 'two']);
  });

  it('matches words in any order across the name, status, error and group', () => {
    expect(search('failed sql')).toEqual(['two']);
    expect(search('timed ROUTES')).toEqual(['two']);
    expect(search('reports')).toEqual(['three']);
  });

  it('finds nested steps with their location, and nothing for an empty query', () => {
    expect(searchSteps(steps, 'receipt')[0]).toEqual(expect.objectContaining({ path: ['four'], trail: ['four'] }));
    expect(search('   ')).toEqual([]);
    expect(search('missing')).toEqual([]);
  });
});
