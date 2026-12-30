// In points, on the narrowest phones: what a row of choices holds, and what a letter and the room around a name take of it.
const room = 290;
const perLetter = 7.7;
const perName = 16;

// Whether a phone needs more than one row for these names, and then how many stand beside each other.
export function columnsOnPhone(names: readonly string[]): number | null {
  const needed = names.reduce((sum, name) => sum + name.length * perLetter + perName, 0);
  return needed <= room ? null : names.length > 4 ? 3 : 2;
}
