import { describe, expect, it } from 'vitest';
import type { MermaidRuntime } from '../task-graph-model';
import {
  SUBGRAPH_STACK_MAX_CARDS,
  SUBGRAPH_STACK_MIN_WIDTH_RATIO,
  computeSubgraphStackCards,
  computeSubgraphStackOffsets,
  computeSubgraphStackReservedHeight,
  type SubgraphStackFrontRect,
} from './subgraph-stack.utils';

/** Round the centring error to hundredths of a pixel before comparing it. */
const HUNDREDTHS_PER_PX = 100;
/** Match the previous inclusive 0.05 px tolerance despite floating-point noise. */
const MAX_CENTER_OFFSET_HUNDREDTHS = 5;

const TEST_STATUS_STYLES: MermaidRuntime.StatusStyleMap = {
  running: { className: 'running' },
  done: { className: 'done' },
  failed: { className: 'failed' },
  skipped: { className: 'skipped' },
};

describe('subgraph-stack.utils', () => {
  const frontRect: SubgraphStackFrontRect = {
    x: -100,
    y: -30,
    width: 200,
    height: 60,
    rx: 5,
  };

  describe('computeSubgraphStackOffsets / computeSubgraphStackReservedHeight', () => {
    it('returns empty offsets and zero height for 0 or negative steps', () => {
      expect(computeSubgraphStackOffsets(0)).toEqual([]);
      expect(computeSubgraphStackOffsets(-3)).toEqual([]);
      expect(computeSubgraphStackReservedHeight(0)).toBe(0);
    });

    it('grows monotonically with perspective decay so deeper steps add less height', () => {
      const offsets = computeSubgraphStackOffsets(10);
      expect(offsets.length).toBe(10);
      const firstSlice = offsets[0];
      const lastSlice = offsets[9] - offsets[8];
      expect(firstSlice).toBeGreaterThan(lastSlice);
      expect(computeSubgraphStackReservedHeight(2)).toBeLessThan(computeSubgraphStackReservedHeight(4));
      expect(computeSubgraphStackReservedHeight(4)).toBeLessThan(computeSubgraphStackReservedHeight(10));
      expect(computeSubgraphStackReservedHeight(10)).toBeLessThan(computeSubgraphStackReservedHeight(50));
    });

    it('caps card count at SUBGRAPH_STACK_MAX_CARDS while staying compact for 50+ steps', () => {
      const offsets50 = computeSubgraphStackOffsets(50);
      const offsets80 = computeSubgraphStackOffsets(80);
      expect(offsets50.length).toBe(SUBGRAPH_STACK_MAX_CARDS);
      expect(offsets80.length).toBe(SUBGRAPH_STACK_MAX_CARDS);
      expect(computeSubgraphStackReservedHeight(50)).toBeLessThan(90);
      expect(computeSubgraphStackReservedHeight(80)).toBe(computeSubgraphStackReservedHeight(50));
    });
  });

  describe('computeSubgraphStackCards', () => {
    it('returns cards in back-to-front paint order with step 0 on the backmost card', () => {
      const children = [
        { status: 'done' },
        { status: 'running' },
        { status: 'pending' },
        { status: 'failed' },
      ];

      const cards = computeSubgraphStackCards(frontRect, children, TEST_STATUS_STYLES);
      expect(cards.length).toBe(4);

      // Index 0 is the backmost (deepest, narrowest, lowest bottom) card → child 0 ('done')
      expect(cards[0].depth).toBe(4);
      expect(cards[0].statusClass).toBe('done');

      // Index 1 → child 1 ('running')
      expect(cards[1].depth).toBe(3);
      expect(cards[1].statusClass).toBe('running');

      // Index 2 → child 2 ('pending' → null default)
      expect(cards[2].depth).toBe(2);
      expect(cards[2].statusClass).toBeNull();

      // Index 3 is closest behind front card → child 3 ('failed')
      expect(cards[3].depth).toBe(1);
      expect(cards[3].statusClass).toBe('failed');

      // Each closer card is wider and sits higher (smaller y) than the card behind it
      for (let i = 1; i < cards.length; i++) {
        expect(cards[i].width).toBeGreaterThan(cards[i - 1].width);
        expect(cards[i].y).toBeLessThan(cards[i - 1].y);
      }
    });

    it('keeps every behind-card centered horizontally and above minimum width ratio', () => {
      const children = Array.from({ length: 50 }, () => ({ status: 'pending' }));
      const cards = computeSubgraphStackCards(frontRect, children, TEST_STATUS_STYLES);
      const frontCenterX = frontRect.x + frontRect.width / 2;

      for (const card of cards) {
        const offset = Math.abs(card.x + card.width / 2 - frontCenterX);
        expect(Math.round(offset * HUNDREDTHS_PER_PX)).toBeLessThanOrEqual(MAX_CENTER_OFFSET_HUNDREDTHS);
        expect(card.width).toBeGreaterThanOrEqual(frontRect.width * SUBGRAPH_STACK_MIN_WIDTH_RATIO - 0.2);
        expect(card.width).toBeLessThan(frontRect.width);
      }
    });

    it('buckets >50 child steps into 50 cards prioritizing running over done', () => {
      const children = Array.from({ length: 100 }, (_, i) => ({
        status: i === 1 ? 'running' : 'done',
      }));
      const cards = computeSubgraphStackCards(frontRect, children, TEST_STATUS_STYLES);
      expect(cards.length).toBe(SUBGRAPH_STACK_MAX_CARDS);
      // Child 0 and child 1 share the backmost bucket (slot 0); running wins over done
      expect(cards[0].statusClass).toBe('running');
      expect(cards[1].statusClass).toBe('done');
    });

    it('returns empty array for empty children or degenerate front rect', () => {
      expect(computeSubgraphStackCards(frontRect, [], TEST_STATUS_STYLES)).toEqual([]);
      expect(computeSubgraphStackCards({ ...frontRect, width: 0 }, [{ status: 'done' }], TEST_STATUS_STYLES)).toEqual([]);
    });
  });
});
