import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { localeConfig } from '../i18n/locales.ts';
import * as forms from './forms.ts';
import { FORM_LIMITS, TRAP_FIELD, checkForm, firstWrong, formBody, formText, sendForm } from './forms.ts';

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

const good = { name: 'Jane', email: 'jane@example.com', subject: 'Motor', message: 'Hello' };

/** Runs sendForm against a server that answers the given way. */
async function answered(how: number | 'no connection') {
  const real = globalThis.fetch;
  globalThis.fetch = (async () => {
    if (how === 'no connection') throw new TypeError('Failed to fetch');
    return new Response('{}', { status: how });
  }) as typeof fetch;
  try {
    return await sendForm('contact', good, '', 'en');
  } finally {
    globalThis.fetch = real;
  }
}

test('the visitor learns what went wrong, not only that something did', async () => {
  assert.equal(await answered(200), 'sent');
  // Five accepted forms an hour from one address: "try again" would be the wrong advice.
  assert.equal(await answered(429), 'too-many');
  assert.equal(await answered('no connection'), 'offline');
  assert.equal(await answered(500), 'failed');
  assert.equal(await answered(502), 'failed');
});

test('the limits of the service are checked before sending, and are the same on both sides', () => {
  const service = readFileSync(new URL('../../forms-service/forms_service.py', import.meta.url), 'utf8');
  assert.match(service, new RegExp(`len\\(name\\.strip\\(\\)\\) <= ${FORM_LIMITS.name}\\b`));
  assert.match(service, new RegExp(`len\\(email\\) > ${FORM_LIMITS.email}\\b`));
  assert.match(service, new RegExp(`len\\(subject\\) > ${FORM_LIMITS.subject}\\b`));
  assert.match(service, new RegExp(`len\\(message\\.strip\\(\\)\\) <= ${FORM_LIMITS.message}\\b`));

  assert.deepEqual(checkForm(good), {});
  assert.deepEqual(checkForm({ name: ' ', email: 'jane@example', message: '' }), { name: 'missing', email: 'missing', message: 'missing' });
  assert.deepEqual(checkForm({ ...good, message: 'x'.repeat(5000) }), {});
  assert.deepEqual(checkForm({ ...good, message: 'x'.repeat(5001) }), { message: 'too-long' });
  assert.deepEqual(checkForm({ ...good, name: 'x'.repeat(101), subject: 'x'.repeat(201) }), { name: 'too-long', subject: 'too-long' });
  // A space typed after the address is not a mistake.
  assert.deepEqual(checkForm({ ...good, email: ' jane@example.com ' }), {});
});

test('every field has a name a screen reader can say and a browser can fill in', () => {
  for (const { code } of localeConfig) {
    assert.deepEqual(Object.keys(formText[code].fields), Object.keys(FORM_LIMITS), code);
    // A placeholder is gone with the first letter; "Name *" is read as "name star".
    for (const name of Object.values(formText[code].fields)) assert.match(name, /^[^*]+$/, code);
  }
  const field = component('FormField');
  for (const part of ["'aria-label':", "'aria-required':", "'aria-invalid':", "'aria-describedby':", 'autoComplete:', 'name: field']) {
    assert.ok(field.includes(part), part);
  }
  for (const form of ['ContactForm', 'QuoteForm']) {
    // The only bare field left is the hidden robot trap.
    assert.equal(component(form).match(/<(input|textarea)\b/g)?.length, 1, form);
    assert.match(component(form), /role="alert"/, form);
    assert.match(component(form), /role="status"/, form);
  }
});

test('the first wrong field is the one the visitor is taken to', () => {
  assert.equal(firstWrong({}), null);
  assert.equal(firstWrong({ message: 'missing', email: 'missing' }), 'email');
  assert.equal(firstWrong({ message: 'missing', name: 'too-long' }), 'name');
});

test('what is sent carries the fields the service expects', () => {
  const values = { name: 'Jane', email: 'jane@example.com', subject: 'Motor', message: 'Hello' };
  assert.deepEqual(formBody('contact', values, '', 'zh'), { form: 'contact', ...values, locale: 'zh', [TRAP_FIELD]: '' });
  assert.equal(formBody('quote', values, 'filled by a robot', 'en')[TRAP_FIELD], 'filled by a robot');
});

test('"Request a quote instead" takes the cart along', () => {
  const href = forms.quoteHref('/sl/get-a-quote/', [{ title: 'CIANO14 40_12', quantity: 2 }, { title: 'CIANO28 150_30 & more', quantity: 1 }]);
  assert.match(href, /^\/sl\/get-a-quote\/\?motors=/);
  const search = href.slice(href.indexOf('?'));
  assert.equal(forms.motorsWanted(search), 'CIANO14 40_12 × 2, CIANO28 150_30 & more × 1\n');
  // Opened any other way, the form is empty as before.
  assert.equal(forms.motorsWanted(''), '');
  assert.equal(forms.motorsWanted('?motors='), '');
  assert.ok(forms.motorsWanted(`?motors=${'x'.repeat(9999)}`).length < FORM_LIMITS.message / 2);
  assert.match(component('CheckoutView'), /href=\{quoteHref\(/);
  assert.match(component('QuoteForm'), /motorsWanted\(/);
});
