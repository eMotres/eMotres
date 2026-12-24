import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalisePhone } from './shopApi.ts';

test('the courier gets a number it can call', () => {
  for (const [typed, called] of [
    ['+386 40 123 456', '+38640123456'],
    ['0038640123456', '+38640123456'],
    // "(0)" is dialled only inside the country. With it nobody answers.
    ['+386 (0)40 123 456', '+38640123456'],
    ['0049 (0) 30 1234-567', '+49301234567'],
    ['+44(0)20 7946 0018', '+442079460018'],
    // Italy keeps the zero also from abroad.
    ['+39 (0)6 1234 5678', '+390612345678'],
  ]) {
    assert.equal(normalisePhone(typed), called, typed);
  }
  for (const typed of ['', '040 123 456', '(0)40 123 456', '+0 12', 'call me']) {
    assert.equal(normalisePhone(typed), null, typed);
  }
});
