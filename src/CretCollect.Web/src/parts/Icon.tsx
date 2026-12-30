// Drawn on a grid of 24, with one weight of line.
const drawings = {
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM9 19.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  back: 'M21 12H4M10.5 5.5L4 12l6.5 6.5',
  next: 'M3 12h17M13.5 5.5L20 12l-6.5 6.5',
  down: 'M6 9.5l6 6 6-6',
  ascending: 'M12 20V4M5.5 10.5L12 4l6.5 6.5',
  descending: 'M12 4v16M5.5 13.5L12 20l6.5-6.5',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  plus: 'M12 5v14M5 12h14',
  star: 'M12 3.8l2.5 5.2 5.7.8-4.1 4 1 5.6-5.1-2.7-5.1 2.7 1-5.6-4.1-4 5.7-.8z',
} as const;

export type IconName = keyof typeof drawings;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={drawings[name]} />
    </svg>
  );
}
