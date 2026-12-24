import type { MermaidRuntime } from '@daxur-studios/mermaid-runtime';

/** Small synthetic fixture for studying an early choice and later branching. */
type Tech = { id: string; title: string; era: string; status: string; detail: string };
/** Each sample discovery supplies its own inspection text, independent of its skin. */
export const TECHS: Tech[] = [
  { id: 'gather', title: 'Gathering', era: 'Stone', status: 'complete', detail: 'A starting knowledge of local food.' },
  { id: 'farming', title: 'Farming', era: 'Bronze', status: 'complete', detail: 'Cultivate grain and support settlements.' },
  { id: 'irrigation', title: 'Irrigation', era: 'Bronze', status: 'available', detail: 'Divert river water into the fields. A larger harvest leaves more grain to sell.' },
  { id: 'preservation', title: 'Preservation', era: 'Bronze', status: 'available', detail: 'Salt and seal the harvest. Winter stores last longer, leaving less grain to trade.' },
  { id: 'markets', title: 'Markets', era: 'Print', status: 'undone', detail: 'Either food tradition can sustain a trading network.' },
  { id: 'power', title: 'Electric power', era: 'Industrial', status: 'undone', detail: 'A shared energy foundation for industry and computing.' },
  { id: 'chips', title: 'Microchips', era: 'Electronic', status: 'undone', detail: 'Compact circuits enable modern computing.' },
  { id: 'compute', title: 'Computing', era: 'Electronic', status: 'undone', detail: 'Programmable machines process information.' },
  { id: 'ai', title: 'Artificial intelligence', era: 'Future', status: 'undone', detail: 'Machine intelligence increases demand for energy and computing.' },
  { id: 'robotics', title: 'Robotics', era: 'Future', status: 'undone', detail: 'Automation changes the balance of labour and energy.' },
  { id: 'orbit', title: 'Orbital data centres', era: 'Speculative', status: 'undone', detail: 'Could computing move into orbit? Launch capacity and cooling remain open questions.' },
];
/** Either food technology leads to the same market. */
export const LINKS: MermaidRuntime.Transition[] = [
  ['gather','farming'], ['farming','irrigation'], ['farming','preservation'], ['irrigation','markets'], ['preservation','markets'],
  ['markets','power'], ['power','chips'], ['chips','compute'], ['compute','ai'], ['ai','robotics'], ['ai','orbit'],
].map(([from,to]) => ({from,to}));
/** Three more lanes of six unrelated study nodes exercise the overview. */
export const EXTRA: Tech[] = Array.from({ length: 18 }, (_, i) => ({ id: `extra${i}`, title: `Study ${i + 1}`, era: 'Electronic', status: 'undone', detail: 'Synthetic scaling example, not a proposed technology.' }));
/** Attach the extra studies to the existing fork without changing it. */
export const EXTRA_LINKS: MermaidRuntime.Transition[] = EXTRA.map((n, i) => ({ from: i < 3 ? 'markets' : EXTRA[i - 3].id, to: n.id }));
