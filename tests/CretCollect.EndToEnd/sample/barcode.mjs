// The check digit of an EAN-13, and its bars, so that a test can hold a barcode in front of the camera.

export function withCheckDigit(digits) {
  const sum = [...digits].reverse().reduce((total, digit, index) => total + Number(digit) * (index % 2 === 0 ? 3 : 1), 0);
  return digits + ((10 - (sum % 10)) % 10);
}

const left = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const parity = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
const invert = (code) => [...code].map((bit) => (bit === '1' ? '0' : '1')).join('');
const reverse = (code) => [...code].reverse().join('');

// The 95 modules of the symbol: '1' is a dark one.
export function barsOf(barcode) {
  const digits = [...barcode].map(Number);
  const firstHalf = digits.slice(1, 7).map((digit, index) => (parity[digits[0]][index] === 'L' ? left[digit] : reverse(invert(left[digit]))));
  const secondHalf = digits.slice(7).map((digit) => invert(left[digit]));
  return ['101', ...firstHalf, '01010', ...secondHalf, '101'].join('');
}
