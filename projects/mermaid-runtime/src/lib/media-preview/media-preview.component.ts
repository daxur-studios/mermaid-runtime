import { ChangeDetectionStrategy, Component, Directive, ElementRef, computed, inject, input, linkedSignal } from '@angular/core';
import type { MermaidRuntime } from '../task-graph-model';

type Recording = Extract<MermaidRuntime.PreviewMedia, { kind: 'video' }>;
type LoadState = 'loading' | 'error' | 'ready';

/** Tab, sidebar and dialog outlets can replace the player. Never retain a URL or an ended attempt by id. */
const playback = new WeakMap<Recording, { time: number; paused: boolean }>();
/** A viewer's explicit choice follows the GIF through the same outlet changes as a video. */
const gifHidden = new WeakMap<MermaidRuntime.PreviewMedia, boolean>();

function prefersStill(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Tie cleanup to this particular video element, including when the host changes media kind. */
@Directive({
  selector: 'video[mrRecording]',
  host: { '(loadedmetadata)': 'restore()' },
})
class RecordingDirective {
  readonly mrRecording = input.required<Recording>();
  private readonly video = inject(ElementRef<HTMLVideoElement>).nativeElement;

  restore(): void {
    const recording = this.mrRecording();
    const saved = playback.get(recording);
    const video = this.video;
    if (saved && Number.isFinite(video.duration)) video.currentTime = Math.min(saved.time, video.duration);
    // Browser policy may decline playback. Native controls remain available.
    if (saved ? !saved.paused : recording.autoplay && !prefersStill()) {
      void video.play().catch(() => {});
    }
  }

  ngOnDestroy(): void {
    const video = this.video;
    if (video.readyState >= video.HAVE_METADATA && !video.error) {
      playback.set(this.mrRecording(), { time: video.currentTime, paused: video.paused || video.ended });
    }
    video.pause();
    video.removeAttribute('src');
    video.load();
  }
}

/**
 * Display browser evidence in an activity card or any host panel.
 * VALUE: The same accessible player follows a step between tabs, a sidebar and an enlarged view.
 */
@Component({
  selector: 'mr-media-preview',
  imports: [RecordingDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './media-preview.component.html',
  styleUrl: './media-preview.component.scss',
})
export class MediaPreviewComponent {
  /** Required evidence. Replace screenshots as frames arrive and give each video attempt its own object. */
  readonly media = input.required<MermaidRuntime.PreviewMedia>();

  // Keep a playing element across label updates. A new source gets its own event listeners,
  // so a late load or error from a previous frame cannot hide its replacement.
  protected readonly source = computed(() => this.media(), {
    equal: (a, b) => a.kind === b.kind && a.src === b.src,
  });
  protected readonly state = linkedSignal<LoadState>(() => this.source().src.trim() ? 'loading' : 'error');
  protected readonly hidden = linkedSignal(() => {
    const item = this.source();
    return item.kind === 'gif' && (gifHidden.get(item) ?? prefersStill());
  });

  protected setHidden(hidden: boolean): void {
    gifHidden.set(this.source(), hidden);
    this.hidden.set(hidden);
  }
}
