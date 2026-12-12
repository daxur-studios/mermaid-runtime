import { buildRandomDemo, FAILURE_REASONS, generateRandomFlow, withFailureTarget } from './random-demo-data';
import { DEMO_NODE_KINDS } from './demo-node-kinds';

describe('Generated workflow fixtures', () => {
  it('reproduces each size and exercises every configured icon and failure type', () => {
    const seen = new Set<string>();
    for (const size of ['small', 'medium', 'large'] as const) {
      for (const seed of [0, 777, 4242, 999999]) {
        const flow = generateRandomFlow(seed, size);
        expect(generateRandomFlow(seed, size)).toEqual(flow);
        const ids = new Set(flow.steps.map(step => step.id));
        expect(ids.size).toBe(flow.steps.length);
        expect(flow.edges.every(edge => ids.has(edge.from) && ids.has(edge.to))).toBeTrue();
        for (const step of flow.steps) {
          expect(DEMO_NODE_KINDS[step.type]?.icon).toBeTruthy();
          if (step.skipped || seen.has(step.type)) continue;
          seen.add(step.type);
          const target = withFailureTarget(flow, step);
          const flat = buildRandomDemo(target, target.failTick, 'flat', true);
          const failures = flat.nodes.filter(node => node.status === 'failed');
          expect(failures.map(node => node.id)).toEqual([step.id]);
          expect(failures[0].error).toBe(FAILURE_REASONS[step.type]);
          expect(flat.nodes.every(node => !target.blockedStepIds.has(node.id) || ['skipped', 'undone'].includes(node.status))).toBeTrue();
          const compact = buildRandomDemo(target, target.failTick, 'subflows', true);
          expect(compact.nodes[step.phase].status).toBe('failed');
        }
      }
    }
    expect([...seen].sort()).toEqual(Object.keys(FAILURE_REASONS).sort());
  });
});
