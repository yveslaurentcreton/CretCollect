import { useLayoutEffect, type RefObject } from 'react';

const chosen = ':scope > :is([aria-pressed="true"], [aria-current="page"])';

// Tells the styles where the chosen one of a row stands, so that the mark behind it glides from one to the next instead of
// jumping. It follows the row when that gets another size, as when its letters arrive.
export function useGlide(row: RefObject<HTMLElement | null>, value: unknown): void {
  useLayoutEffect(() => {
    const element = row.current;
    if (element === null) {
      return undefined;
    }

    const place = () => {
      const target = element.querySelector<HTMLElement>(chosen);
      element.toggleAttribute('data-marked', target !== null);
      if (target !== null && target.offsetWidth > 0) {
        const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = target;
        element.style.setProperty('--mark-place', `${offsetLeft}px ${offsetTop}px`);
        element.style.setProperty('--mark-width', `${offsetWidth}px`);
        element.style.setProperty('--mark-height', `${offsetHeight}px`);
      }
    };
    place();

    // Where it stands first is not a place to come from.
    const ready = requestAnimationFrame(() => element.toggleAttribute('data-glides', true));
    const observer = new ResizeObserver(place);
    observer.observe(element);
    return () => {
      cancelAnimationFrame(ready);
      observer.disconnect();
    };
  }, [row, value]);
}
