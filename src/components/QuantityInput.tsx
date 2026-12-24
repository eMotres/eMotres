'use client';

import { useState } from 'react';
import { typedQuantity } from '@/lib/cart';

/**
 * How many pieces. The field may be empty while somebody is typing in it; the
 * quantity itself never is, and comes back into the field when they leave it.
 */
export default function QuantityInput({
  id,
  value,
  max,
  onChange,
  className,
}: {
  id: string;
  value: number;
  max: number;
  onChange: (quantity: number) => void;
  className?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <input
      id={id}
      type="number"
      inputMode="numeric"
      min={1}
      max={max}
      value={draft ?? value}
      onChange={e => {
        const quantity = typedQuantity(e.target.value, max);
        setDraft(quantity === null ? e.target.value : null);
        if (quantity !== null) onChange(quantity);
      }}
      onBlur={() => setDraft(null)}
      className={className}
    />
  );
}
