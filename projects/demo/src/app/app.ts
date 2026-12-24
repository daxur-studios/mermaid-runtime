import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  protected readonly navItems = [
    { path: '/workflows', label: 'Workflow lab' },
    { path: '/graph-interactions', label: 'Graph interactions' },
    { path: '/system-maps', label: 'System maps' },
    { path: '/custom-nodes', label: 'Custom nodes' },
    { path: '/cards', label: 'Cards & lists' },
  ];
}
