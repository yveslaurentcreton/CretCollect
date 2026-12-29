import { useLayoutEffect, useState, useSyncExternalStore, type RefObject } from 'react';

// From this width on it is a tablet or a computer. The styles use the same number.
const wide = window.matchMedia('(min-width: 860px)');

function subscribe(listener: () => void): () => void {
  wide.addEventListener('change', listener);
  return () => wide.removeEventListener('change', listener);
}

export const useIsWide = (): boolean => useSyncExternalStore(subscribe, () => wide.matches);

// The width of an element, known before it is drawn for the first time. It stays what it was while the element is out of
// sight, so nothing in it is drawn again.
export function useWidth(element: RefObject<HTMLElement | null>): number {
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const measured = element.current;
    if (measured === null) {
      return undefined;
    }

    const measure = () => measured.clientWidth > 0 && setWidth(measured.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(measured);
    return () => observer.disconnect();
  }, [element]);
  return width;
}
