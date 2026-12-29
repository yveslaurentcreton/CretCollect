import { startTransition, useEffect, useRef, useState, type RefObject } from 'react';

// A long collection is drawn piece by piece, always a few screens ahead of whoever scrolls. Gives how many to draw, and
// what to put at the end of them.
export function useDrawn(all: readonly unknown[], first: number, more: number): [count: number, end: RefObject<HTMLDivElement | null>] {
  const [drawn, setDrawn] = useState({ all, count: first });
  const count = drawn.all === all ? drawn.count : first;
  const end = useRef<HTMLDivElement>(null);
  const hasMore = count < all.length;
  useEffect(() => {
    if (!hasMore || end.current === null) {
      return undefined;
    }

    // As a transition, so that drawing more never holds up the scrolling itself.
    const drawMore = () => startTransition(() => setDrawn({ all, count: count + more }));
    const observer = new IntersectionObserver(([entry]) => entry?.isIntersecting && drawMore(), { rootMargin: '1600px' });
    observer.observe(end.current);
    return () => observer.disconnect();
  }, [hasMore, all, count, more]);

  return [count, end];
}
