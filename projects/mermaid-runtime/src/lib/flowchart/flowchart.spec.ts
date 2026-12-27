import { afterEach, describe, expect, it, vi } from 'vitest';
import { Component, signal, viewChild, ChangeDetectionStrategy } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import mermaid from 'mermaid';
import type { MermaidRuntime } from '../task-graph-model';
import { FlowchartDirective } from './flowchart.directive';
import { FlowchartSceneComponent } from './flowchart-scene.component';
import { arrangeFlowchart } from './flowchart-layout';

const CELL = { width: 200, height: 80 };

@Component({
  imports: [FlowchartDirective, FlowchartSceneComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <section [mrFlowchart]="steps()" [cell]="cell()" [transitions]="links()" #chart="mrFlowchart">
      <ng-template #editor let-step>
        <label>{{ step.state }}<input [value]="step.id" /></label>
      </ng-template>
      <ng-template #wire let-edge let-link="transition">
        <svg:path [attr.d]="edge.elbow" [attr.data-caption]="link.label" />
      </ng-template>
      <mr-flowchart-scene [graph]="chart" [nodeTemplate]="editor" />
      <mr-flowchart-scene [graph]="chart" [nodeTemplate]="editor" [connectorTemplate]="wire" />
    </section>
  `,
})
class EditorHost {
  readonly graph = viewChild.required(FlowchartDirective);
  readonly cell = signal(CELL);
  readonly steps = signal([{ id: 'a/b', state: 'waiting' }, { id: 'end', state: 'done' }]);
  readonly links = signal([{ from: 'a/b', to: 'end', label: 'send' }]);
}

describe('custom flowcharts', () => {
  afterEach(() => { vi.restoreAllMocks(); });

  it('keeps editable DOM, focus and one shared layout through status and caption updates', async () => {
    const render = vi.spyOn(mermaid, 'render');
    const fixture = TestBed.createComponent(EditorHost);
    const host = fixture.componentInstance;
    fixture.detectChanges();
    const layout = await new Promise<MermaidRuntime.FlowchartLayout>(resolve => host.graph().settled.subscribe(resolve));
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    const paths = root.querySelectorAll('path');
    expect(paths.length).toBe(2);
    expect(paths[0].getAttribute('d')).toContain('C');
    expect(paths[1].getAttribute('d')).toContain('H');
    expect(paths[1].namespaceURI).toBe('http://www.w3.org/2000/svg');
    const field = root.querySelector('input')!;
    field.focus();
    field.value = 'draft';
    host.steps.update(steps => steps.map(s => ({ ...s, state: 'retry' })));
    host.links.update(links => links.map(link => ({ ...link, label: 'again' })));
    host.cell.set({ ...CELL });
    fixture.detectChanges();
    expect(root.querySelector('label')!.textContent).toContain('retry');
    expect(paths[1].getAttribute('data-caption')).toBe('again');
    expect(document.activeElement).toBe(field);
    expect(field.value).toBe('draft');
    expect(host.graph().layout()).toBe(layout);
    expect(render).toHaveBeenCalledTimes(1);
  });

  it('rejects broken references and duplicate IDs, and recovers to an empty layout', async () => {
    const fixture = TestBed.createComponent(EditorHost);
    const host = fixture.componentInstance;
    const check = async () => {
      fixture.detectChanges();
      await Promise.resolve();
      return host.graph().error()?.message;
    };
    host.steps.set([]);
    expect(await check()).toContain('endpoint');
    const node = { id: 'same', state: 'retry' };
    host.steps.set([node, node]);
    expect(await check()).toContain('unique');
    host.links.set([]);
    host.steps.set([]);
    expect(await check()).toBeUndefined();
    expect(host.graph().layout()?.positions.size).toBe(0);
  });

  it('discards late results after a new structure has settled', async () => {
    let fail!: (reason: Error) => void;
    vi.spyOn(mermaid, 'render').mockReturnValue(new Promise((_, reject) => { fail = reject; }));
    const fixture = TestBed.createComponent(EditorHost);
    const host = fixture.componentInstance;
    fixture.detectChanges();
    host.steps.set([]);
    host.links.set([]);
    fixture.detectChanges();
    await Promise.resolve();
    fail(new Error('old graph'));
    await fixture.whenStable();
    expect(host.graph().layout()?.width).toBe(0);
    expect(host.graph().error()).toBeNull();
  });

  it('routes a shortcut outside the intermediate node on either axis', () => {
    const links = [{ from: 'a', to: 'c' }];
    const points = new Map(['a', 'b', 'c'].map((id, i) => [id, { x: i, y: i }]));
    const across = arrangeFlowchart(points, links, 'LR', CELL);
    const down = arrangeFlowchart(points, links, 'TD', CELL);
    expect(across.connectors[0].smooth).toBe('M100 40 H200 V100 H400 V40 L500 40');
    expect(down.connectors[0].elbow).toBe('M100 40 V80 H250 V160 H100 L100 200');
    expect(across.connectors[0].y).toBeLessThan(across.height);
    expect(down.connectors[0].x).toBeLessThan(down.width);
    expect(() => arrangeFlowchart(points, links, 'LR', { ...CELL, width: 0 })).toThrow();
  });
});
