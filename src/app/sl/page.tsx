import { languageAlternates } from '@/i18n/locales';
import QuoteForm from "@/components/QuoteForm";
import Link from "next/link";
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: "Visokozmogljivi elektromotorji za drone in letalstvo",
  description: "Motorji eMotres CIANO — patentirana tehnologija AeroStator Core. Najvišja gostota navora na trgu. Zatesnitev IP65, navitja iz pravokotne bakrene žice, topološko optimiziran statorski jarem. Zasnovani za drone, UAV, letalstvo in robotiko.",
  alternates: { canonical: '/sl/', languages: languageAlternates('/') },
  openGraph: {
    type: 'website',
    siteName: "eMotres",
    locale: 'sl_SI',
    title: "Visokozmogljivi elektromotorji za drone in letalstvo | eMotres",
    description: "Motorji eMotres CIANO — patentirana tehnologija AeroStator Core™. Najvišja gostota navora na trgu, zasnovana za drone, UAV in letalstvo.",
    url: '/sl/',
    images: [{ url: '/images/electric-motor.webp', width: 800, height: 719, alt: "Elektromotor eMotres AeroStator Core" }],
  },
};

const stats: { value: string; label: string; sub: string }[] = [
  {
    value: "1,5×",
    label: "Močnejše magnetno polje v primerjavi z radialno zasnovo",
    sub: "Več navora z enakimi magneti",
  },
  {
    value: "~75 %",
    label: "Faktor polnjenja z bakrom v primerjavi s 35 % pri okrogli žici",
    sub: "Manjša upornost — manj toplote, več trajne moči",
  },
  {
    value: '15',
    label: "N·m/kg specifičnega navora — potrjeno s prototipom",
    sub: "Lažji pogon pri enakem potisku",
  },
  {
    value: 'IP65',
    label: "Možnost popolnoma zatesnjene izvedbe",
    sub: "Zaščita pred prahom in vodo na zahtevo",
  },
];

const technologies = [
  {
    label: "Zračno in tekočinsko hlajenje, najboljše v razredu",
    desc: "Izrezi neposredno nad vsako tuljavo hladilnemu zraku ali tekočini omogočajo najkrajšo možno toplotno pot od navitja do hladilnika — brez debelega jarma vmes. Površina je 2× večja kot pri standardnem statorju.",
    img: '/images/tech-cooling.webp',
  },
  {
    label: "Tangencialno magnetenje",
    desc: "Koncentracija magnetnega pretoka, ki presega standardne Halbachove razporeditve — brez lepila, preprosto ponovno magnetenje.",
    img: '/images/tech-tangential.webp',
  },
  {
    label: "Pravokotna bakrena žica",
    desc: "Faktor polnjenja ~75 %. Manjša upornost, večja gostota toka, manj toplote.",
    img: '/images/tech-wire.webp',
  },
  {
    label: "Enoslojno navitje",
    desc: "2× manj tuljav kot pri standardnih zasnovah — krajši čas navijanja, nižji proizvodni stroški, večja zanesljivost.",
    img: '/images/tech-simplicity.webp',
  },
];


const cianoMotors: {
  slug: string;
  name: string;
  tagline: string;
  power: string;
  torque: string;
  weight: string;
  voltage: string;
  protection: string;
  price: string;
  imageUrl: string;
  priceTag?: string;
  highlight?: string;
  // The 40_12's figures come off the dynamometer and are electrical input
  // power; the 40_20's are shaft power from simulation. Same table, different
  // quantity — so the card that needs a different label says so.
  powerLabel?: string;
}[] = [
  {
    slug: 'ciano-40-12',
    name: 'CIANO14 40_12',
    tagline: "Kompaktna natančnost",
    power: "1.038 W",
    powerLabel: "Vhodna moč, trajna",
    torque: "0,56 / 0,70 Nm",
    weight: "0,125 kg",
    voltage: '15–25 V',
    protection: "Odprta izvedba",
    price: "100 €",
    priceTag: "vzorec",
    highlight: "≈3× trajna moč motorja razreda 3115",
    imageUrl: '/ciano14-40-12-v2.webp',
  },
  {
    slug: 'ciano-40-20',
    name: 'CIANO14 40_20',
    tagline: "Kompakten, z dolgim paketom pločevine",
    power: "1.344 W",
    powerLabel: "Vhodna moč, trajna",
    torque: "0,87 / 1,09 Nm",
    weight: "0,18 kg",
    voltage: '36–50 V',
    protection: "Odprta izvedba",
    price: "150 €",
    priceTag: "vzorec",
    highlight: "88,3 % izkoristek sistema (motor + krmilnik) pri trajni delovni točki",
    imageUrl: '/ciano14-40-20.webp',
  },
  {
    slug: 'ciano-150-30',
    name: 'CIANO42 150_30',
    tagline: "Letalski pogon srednjega razreda",
    power: "8.104 / 14.405 W",
    torque: "29 / 43,4 Nm",
    weight: "3 kg",
    voltage: '47–76 V',
    protection: "Odprta izvedba",
    price: "1.000 €",
    imageUrl: '/ciano28-150-30.webp',
  },
];

export default function Home() {
  return (
    <main className="flex flex-col min-h-screen bg-surface-primary text-text-primary">

      {/* ─── HERO ─── */}
      <section className="relative bg-surface-primary pt-16 pb-0 px-4 sm:px-6 lg:px-8">
        {/* subtle background grid */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage:
              'linear-gradient(var(--color-text-primary) 1px, transparent 1px), linear-gradient(90deg, var(--color-text-primary) 1px, transparent 1px)',
            backgroundSize: "48px 48px",
          }}
        />

        <div className="relative max-w-6xl mx-auto">
          {/* Top text block */}
          <div className="text-center pt-10 pb-6">
            <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-brand mb-8">
              <span className="w-6 h-px bg-brand inline-block" />
              
              Patentirana tehnologija motorjev eMotres
              <span className="w-6 h-px bg-brand inline-block" />
            </span>

            {/* Hero image — between label and heading */}
            <div className="flex justify-center mb-8">
              <img
                src="/aerostator-core.webp"
                width={920} height={829}
                alt="AeroStator Core — patentirani stator motorja eMotres"
                className="w-full max-w-xl object-contain select-none drop-shadow-xl"
              />
            </div>

            <h1 className="text-5xl sm:text-6xl md:text-7xl font-extrabold tracking-tight text-text-primary leading-tight mb-4">
              
              AeroStator
              <br />
              <span className="text-brand">Core</span>
            </h1>

            <p className="text-lg text-text-secondary max-w-2xl mx-auto leading-relaxed mb-6">
              
              Šest patentiranih tehnologij v eni arhitekturi motorja — statorska platforma v vsakem motorju{' '}
              <span className="font-semibold text-text-primary">eMotres</span>  . Elektromotor z najvišjo gostoto navora na trgu, zasnovan za drone, UAV, letalstvo in robotiko.
            </p>

            <div className="flex justify-center mb-8">
              <div className="inline-flex items-start gap-2.5 bg-tint border border-tint-border rounded-xl px-4 py-2.5 max-w-xl text-left">
                <svg className="w-5 h-5 text-brand shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M13 2L3 14h7l-1 8 10-12h-7l1-8z" />
                </svg>
                <p className="text-sm sm:text-base font-bold text-text-primary leading-snug">
                  
                  CIANO14: <span className="text-brand">8,1 kW/kg</span>  trajne moči na gredi (1.014 W za 30 min, neodvisni preskus) — približno <span className="text-brand">3× trajna moč</span>  standardnega motorja razreda 3115 (npr. T-Motor V3115 ali Hobbywing).
                </p>
              </div>
            </div>

            <div className="flex flex-wrap justify-center gap-4 mb-6">
              <Link
                href="/sl/shop"
                className="bg-brand text-white font-bold py-3.5 px-8 rounded-xl hover:bg-brand-dark transition-colors text-sm"
              >
                
                Oglejte si vse motorje
              </Link>
              <Link
                href="/sl/technology"
                className="bg-surface-secondary text-text-primary font-semibold py-3.5 px-8 rounded-xl hover:bg-surface-tertiary transition-colors border border-border text-sm"
              >
                
                Kako deluje →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ─── STATS STRIP ─── */}
      <section className="border-y border-border bg-surface-secondary">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {stats.map(s => (
              <div key={s.label} className="text-center">
                <div className="text-3xl font-extrabold text-brand mb-1">{s.value}</div>
                <div className="text-xs text-text-secondary leading-tight">{s.label}</div>
                <div className="text-xs font-semibold text-text-primary leading-tight mt-1.5">{s.sub}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── MOTOR LINEUP ─── */}
      <section className="py-24 px-4 sm:px-6 lg:px-8" style={{ position: 'relative', zIndex: 0 }}>
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-14">

            <h2 className="text-4xl font-extrabold text-text-primary mt-3">
              
              Zasnovano na platformi AeroStator Core
            </h2>
            <p className="text-text-secondary mt-3 max-w-xl mx-auto">
              
              Vsak motor eMotres vključuje vse štiri tehnologije AeroStator Core — hlajenje, najboljše v razredu, tangencialno magnetenje, navitja iz pravokotne bakrene žice in poenostavljeno proizvodnjo.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {cianoMotors.map(motor => (
              <div
                key={motor.slug}
                className="group relative bg-surface-secondary rounded-2xl border border-border hover:border-brand/40 hover:shadow-lg transition-all duration-200 overflow-hidden"
              >
                {/* Invisible overlay link covering the whole card */}
                {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
                <a
                  href={`/sl/shop/${motor.slug}/`}
                  className="absolute inset-0 z-10"
                  aria-label={`Oglejte si specifikacije motorja ${motor.name}`}
                />

                {/* Image area */}
                <div className="bg-surface-tertiary flex items-center justify-center p-8 h-56 overflow-hidden rounded-t-2xl">
                  <img
                    src={motor.imageUrl}
                    alt={motor.name}
                    draggable="false"
                    className="max-h-full max-w-full object-contain transition-opacity duration-300 group-hover:opacity-80 pointer-events-none select-none mix-blend-multiply"
                  />
                </div>

                {/* Content */}
                <div className="p-6">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <span className="text-xs font-semibold text-brand uppercase tracking-wider">{motor.tagline}</span>
                      <h3 className="text-xl font-bold text-text-primary mt-0.5">{motor.name}</h3>
                    </div>
                    <span className="text-xs font-semibold bg-surface-primary border border-border text-text-secondary px-2 py-1 rounded-md">
                      {motor.protection}
                    </span>
                  </div>

                  {/* Specs grid */}
                  <div className="grid grid-cols-2 gap-3 mt-4">
                    {[
                      { k: motor.powerLabel ?? 'Vhodna moč (trajna / konična)', v: motor.power },
                      { k: "Navor (trajni / konični)", v: motor.torque },
                      { k: "Masa", v: motor.weight },
                      { k: "Napetost", v: motor.voltage },
                    ].map(spec => (
                      <div key={spec.k} className="bg-surface-primary rounded-lg px-3 py-2 border border-border">
                        <div className="text-xs text-text-secondary">{spec.k}</div>
                        <div className="text-sm font-bold text-text-primary">{spec.v}</div>
                      </div>
                    ))}
                  </div>

                  {motor.highlight && (
                    <div className="mt-4 flex items-center gap-2 text-xs font-semibold text-brand bg-tint border border-blue-100 dark:border-tint-border rounded-lg px-3 py-2">
                      <svg className="w-4 h-4 shrink-0" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M13 2L3 14h7l-1 8 10-12h-7l1-8z" />
                      </svg>
                      {motor.highlight}
                    </div>
                  )}

                  <div className="mt-5 flex items-center justify-between">
                    <span className="flex items-baseline gap-2">
                      <span className="text-lg font-extrabold text-text-primary">{motor.price}</span>
                      {motor.priceTag && (
                        <span className="text-[10px] font-semibold uppercase tracking-wide text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                          {motor.priceTag}
                        </span>
                      )}
                    </span>
                    <div className="flex items-center gap-1 text-sm font-semibold text-brand group-hover:gap-2 transition-all">
                      
                      Oglejte si specifikacije
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                      </svg>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8 text-center">
            <Link href="/sl/shop" className="text-sm font-semibold text-text-secondary hover:text-brand transition-colors">
              
              Oglejte si celotno ponudbo motorjev →
            </Link>
          </div>
        </div>
      </section>

      {/* ─── TECHNOLOGY BREAKDOWN ─── */}
      <section className="bg-surface-secondary border-y border-border py-24 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto">
          <div className="md:flex md:items-start md:gap-16">
            <div className="md:w-2/5 mb-12 md:mb-0 md:sticky md:top-24">
              <span className="text-xs font-semibold uppercase tracking-widest text-brand">Kaj je v notranjosti</span>
              <h2 className="text-3xl font-extrabold text-text-primary mt-3 mb-4">
                
                Šest tehnologij.<br />En stator.
              </h2>
              <p className="text-text-secondary leading-relaxed mb-6">
                
                Vsak motor eMotres združuje šest patentiranih inovacij — štiri spodaj navedene in dve patentirani novosti pri tuljavi — ki skupaj omogočajo gostoto navora, višjo od dosegljive z običajnimi zasnovami.
              </p>
              <Link
                href="/sl/technology"
                className="inline-flex items-center gap-2 text-sm font-semibold text-brand hover:gap-3 transition-all"
              >
                
                Celoten pregled tehnologije
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                </svg>
              </Link>
            </div>

            <div className="md:w-3/5 space-y-4">
              {technologies.map((tech, i) => (
                <div key={tech.label} className="bg-surface-primary rounded-xl border border-border p-5 flex flex-col sm:flex-row gap-4 sm:items-center">
                  <div className="flex-shrink-0 w-full sm:w-40 h-40 sm:h-32 bg-tint rounded-xl flex items-center justify-center overflow-hidden">
                    <img
                      src={tech.img}
                      alt={tech.label}
                      className="max-w-full max-h-full object-contain p-2 mix-blend-multiply"
                    />
                  </div>
                  <div>
                    <div className="font-semibold text-text-primary mb-1">{tech.label}</div>
                    <div className="text-sm text-text-secondary leading-relaxed">{tech.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ─── APPLICATIONS STRIP ─── */}
      <section className="py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto text-center">
          <span className="text-xs font-semibold uppercase tracking-widest text-brand">Področja uporabe</span>
          <h2 className="text-3xl font-extrabold text-text-primary mt-3 mb-10">
            
            Zasnovano za zahtevna okolja
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-6">
            {[
              {
                title: "UAV in droni",
                desc: "Od kompaktnih tekmovalnih UAV do večrotorskih platform za velike tovore — motorji CIANO zagotavljajo odločilno gostoto navora.",
                img: '/images/app-drone.jpg',
              },
              {
                title: "Lahko letalstvo",
                desc: "Zanesljivi, zatesnjeni in z visokim izkoristkom — primerni za certificirana lahka električna letala in hibridne pogone.",
                img: '/images/app-aviation.jpg',
              },
              {
                title: "Robotika",
                desc: "Visoka gostota navora in kompaktna geometrija sta razloga, da so motorji CIANO idealni za robotske sklepe in aktuatorje, ki zahtevajo vrhunsko zmogljivost.",
                img: '/images/app-robotics.jpg',
              },
              {
                title: "Plovila",
                desc: "Zatesnjeno ohišje IP65 in korozijsko odporna zasnova pripravita motorje CIANO na najzahtevnejše razmere na morju.",
                img: '/images/app-marine.jpg',
              },
            ].map(app => (
              <div key={app.title} className="bg-surface-secondary rounded-2xl border border-border overflow-hidden text-left group hover:shadow-lg transition-shadow">
                <div className="relative h-44 overflow-hidden">
                  <img
                    src={app.img}
                    alt={app.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
                </div>
                <div className="p-5">
                  <h3 className="font-bold text-text-primary mb-2">{app.title}</h3>
                  <p className="text-sm text-text-secondary leading-relaxed">{app.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── QUOTE FORM ─── */}
      <section id="get-quote" className="bg-surface-secondary border-t border-border py-24 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto">
          <div className="grid md:grid-cols-2 gap-12 items-start">
            <div>
              <span className="text-xs font-semibold uppercase tracking-widest text-brand">Naročilo po meri</span>
              <h2 className="text-3xl font-extrabold text-text-primary mt-3 mb-4">
                
                Potrebujete motor po meri?
              </h2>
              <p className="text-text-secondary leading-relaxed mb-6">
                
                Naši inženirji lahko motor zasnujejo po vaših natančnih specifikacijah. Izpolnite obrazec in v 2 delovnih dneh bomo izračunali okvirne stroške.
              </p>
              <ul className="space-y-3">
                {[
                  "Premer, dolžina in napetostno območje po meri",
                  "Zatesnitev IP67 / IP68 na zahtevo",
                  "Ciljne vrednosti KV, navora in RPM po meri",
                  "Možnost serijske proizvodnje",
                ].map(item => (
                  <li key={item} className="flex items-start gap-2 text-sm text-text-secondary">
                    <span className="text-brand font-bold mt-0.5">✓</span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-surface-primary rounded-2xl border border-border p-8">
              <QuoteForm locale="sl" />
            </div>
          </div>
        </div>
      </section>    </main>
  );
}
