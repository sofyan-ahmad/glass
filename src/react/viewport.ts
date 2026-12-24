/** The visible part of the viewport, in the coordinates of `position: fixed`. */
export function visibleViewport() {
  // The visual viewport, when there is one: it shrinks for the iOS keyboard and pinch zoom,
  // and its offset says where it sits in the layout viewport.
  const visual = window.visualViewport;
  if (visual) {
    return {
      top: visual.offsetTop,
      left: visual.offsetLeft,
      width: visual.width,
      height: visual.height,
    };
  }
  return { top: 0, left: 0, width: window.innerWidth, height: window.innerHeight };
}

/**
 * Where a floating panel renders: into the open <dialog> around its anchor, since a modal
 * dialog sits in the top layer above anything in <body>, else into <body>.
 */
export const floatingContainer = (anchor: Element | null): HTMLElement =>
  anchor?.closest<HTMLElement>('dialog[open]') ?? document.body;
