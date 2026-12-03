import { MENU_GAP_PX, MENU_MARGIN_PX, placeMenu, type PlaceMenuOptions } from '../placeMenu';

const VIEWPORT = { width: 400, height: 800 };

/** A 100 × 40 button whose top-left corner is at (left, top). */
const button = (left: number, top: number) => ({
  top,
  left,
  right: left + 100,
  bottom: top + 40,
});

const place = (overrides: Partial<PlaceMenuOptions> = {}) =>
  placeMenu({
    anchor: button(50, 100),
    menu: { width: 200, height: 300 },
    viewport: VIEWPORT,
    align: 'start',
    rtl: false,
    ...overrides,
  });

describe('placeMenu', () => {
  describe('side', () => {
    it('goes below the anchor, a gap under it, when it fits there', () => {
      const result = place();

      expect(result.side).toBe('bottom');
      expect(result.top).toBe(140 + MENU_GAP_PX);
    });

    it('goes above when it does not fit below and there is more room above', () => {
      const result = place({ anchor: button(50, 600) });

      expect(result.side).toBe('top');
      expect(result.top).toBe(600 - MENU_GAP_PX - 300);
    });

    it('stays below when it fits nowhere but below has more room', () => {
      const result = place({ anchor: button(50, 300), menu: { width: 200, height: 700 } });

      expect(result.side).toBe('bottom');
      expect(result.top).toBe(346);
    });

    it('stays below when it fits below, even with more room above', () => {
      const result = place({ anchor: button(50, 400), menu: { width: 200, height: 100 } });

      expect(result.side).toBe('bottom');
    });
  });

  describe('maxHeight', () => {
    it('is the room below, down to the margin, when below', () => {
      const result = place();

      expect(result.maxHeight).toBe(800 - MENU_MARGIN_PX - (140 + MENU_GAP_PX));
    });

    it('is the room above, up to the margin, when above', () => {
      const result = place({ anchor: button(50, 600) });

      expect(result.maxHeight).toBe(600 - MENU_GAP_PX - MENU_MARGIN_PX);
    });

    it('lets a menu taller than the room start right by the anchor, to scroll inside', () => {
      const result = place({ anchor: button(50, 600), menu: { width: 200, height: 1000 } });

      expect(result.side).toBe('top');
      expect(result.top).toBe(MENU_MARGIN_PX);
      expect(result.maxHeight).toBe(600 - MENU_GAP_PX - MENU_MARGIN_PX);
    });
  });

  describe('align', () => {
    it('lines up the left edges for start in a left-to-right layout', () => {
      expect(place({ align: 'start' }).left).toBe(50);
    });

    it('lines up the right edges for end in a left-to-right layout', () => {
      expect(place({ align: 'end', anchor: button(250, 100) }).left).toBe(350 - 200);
    });

    it('lines up the right edges for start in a right-to-left layout', () => {
      expect(place({ align: 'start', rtl: true, anchor: button(250, 100) }).left).toBe(350 - 200);
    });

    it('lines up the left edges for end in a right-to-left layout', () => {
      expect(place({ align: 'end', rtl: true }).left).toBe(50);
    });
  });

  describe('clamping', () => {
    it('moves left to stay the margin inside the right edge', () => {
      const result = place({ anchor: button(280, 100) });

      expect(result.left).toBe(400 - MENU_MARGIN_PX - 200);
    });

    it('moves right to stay the margin inside the left edge', () => {
      const result = place({ align: 'end', anchor: button(0, 100) });

      expect(result.left).toBe(MENU_MARGIN_PX);
    });

    it('keeps the left edge on screen when the menu is wider than the viewport', () => {
      const result = place({ menu: { width: 600, height: 300 } });

      expect(result.left).toBe(MENU_MARGIN_PX);
    });

    it('stays on screen under an anchor scrolled above the viewport', () => {
      const result = place({ anchor: button(50, -200) });

      expect(result.side).toBe('bottom');
      expect(result.top).toBe(MENU_MARGIN_PX);
      expect(result.maxHeight).toBe(800 - 2 * MENU_MARGIN_PX);
    });

    it('stays on screen over an anchor scrolled below the viewport', () => {
      const result = place({ anchor: button(50, 900) });

      expect(result.side).toBe('top');
      expect(result.top + 300).toBe(800 - MENU_MARGIN_PX);
    });

    it('stays inside a visual viewport that is offset (pinch zoom, iOS keyboard)', () => {
      const viewport = { top: 300, left: 100, width: 300, height: 200 };

      const result = place({ anchor: button(50, 310), viewport, menu: { width: 200, height: 80 } });

      expect(result.side).toBe('bottom');
      expect(result.top).toBe(356);
      expect(result.left).toBe(100 + MENU_MARGIN_PX);
      expect(result.maxHeight).toBe(500 - MENU_MARGIN_PX - 356);
    });
  });

  it('takes a custom gap and margin', () => {
    const result = place({ anchor: button(380, 100), gap: 0, margin: 0 });

    expect(result.top).toBe(140);
    expect(result.left).toBe(400 - 200);
    expect(result.maxHeight).toBe(800 - 140);
  });
});
