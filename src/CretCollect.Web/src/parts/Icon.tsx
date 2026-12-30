// Drawn on a grid of 24, with one weight of line. For what can be done; things and places have two tones (Duo).
const drawings = {
  back: 'M20 12H5M11 5.5L4.5 12l6.5 6.5',
  next: 'M4 12h15M13 5.5l6.5 6.5-6.5 6.5',
  open: 'M9.5 6.5L15 12l-5.5 5.5',
  down: 'M6.5 9.5l5.5 5.5 5.5-5.5',
  ascending: 'M12 19V5M6 11l6-6 6 6',
  descending: 'M12 5v14M6 13l6 6 6-6',
  close: 'M6.5 6.5l11 11M17.5 6.5l-11 11',
  check: 'M5.5 12.5l4.5 4.5 9-9.5',
  plus: 'M12 5v14M5 12h14',
  star: 'M12 3.8l2.5 5.2 5.7.8-4.1 4 1 5.6-5.1-2.7-5.1 2.7 1-5.6-4.1-4 5.7-.8z',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
  filter: 'M4 7h16M7 12h10M10 17h4',
  pencil: 'M5 19l1-4L16.5 4.5a1.8 1.8 0 0 1 2.6 0l.4.4a1.8 1.8 0 0 1 0 2.6L9 18z',
  trash: 'M5 7h14M10 7V5h4v2M7 7l.8 12h8.4L17 7M10.5 10.5v5.5M13.5 10.5v5.5',
  camera: 'M4.5 8H8l1.5-2.5h5L16 8h3.5A1.5 1.5 0 0 1 21 9.5v8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5v-8A1.5 1.5 0 0 1 4.5 8zM12 16a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  turn: 'M4.5 13.5A7.5 7.5 0 0 0 18 16.5M19.5 10.5A7.5 7.5 0 0 0 6 7.5M18.5 20v-3.5H15M5.5 4v3.5H9',
  light: 'M13 3L6 13.5h5L10.5 21 18 10h-5.5z',
  sliders: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM9 19.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  picture: 'M4.5 5h15A1.5 1.5 0 0 1 21 6.5v11a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5v-11A1.5 1.5 0 0 1 4.5 5zM4 16l5-5 4 4 2.5-2.5L20 17M15.5 9.5h.01',
  file: 'M7 4h7l4 4v12H7zM14 4v4h4M12.5 11v6M10 14.5l2.5 2.5 2.5-2.5',
  notice: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM12 8v5M12 16.2h.01',
} as const;

export type IconName = keyof typeof drawings;

export function Icon({ name, isSmall = false }: { name: IconName; isSmall?: boolean }) {
  return (
    <svg className={isSmall ? 'icon small' : 'icon'} viewBox="0 0 24 24" aria-hidden="true">
      <path d={drawings[name]} />
    </svg>
  );
}
