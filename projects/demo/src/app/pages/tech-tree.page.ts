import { ChangeDetectionStrategy, Component, computed, signal, ViewEncapsulation } from '@angular/core';
import { GraphCanvasComponent, MermaidRuntime } from '@daxur-studios/mermaid-runtime';

type Look = 'atlas' | 'manuscript' | 'epochs';
type Tech = { id: string; title: string; era: string; status: string; detail: string; icon: string };
const TECHS: Tech[] = [
  { id: 'gather', title: 'Gathering', era: 'Stone', status: 'complete', detail: 'A starting knowledge of local food.', icon: '✦' },
  { id: 'farming', title: 'Farming', era: 'Bronze', status: 'complete', detail: 'Cultivate grain and support settlements.', icon: '♧' },
  { id: 'irrigation', title: 'Irrigation', era: 'Bronze', status: 'running', detail: 'More grain for export and trade; less protection against winter losses.', icon: '≈' },
  { id: 'preservation', title: 'Preservation', era: 'Bronze', status: 'undone', detail: 'Store more food for winter; less surplus available for trade.', icon: '◈' },
  { id: 'markets', title: 'Markets', era: 'Print', status: 'undone', detail: 'Both food paths can support an exchange network.', icon: '⚖' },
  { id: 'power', title: 'Electric power', era: 'Industrial', status: 'undone', detail: 'A shared energy foundation for industry and computing.', icon: 'ϟ' },
  { id: 'chips', title: 'Microchips', era: 'Electronic', status: 'undone', detail: 'Compact circuits enable modern computing.', icon: '▦' },
  { id: 'compute', title: 'Computing', era: 'Electronic', status: 'undone', detail: 'Programmable machines process information.', icon: '⌘' },
  { id: 'ai', title: 'Artificial intelligence', era: 'Future', status: 'undone', detail: 'Machine intelligence increases demand for energy and computing.', icon: '✳' },
  { id: 'robotics', title: 'Robotics', era: 'Future', status: 'undone', detail: 'Automation changes the balance of labour and energy.', icon: '⚙' },
  { id: 'orbit', title: 'Orbital data centres', era: 'Speculative', status: 'undone', detail: 'A speculative endpoint: launch capacity and heat management are unresolved constraints.', icon: '☼' },
];
const LINKS: MermaidRuntime.Transition[] = [
  ['gather','farming'], ['farming','irrigation'], ['farming','preservation'], ['irrigation','markets'], ['preservation','markets'],
  ['markets','power'], ['power','chips'], ['chips','compute'], ['compute','ai'], ['ai','robotics'], ['ai','orbit'],
].map(([from,to]) => ({from,to}));
const EXTRA: Tech[] = Array.from({ length: 18 }, (_, i) => ({ id: `extra${i}`, title: `Study ${i + 1}`, era: 'Example', status: 'undone', detail: 'Synthetic scaling example, not a proposed technology.', icon: '◇' }));
const EXTRA_LINKS: MermaidRuntime.Transition[] = EXTRA.map((n, i) => ({ from: i < 3 ? 'markets' : EXTRA[i - 3].id, to: n.id }));
/** Compare presentation independently from the fixture and runtime graph. */
@Component({
  imports: [GraphCanvasComponent], changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  templateUrl: './tech-tree.page.html', styleUrl: './tech-tree.page.scss',
})
export class TechTreePage {
  protected readonly looks: { id: Look; name: string; caption: string }[] = [
    { id: 'atlas', name: 'Simple atlas', caption: 'Clear cartography' },
    { id: 'manuscript', name: 'Illustrated manuscript', caption: 'Ink, paper and medallions' },
    { id: 'epochs', name: 'Evolving materials', caption: 'Stone to future circuits' },
  ];
  protected readonly look = signal<Look>('atlas');
  protected readonly selected = signal('irrigation');
  protected readonly dense = signal(false);
  protected readonly compare = signal(false);
  protected readonly all = computed(() => this.dense() ? [...TECHS, ...EXTRA] : TECHS);
  protected readonly nodes = computed<MermaidRuntime.Node[]>(() => this.all().map(t => ({ id: t.id, title: t.title, status: t.status, detail: t.detail })));
  protected readonly links = computed(() => this.dense() ? [...LINKS, ...EXTRA_LINKS] : LINKS);
  protected readonly decorations = computed<Record<string, MermaidRuntime.NodeDecoration>>(() => Object.fromEntries(this.all().map(t => [t.id, { shape: t.era === 'Stone' || t.era === 'Bronze' ? 'hexagon' : t.era === 'Future' || t.era === 'Speculative' ? 'parallelogram' : 'rounded', chip: t.era, icon: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="12" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 7v18M7 16h18M10 10l12 12M22 10L10 22" stroke="currentColor" stroke-width="1.5"/></svg>` }])));
  protected readonly farLabel = (node: MermaidRuntime.Node): string => node.title;
  protected readonly tech = computed(() => this.all().find(t => t.id === this.selected()) ?? TECHS[2]);
  protected readonly prerequisites = computed(() => this.links().filter(e => e.to === this.selected()).map(e => this.name(e.from)));
  protected readonly unlocks = computed(() => this.links().filter(e => e.from === this.selected()).map(e => this.name(e.to)));
  protected name(id: string): string { return this.all().find(t => t.id === id)?.title ?? id; }
}
