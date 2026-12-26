import { describe, expect, it } from 'vitest';
import { buildRandomDemo, FAILURE_REASONS, generateRandomFlow, hasActivity, previewMoment, readRandomLimit, withFailureTarget } from './random-demo-data';
import { DEMO_NODE_KINDS } from './demo-node-kinds';

describe('Generated workflow fixtures', () => {
  it('finds the busiest reachable moment for the current view, including overlapping phases', () => {
    for (const [seed, size] of [[105, 'small'], [14, 'medium'], [43, 'large'], [95, 'large']] as const) {
      const flow = generateRandomFlow(seed, size);
      for (const view of ['subflows', 'grouped', 'flat'] as const) {
        for (const fail of [true, false]) {
          const limit = readRandomLimit(flow, fail);
          const moment = previewMoment(flow, view, fail);
          let maximum = 0;
          for (let tick = 0; tick < limit; tick += 0.25) {
            const counts = new Map<number, number>();
            for (const step of flow.steps) {
              if (step.startTick >= tick || step.startTick + step.durationTicks <= tick || !hasActivity(step, true)) continue;
              const key = view === 'subflows' ? step.phase : 0;
              const count = (counts.get(key) ?? 0) + 1;
              counts.set(key, count);
              maximum = Math.max(count, maximum);
            }
          }
          expect(moment?.count ?? 0).toBe(maximum);
          if (!moment) continue;
          expect(moment.tick).toBeLessThan(limit);
          const graph = buildRandomDemo(flow, moment.tick, view, fail);
          const level = view === 'subflows' ? graph.nodes.find(n => n.id === moment.path[0])!.subgraph!.nodes : graph.nodes;
          const active = level.filter(n => n.status === 'running' && hasActivity(n, true));
          expect(active.length).toBe(maximum);
          expect(new Set(active.map(n => n.type)).size).toBe(moment.tools);
        }
      }
    }
    expect(previewMoment(generateRandomFlow(105, 'small'), 'flat', false)).toBeNull();
    expect(previewMoment(generateRandomFlow(14, 'medium'), 'subflows', false)?.tools).toBe(3);
  });

  it('reproduces each size and exercises every configured icon and failure type', () => {
    const seen = new Set<string>();
    for (const size of ['small', 'medium', 'large'] as const) {
      for (const seed of [0, 777, 4242, 999999]) {
        const flow = generateRandomFlow(seed, size);
        expect(generateRandomFlow(seed, size)).toEqual(flow);
        const ids = new Set(flow.steps.map(step => step.id));
        expect(ids.size).toBe(flow.steps.length);
        expect(flow.edges.every(edge => ids.has(edge.from) && ids.has(edge.to))).toBe(true);
        for (const step of flow.steps) {
          expect(DEMO_NODE_KINDS[step.type]?.icon).toBeTruthy();
          if (step.skipped || seen.has(step.type)) continue;
          seen.add(step.type);
          const target = withFailureTarget(flow, step);
          const flat = buildRandomDemo(target, target.failTick, 'flat', true);
          const failures = flat.nodes.filter(node => node.status === 'failed');
          expect(failures.map(node => node.id)).toEqual([step.id]);
          expect(failures[0].error).toBe(FAILURE_REASONS[step.type]);
          expect(flat.nodes.every(node => !target.blockedStepIds.has(node.id) || ['skipped', 'undone'].includes(node.status))).toBe(true);
          const compact = buildRandomDemo(target, target.failTick, 'subflows', true);
          expect(compact.nodes[step.phase].status).toBe('failed');
        }
      }
    }
    expect([...seen].sort()).toEqual(Object.keys(FAILURE_REASONS).sort());
  });
});
