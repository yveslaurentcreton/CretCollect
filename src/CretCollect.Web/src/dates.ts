// Dates that may be incomplete: 2003-05-02, 2003-05 or 2003.

const pad = (part: string) => part.padStart(2, '0');

// Reads what someone types: a year, a month and a year, or a day. The day goes before the month, as in Europe, unless
// the year goes first. Null when it is not a date.
export function readDate(text: string): string | null {
  const parts = text.trim().split(/[-/. ]+/);
  if (parts.length > 3 || parts.some((part) => !/^\d+$/.test(part))) {
    return null;
  }

  const ordered = parts[0]?.length === 4 ? parts : parts.toReversed();
  const [year, month, day] = ordered;
  if (year === undefined || year.length !== 4) {
    return null;
  }

  const date = [year, month && pad(month), day && pad(day)].filter(Boolean).join('-');
  return isReal(year, month, day) ? date : null;
}

function isReal(year: string, month: string | undefined, day: string | undefined): boolean {
  const date = new Date(Date.UTC(Number(year), Number(month ?? 1) - 1, Number(day ?? 1)));
  return date.getUTCMonth() === Number(month ?? 1) - 1 && date.getUTCDate() === Number(day ?? 1);
}

export function showDate(date: string, language: string, isShort = false): string {
  const [year = '', month, day] = date.split('-');
  if (month === undefined) {
    return year;
  }

  const options: Intl.DateTimeFormatOptions = { year: 'numeric', month: isShort ? 'short' : 'long', ...(day !== undefined && { day: 'numeric' }), timeZone: 'UTC' };
  return new Date(Date.UTC(Number(year), Number(month) - 1, Number(day ?? 1))).toLocaleDateString(language, options);
}

export function today(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad(String(now.getMonth() + 1))}-${pad(String(now.getDate()))}`;
}
