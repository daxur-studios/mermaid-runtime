import { TestBed } from '@angular/core/testing';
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
    return { click, latest: () => emitted.calls.mostRecent().args[0], baseNodes, events };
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
});
