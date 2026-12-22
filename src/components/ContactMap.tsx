'use client';

// The map is Google's page inside ours: showing it hands the visitor's IP
// address to Google. So it opens when somebody asks for it.

import { useState } from 'react';

const PLACE = 'Kotnikova%2034%2C%20Ljubljana%201000%2C%20Slovenia';

export default function ContactMap() {
  const [open, setOpen] = useState(false);
  if (open) {
    return (
      <iframe
        title="Map: Kotnikova 34, Ljubljana"
        src={`https://maps.google.com/maps?q=${PLACE}&t=m&z=12&output=embed&iwloc=near`}
        width="100%"
        height="450"
        style={{ border: 0 }}
        allowFullScreen
      />
    );
  }
  return (
    <div className="rounded-xl border border-border bg-surface-secondary p-6">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="min-h-11 px-5 py-2.5 rounded-xl bg-brand text-white text-sm font-semibold hover:opacity-90 transition-opacity"
      >
        Show the map
      </button>
      <p className="mt-3 text-sm text-text-secondary">
        This loads Google Maps. Google receives your IP address and may set cookies. You can also{' '}
        <a
          href={`https://www.google.com/maps/search/?api=1&query=${PLACE}`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-brand underline"
        >
          open it in Google Maps
        </a>
        .
      </p>
    </div>
  );
}
