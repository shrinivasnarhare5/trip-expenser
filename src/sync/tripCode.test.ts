import assert from 'node:assert/strict';
import test from 'node:test';
import { generateTripCode, normalizeTripCode } from './tripCode';

test('generateTripCode produces PREFIX-XXXXXX with unambiguous chars', () => {
  const code = generateTripCode('Goa Trip 2026');
  assert.match(code, /^[A-Z]{2,4}-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/);
  assert.ok(code.startsWith('GOAT-'), `expected GOAT- prefix, got ${code}`);
});

test('generateTripCode falls back to TRIP prefix for names without letters', () => {
  assert.ok(generateTripCode('2026').startsWith('TRIP-'));
  assert.ok(generateTripCode('').startsWith('TRIP-'));
});

test('generateTripCode values are effectively unique', () => {
  const codes = new Set(Array.from({ length: 200 }, () => generateTripCode('Manali')));
  assert.equal(codes.size, 200);
});

test('normalizeTripCode trims, uppercases and removes inner spaces', () => {
  assert.equal(normalizeTripCode('  goa-k7p2qx '), 'GOA-K7P2QX');
  assert.equal(normalizeTripCode('goa - k7p2qx'), 'GOA-K7P2QX');
  assert.equal(normalizeTripCode('   '), '');
});
