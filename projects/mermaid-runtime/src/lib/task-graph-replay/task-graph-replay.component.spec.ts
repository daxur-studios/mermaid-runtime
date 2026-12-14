import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import type { MermaidRuntime } from '../task-graph-model';
import { TaskGraphReplayComponent } from './task-graph-replay.component';

describe('TaskGraphReplayComponent', () => {
  function createReplay() {
    const fixture = TestBed.createComponent(TaskGraphReplayComponent);
    const baseNodes: MermaidRuntime.Node[] = [
      { id: 'message', title: 'Await message', status: 'undone' },
      { id: 'cache', title: 'Poll cache', status: 'undone' },
      { id: 'verify', title: 'Check result', status: 'undone' },
    ];
    const events: MermaidRuntime.ExecutionEvent[] = [
      { seq: 1, at: '2026-01-01T00:00:01Z', kind: 'node-started', nodeId: 'message' },
      { seq: 2, at: '2026-01-01T00:00:02Z', kind: 'node-started', nodeId: 'cache' },
      { seq: 3, at: '2026-01-01T00:00:03Z', kind: 'node-ended', nodeId: 'message', status: 'complete' },
      { seq: 4, at: '2026-01-01T00:00:04Z', kind: 'node-ended', nodeId: 'cache', status: 'failed' },
    ];
    fixture.componentRef.setInput('baseNodes', baseNodes);
    fixture.componentRef.setInput('events', events);
    fixture.componentRef.setInput('transitions', [
      { from: 'message', to: 'verify' }, { from: 'cache', to: 'verify' },
    ]);
    type ReplayState = Parameters<TaskGraphReplayComponent['stateChange']['emit']>[0];
    const emitted = jasmine.createSpy<(state: ReplayState) => void>('stateChange');
    fixture.componentInstance.stateChange.subscribe(state => emitted(state));
    fixture.detectChanges();
    fixture.componentInstance.startReplay();
    fixture.detectChanges();

    function click(title: string) {
      const button: HTMLButtonElement = fixture.nativeElement.querySelector(`button[title="${title}"]`);
      button.click();
      fixture.detectChanges();
    }
    function seek(position: number) {
      const slider: HTMLInputElement = fixture.nativeElement.querySelector('input[type=range]');
      slider.value = String(position);
      slider.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    }
    return { click, seek, fixture, emitted, latest: () => emitted.calls.mostRecent().args[0], baseNodes, events };
  }

  it('keeps parallel waits independent and leaves the join pending on failure', () => {
    const { click, latest, events } = createReplay();
    click('Step forward');
    click('Step forward');
    expect(latest().nodes.map(node => node.status)).toEqual(['running', 'running', 'undone']);
    click('Step forward');
    expect(latest().currentNodeId).toBe('cache');
    expect(latest().nodes[0].endedAt).toBe(events[2].at);
    click('Step forward');
    expect(latest().currentEvent).toEqual(events[3]);
    expect(latest().nodes.map(node => node.status)).toEqual(['complete', 'failed', 'undone']);
  });

  it('rewinds the failure and its timestamp without mutating the host nodes', () => {
    const { click, latest, baseNodes, events } = createReplay();
    const original = structuredClone(baseNodes);
    click('Last step');
    expect(latest().nodes[1].endedAt).toBe(events[3].at);
    click('Step back');
    expect(latest().nodes[1].status).toBe('running');
    expect(latest().nodes[1].endedAt).toBeUndefined();
    click('First step');
    expect(latest().currentEvent).toBeNull();
    expect(latest().nodes).toEqual(original);
    expect(baseNodes).toEqual(original);
  });

  it('keeps each attempt’s own time and clears live results on rewind', () => {
    const { fixture, events, baseNodes, seek, latest } = createReplay();
    const live = { ...baseNodes[1], startedAt: 'later', endedAt: 'later', durationMs: 9000,
      error: 'later failure', progressPercent: 86, progressLabel: 'live', activeChildNodeProgresses: [71] };
    fixture.componentRef.setInput('baseNodes', [baseNodes[0], live, baseNodes[2]]);
    fixture.componentRef.setInput('events', [
      ...events,
      { seq: 5, at: '2026-01-01T00:00:05Z', kind: 'node-started', nodeId: 'cache' },
      { seq: 6, at: '2026-01-01T00:00:08Z', kind: 'node-ended', nodeId: 'cache' },
    ]);
    fixture.detectChanges();
    seek(6);
    expect(latest().nodes[1].durationMs).toBe(3000);
    seek(5);
    const retry = latest().nodes[1];
    expect(retry.startedAt).toBe('2026-01-01T00:00:05Z');
    expect(retry.endedAt).toBeUndefined();
    expect(retry.durationMs).toBeUndefined();
    expect(retry.error).toBeUndefined();
    expect(retry.progressPercent).toBeUndefined();
    expect(retry.progressLabel).toBeUndefined();
    expect(retry.activeChildNodeProgresses).toBeUndefined();
    seek(4);
    expect(latest().nodes[1].endedAt).toBe(events[3].at);
    expect(latest().nodes[1].durationMs).toBe(2000);
    seek(0);
    expect(latest().nodes[1]).toEqual(baseNodes[1]);
    expect(live.progressPercent).toBe(86);
  });

  it('returns focus to a parallel wait when the newest wait ends first', () => {
    const { fixture, events, seek, latest } = createReplay();
    fixture.componentRef.setInput('events', [...events.slice(0, 2), { ...events[3], seq: 3 }]);
    fixture.detectChanges();
    seek(3);
    expect(latest().currentNodeId).toBe('message');
  });

  it('freezes progress and resumes the remaining time until the next event', fakeAsync(() => {
    spyOn(performance, 'now').and.callFake(() => Date.now());
    const { fixture, click, latest, emitted } = createReplay();
    fixture.componentRef.setInput('progressNodeIds', ['message']);
    fixture.detectChanges();
    tick(1100);
    fixture.detectChanges();
    tick(480);
    click('Pause');
    const progress = latest().nodes[0].progressPercent;
    expect(progress).toBeGreaterThan(0);
    const pausedCount = emitted.calls.count();
    tick(6000);
    fixture.detectChanges();
    expect(emitted.calls.count()).toBe(pausedCount);
    expect(latest().nodes[0].progressPercent).toBe(progress);
    click('Play');
    tick(610);
    fixture.detectChanges();
    expect(latest().currentEvent?.seq).toBe(1);
    tick(20);
    fixture.detectChanges();
    expect(latest().currentEvent?.seq).toBe(2);
    fixture.destroy();
  }));

  it('preserves the fraction on speed changes and cancels the old clock on history replacement', fakeAsync(() => {
    spyOn(performance, 'now').and.callFake(() => Date.now());
    const { fixture, latest, events, click } = createReplay();
    const speed: HTMLSelectElement = fixture.nativeElement.querySelector('select');
    tick(550);
    speed.value = '500';
    speed.dispatchEvent(new Event('change'));
    tick(249);
    fixture.detectChanges();
    expect(latest().currentEvent).toBeNull();
    tick(1);
    fixture.detectChanges();
    expect(latest().currentEvent).toEqual(events[0]);
    fixture.componentRef.setInput('events', [events[0]]);
    fixture.detectChanges();
    tick(5000);
    fixture.detectChanges();
    expect(latest().currentEvent).toBeNull();
    click('Play');
    tick(500);
    fixture.detectChanges();
    expect(latest().currentEvent).toEqual(events[0]);
    expect(fixture.nativeElement.querySelector('button[title="Play"]').disabled).toBeTrue();
    fixture.destroy();
  }));

  it('reconstructs progress when scrubbing and clears it on a direct seek to a retry', () => {
    const { fixture, events, seek, latest } = createReplay();
    fixture.componentRef.setInput('progressNodeIds', new Set(['message']));
    fixture.componentRef.setInput('events', [
      ...events, { seq: 5, at: '2026-01-01T00:00:05Z', kind: 'node-started', nodeId: 'message' },
    ]);
    fixture.detectChanges();
    seek(2);
    expect(latest().nodes[0].progressPercent).toBe(50);
    seek(5);
    expect(latest().nodes[0].progressPercent).toBe(0);
    seek(2);
    expect(latest().nodes[0].progressPercent).toBe(50);
  });
});
