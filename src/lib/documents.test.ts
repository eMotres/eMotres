import assert from 'node:assert/strict';
import { test } from 'node:test';

import { readDocuments } from './documents.ts';

const manual = {
  id: 'pub_A1', kind: 'manual', title: { en: 'Instructions' }, fileName: 'x.pdf',
  revision: '3', updatedAt: '2027-01-08T10:00:00Z', bytes: 204800,
};

test('a customer document is read as the application describes it', () => {
  assert.deepEqual(readDocuments([manual]), [
    { id: 'pub_A1', kind: 'manual', title: { en: 'Instructions' }, revision: '3', bytes: 204800 },
  ]);
});

test('anything unexpected is left out, never linked', () => {
  assert.deepEqual(readDocuments(null), []);
  assert.deepEqual(readDocuments({ detail: 'Not Found' }), []);
  assert.deepEqual(
    readDocuments([null, { ...manual, kind: 'drawing' }, { ...manual, id: '../../etc' }, { ...manual, id: '' }]),
    [],
  );
});
