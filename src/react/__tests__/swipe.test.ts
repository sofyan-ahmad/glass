import { shouldClose, CLOSE_DISTANCE_RATIO, CLOSE_VELOCITY, MIN_FLICK_PX } from '../swipe';

describe('shouldClose', () => {
  const height = 600;

  it('closes once the pull passes a quarter of the height', () => {
    expect(shouldClose({ offset: height * CLOSE_DISTANCE_RATIO, height, velocity: 0 })).toBe(true);
  });

  it('settles back from a short, slow pull', () => {
    expect(shouldClose({ offset: 100, height, velocity: 0.1 })).toBe(false);
  });

  it('closes on a fast downward flick even when the pull is short', () => {
    expect(shouldClose({ offset: MIN_FLICK_PX, height, velocity: CLOSE_VELOCITY })).toBe(true);
  });

  it('ignores a fast twitch that barely moved the sheet', () => {
    expect(shouldClose({ offset: MIN_FLICK_PX - 1, height, velocity: 3 })).toBe(false);
  });

  it('settles back when the finger was moving up at release', () => {
    expect(shouldClose({ offset: 100, height, velocity: -1 })).toBe(false);
  });

  it('never closes when the sheet is not pulled down', () => {
    expect(shouldClose({ offset: 0, height, velocity: 5 })).toBe(false);
  });
});
