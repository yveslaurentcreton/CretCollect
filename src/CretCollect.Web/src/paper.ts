import { useLayoutEffect } from 'react';
import { toneOf } from './colors';

// An item stands on paper of its own: the whole screen takes the colour of its cover. How dark it is, and the ink on it,
// follow in the styles.

const root = document.documentElement;

export function usePaper(color: string | undefined): void {
  useLayoutEffect(() => {
    const { chroma, hue } = color === undefined ? { chroma: 0, hue: 0 } : toneOf(color);
    root.style.setProperty('--paper-chroma', chroma.toFixed(3));
    root.style.setProperty('--paper-hue', hue.toFixed(1));

    // The first colour is there at once, and a next one comes in slowly.
    root.dataset.paper = root.dataset.paper === undefined ? 'new' : 'next';
    colorBrowser();
  }, [color]);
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
