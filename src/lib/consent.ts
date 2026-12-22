// What the visitor agreed to, and nothing else.
//
// No Google script is requested before there is a "yes" here: not in a
// cookieless mode either. The choice is kept in the browser for a year, then
// asked again.

'use client';

import { useSyncExternalStore } from 'react';

const KEY = 'emotres.consent.v1';
const EVENT = 'emotres:consent';
const OPEN_EVENT = 'emotres:consent-open';
const MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000;

export interface Consent {
  analytics: boolean; // Google Analytics
  ads: boolean; // Google Ads conversion measurement
}

// Set only when the browser would not store the choice. It then decides for
// this page, so that an older "yes" still in storage cannot outlive a "no".
let unsaved: string | null = null;

function readRaw(): string | null {
  if (unsaved !== null) return unsaved;
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function parseConsent(raw: string | null, now: number): Consent | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as { analytics?: unknown; ads?: unknown; at?: unknown };
    if (typeof data?.at !== 'number' || !Number.isFinite(data.at) || data.at > now || now - data.at > MAX_AGE_MS) return null;
    return { analytics: data.analytics === true, ads: data.ads === true };
  } catch {
    return null;
  }
}

/** null = not asked yet, or asked too long ago. */
export function readConsent(): Consent | null {
  if (typeof window === 'undefined') return null;
  return parseConsent(readRaw(), Date.now());
}

export function saveConsent(choice: Consent): void {
  const value = JSON.stringify({ analytics: choice.analytics, ads: choice.ads, at: Date.now() });
  unsaved = null;
  try {
    window.localStorage.setItem(KEY, value);
    if (window.localStorage.getItem(KEY) !== value) unsaved = value;
  } catch {
    unsaved = value;
  }
  if (unsaved !== null) {
    try {
      window.localStorage.removeItem(KEY); // the next page asks again
    } catch {
      // storage is closed altogether; nothing older can be read from it either
    }
  }
  window.dispatchEvent(new Event(EVENT));
}

export function openConsentSettings(): void {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

export function onConsentOpen(listener: () => void): () => void {
  window.addEventListener(OPEN_EVENT, listener);
  return () => window.removeEventListener(OPEN_EVENT, listener);
}

function subscribe(listener: () => void): () => void {
  window.addEventListener(EVENT, listener);
  window.addEventListener('storage', listener); // changed in another tab
  return () => {
    window.removeEventListener(EVENT, listener);
    window.removeEventListener('storage', listener);
  };
}

// Compared by value, so it has to be a string and not a new object each time.
function snapshot(): string {
  const c = readConsent();
  return c ? `${c.analytics ? 'A' : ''}${c.ads ? 'D' : ''}|` : 'unset';
}

/** undefined while the page is still server HTML, null when nobody has chosen. */
export function useConsent(): Consent | null | undefined {
  const s = useSyncExternalStore(subscribe, snapshot, () => 'server');
  if (s === 'server') return undefined;
  if (s === 'unset') return null;
  return { analytics: s.includes('A'), ads: s.includes('D') };
}
