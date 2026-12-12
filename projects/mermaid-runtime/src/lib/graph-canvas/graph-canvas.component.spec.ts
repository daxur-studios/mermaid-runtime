import { TestBed } from '@angular/core/testing';
import type { MermaidRuntime } from '../task-graph-model';
import { GraphCanvasComponent } from './graph-canvas.component';

describe('GraphCanvasComponent run and navigation state', () => {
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
      expect(node.isConnected).toBeTrue();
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
    expect(trace.classList.contains('mr-node-progress-trace--child')).toBeFalse();
    expect(trace.getBBox().width).toBeCloseTo(border.width);
    await tick(75, [], 'failed');
    expect(traces().length).toBe(0);
    fixture.componentRef.setInput('progressRings', 'always');
    await tick(75, [], 'failed');
    expect(getComputedStyle(traces()[0]).stroke).toBe('rgb(244, 67, 54)');
  });

  it('ignores replay completions and reports the following live result once with pulses off', () => {
    const { canvas, fixture, update } = createCanvas();
    const settled = jasmine.createSpy('settled');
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
    expect(settled).toHaveBeenCalledOnceWith(jasmine.objectContaining({ state: 'complete' }));
  });

  it('resolves a path supplied before its data and prunes invalid levels without echoing status changes', () => {
    const { canvas, fixture, update } = createCanvas();
    const changed = jasmine.createSpy('changed');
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
