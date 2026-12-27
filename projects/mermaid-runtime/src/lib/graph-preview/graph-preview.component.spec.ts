import { TestBed } from '@angular/core/testing';
import { DomSanitizer } from '@angular/platform-browser';
import mermaid from 'mermaid';
import { afterEach, expect, it, vi } from 'vitest';
import { GraphPreviewComponent } from './graph-preview.component';

afterEach(() => { vi.restoreAllMocks(); });

it.each(['simple', 'mermaid'])('discards a late %s render after the preview is destroyed', async mode => {
  let finish!: () => void;
  const pending = new Promise<Awaited<ReturnType<typeof mermaid.render>>>(resolve => {
    finish = () => resolve({ diagramType: 'flowchart', svg: '<svg></svg>' });
  });
  const render = vi.spyOn(mermaid, 'render').mockReturnValue(pending);
  const fixture = TestBed.createComponent(GraphPreviewComponent);
  fixture.componentRef.setInput('mode', mode);
  fixture.componentRef.setInput('graph', {
    nodes: [{ id: 'step', title: 'Step', status: 'complete' }], transitions: [],
  });
  fixture.detectChanges();
  expect(render).toHaveBeenCalledTimes(1);
  const trust = vi.spyOn(TestBed.inject(DomSanitizer), 'bypassSecurityTrustHtml');
  fixture.destroy();
  finish();
  await pending;
  expect(trust).not.toHaveBeenCalled();
});
