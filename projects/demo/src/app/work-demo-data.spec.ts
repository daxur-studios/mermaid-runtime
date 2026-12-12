import { buildSubflowNode, buildWorkDemo } from './work-demo-data';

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
});
