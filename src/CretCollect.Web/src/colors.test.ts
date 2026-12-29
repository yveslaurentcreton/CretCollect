import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contrastOf, inkOn, toneOf } from './colors.ts';

test('a tone has the lightness, the strength and the hue that a browser gives the same colour', () => {
  for (const [color, lightness, chroma, hue] of [['#ff0000', 0.628, 0.258, 29.2], ['#008080', 0.543, 0.093, 194.8], ['#ffffff', 1, 0, null]] as const) {
    const tone = toneOf(color);
    assert.ok(Math.abs(tone.lightness - lightness) < 0.002, `${color}: ${tone.lightness}`);
    assert.ok(Math.abs(tone.chroma - chroma) < 0.002, `${color}: ${tone.chroma}`);
    assert.ok(hue === null || Math.abs(tone.hue - hue) < 0.5, `${color}: ${tone.hue}`);
  }
});

test('letters can be read on every ground, and keep their colour where they can', () => {
  assert.equal(contrastOf('#000000', '#ffffff'), 21);
  assert.equal(inkOn('#ece8e4', '#8b1414'), '#8b1414');
  const steps = ['00', '33', '66', '80', '99', 'cc', 'ff'];
  const colors = steps.flatMap((red) => steps.flatMap((green) => steps.map((blue) => `#${red}${green}${blue}`)));
  for (const ground of colors) {
    for (const color of ['#c02020', '#20c040', '#3040d0', '#808080', '#f2b134']) {
      const contrast = contrastOf(ground, inkOn(ground, color));
      assert.ok(contrast >= 4.5, `${color} on ${ground}: ${contrast.toFixed(2)}`);
    }
  }
});
