import type { Kind } from '../api';

// Things and places, in two tones: the first path is filled thinly as well, the second one is only a line.
const drawings: Record<Kind | 'all' | 'place' | 'settings', [filled: string, line?: string]> = {
  all: ['M4.5 5H11v8H4.5zM13.5 5h6v5h-6zM4.5 15.5H11V19H4.5zM13.5 12.5h6V19h-6z'],
  game: ['M8 7.5h8a5 5 0 0 1 4.9 4.1l.7 3.5a2.5 2.5 0 0 1-4.4 2l-1.8-2.3H8.6l-1.8 2.3a2.5 2.5 0 0 1-4.4-2l.7-3.5A5 5 0 0 1 8 7.5z', 'M8.2 9.7v2.8M6.8 11.1h2.8M15.3 10.3h.01M17.2 12h.01'],
  film: ['M4 6h16v12H4z', 'M8 6v12M16 6v12M4 10h4M4 14h4M16 10h4M16 14h4'],
  music: ['M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z', 'M12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM12 6.8a5.2 5.2 0 0 1 5.2 5.2'],
  book: ['M7.5 4.5H18v15H7.5A1.5 1.5 0 0 1 6 18V6a1.5 1.5 0 0 1 1.5-1.5z', 'M6 17.5c0-1 .7-1.5 1.5-1.5H18M9.5 8H15'],
  other: ['M5 9l7-4 7 4v7l-7 4-7-4z', 'M5 9l7 4 7-4M12 13v7'],
  place: ['M12 20.5s6.5-5.7 6.5-10.3a6.5 6.5 0 1 0-13 0c0 4.6 6.5 10.3 6.5 10.3z', 'M12 8a2.2 2.2 0 1 0 0 4.4A2.2 2.2 0 0 0 12 8z'],
  settings: ['M10.4 5.2L10.8 2.6A9.5 9.5 0 0 1 13.2 2.6L13.6 5.2A7 7 0 0 1 15.7 6.1L17.8 4.5A9.5 9.5 0 0 1 19.5 6.2L17.9 8.3A7 7 0 0 1 18.8 10.4L21.4 10.8A9.5 9.5 0 0 1 21.4 13.2L18.8 13.6A7 7 0 0 1 17.9 15.7L19.5 17.8A9.5 9.5 0 0 1 17.8 19.5L15.7 17.9A7 7 0 0 1 13.6 18.8L13.2 21.4A9.5 9.5 0 0 1 10.8 21.4L10.4 18.8A7 7 0 0 1 8.3 17.9L6.2 19.5A9.5 9.5 0 0 1 4.5 17.8L6.1 15.7A7 7 0 0 1 5.2 13.6L2.6 13.2A9.5 9.5 0 0 1 2.6 10.8L5.2 10.4A7 7 0 0 1 6.1 8.3L4.5 6.2A9.5 9.5 0 0 1 6.2 4.5L8.3 6.1A7 7 0 0 1 10.4 5.2z', 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z'],
};

export type DuoName = keyof typeof drawings;

export function Duo({ of }: { of: DuoName }) {
  return (
    <svg className="duo" viewBox="0 0 24 24" aria-hidden="true" data-of={of}>
      {drawings[of].map((path) => (
        <path key={path} d={path} />
      ))}
    </svg>
  );
}
