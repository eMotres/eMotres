import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import CookieConsent from "@/components/CookieConsent";
import { SITE_URL } from "@/lib/site";

const inter = Inter({
  subsets: ["latin"],
  display: 'swap',
  variable: '--font-inter',
});

export const viewport: Viewport = {
  themeColor: '#2563eb',
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "eMotres | High-Performance Electric Motors",
    template: "%s | eMotres",
  },
  description:
    "eMotres designs and manufactures high-performance electric motors built on the patented AeroStator Core™ architecture — tangential magnet polarization and rectangular copper windings for the highest torque density on the market. For drones, UAVs, aviation and marine.",
  keywords: [
    "electric motors",
    "drone motors",
    "UAV motors",
    "aviation motors",
    "high torque density",
    "AeroStator Core",
    "tangential magnet polarization",
    "inrunner motor",
    "BLDC motor",
    "custom motor design",
  ],
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
  },
  // Search Console ownership for https://emotres.com/. Verification by Google
  // Analytics is not an option here: that script loads only after consent. Keep this tag — removing it
  // un-verifies the property.
  verification: {
    google: "KWXihWoJAhJoTlGBs23IgdtfKKiCalLeelzB4clynQ8",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/",
    title: "eMotres | High-Performance Electric Motors",
    description:
      "High-performance electric motors built on the patented AeroStator Core™ architecture — the highest torque density on the market, for drones, UAVs and aviation.",
    siteName: "eMotres",
    images: [
      {
        url: "/images/electric-motor.webp",
        width: 1200,
        height: 630,
        alt: "eMotres AeroStator Core electric motor",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "eMotres | High-Performance Electric Motors",
    description:
      "High-performance electric motors built on the patented AeroStator Core™ architecture — the highest torque density on the market.",
    images: ["/images/electric-motor.webp"],
  },
};

const organizationSchema = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "eMotres",
  legalName: "MOTRES D.O.O",
  url: SITE_URL,
  logo: `${SITE_URL}/images/electric-motor.webp`,
  email: "sales@emotres.com",
  vatID: "SI22399933",
  description:
    "eMotres designs and manufactures high-performance electric motors built on the patented AeroStator Core™ architecture for drones, UAVs, aviation and marine applications.",
  address: {
    "@type": "PostalAddress",
    streetAddress: "Kotnikova 34",
    addressLocality: "Ljubljana",
    postalCode: "1000",
    addressCountry: "SI",
  },
  sameAs: ["https://www.linkedin.com/company/motres/"],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }}
        />
        <Navbar />
        {children}
        <Footer />
        <CookieConsent />
      </body>
    </html>
  );
}
