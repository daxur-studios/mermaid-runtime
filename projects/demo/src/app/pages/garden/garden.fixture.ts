import type { MermaidRuntime } from '@daxur-studios/mermaid-runtime';

/** Petal outlines share a 54-unit reach so every flower fits the same node footprint. */
export const PETALS = {
  round: 'M0 -4C-17 -18 -17 -46 0 -51C17 -46 17 -18 0 -4Z',
  heart: 'M0 -4C-21 -15 -25 -41 -11 -48C-5 -50 -1 -46 0 -42C1 -46 5 -50 11 -48C25 -41 21 -15 0 -4Z',
  slim: 'M0 -6C-7 -20 -7 -46 0 -53C7 -46 7 -20 0 -6Z',
  point: 'M0 -6C-11 -22 -9 -40 0 -54C9 -40 11 -22 0 -6Z',
  fringe: 'M0 -6L-9 -38L-13 -49L-5 -44L0 -54L5 -44L13 -49L9 -38Z',
  wide: 'M0 -2C-35 -8 -39 -42 -19 -50C-8 -55 8 -55 19 -50C39 -42 35 -8 0 -2Z',
} as const;

/** One ring of identical petals, drawn pointing up from the flower's centre. */
interface PetalRing {
  count: number;
  shape: keyof typeof PETALS;
  /** Turn the ring so its petals sit between those of the ring behind it. */
  turn?: number;
  scale?: number;
}

/** The host owns every part of a node, including how it is drawn. */
export interface Flower {
  id: string;
  title: string;
  note: string;
  /** Petal colour near the centre, then at the tip. */
  colours: [inner: string, outer: string];
  centre: { radius: number; colour: string };
  rings: PetalRing[];
}

/** A synthetic planting plan. It fans out, joins again and ends in a fork. */
export const FLOWERS: Flower[] = [
  {
    id: 'snowdrop', title: 'Snowdrop', note: 'The first white petals of the year.',
    colours: ['#cfe8b4', '#ffffff'], centre: { radius: 7, colour: '#8cbf5a' }, rings: [{ count: 6, shape: 'round' }],
  },
  {
    id: 'primrose', title: 'Primrose', note: 'Opens the way to three spring beds.',
    colours: ['#f7b52c', '#fff3a8'], centre: { radius: 7, colour: '#e58f1a' }, rings: [{ count: 5, shape: 'heart' }],
  },
  {
    id: 'violet', title: 'Violet', note: 'Small, shaded and quietly purple.',
    colours: ['#f3e2ff', '#7a4fd0'], centre: { radius: 7, colour: '#ffcf4a' }, rings: [{ count: 5, shape: 'round' }],
  },
  {
    id: 'daisy', title: 'Daisy', note: 'A ring of narrow petals around a sunny eye.',
    colours: ['#fff6d8', '#ffffff'], centre: { radius: 14, colour: '#f6bb2e' }, rings: [{ count: 16, shape: 'slim' }],
  },
  {
    id: 'cornflower', title: 'Cornflower', note: 'Fringed blue, straight from the meadow.',
    colours: ['#c7d8ff', '#3f6fe8'], centre: { radius: 10, colour: '#4b3aa8' }, rings: [{ count: 10, shape: 'fringe' }],
  },
  {
    id: 'wildrose', title: 'Wild rose', note: 'Needs both the violet and the daisy.',
    colours: ['#fff0dc', '#f2719c'], centre: { radius: 12, colour: '#f4b63d' }, rings: [{ count: 5, shape: 'heart' }],
  },
  {
    id: 'poppy', title: 'Poppy', note: 'Needs both the daisy and the cornflower.',
    colours: ['#7a1512', '#f2503b'], centre: { radius: 11, colour: '#2f2230' }, rings: [{ count: 4, shape: 'wide' }],
  },
  {
    id: 'sunflower', title: 'Sunflower', note: 'Waits until every summer bed is open.',
    colours: ['#f08a12', '#ffd83d'], centre: { radius: 20, colour: '#6d3f1c' },
    rings: [{ count: 14, shape: 'point' }, { count: 14, shape: 'point', turn: 13, scale: .86 }],
  },
  {
    id: 'dahlia', title: 'Dahlia', note: 'Three rings of petals to finish the season.',
    colours: ['#ffd0a8', '#e2487a'], centre: { radius: 7, colour: '#ffcf6a' },
    rings: [
      { count: 12, shape: 'point' }, { count: 12, shape: 'point', turn: 15, scale: .74 }, { count: 8, shape: 'point', scale: .48 },
    ],
  },
  {
    id: 'moonflower', title: 'Moonflower', note: 'Opens last, once the sun goes down.',
    colours: ['#a9d9c4', '#f1f4ff'], centre: { radius: 6, colour: '#fff3b8' }, rings: [{ count: 5, shape: 'wide' }],
  },
];

/** Every incoming vine must arrive before a flower can open. */
export const VINES: MermaidRuntime.Transition[] = [
  ['snowdrop', 'primrose'],
  ['primrose', 'violet'], ['primrose', 'daisy'], ['primrose', 'cornflower'],
  ['violet', 'wildrose'], ['daisy', 'wildrose'], ['daisy', 'poppy'], ['cornflower', 'poppy'],
  ['wildrose', 'sunflower'], ['poppy', 'sunflower'],
  ['sunflower', 'dahlia'], ['sunflower', 'moonflower'],
].map(([from, to]) => ({ from, to }));
