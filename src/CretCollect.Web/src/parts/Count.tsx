// How many there are, small beside a word. The space keeps the two apart for a screen reader.
export function Count({ value }: { value: number }) {
  return (
    <>
      {' '}
      <sup>{value}</sup>
    </>
  );
}
