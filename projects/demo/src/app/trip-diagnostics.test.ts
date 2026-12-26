import { describe, expect, it } from 'vitest';
import { DIAGNOSTICS, diagnosticEvidence } from './trip-diagnostics';
import { buildCommand, buildWorkDemo } from './work-demo-data';

describe('Trip diagnostics', () => {
  it('keeps other command subtitles specific to their own steps', () => {
    expect(buildCommand({ type: 'shell', title: 'Export receipt' })).toBe('tripcli export {{tripId}}');
    expect(buildCommand({ type: 'shell', title: 'Warm up service' })).toBe('tripcli shell warm-up-service {{tripId}}');
  });

  it('keeps three one-second checks independent and blocks the join only on failure', () => {
    for (const sample of DIAGNOSTICS) {
      const at = (tick: number) => buildWorkDemo(1, 'local', tick, 'subflows', !!sample.failedType, false, false, sample)
        .nodes[4].subgraph!.nodes[0].subgraph!.nodes;
      expect(at(16.75).filter(node => node.status === 'running').map(node => node.type)).toEqual(['shell', 'log', 'verify']);
      const results = at(17).slice(0, 3);
      expect(results.map(node => node.durationMs)).toEqual([1000, 1000, 1000]);
      expect(results.filter(node => node.status === 'failed').map(node => node.error)).toEqual(sample.error ? [sample.error] : []);
      expect(at(17.25)[3].status).toBe(sample.failedType ? 'undone' : 'running');
      expect(at(16).map(node => diagnosticEvidence(node, 'South depot', sample.id))).toEqual([null, null, null, null]);
    }
  });

  it('shows only observations up to the current tick and keeps the last three lines', () => {
    const sample = DIAGNOSTICS[0];
    const at = (tick: number) => buildWorkDemo(1, 'local', tick, 'flat', false, true, true, sample)
      .nodes.slice(16, 19).map(node => diagnosticEvidence(node, 'East depot', sample.id));
    expect(at(16.25)[0]).toEqual(expect.objectContaining({ lines: ['Reading DEMO-1042'], exit: null }));
    expect(at(16.25)[2]).toEqual(expect.objectContaining({ actual: null }));
    expect(at(16.5)[1]).toEqual(expect.objectContaining({ matches: 0 }));
    expect(at(16.75)[2]).toEqual(expect.objectContaining({ actual: 'East depot' }));
    const [cli, logs, check] = at(17);
    expect(cli).toEqual(expect.objectContaining({ lines: ['Found 1 trip leg', 'Writing receipt…', 'Receipt exported'], exit: 0 }));
    expect(logs).toEqual(expect.objectContaining({ matches: 1 }));
    expect(check).toEqual(expect.objectContaining({ result: 'Match' }));
    expect(at(16.25)[1]).toEqual(expect.objectContaining({ matches: 0, elapsed: 0.25 }));
  });

  it('always generates a different depot for a mismatch, including a user-supplied South depot', () => {
    const sample = DIAGNOSTICS.find(option => option.failedType === 'verify')!;
    const step = buildWorkDemo(1, 'local', 17, 'flat', true, false, false, sample).nodes[18];
    expect(diagnosticEvidence(step, 'South depot', sample.id)).toEqual(expect.objectContaining({
      expected: 'South depot', actual: 'North depot', result: 'Mismatch',
    }));
  });
});
