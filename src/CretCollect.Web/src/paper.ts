import { useLayoutEffect } from 'react';
import { toneOf } from './colors';

// An item stands on paper of its own: the whole screen takes the colour of its cover, deep to look at and pale to write on.
// How dark that is, and the ink on it, follow in the styles.

const root = document.documentElement;

export function usePaper(color: string | undefined, depth: 'deep' | 'pale' = 'deep'): void {
  useLayoutEffect(() => {
    if (color === undefined && depth === 'pale') {
      // Without a cover there is no colour to write on, and the ground is pale already.
      delete root.dataset.paper;
      colorBrowser();
      return;
    }

    const { chroma, hue } = color === undefined ? { chroma: 0, hue: 0 } : toneOf(color);
    root.style.setProperty('--paper-chroma', chroma.toFixed(3));
    root.style.setProperty('--paper-hue', hue.toFixed(1));

    // The first colour is there at once, and a next one comes in slowly.
    root.toggleAttribute('data-turning', root.dataset.paper !== undefined);
    root.dataset.paper = depth;
    colorBrowser();
  }, [color, depth]);
  useLayoutEffect(
    () => () => {
      delete root.dataset.paper;
      colorBrowser();
    },
    [],
  );
}

// The bars of the phone and of the browser go along with the screen. That can wait until the screen is drawn: asking for a
// colour before that would have the browser work out every style once more.
export function colorBrowser(): void {
  requestAnimationFrame(() => {
    const { backgroundColor } = getComputedStyle(root);
    document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((bar) => {
      bar.content = backgroundColor;
    });
  });
}

// A phone may change from light to dark while the app is open.
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', colorBrowser);
