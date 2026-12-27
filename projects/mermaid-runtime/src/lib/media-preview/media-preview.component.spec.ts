import { describe, expect, it } from 'vitest';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { MermaidRuntime } from '../task-graph-model';
import { MediaPreviewComponent } from './media-preview.component';

describe('MediaPreviewComponent in a zoneless host', () => {
  const screenshot: MermaidRuntime.PreviewMedia = {
    kind: 'screenshot', alt: 'Enter depot', src: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==',
  };

  function setup(media: MermaidRuntime.PreviewMedia) {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    const fixture = TestBed.createComponent(MediaPreviewComponent);
    const root = fixture.nativeElement as HTMLElement;
    const update = (item: MermaidRuntime.PreviewMedia) => {
      fixture.componentRef.setInput('media', item);
      fixture.detectChanges();
    };
    update(media);
    return { root, fixture, update };
  }

  it('keeps the element on a label change and ignores late events from a replaced frame', () => {
    const { root, fixture, update } = setup(screenshot);
    const original = root.querySelector('img')!;
    original.dispatchEvent(new Event('load'));
    update({ ...screenshot, alt: 'Filled' });
    expect(root.querySelector('img')).toBe(original);
    expect(original.alt).toBe('Filled');
    expect(root.querySelector('[role=status]')).toBeNull();
    update({ ...screenshot, src: screenshot.src + '#next' });
    expect(root.querySelector('img')).not.toBe(original);
    original.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(root.textContent).toContain('Loading preview');
  });

  it('retries the same source and clears failures when a new screenshot arrives', () => {
    const { root, fixture, update } = setup(screenshot);
    const first = root.querySelector('img')!;
    first.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(root.textContent).toContain('Enter depot');
    root.querySelector('button')!.click();
    fixture.detectChanges();
    const replacement = root.querySelector('img')!;
    expect(replacement.src).toBe(first.src);
    expect(replacement).not.toBe(first);
    replacement.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    update({ ...screenshot, src: screenshot.src + '#next' });
    expect(root.querySelector('img')).toBeTruthy();
  });

  it('does not request the document for an empty source', () => {
    const { root } = setup({ ...screenshot, src: ' ' });
    expect(root.querySelector('img,button')).toBeNull();
    expect(root.textContent).toContain('Preview unavailable');
  });

  it('starts muted with native controls and releases the recording on a switch to a still', () => {
    const { root, update } = setup({
      kind: 'video', alt: 'Submit', src: 'data:video/webm;base64,AA==', poster: screenshot.src,
    });
    const video = root.querySelector('video')!;
    expect(video.controls && video.muted && video.playsInline).toBe(true);
    expect(video.autoplay || video.loop).toBe(false);
    expect(video.poster).toBe(screenshot.src);
    expect(video.getAttribute('aria-label')).toBe('Submit');
    update(screenshot);
    expect(video.hasAttribute('src')).toBe(false);
    expect(root.querySelector('video')).toBeNull();
    expect(root.querySelector('img')).toBeTruthy();
  });
});
