import type { Metadata } from 'next';
import SlLang from './SlLang';
export const metadata: Metadata = {
  title: { default: 'eMotres | Visokozmogljivi elektromotorji', template: '%s | eMotres' },
  description: 'eMotres razvija in izdeluje visokozmogljive elektromotorje na osnovi patentirane arhitekture AeroStator Core™ — tangencialno magnetenje in navitja iz pravokotne bakrene žice za najvišjo gostoto navora na trgu. Za drone, UAV, letalstvo in plovila.',
  keywords: ['elektromotorji', 'motorji za drone', 'motorji za UAV', 'letalski motorji', 'visoka gostota navora', 'AeroStator Core', 'tangencialno magnetenje', 'motor z notranjim rotorjem', 'motor BLDC', 'zasnova motorjev po meri'],
  openGraph: {
    type: 'website',
    locale: 'sl_SI',
    siteName: 'eMotres',
    images: [{ url: '/images/electric-motor.webp', width: 800, height: 719, alt: 'Elektromotor eMotres AeroStator Core' }],
  },
};
export default function SlLayout({ children }: { children: React.ReactNode }) { return <><SlLang />{children}</>; }
