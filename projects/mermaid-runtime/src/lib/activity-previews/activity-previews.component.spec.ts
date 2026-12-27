import { describe, expect, it } from 'vitest';
import { Component, provideZonelessChangeDetection, signal, viewChild, ChangeDetectionStrategy } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { GraphCanvasComponent } from '../graph-canvas/graph-canvas.component';
import type { GraphRect } from '../graph-camera/graph-camera.component';
import type { MermaidRuntime } from '../task-graph-model';
import { ActivityPreviewsComponent } from './activity-previews.component';

const area = { x: 0, y: 0, width: 1014, height: 549 };
const canvas = {
  renderStatus: () => ({ phase: 'stable' }),
  minimapViewportRect: () => area,
  minimapNodes: () => [
    { id: 'a', rect: { x: 479, y: 208, width: 139, height: 51 } },
    { id: 'b', rect: { x: 491, y: 290, width: 116, height: 51 } },
  ],
  cameraControlsPlacement: () => 'built-in',
  showMinimap: () => false,
  direction: () => 'LR',
  findPlacement: () => 'host',
} as GraphCanvasComponent;

type Item = MermaidRuntime.ActivityPreview<string>;
const first: Item = { id: 'run/a 1', nodeId: 'a', label: 'Alpha', data: 'frame one', size: 'image' };
const second: Item = { id: 'run/b 1', nodeId: 'b', label: 'Beta', data: 'row one', size: 'list' };

@Component({
  imports: [ActivityPreviewsComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div style="position: relative; width: 1014px; height: 549px">
      <mr-activity-previews #layer [canvas]="canvas" [items]="items()" [content]="content"
        [reserved]="reserved()" [overflow]="overflow()" [(dismissedIds)]="dismissed" (itemSelected)="selection = $event.id" />
    </div>
    <aside><mr-activity-previews [items]="layer.unplaced()" [content]="content" [(dismissedIds)]="dismissed" /></aside>
    <ng-template #content let-value let-preview="item" let-inline="inline">
      <span [attr.data-id]="preview.id">{{ inline ? 'aside' : 'floating' }} {{ value }}</span>
    </ng-template>`,
})
class Host {
  readonly canvas = canvas;
  readonly items = signal<Item[]>([first, second]);
  readonly reserved = signal<GraphRect[]>([]);
  readonly overflow = signal<'sidebar' | 'subset'>('sidebar');
  readonly dismissed = signal<readonly string[] | null>(null);
  readonly layer = viewChild.required<ActivityPreviewsComponent<string>>('layer');
  selection = '';
}

describe('ActivityPreviewsComponent in a zoneless host', () => {
  async function setup() {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    // The initial observer measurement arrives after the first paint.
    await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    await fixture.whenStable();
    return { fixture, host: fixture.componentInstance, root: fixture.nativeElement as HTMLElement };
  }

  it('partitions unknown anchors and honours additional host obstacles without duplicating data', async () => {
    const { host, root, fixture } = await setup();
    const missing = { id: 'missing', label: 'Hidden', data: 'hidden' };
    host.items.set([missing, first, second]);
    await fixture.whenStable();
    expect(host.layer().unplaced()).toEqual([missing]);
    expect(root.querySelector('aside')?.textContent).toContain('aside hidden');
    expect(root.querySelectorAll('[data-id]').length).toBe(3);
    host.reserved.set([area]);
    await fixture.whenStable();
    expect(host.layer().unplaced()).toEqual([missing, first, second]);
    expect(root.querySelectorAll('aside [data-id]').length).toBe(3);
    host.reserved.set([]);
    await fixture.whenStable();
    expect(root.querySelectorAll('aside [data-id]').length).toBe(1);
  });

  it('moves only the chosen attempt, even as frames, obstacles and retries change', async () => {
    const { host, root, fixture } = await setup();
    expect(root.querySelector('.activity-previews__move')).toBeNull();
    host.dismissed.set([]);
    await fixture.whenStable();
    const move = (action: string) => root.querySelector<HTMLButtonElement>(`[aria-label="${action}"]`)!.click();
    move('Move Alpha preview to sidebar');
    await fixture.whenStable();
    expect(host.dismissed()).toEqual([first.id]);
    expect(host.layer().unplaced()).toEqual([first]);
    expect(root.querySelector('aside')?.textContent).toContain('aside frame one');
    expect(root.querySelector('.activity-previews__bubble')?.textContent).toContain('floating row one');
    host.items.set([{ ...first, data: 'frame two' }, second]);
    host.reserved.set([area]);
    await fixture.whenStable();
    expect(root.querySelector('aside')?.textContent).toContain('aside frame two');
    expect(root.querySelectorAll('aside .activity-previews__move').length).toBe(1);
    move('Allow Alpha preview near step');
    await fixture.whenStable();
    expect(host.dismissed()).toEqual([]);
    expect(host.layer().unplaced().length).toBe(2);
    host.reserved.set([]);
    await fixture.whenStable();
    expect(host.layer().unplaced()).toEqual([]);
    move('Move Alpha preview to sidebar');
    await fixture.whenStable();
    host.items.set([{ ...first, id: 'run/a 2' }, second]);
    await fixture.whenStable();
    expect(host.layer().unplaced()).toEqual([]);
    expect(root.querySelectorAll('[data-id]').length).toBe(2);
    expect(host.selection).toBe('');
  });

  it('keeps the selected attempt across immutable updates and forgets it on retry', async () => {
    const { host, root, fixture } = await setup();
    root.querySelector<HTMLButtonElement>('[title="Enlarge Alpha preview"]')!.click();
    await fixture.whenStable();
    host.layer().select(second.id);
    host.layer().select('unknown');
    await fixture.whenStable();
    expect(host.selection).toBe(second.id);
    const panel = root.querySelector('[role=tabpanel]')!;
    const tab = root.querySelector('[aria-selected=true]')!;
    expect(panel.getAttribute('aria-labelledby')).toBe(tab.id);
    expect(tab.id).not.toContain(second.id);
    host.items.set([first, { ...second, data: 'row two' }]);
    await fixture.whenStable();
    expect(root.querySelector('[role=tabpanel]')).toBe(panel);
    expect(panel.textContent).toContain('floating row two');
    host.items.set([first, { ...second, id: 'run/b 2' }]);
    await fixture.whenStable();
    expect(panel.isConnected).toBe(false);
    expect(root.querySelector('[role=tabpanel]')?.textContent).toContain('floating frame one');
  });

  it('keeps later selections through frames and falls back on dismissal, completion and retry', async () => {
    const { host, fixture } = await setup();
    const items = Array.from({ length: 8 }, (_, i) => ({ ...first, id: 'run/' + i }));
    const aside = () => host.layer().unplaced().map(item => item.id);
    host.items.set(items);
    host.overflow.set('subset');
    await fixture.whenStable();
    expect(aside()).toEqual(['run/5', 'run/6', 'run/7']);
    host.layer().select('run/6');
    host.layer().select('run/7');
    host.layer().select('run/0');
    host.items.set(items.map(item => ({ ...item, data: 'next frame' })));
    await fixture.whenStable();
    expect(aside()).toEqual(['run/4', 'run/5', 'run/6']);
    host.dismissed.set(['run/7']);
    await fixture.whenStable();
    expect(aside()).toEqual(['run/4', 'run/5', 'run/7']);
    host.items.set([...items.slice(0, 6), { ...first, id: 'retry' }]);
    await fixture.whenStable();
    expect(aside()).toEqual(['run/5', 'retry']);
    host.overflow.set('sidebar');
    await fixture.whenStable();
    expect(aside()).toHaveLength(7);
  });

  it('keeps every item in the sidebar when six anchors compete and closes completed dialogs', async () => {
    const { host, root, fixture } = await setup();
    const items = Array.from({ length: 6 }, (_, i) => ({ ...first, id: 'run/' + i }));
    host.items.set(items);
    await fixture.whenStable();
    expect(root.querySelectorAll('aside [data-id]').length).toBe(6);
    root.querySelector<HTMLButtonElement>('aside button')!.click();
    await fixture.whenStable();
    expect(root.querySelector('aside dialog[open]')?.textContent).toContain('floating frame one');
    expect(root.querySelectorAll('[data-id]').length).toBe(6);
    host.items.set(items.slice(1));
    host.reserved.set([area]);
    await fixture.whenStable();
    expect(root.querySelector('dialog[open]')).toBeNull();
    expect(root.querySelectorAll('aside [data-id]').length).toBe(5);
  });
});
