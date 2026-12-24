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

/** The longest texts forms_service.py takes. */
export const FORM_LIMITS = { name: 100, email: 200, subject: 200, message: 5000 } as const;

export type Field = keyof typeof FORM_LIMITS;
export type FieldErrors = Partial<Record<Field, 'missing' | 'too-long'>>;

/** What the service would refuse, found before it is sent. Empty = fine. */
export function checkForm(values: FormValues): FieldErrors {
  const errors: FieldErrors = {};
  for (const field of Object.keys(FORM_LIMITS) as Field[]) {
    const text = (values[field] ?? '').trim();
    if (text.length > FORM_LIMITS[field]) errors[field] = 'too-long';
    else if (field === 'email' ? !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text) : !text && field !== 'subject') errors[field] = 'missing';
  }
  return errors;
}

/** The topmost field with a mistake, to put the cursor there. */
export function firstWrong(errors: FieldErrors): Field | null {
  return (Object.keys(FORM_LIMITS) as Field[]).find(field => errors[field]) ?? null;
}

/** The body of the request, field names as in forms-service/forms_service.py. */
export function formBody(form: 'contact' | 'quote', values: FormValues, trap: string, locale: string) {
  return { form, ...values, locale, [TRAP_FIELD]: trap };
}

export type SendResult = 'sent' | 'too-many' | 'offline' | 'failed';

export async function sendForm(form: 'contact' | 'quote', values: FormValues, trap: string, locale: string): Promise<SendResult> {
  let res: Response;
  try {
    res = await fetch(FORMS_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(formBody(form, values, trap, locale)),
    });
  } catch {
    return 'offline';
  }
  if (res.ok) return 'sent';
  return res.status === 429 ? 'too-many' : 'failed';
}

/** Shared by both forms; each text about sending is followed by our e-mail address. */
export const formText = {
  en: {
    fields: { name: 'Name', email: 'E-mail', subject: 'Subject', message: 'Message' },
    tooLong: (max: number) => `At most ${max} characters`,
    'too-many': 'Several messages have come from your network in the last hour, so this one was not taken. Please email us directly at ',
    offline: 'Our server could not be reached. Please check your internet connection and try again, or email us directly at ',
  },
  sl: {
    fields: { name: 'Ime', email: 'E-pošta', subject: 'Zadeva', message: 'Sporočilo' },
    tooLong: (max: number) => `Največ ${max} znakov`,
    'too-many': 'Iz vašega omrežja je v zadnji uri prišlo več sporočil, zato tega nismo sprejeli. Pišite nam neposredno na ',
    offline: 'Naš strežnik ni dosegljiv. Preverite internetno povezavo in poskusite znova ali nam pišite neposredno na ',
  },
  zh: {
    fields: { name: '姓名', email: '电子邮箱', subject: '主题', message: '留言' },
    tooLong: (max: number) => `最多 ${max} 个字符`,
    'too-many': '过去一小时内，来自您所在网络的提交次数较多，本次未能受理。请直接发送邮件至 ',
    offline: '无法连接到我们的服务器。请检查网络连接后重试，或直接发送邮件至 ',
  },
} as const;

/**
 * "Request a quote instead" at the checkout. What was in the cart stands in
 * the address, and the quote form begins its message with it.
 */
export function quoteHref(path: string, lines: { title: string; quantity: number }[]): string {
  return `${path}?motors=${encodeURIComponent(lines.map(l => `${l.title} × ${l.quantity}`).join(', '))}`;
}

export function motorsWanted(search: string): string {
  const motors = (new URLSearchParams(search).get('motors') ?? '').replace(/\s+/g, ' ').trim().slice(0, 500);
  return motors && `${motors}\n`;
}
