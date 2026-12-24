// Endpoint for the Contact and Quote forms — our own self-hosted service
// (forms-service/, see forms-service/README.md), replacing Formspree.
// The site is a static Next.js export (output: "export", no server of its
// own), so the forms must POST to an external origin; this one is on the
// owner's Hetzner box behind aerostator.com, not a third party.
export const FORMS_ENDPOINT = 'https://aerostator.com/forms/submit';

/**
 * Hidden field that only a robot fills in; a filled one is thrown away by the
 * service. It must not have a name browsers fill in by themselves: it was
 * "company", and a real enquiry could be lost that way.
 */
export const TRAP_FIELD = 'leave_empty';

export type FormValues = { name: string; email: string; subject?: string; message: string };

/** The body of the request, field names as in forms-service/forms_service.py. */
export function formBody(form: 'contact' | 'quote', values: FormValues, trap: string, locale: string) {
  return { form, ...values, locale, [TRAP_FIELD]: trap };
}
