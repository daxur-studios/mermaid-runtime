import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { ActivityPreviewsComponent, GraphCanvasComponent, MediaPreviewComponent, MermaidRuntime } from '@daxur-studios/mermaid-runtime';

type Attempt = MermaidRuntime.ActivityPreview<MermaidRuntime.PreviewMedia>;

/** Independent checks against the same synthetic trip form, available without a capture service. */
function samples(): Attempt[] {
  return [
    { id: 'open', label: 'Screenshot', size: 'image', data: {
      kind: 'screenshot', src: 'media/entry.png', alt: 'Trip entry with an empty departure depot',
    } },
    { id: 'fill', label: 'GIF', size: 'image', data: {
      kind: 'gif', src: 'media/depot.gif', alt: 'Typing North depot into the departure field',
    } },
    { id: 'check', label: 'Video', size: 'image', data: {
      kind: 'video', src: 'media/route.webm', alt: 'Checking the route from North depot', autoplay: true, loop: true,
    } },
  ];
}

/** Give all three compact anchors room beside a tabbed card. */
const GROUP_SCALE = 0.85;
/** Reserve a row for a standard player and its pointer. */
const PLAYER_HEIGHT = 278;
/** Reserve a column for the tabbed player and its pointer. */
const PLAYER_WIDTH = 382;
/** Allow for the top breadcrumb and a margin around outer nodes. */
const MARGIN_PX = 56;

/** Compare recorded evidence on parallel nodes, including the fallback when a card cannot fit. */
@Component({
  imports: [ActivityPreviewsComponent, GraphCanvasComponent, MediaPreviewComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './media.page.html',
  styleUrl: './media.page.scss',
})
export class MediaPage {
  protected readonly items = signal(samples());
  protected readonly dismissed = signal<readonly string[]>([]);
  protected readonly grouped = signal(false);
  protected readonly nodes = computed<MermaidRuntime.Node[]>(() => {
    const status = this.items().length ? 'running' : 'complete';
    return [
      { id: 'start', title: 'Open browser', status: 'complete' },
      { id: 'open', title: 'Check form', status },
      { id: 'fill', title: 'Enter depot', status },
      { id: 'check', title: 'Verify route', status },
    ];
  });
  protected readonly edges = ['open', 'fill', 'check'].map(to => ({ from: 'start', to }));

  protected toggleChecks(): void {
    this.dismissed.set([]);
    this.items.set(this.items().length ? [] : samples());
  }

  /** Position only on first render or explicit request. Panning and step updates keep the user's view. */
  protected frame(canvas: GraphCanvasComponent, area: HTMLElement): void {
    const bounds = canvas.minimapContentRect();
    if (!bounds?.width || !bounds.height) return;
    const right = this.grouped() ? Math.min(PLAYER_WIDTH, area.clientWidth / 2) : 0;
    const bottom = this.grouped() ? 0 : Math.min(PLAYER_HEIGHT, area.clientHeight / 2);
    const scale = Math.min((area.clientWidth - right - MARGIN_PX) / bounds.width,
      (area.clientHeight - bottom - MARGIN_PX) / bounds.height, this.grouped() ? GROUP_SCALE : Infinity);
    if (scale > 0) canvas.restoreView({
      centerX: 0.5 + right / (2 * bounds.width * scale),
      centerY: 0.5 + bottom / (2 * bounds.height * scale),
      scale,
    });
  }
}
