// The same rules as Barcode.cs of the service: a barcode is written as 13 digits, or 14 when the packaging digit is not 0.

function checkDigitOf(digits: string): number {
  let sum = 0;
  let weight = 3;
  for (let index = digits.length - 1; index >= 0; index -= 1) {
    sum += Number(digits[index]) * weight;
    weight = 4 - weight;
  }

  return (10 - (sum % 10)) % 10;
}

function isOldBookNumber(text: string): boolean {
  if (!/^\d{9}[\dXx]$/.test(text)) {
    return false;
  }

  const last = text.slice(-1).toUpperCase() === 'X' ? 10 : Number(text.slice(-1));
  return [...text.slice(0, 9)].reduce((sum, digit, index) => sum + Number(digit) * (10 - index), last) % 11 === 0;
}

// Null when the text is not a barcode, or when its check digit is wrong.
export function readBarcode(text: string): string | null {
  const digits = text.replace(/[ -]/g, '');
  if (/^(\d{8}|\d{12,14})$/.test(digits)) {
    return checkDigitOf(digits.slice(0, -1)) === Number(digits.slice(-1)) ? digits.replace(/^0+/, '').padStart(13, '0') : null;
  }

  return isOldBookNumber(digits) ? `978${digits.slice(0, 9)}${checkDigitOf(`978${digits.slice(0, 9)}`)}` : null;
}

// Whether someone meant a barcode, so a typing error can be told from a title.
export const looksLikeBarcode = (text: string): boolean => /^(\d{8}|\d{12,14}|\d{9}[\dXx])$/.test(text.replace(/[ -]/g, ''));

export const isBook = (barcode: string): boolean => barcode.startsWith('978') || (barcode.startsWith('979') && !barcode.startsWith('9790'));

// UPC-E leaves out zeros of a UPC-A. The last of its six digits says which ones.
export function expandUpcE(text: string): string {
  if (!/^\d{8}$/.test(text)) {
    return text;
  }

  const [system, a, b, c, d, e, pattern, check] = text;
  const middle =
    pattern === '0' || pattern === '1' || pattern === '2'
      ? `${a}${b}${pattern}0000${c}${d}${e}`
      : pattern === '3'
        ? `${a}${b}${c}00000${d}${e}`
        : pattern === '4'
          ? `${a}${b}${c}${d}00000${e}`
          : `${a}${b}${c}${d}${e}0000${pattern}`;
  return `${system}${middle}${check}`;
}

// As people read it: without the zeros that only fill it up.
export const showBarcode = (barcode: string): string => barcode.replace(/^0+(?=\d{8,})/, '');
