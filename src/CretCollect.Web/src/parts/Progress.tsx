// A mark that says how far something is: half of it while it is under way, and all of it when it is done.
export function Progress({ isDone = false }: { isDone?: boolean }) {
  return (
    <svg className={isDone ? 'progress done' : 'progress'} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4.5 12.5l5 5 10-11" />
      <path d="M4.5 12.5l5 5 10-11" />
    </svg>
  );
}
