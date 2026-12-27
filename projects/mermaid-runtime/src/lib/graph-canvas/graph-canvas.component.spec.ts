import { afterEach, describe, expect, it, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import mermaid from 'mermaid';
import type { MermaidRuntime } from '../task-graph-model';
import { GraphCanvasComponent } from './graph-canvas.component';

describe('GraphCanvasComponent run and navigation state', () => {
  afterEach(() => { vi.restoreAllMocks(); });

  function createCanvas() {
    const fixture = TestBed.createComponent(GraphCanvasComponent);
    const canvas = fixture.componentInstance;
    // Observe navigation synchronously. The empty-level test also waits for the SVG swap.
    const update = (nodes: MermaidRuntime.Node[], replay = false) => {
      fixture.componentRef.setInput('nodes', nodes);
      fixture.componentRef.setInput('replayActive', replay);
      fixture.detectChanges();
    };
    return { fixture, canvas, update };
  }

  it('reveals a nested step with the events a person would cause, and pauses follow', () => {
    const { fixture, canvas, update } = createCanvas();
    fixture.componentRef.setInput('followExecution', true);
    const inner: MermaidRuntime.Node = { id: 'pay', title: 'Pay', status: 'failed' };
    update([
      { id: 'trip', title: 'Trip', status: 'failed', subgraph: { nodes: [{ id: 'log', title: 'Log', status: 'complete' }, inner] } },
      { id: 'done', title: 'Done', status: 'undone' },
    ]);
    const events: string[] = [];
    canvas.graphPathChange.subscribe((path) => events.push(`path ${path.join('/')}`));
    canvas.nodeSelected.subscribe((id) => events.push(`selected ${id}`));

    expect(canvas.revealStep('missing')).toBe(false);
    expect(canvas.revealStep('pay', ['nowhere'])).toBe(false);
    expect(events).toEqual([]);
    expect(canvas.failureIndex()).toBe(-1);
    expect(canvas.showNextFailure()).toBe(true);
    expect(events).toEqual(['path trip', 'selected pay']);
    expect(canvas.selectedNode()?.id).toBe('pay');
    expect(canvas.failureIndex()).toBe(0);
    expect(canvas['bannerMessage']()?.id).toBe('recenter-running');

    // The host echoes the path back, as a routed app does.
    fixture.componentRef.setInput('path', ['trip']);
    fixture.detectChanges();
    expect(canvas.selectedNode()?.id).toBe('pay');
    expect(canvas.revealStep('log')).toBe(true);
    expect(events).toEqual(['path trip', 'selected pay', 'selected log']);
  });

  it('lists failures from a resolver only for a failed step, and none during replay', () => {
    const { fixture, canvas, update } = createCanvas();
    const child: MermaidRuntime.Graph = { nodes: [{ id: 'inner', title: 'Inner', status: 'failed' }] };
    fixture.componentRef.setInput('subgraphResolver', (node: MermaidRuntime.Node) => node.id === 'a' ? child : null);
    const failed = () => canvas.failures().map(({ path, node }) => [...path, node.id].join('/'));
    update([{ id: 'a', title: 'A', status: 'running' }]);
    expect(failed(), 'may be an earlier run').toEqual([]);
    fixture.componentRef.setInput('subgraphStatus', 'resolved');
    expect(failed()).toEqual(['a/inner']);
    fixture.componentRef.setInput('subgraphStatus', 'auto');
    update([{ id: 'a', title: 'A', status: 'failed' }]);
    expect(failed()).toEqual(['a/inner']);
    expect(canvas.searchSteps('inner').map(({ path }) => path)).toEqual([['a']]);
    update([{ id: 'a', title: 'A', status: 'failed' }], true);
    expect(failed()).toEqual([]);
  });

  it('settles empty levels, renders late data and removes the old SVG when emptied again', async () => {
    const { fixture, canvas, update } = createCanvas();
    const render = async (nodes: MermaidRuntime.Node[]) => {
      const settled = new Promise<void>(resolve => {
        const listener = canvas.renderSettled.subscribe(() => {
          listener.unsubscribe();
          resolve();
        });
      });
      update(nodes);
      fixture.detectChanges();
      await settled;
      expect(canvas.renderStatus().phase).toBe('stable');
    };
    const svg = () => fixture.nativeElement.querySelector('.graph-canvas__mermaid svg');
    await render([]);
    expect(svg()).toBeNull();
    await render([{ id: 'loaded', title: 'Received data', status: 'undone' }]);
    expect(svg()?.querySelector('.nodeLabel')?.textContent).toContain('Received data');
    await render([]);
    expect(svg()).toBeNull();
    expect(canvas.minimapContentRect()).toBeNull();
    expect(canvas.minimapNodes()).toEqual([]);
  });

  it('keeps overall progress on the border while children change without replacing the SVG', async () => {
    const { fixture, canvas, update } = createCanvas();
    fixture.componentRef.setInput('activityPulses', false);
    const step = { id: 'poll', title: 'Poll for order confirmation', status: 'running' };
    const settled = new Promise<void>(resolve => canvas.renderSettled.subscribe(() => resolve()));
    update([{ ...step, progressPercent: 25 }]);
    await settled;
    const node = fixture.nativeElement.querySelector('.graph-canvas__mermaid .node') as SVGGElement;
    const traces = () => node.querySelectorAll<SVGPathElement>(':scope > .mr-node-progress-trace');
    const trace = traces()[0];
    const border = node.querySelector<SVGGraphicsElement>('.label-container')!.getBBox();
    const tick = async (progressPercent: number, activeChildNodeProgresses: number[], status = 'running') => {
      update([{ ...step, status, progressPercent, activeChildNodeProgresses }]);
      await new Promise(requestAnimationFrame);
      expect(node.isConnected).toBe(true);
    };
    expect(trace.getBBox().width).toBeCloseTo(border.width);
    await tick(50, [0, 20, 40]);
    expect(traces().length).toBe(3);
    expect(traces()[0]).toBe(trace);
    expect(trace.getBBox().width).toBeCloseTo(border.width);
    expect(traces()[1].getBBox().width).toBeGreaterThan(border.width);
    expect(traces()[2].getBBox().width).toBeGreaterThan(traces()[1].getBBox().width);
    expect(getComputedStyle(traces()[1]).opacity).toBe('0.7');
    expect(getComputedStyle(traces()[1]).strokeWidth).toBe('2.5px');
    await tick(0, [20, 40]);
    expect(traces().length).toBe(2);
    expect(traces()[0].getBBox().width).toBeGreaterThan(border.width);
    expect(traces()[1].getBBox().width).toBeGreaterThan(traces()[0].getBBox().width);
    await tick(0, [0, 30]);
    expect(traces().length).toBe(1);
    expect(trace.getBBox().width).toBeCloseTo(border.width);
    expect(getComputedStyle(trace).opacity).toBe('1');
    fixture.componentRef.setInput('childProgressRings', false);
    await tick(75, [10, 20]);
    expect(traces().length).toBe(1);
    expect(trace.classList.contains('mr-node-progress-trace--child')).toBe(false);
    expect(trace.getBBox().width).toBeCloseTo(border.width);
    await tick(75, [], 'failed');
    expect(traces().length).toBe(0);
    fixture.componentRef.setInput('progressRings', 'always');
    await tick(75, [], 'failed');
    expect(getComputedStyle(traces()[0]).stroke).toBe('rgb(244, 67, 54)');
  });

  it('keeps the latest thumbnail and status after switching A → B → A with renders in flight', async () => {
    const { fixture, canvas, update } = createCanvas();
    const render = mermaid.render.bind(mermaid);
    const finish: Array<(marker: string) => void> = [];
    vi.spyOn(mermaid, 'render').mockImplementation((id, source, container) => {
      if (!id.startsWith('mr-sg-preview-')) return render(id, source, container);
      return new Promise(resolve => finish.push(marker => resolve({
        diagramType: 'flowchart',
        svg: `<svg data-result="${marker}"><g class="node" id="${marker}-flowchart-n0-0"></g></svg>`,
      })));
    });
    const parent = (id: string, status: MermaidRuntime.NodeStatus): MermaidRuntime.Node => ({
      id: 'batch', title: 'Batch', status: 'running',
      subgraph: { nodes: [{ id, title: id, status }], transitions: [] },
    });
    fixture.componentRef.setInput('showSubgraphStack', false);
    const settled = new Promise<void>(resolve => canvas.renderSettled.subscribe(() => resolve()));
    update([parent('A', 'undone')]);
    await settled;
    const wrap = fixture.nativeElement.querySelector('.task-graph-node-subgraph-preview') as HTMLElement;
    for (const child of [parent('B', 'running'), parent('A', 'running'), parent('A', 'failed')]) {
      update([child]);
      await new Promise(requestAnimationFrame);
    }
    expect(finish.length).toBe(3);
    finish[2]('latest');
    await new Promise(requestAnimationFrame);
    const thumbnail = wrap.querySelector('svg');
    expect(thumbnail?.querySelector('.node.failed')).toBeTruthy();
    finish[1]('middle');
    finish[0]('original');
    await new Promise(requestAnimationFrame);
    expect(wrap.isConnected).toBe(true);
    expect(wrap.querySelector('svg')).toBe(thumbnail);
    expect(thumbnail?.getAttribute('data-result')).toBe('latest');
  });

  it('keeps a finished group green when the host fails it, except in host mode and replay', async () => {
    const { fixture, canvas, update } = createCanvas();
    const settled = new Promise<void>(resolve => canvas.renderSettled.subscribe(() => resolve()));
    const nodes: MermaidRuntime.Node[] = [
      { id: 'group', title: 'Prepare', status: 'failed', subgraph: { nodes: [{ id: 'step', title: 'Step', status: 'complete' }] } },
      { id: 'check', title: 'Check', status: 'failed' },
    ];
    update(nodes);
    await settled;
    const group = fixture.nativeElement.querySelector('.graph-canvas__mermaid .node') as SVGGElement;
    const shows = async (status: string) => {
      await new Promise(requestAnimationFrame);
      expect(group.isConnected).toBe(true);
      expect(['done', 'failed'].filter(name => group.classList.contains(name))).toEqual([status]);
    };
    await shows('done');
    expect(canvas['runSummary']().failed).toBe(1);
    fixture.componentRef.setInput('subgraphStatus', 'host');
    update(nodes);
    await shows('failed');
    expect(canvas['runSummary']().failed).toBe(2);
    fixture.componentRef.setInput('subgraphStatus', 'auto');
    update(nodes);
    await shows('done');
    update(nodes, true);
    await shows('failed');
  });

  it('trusts resolver graphs only when the host says they belong to this run', () => {
    const { fixture, canvas, update } = createCanvas();
    const linked = { nodes: [{ id: 'step', title: 'Step', status: 'complete' }] };
    fixture.componentRef.setInput('subgraphResolver', (node: MermaidRuntime.Node) => node.subgraphId ? linked : null);
    update([{ id: 'linked', title: 'Linked task', status: 'failed', subgraphId: 'task' }]);
    expect(canvas['runSummary']().state).toBe('failed');
    fixture.componentRef.setInput('subgraphStatus', 'resolved');
    fixture.detectChanges();
    expect(canvas['runSummary']().state).toBe('complete');
  });

  it('uses recorded time for a parallel wait when replay advances and rewinds', async () => {
    const { fixture, canvas, update } = createCanvas();
    fixture.componentRef.setInput('showTimes', true);
    const start = '2026-01-01T00:00:01Z';
    const step = { id: 'poll', title: 'Poll database', status: 'running', startedAt: start };
    const event = { seq: 1, kind: 'node-started', nodeId: 'poll', at: start };
    fixture.componentRef.setInput('replayEvent', event);
    const settled = new Promise<void>(resolve => canvas.renderSettled.subscribe(() => resolve()));
    update([step], true);
    await settled;
    const badge = () => fixture.nativeElement.querySelector('.graph-canvas__mermaid .node .mr-node-progress-badge text')?.textContent;
    expect(badge()).toBe('0 ms');
    fixture.componentRef.setInput('replayEvent', { ...event, seq: 2, nodeId: 'verify', at: '2026-01-01T00:00:04Z' });
    fixture.detectChanges();
    await new Promise(requestAnimationFrame);
    expect(badge()).toBe('3.0 s');
    fixture.componentRef.setInput('replayEvent', event);
    fixture.detectChanges();
    await new Promise(requestAnimationFrame);
    expect(badge()).toBe('0 ms');
  });

  it('ignores replay completions and reports the following live result once with pulses off', () => {
    const { canvas, fixture, update } = createCanvas();
    const settled = vi.fn();
    canvas.runSettled.subscribe(settled);
    fixture.componentRef.setInput('activityPulses', false);
    const node = { id: 'check', title: 'Check' };
    update([{ ...node, status: 'undone' }]);
    for (const status of ['running', 'complete', 'running', 'failed'] as const) {
      update([{ ...node, status }], true);
    }
    expect(settled).not.toHaveBeenCalled();
    update([{ ...node, status: 'running' }]);
    update([{ ...node, status: 'complete' }]);
    update([{ ...node, status: 'complete' }]);
    expect(settled).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ state: 'complete' }));
  });

  it('resolves a path supplied before its data and prunes invalid levels without echoing status changes', () => {
    const { canvas, fixture, update } = createCanvas();
    const changed = vi.fn();
    canvas.graphPathChange.subscribe(changed);
    fixture.componentRef.setInput('path', ['outer', 'inner']);
    update([]);
    const inner: MermaidRuntime.Node = { id: 'inner', title: 'Inner', status: 'running', subgraph: { nodes: [] } };
    const outer: MermaidRuntime.Node = { id: 'outer', title: 'Outer', status: 'running', subgraph: { nodes: [inner] } };
    update([outer]);
    expect(canvas.breadcrumb().map(item => item.label).slice(1)).toEqual(['Outer', 'Inner']);
    update([{ ...outer, status: 'complete' }]);
    expect(canvas.breadcrumb().length).toBe(3);
    update([{ id: 'other', title: 'New', status: 'undone' }]);
    expect(canvas.breadcrumb()).toEqual([]);
    expect(changed).not.toHaveBeenCalled();
  });
});
