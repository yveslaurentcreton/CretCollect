// How many there are, on what leads to them. The space keeps the two apart for a screen reader.
export function Badge({ value }: { value: number }) {
  return value === 0 ? null : (
    <>
      {' '}
      <b className="badge">{value}</b>
    </>
  );
}
