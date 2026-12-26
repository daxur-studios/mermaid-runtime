import { describe, expect, it } from 'vitest';
import { buildSubflowNode, buildWorkDemo, CHECKS_GROUP } from './work-demo-data';

describe('Subflow progress', () => {
  it('keeps running children in graph order and ignores missing or stale values', () => {
    const node = buildSubflowNode('sync', 'Sync order', '', [
      { id: 'done', title: 'Submit', status: 'complete', progressPercent: 100 },
      { id: 'sql', title: 'SQL', status: 'running', progressPercent: 75 },
      { id: 'log', title: 'Log', status: 'running' },
      { id: 'queued', title: 'Verify', status: 'undone', progressPercent: 90 },
      { id: 'kafka', title: 'Kafka', status: 'running', progressPercent: 25 },
    ], []);
    expect(node.progressPercent).toBe(20);
    expect(node.activeChildNodeProgresses).toEqual([75, 25]);
  });

  it('reports both parallel waits and removes their values when they finish', () => {
    const sync = (tick: number) => buildWorkDemo(1, 'local', tick, 'subflows', false).nodes[4];
    expect(sync(16.5).activeChildNodeProgresses).toEqual([50, 50]);
    expect(sync(17).activeChildNodeProgresses).toEqual([]);
    expect(sync(17).progressPercent).toBe(50);
  });

  it('joins all preview branches and stops at a failed wait without blocking sibling checks', () => {
    for (const count of [3, 4, 5, 6, 7, 8]) {
      const sample = (tick: number, fail = false) => buildWorkDemo(1, 'local', tick, 'subflows', fail, false, false, count)
        .nodes[4].subgraph!.nodes[0];
      const group = sample(16.5);
      expect(group.id).toBe(CHECKS_GROUP);
      expect(group.subgraph!.transitions).toHaveLength(count);
      expect(group.activeChildNodeProgresses).toHaveLength(count);
      expect(sample(16.75).activeChildNodeProgresses).toHaveLength(count - 1);
      expect(sample(17.25).subgraph!.nodes[count].status).toBe('running');
      const stopped = sample(17, true).subgraph!.nodes;
      expect(stopped[1].status).toBe('failed');
      expect(stopped.slice(2, count).every(node => node.status === 'complete')).toBe(true);
      expect(stopped[count].status).toBe('undone');
    }
  });
});
