import { afterEach, describe, expect, it, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { GraphCameraComponent } from './graph-camera.component';

describe('GraphCameraComponent', () => {
  afterEach(() => { vi.restoreAllMocks(); });

  it('emits the opposite graph direction from the built-in control', async () => {
    await TestBed.configureTestingModule({ imports: [GraphCameraComponent] }).compileComponents();
    const fixture = TestBed.createComponent(GraphCameraComponent);
    fixture.componentRef.setInput('direction', 'TD');
    const emitted: Array<'TD' | 'LR'> = [];
    fixture.componentInstance.directionChange.subscribe(value => emitted.push(value));
    fixture.detectChanges();

    const button = fixture.nativeElement.querySelector('.graph-camera__btn--direction') as HTMLButtonElement;
    button.click();

    expect(emitted).toEqual(['LR']);
    expect(button.getAttribute('aria-label')).toContain('left-to-right');
  });

  it('fits a long workflow below the usual wheel limit and zooms back in gradually', () => {
    const fixture = TestBed.createComponent(GraphCameraComponent);
    fixture.detectChanges();
    const camera = fixture.componentInstance;
    const viewport = fixture.nativeElement.querySelector('.graph-camera__viewport') as HTMLElement;
    vi.spyOn(viewport, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 400, 300));
    camera.frameRect({ x: 0, y: 0, width: 12000, height: 200 }, { animate: false });
    const fit = camera.cameraState();
    expect(fit.x).toBeCloseTo(20);
    expect(fit.scale).toBeCloseTo(0.03);
    camera.zoomOut();
    expect(camera.cameraState().scale).toBe(fit.scale);
    camera.zoomIn();
    expect(camera.cameraState().scale).toBeCloseTo(0.036, 4);
    camera.zoomOut();
    expect(camera.cameraState().scale).toBeCloseTo(fit.scale, 4);
  });

  it('declines unreadable groups without a camera jump and keeps automatic follow out of bookmarks', () => {
    const fixture = TestBed.createComponent(GraphCameraComponent);
    fixture.detectChanges();
    const camera = fixture.componentInstance;
    const viewport = fixture.nativeElement.querySelector('.graph-camera__viewport') as HTMLElement;
    const scene = fixture.nativeElement.querySelector('.graph-camera__scene') as HTMLElement;
    vi.spyOn(viewport, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 400, 300));
    vi.spyOn(scene, 'offsetWidth', 'get').mockReturnValue(800);
    vi.spyOn(scene, 'offsetHeight', 'get').mockReturnValue(300);
    const start = camera.readView();
    expect(start).not.toBeNull();
    const options = { animate: false, minScale: 0.72 };
    const left = document.createElement('div');
    const right = document.createElement('div');
    vi.spyOn(scene, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 800, 300));
    vi.spyOn(left, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 400, 120));
    vi.spyOn(right, 'getBoundingClientRect').mockReturnValue(new DOMRect(700, 0, 100, 120));
    expect(camera.followElements([left, right], options)).toBe(false);
    expect(camera.readView()).toEqual(start);
    expect(camera.followElements([left], options)).toBe(true);
    expect(camera.cameraState().scale).toBeCloseTo(0.9);
    expect(camera.readView()).toBeNull();
    camera.zoomIn();
    expect(camera.readView()).not.toBeNull();
  });

  it('restores the same world centre after a viewport change and rejects lost or invalid views', () => {
    const fixture = TestBed.createComponent(GraphCameraComponent);
    fixture.detectChanges();
    const camera = fixture.componentInstance;
    const viewport = fixture.nativeElement.querySelector('.graph-camera__viewport') as HTMLElement;
    const scene = fixture.nativeElement.querySelector('.graph-camera__scene') as HTMLElement;
    const rect = vi.spyOn(viewport, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 400, 300));
    vi.spyOn(scene, 'offsetWidth', 'get').mockReturnValue(800);
    vi.spyOn(scene, 'offsetHeight', 'get').mockReturnValue(300);
    camera.fitAll({ animate: false });
    expect(camera.readView()).toBeNull();
    camera.setCameraState({ x: -100, y: 0, scale: 1 }, { animate: false });
    const view = camera.readView()!;
    expect(view).toEqual({ centerX: 0.375, centerY: 0.5, scale: 1 });
    rect.mockReturnValue(new DOMRect(0, 0, 600, 400));
    expect(camera.restoreView(view)).toBe(true);
    expect(camera.cameraState()).toEqual({ x: 0, y: 50, scale: 1 });
    expect(camera.restoreView({ ...view, centerX: 100 })).toBe(false);
    expect(camera.restoreView({ ...view, scale: Infinity })).toBe(false);
    expect(camera.restoreView({ ...view, scale: 0 })).toBe(false);
    expect(camera.readView()).toEqual(view);
    expect(camera.restoreView({ ...view, scale: 99 })).toBe(true);
    expect(camera.cameraState().scale).toBe(4);
  });
});
