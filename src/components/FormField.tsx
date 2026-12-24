'use client';

import type { Locale } from '@/i18n/locales';
import { FORM_LIMITS, formText, type Field, type FieldErrors } from '@/lib/forms';

// What the browser may fill in by itself.
const AUTOFILL = { name: 'name', email: 'email', subject: 'off', message: 'off' } as const;

/**
 * One field of the contact and quote forms.
 *
 * On screen the placeholder says what goes in. It is gone with the first
 * letter, and is no name for a screen reader, so the field also has a real one,
 * and a mistake is tied to the field it belongs to.
 */
export default function FormField({
  field,
  value,
  onChange,
  placeholder,
  errors,
  missing,
  rows,
  className = '',
  locale,
}: {
  field: Field;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  errors: FieldErrors;
  /** What to say when it is empty or cannot be right. */
  missing?: string;
  /** Given: a text area of that height. */
  rows?: number;
  className?: string;
  locale: Locale;
}) {
  const t = formText[locale];
  const error = errors[field];
  const errorId = `${field}-error`;
  const shared = {
    name: field,
    value,
    placeholder,
    autoComplete: AUTOFILL[field],
    onChange: (e: { target: { value: string } }) => onChange(e.target.value),
    'aria-label': t.fields[field],
    'aria-required': field !== 'subject',
    'aria-invalid': error !== undefined,
    'aria-describedby': error ? errorId : undefined,
    className,
  };
  return (
    <div>
      {rows ? (
        <textarea {...shared} rows={rows} />
      ) : (
        <input {...shared} type={field === 'email' ? 'email' : 'text'} />
      )}
      {error && (
        <p id={errorId} className="mt-1 text-sm text-red-700 dark:text-red-400">
          {error === 'too-long' ? t.tooLong(FORM_LIMITS[field]) : missing}
        </p>
      )}
    </div>
  );
}
