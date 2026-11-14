import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

interface DemoAreaTab {
  path: string;
  label: string;
}

/** Groups related demonstration routes under one focused area.
 *
 * PURPOSE: Keep the primary navigation short while retaining a direct tab for each capability.
 *
 * VALUE: Existing demonstrations can share a clear section without duplicating their page components.
 */
@Component({
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './demo-area.page.html',
  styleUrl: './demo-area.page.scss',
})
export class DemoAreaPage {
  private readonly route = inject(ActivatedRoute);
  protected readonly areaTitle = this.route.snapshot.data['areaTitle'] as string;
  protected readonly tabs = this.route.snapshot.data['tabs'] as readonly DemoAreaTab[];
}
