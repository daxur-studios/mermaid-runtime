import { describe, expect, it } from 'vitest';
import { GraphViewMemory } from './graph-view-memory';

describe('GraphViewMemory', () => {
  const manual = { centerX: 0.25, centerY: 0.5, scale: 1.5 };
  it('distinguishes repeated IDs by ancestry and discards old layouts and runs', () => {
    const views = new GraphViewMemory();
    const left = JSON.stringify(['left', 'check']);
    const right = JSON.stringify(['right', 'check']);
    views.save(left, 'LR', manual);
    expect(views.lookup(right, 'LR')).toBeNull();
    expect(views.lookup(left, 'TD')).toBeNull();
    expect(views.lookup(left, 'LR')).toEqual(manual);
    views.save(left, 'LR', null);
    expect(views.lookup(left, 'LR')).toBeNull();
    views.save(right, 'LR', manual);
    views.clear();
    expect(views.lookup(right, 'LR')).toBeNull();
  });

  it('retains recently used levels in a bounded cache', () => {
    const views = new GraphViewMemory();
    for (let i = 0; i < 32; i++) views.save(String(i), 'LR', manual);
    views.save('0', 'LR', manual);
    views.save('32', 'LR', manual);
    expect(views.lookup('1', 'LR')).toBeNull();
    expect(views.lookup('0', 'LR')).toEqual(manual);
    expect(views.lookup('32', 'LR')).toEqual(manual);
  });
});
