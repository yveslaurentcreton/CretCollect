import assert from 'node:assert/strict';
import { test } from 'node:test';
import { expandUpcE, isBook, looksLikeBarcode, readBarcode, showBarcode } from './barcode.ts';

// The same cases as BarcodeTests.cs, so the app and the service agree.
test('a barcode is written in thirteen digits', () => {
  assert.equal(readBarcode('9520000123451'), '9520000123451');
  assert.equal(readBarcode('952-0000 123451'), '9520000123451');
  assert.equal(readBarcode('095200012342'), '0095200012342');
  assert.equal(readBarcode('95200002'), '0000095200002');
  assert.equal(readBarcode('0306406152'), '9780306406157');
  assert.equal(readBarcode('097522980X'), '9780975229804');
});

test('something else, or a wrong check digit, is no barcode', () => {
  for (const text of ['9520000123452', '0306406153', 'SLES-99001', 'Sky Harbour', '12345', '']) {
    assert.equal(readBarcode(text), null, text);
  }
});

test('a typing error is told from a title', () => {
  assert.equal(looksLikeBarcode('9520000123452'), true);
  assert.equal(looksLikeBarcode('Sky Harbour'), false);
  assert.equal(looksLikeBarcode('2048'), false);
});

test('books are known by their prefix, sheet music is not a book', () => {
  assert.equal(isBook('9780306406157'), true);
  assert.equal(isBook('9790000000001'), false);
  assert.equal(isBook('9520000123451'), false);
});

test('a short code of eight digits is written out', () => {
  assert.equal(expandUpcE('01234505'), '012000003455');
  assert.equal(expandUpcE('01234531'), '012300000451');
  assert.equal(expandUpcE('01234543'), '012340000053');
  assert.equal(expandUpcE('01234565'), '012345000065');
});

test('a barcode is shown without filling zeros', () => {
  assert.equal(showBarcode('0095200012342'), '95200012342');
  assert.equal(showBarcode('9520000123451'), '9520000123451');
  assert.equal(showBarcode('0000095200002'), '95200002');
});
