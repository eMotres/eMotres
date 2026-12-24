import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TRAP_FIELD, formBody } from './forms.ts';

const component = (name: string) => readFileSync(new URL(`../components/${name}.tsx`, import.meta.url), 'utf8');

test('the hidden robot field has a name no browser fills in, and both sides know it', () => {
  // The words browsers look for when they fill in a contact card or an address.
  assert.doesNotMatch(
    TRAP_FIELD,
    /company|business|organi[sz]ation|name|mail|phone|tel|fax|address|street|city|town|zip|post|state|country|url|site|birth|user|login|card/i,
  );
  const service = readFileSync(new URL('../../forms-service/forms_service.py', import.meta.url), 'utf8');
  assert.match(service, new RegExp(`TRAP_FIELDS = \\([^)]*"${TRAP_FIELD}"`));
  for (const name of ['ContactForm', 'QuoteForm']) {
    assert.match(component(name), /name=\{TRAP_FIELD\}/, name);
    assert.doesNotMatch(component(name), /name="company"/, name);
  }
});

test('what is sent carries the fields the service expects', () => {
  const values = { name: 'Jane', email: 'jane@example.com', subject: 'Motor', message: 'Hello' };
  assert.deepEqual(formBody('contact', values, '', 'zh'), { form: 'contact', ...values, locale: 'zh', [TRAP_FIELD]: '' });
  assert.equal(formBody('quote', values, 'filled by a robot', 'en')[TRAP_FIELD], 'filled by a robot');
});
