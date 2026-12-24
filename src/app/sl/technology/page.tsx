import { languageAlternates } from '@/i18n/locales';
import Link from 'next/link';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: "AeroStator Core™ — patentirana tehnologija motorjev",
  alternates: {
    canonical: '/sl/technology/',
    languages: languageAlternates('/technology/'),
  },
  description:
    "AeroStator Core™ združuje tangencialno magnetenje, pravokotno bakreno žico, hlajenje po najkrajši poti, poenostavljeno navitje, tuljave iz enega kosa folije in keramično izolacijo v elektromotor z najvišjo gostoto navora — skupaj z zatesnitvijo IP65 in patentnim portfeljem v več jurisdikcijah.",
};

const stats = [
  { value: "1,5×", label: "Močnejše magnetno polje kot pri radialni zasnovi" },
  { value: "~75 %", label: "Faktor polnjenja z bakrom v primerjavi s 35 % pri okrogli žici" },
  { value: '15', label: "N·m/kg specifične gostote navora — potrjeno" },
  { value: 'IP65', label: "Možnost popolnoma zatesnjene izvedbe" },
];

type Tech = {
  title: string;
  tagline: string;
  img: string;
  status?: string;
  points?: { h: string; d: string }[];
  patented?: boolean;
  patent?: string;
  caption?: string;
  specs?: { k: string; v: string }[];
  why?: string;
};

const technologies: Tech[] = [
  {
    title: "Tangencialno magnetenje",
    tagline: "Koncentracija magnetnega pretoka, ki presega standardne Halbachove razporeditve — brez lepila, preprosto ponovno magnetenje.",
    img: '/images/tech-tangential.webp',
    points: [
      {
        h: "1,5× močnejše magnetno polje",
        d: "Tangencialna razporeditev magnetov koncentrira magnetni pretok učinkoviteje kot standardne radialne ali Halbachove razporeditve — več navora iz enake prostornine magnetov.",
      },
      {
        h: "Brez lepila",
        d: "Magneti so mehansko pritrjeni — brez epoksidne smole. Preprosta odstranitev za ponovno magnetenje ali zamenjavo na terenu brez posebnega orodja.",
      },
      {
        h: "Najboljše razmerje med navorom in maso",
        d: "Topologija z notranjim rotorjem in tangencialnimi magneti presega motorje z zunanjim rotorjem enakega premera in mase po specifičnem navoru (N·m/kg).",
      },
    ],
  },
  {
    title: "Pravokotna bakrena žica",
    tagline: "Faktor polnjenja utora ~75 % v primerjavi s ~35 % pri okrogli žici — manjša upornost, večja gostota toka, manj toplote.",
    img: '/images/tech-wire.webp',
    points: [
      {
        h: "Faktor polnjenja ~75 % v primerjavi s ~35 % pri okrogli žici",
        d: "Pravokotna (ploščata) žica bistveno bolje zapolni presek utora. Več bakra v utoru pomeni manjšo upornost pri enaki geometriji navitja.",
      },
      {
        h: "Manjša upornost navitja = manj toplote",
        d: "Manjša upornost neposredno zmanjša izgube I²R v bakru. Motor pri enaki izhodni moči deluje hladneje ali pa pri enaki temperaturni omejitvi zagotavlja večjo moč.",
      },
      {
        h: "Večja gostota toka",
        d: "Skozi enak presek utora lahko teče bistveno večji tok, kar omogoča večji konični navor brez povečanja velikosti ali mase motorja.",
      },
    ],
  },
  {
    title: "Visokoučinkovit hladilni sistem",
    tagline: "Izrezi v jarmu omogočajo najkrajšo možno hladilno pot od navitja do okolice — z zrakom ali tekočino.",
    img: '/images/tech-cooling.webp',
    points: [
      {
        h: "Najkrajša toplotna pot",
        d: "Izrezi v jarmu neposredno nad vsako tuljavo odpravijo debelo železno pregrado med navitjem in hladilnikom. Toplotna pot je 2–5× krajša kot pri standardnem statorju.",
      },
      {
        h: "2× večja hladilna površina",
        d: "Geometrija izrezov podvoji učinkovito stično površino med navitjem in hladilnim medijem — zrakom ali tekočino. Večja površina = hitrejši prenos toplote.",
      },
      {
        h: "Zračno ali tekočinsko hlajenje",
        d: "Enaka toplotna zasnova deluje z obema medijema — s centrifugalnim ventilatorjem za zrak ali razdelilnikom na izrezih jarma za tekočino. Prehod med možnostma ne zahteva spremembe zasnove.",
      },
    ],
  },
  {
    title: "Enoslojno navitje",
    tagline: "2× manj tuljav kot pri standardnih zasnovah — krajši čas navijanja, nižji stroški, večja zanesljivost.",
    img: '/images/tech-simplicity.webp',
    points: [
      {
        h: "2× manj tuljav kot pri standardni zasnovi",
        d: "Topologija koncentriranega navitja s polovico tuljav standardnega porazdeljenega navitja pri enakem številu utorov in polov. Krajši čas navijanja, nižji stroški dela.",
      },
      {
        h: "Preprostejša montaža",
        d: "Manj tuljav pomeni manj povezav, manj možnih mest odpovedi in preprostejši nadzor kakovosti. Vsaka tuljava je posamezno dostopna za pregled in zamenjavo.",
      },
      {
        h: "Nižji proizvodni stroški",
        d: "Manjše število tuljav zmanjša porabo materiala in čas montaže. Skupaj z visokim faktorjem polnjenja pravokotne žice to pomeni cenejše navijanje motorja in zanesljivejše obratovanje.",
      },
    ],
  },
  {
    title: "Tehnologija folijskih tuljav",
    tagline: "Tuljava iz enega kosa pločevine — brez varjenih spojev, odpravljena mesta izgub zaradi vrtinčnih tokov, povečan faktor polnjenja.",
    img: '/images/aerostator/foil-coil.jpg',
    status: "Trenutno v razvoju",
    patented: true,
    caption: "Prototipi bakrenih in aluminijastih folijskih tuljav",
    specs: [
      { k: "Izdelano iz", v: "1 ravne plošče" },
      { k: "Varjeni spoji", v: "Nič" },
      { k: "Različice izreza", v: "2 vrsti" },
      { k: "Postopek", v: "3 koraki" },
      { k: "Orodje", v: "Standardno" },
      { k: "Viri vrtinčnih tokov", v: "Odpravljeni" },
    ],
    why: "Brez zvarov je manj mest izgub zaradi vrtinčnih tokov, standardno orodje za rezanje in upogibanje pa omogoča serijsko proizvodnjo tuljave.",
  },
  {
    title: "Keramična izolacija tuljav",
    tagline: "Prenos toplote s 3 strani — ≥100× višja toplotna prevodnost kot pri polimeru. Omogoča popolnoma zatesnjeno izvedbo IP65.",
    img: '/images/aerostator/ceramic-insulation.jpg',
    patented: true,
    caption: "Keramične izolacijske ploščice Al₂O₃",
    specs: [
      { k: "Ploščice na utor", v: '3' },
      { k: "Material", v: "Al₂O₃ / AlN" },
      { k: "Debelina", v: "0,1–0,5 mm" },
      { k: "k (Al₂O₃)", v: '≥25 W/m·K' },
      { k: "k (AlN)", v: '≥140 W/m·K' },
      { k: "v primerjavi s polimerom", v: "<0,2 W/m·K" },
    ],
    why: "Tristranski stik (namesto dvostranskega) hkrati izolira in prevaja toploto, kar omogoča večjo gostoto toka pri nižji temperaturi tuljave.",
  },
];

const cooling = {
  air: [
    "Centrifugalni ventilator vleče zrak skozi izreze v jarmu",
    "Učinkovito za večino uporab v dronih in letalstvu",
    "Preprostejša vgradnja — brez cevi za tekočino ali razdelilnikov",
    "Primerno za odprte ali zatesnjene izvedbe IP65",
    "Obratovanje do temperature okolice ~60 °C",
  ],
  liquid: [
    "Razdelilnik hladilne tekočine, pritrjen neposredno na izreze v jarmu",
    "2–5× manjša toplotna upornost kot pri zračnem hlajenju",
    "Omogoča trajno obratovanje z veliko močjo",
    "Potrebno za motorje s trajno močjo nad 10 kW",
    "Združljivo s krogi voda–glikol ali oljnimi krogi",
  ],
};

const patents = {
  granted: [
    { office: 'SI', number: "SI št. 26604", desc: "Slovenija · Patent s skrajšanim trajanjem · 31. julij 2025" },
    { office: 'CN', number: "ZL 202390000194.8", desc: "Kitajska · Uporabni model · 2. maj 2025" },
    { office: 'DE', number: "DE 21 2023 000 117", desc: "Nemčija · Uporabni model · 18. oktober 2024" },
    { office: 'FR', number: "FR št. 24 07270", desc: "Francija · Certifikat o uporabnosti · 11. julij 2025" },
  ],
  international: [
    { office: 'PCT', number: 'PCT/IB2023/057129', desc: "Mednarodna prijava · 12. julij 2023" },
    { office: 'PCT', number: 'PCT/IB2025/058444', desc: "Keramična izolacija · 21. avgust 2025" },
    { office: 'PCT', number: 'PCT/IB2025/060049', desc: "Tuljava za električni stroj · 6. oktober 2025" },
    { office: 'PCT', number: 'PCT/IB2026/053894', desc: "Osnovna topologija AeroStator Core™ · 20. april 2026" },
  ],
  pending: [
    { office: 'EP', number: "EP 4287460", desc: "Evropska patentna prijava · V preizkusu" },
    { office: 'ES', number: 'ESU202490013', desc: "Španija · V preizkusu" },
    { office: 'IN', number: '202517116950', desc: "Indija · Vloženo 25. novembra 2025" },
  ],
};

export default function TechnologyPage() {
  return (
    <main className="min-h-screen bg-surface-primary">
      {/* Hero */}
      <section className="px-4 sm:px-6 lg:px-8 pt-16 pb-10">
        <div className="max-w-5xl mx-auto text-center">
          <span className="text-xs font-semibold uppercase tracking-widest text-brand bg-tint px-3 py-1 rounded-full">
            
            Tehnologija AeroStator Core™
          </span>
          <h1 className="text-4xl md:text-5xl font-extrabold text-text-primary mt-5 mb-5">
            
            Patentirana tehnologija motorjev
          </h1>
          <p className="text-xl text-text-secondary max-w-2xl mx-auto leading-relaxed">
            
            Šest patentiranih tehnologij v eni arhitekturi motorja — elektromotor z najvišjo gostoto navora na trgu, zasnovan za drone, UAV, letalstvo, električna vozila in robotiko.
          </p>
        </div>
      </section>

      {/* Stat strip */}
      <section className="border-y border-border bg-surface-secondary">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {stats.map((s) => (
              <div key={s.label} className="text-center">
                <div className="text-3xl font-extrabold text-brand mb-1">{s.value}</div>
                <div className="text-xs text-text-secondary leading-tight">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Technologies */}
      <section className="px-4 sm:px-6 lg:px-8 py-20">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-3xl font-extrabold text-text-primary mb-3">Šest tehnologij, en motor</h2>
          <p className="text-text-secondary mb-12 max-w-2xl">
            
            Vsak motor eMotres vključuje enakih šest inovacij — štiri, preverjene v proizvodnji, in dve patentirani novosti pri tuljavi — ki skupaj omogočajo gostoto navora, višjo od dosegljive z običajnimi zasnovami.
          </p>

          <div className="space-y-8">
            {technologies.map((tech, i) => (
              <div key={tech.title} className="bg-surface-secondary rounded-2xl border border-border overflow-hidden md:flex">
                {tech.patented ? (
                  <div className="md:w-2/5 relative min-h-56">
                    <img src={tech.img} alt={tech.caption ?? tech.title} className="w-full h-64 md:h-full object-cover" />
                  </div>
                ) : (
                  <div className="md:w-2/5 bg-surface-tertiary flex items-center justify-center p-8">
                    <img src={tech.img} alt={tech.title} className="max-h-56 w-full object-contain mix-blend-multiply" />
                  </div>
                )}

                <div className="md:w-3/5 p-8">
                  <div className="flex items-center gap-3 mb-2 flex-wrap">
                    <div className="flex-shrink-0 w-9 h-9 bg-brand rounded-lg flex items-center justify-center text-white font-bold">
                      {i + 1}
                    </div>
                    <h3 className="text-xl font-bold text-text-primary">{tech.title}</h3>
                    {tech.status && (
                      <span className="text-[10px] font-bold uppercase tracking-wider bg-tint text-brand px-2.5 py-1 rounded-full">
                        {tech.status}
                      </span>
                    )}
                  </div>
                  {tech.caption && (
                    <p className="text-xs text-text-secondary mb-3">
                      {tech.caption}
                      {tech.patent && (
                        <>
                          {' · '}
                          <span className="font-mono text-brand">{tech.patent}</span>
                        </>
                      )}
                    </p>
                  )}
                  <p className="text-sm text-brand font-medium mb-5">{tech.tagline}</p>

                  {tech.points && (
                    <div className="space-y-4">
                      {tech.points.map((p) => (
                        <div key={p.h}>
                          <div className="text-sm font-semibold text-text-primary">{p.h}</div>
                          <div className="text-sm text-text-secondary leading-relaxed">{p.d}</div>
                        </div>
                      ))}
                    </div>
                  )}

                  {tech.specs && (
                    <>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-5">
                        {tech.specs.map((s) => (
                          <div key={s.k} className="bg-surface-primary rounded-lg border border-border px-3 py-2">
                            <div className="text-xs text-text-secondary">{s.k}</div>
                            <div className="text-sm font-bold text-text-primary">{s.v}</div>
                          </div>
                        ))}
                      </div>
                      <p className="text-sm text-text-secondary leading-relaxed">
                        <span className="font-semibold text-text-primary">Zakaj je to pomembno: </span>
                        {tech.why}
                      </p>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* IP65 — air vs liquid */}
      <section className="bg-surface-secondary border-y border-border px-4 sm:px-6 lg:px-8 py-20">
        <div className="max-w-5xl mx-auto">
          <span className="text-xs font-semibold uppercase tracking-widest text-brand">Zatesnitev IP65</span>
          <h2 className="text-3xl font-extrabold text-text-primary mt-3 mb-3">Ena arhitektura, dve možnosti hlajenja</h2>
          <p className="text-text-secondary mb-10 max-w-2xl">
            
            Isti zatesnjeni stator deluje z zračnim ali tekočinskim hlajenjem brez spremembe zasnove — izberite medij, ki ustreza obratovalnemu ciklu.
          </p>

          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-surface-primary rounded-2xl border border-border p-7">
              <h3 className="text-lg font-bold text-text-primary mb-4">💨 Zračno hlajenje</h3>
              <ul className="space-y-3">
                {cooling.air.map((c) => (
                  <li key={c} className="flex items-start gap-2 text-sm text-text-secondary">
                    <span className="text-brand font-bold mt-0.5">✓</span>
                    {c}
                  </li>
                ))}
              </ul>
            </div>
            <div className="bg-surface-primary rounded-2xl border border-border p-7">
              <h3 className="text-lg font-bold text-text-primary mb-4">💧 Tekočinsko hlajenje</h3>
              <ul className="space-y-3">
                {cooling.liquid.map((c) => (
                  <li key={c} className="flex items-start gap-2 text-sm text-text-secondary">
                    <span className="text-brand font-bold mt-0.5">✓</span>
                    {c}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <p className="text-sm text-text-secondary mt-6 max-w-3xl">
            <span className="font-semibold text-text-primary">IP65:</span>  popolna zaščita pred vdorom prahu in nizkotlačnimi vodnimi curki iz vseh smeri — na voljo kot tovarniška možnost pri vseh motorjih CIANO.
          </p>
        </div>
      </section>

      {/* Model naming */}
      <section className="bg-surface-secondary border-y border-border px-4 sm:px-6 lg:px-8 py-16">
        <div className="max-w-5xl mx-auto">
          <span className="text-xs font-semibold uppercase tracking-widest text-brand">Poimenovanje</span>
          <h2 className="text-3xl font-extrabold text-text-primary mt-3 mb-2">Oznake modelov</h2>
          <p className="text-text-secondary mb-6">Oznako vsakega modela eMotres beremo od leve proti desni: po ena črka za vsako lastnost iz tabele (npr. CIANO), dodatne črke, število polov, nato premer statorja_dolžina statorja.</p>
          <div className="overflow-x-auto rounded-xl border border-border bg-surface-primary">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="bg-surface-tertiary text-text-primary">
                  <th className="px-4 py-2 font-semibold">Črka</th>
                  <th className="px-4 py-2 font-semibold">Pomen</th>
                </tr>
              </thead>
              <tbody>
                  <tr className="border-t border-border">
                    <td className="px-4 py-2 font-mono font-semibold text-text-primary whitespace-nowrap">C / D</td>
                    <td className="px-4 py-2 text-text-secondary">Koncentrirano navitje / porazdeljeno navitje</td>
                  </tr>
                  <tr className="border-t border-border">
                    <td className="px-4 py-2 font-mono font-semibold text-text-primary whitespace-nowrap">I / O</td>
                    <td className="px-4 py-2 text-text-secondary">Notranji rotor / zunanji rotor</td>
                  </tr>
                  <tr className="border-t border-border">
                    <td className="px-4 py-2 font-mono font-semibold text-text-primary whitespace-nowrap">A / L / O</td>
                    <td className="px-4 py-2 text-text-secondary">Zračno hlajenje / tekočinsko hlajenje / oljno hlajenje</td>
                  </tr>
                  <tr className="border-t border-border">
                    <td className="px-4 py-2 font-mono font-semibold text-text-primary whitespace-nowrap">N / G / C</td>
                    <td className="px-4 py-2 text-text-secondary">Neorientirana elektropločevina / orientirana elektropločevina / zlitina FeCo</td>
                  </tr>
                  <tr className="border-t border-border">
                    <td className="px-4 py-2 font-mono font-semibold text-text-primary whitespace-nowrap">O / C</td>
                    <td className="px-4 py-2 text-text-secondary">Odprta izvedba / zaprta izvedba, IP65</td>
                  </tr>
                  <tr className="border-t border-border">
                    <td className="px-4 py-2 font-mono font-semibold text-text-primary whitespace-nowrap">D · F · A (neobvezno)</td>
                    <td className="px-4 py-2 text-text-secondary">Dvojno navitje · Feritni magneti · Aluminijaste tuljave</td>
                  </tr>
                  <tr className="border-t border-border">
                    <td className="px-4 py-2 font-mono font-semibold text-text-primary whitespace-nowrap">Število</td>
                    <td className="px-4 py-2 text-text-secondary">Število polov</td>
                  </tr>
                  <tr className="border-t border-border">
                    <td className="px-4 py-2 font-mono font-semibold text-text-primary whitespace-nowrap">Premer_dolžina</td>
                    <td className="px-4 py-2 text-text-secondary">Premer in dolžina statorja, mm</td>
                  </tr>
              </tbody>
            </table>
          </div>
          <p className="text-sm text-text-secondary mt-4">
            <span className="font-semibold text-text-primary">Primer:</span>  CIANO42 150_30 = koncentrirano navitje, notranji rotor, zračno hlajenje, neorientirana elektropločevina, odprta izvedba, 42 polov, stator Ø150 × 30 mm.
          </p>
        </div>
      </section>

      {/* Patent portfolio */}
      <section className="px-4 sm:px-6 lg:px-8 py-20">
        <div className="max-w-5xl mx-auto">
          <span className="text-xs font-semibold uppercase tracking-widest text-brand">Intelektualna lastnina</span>
          <h2 className="text-3xl font-extrabold text-text-primary mt-3 mb-2">Patentni portfelj</h2>
          <p className="text-text-secondary mb-10">
            {patents.granted.length}  podeljenih / registriranih · {patents.international.length}  mednarodnih prijav (PCT) ·{' '}
            {patents.pending.length}  nacionalnih / regionalnih prijav v postopku · EPO je potrdil inventivno raven.
          </p>

          <div className="grid md:grid-cols-2 gap-8">
            <div>
              <h3 className="text-sm font-semibold uppercase tracking-wider text-text-secondary mb-4">
                
                ✓ Podeljeno / registrirano
              </h3>
              <div className="space-y-3">
                {patents.granted.map((p) => (
                  <div key={p.number} className="flex items-start gap-3 bg-surface-secondary rounded-xl border border-border px-4 py-3">
                    <span className="flex-shrink-0 text-[11px] font-bold text-brand bg-tint rounded-md px-2 py-1 w-12 text-center">
                      {p.office}
                    </span>
                    <div>
                      <div className="text-sm font-semibold text-text-primary font-mono">{p.number}</div>
                      <div className="text-xs text-text-secondary">{p.desc}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold uppercase tracking-wider text-text-secondary mb-4">
                
                ⏳ V postopku / v preizkusu
              </h3>
              <div className="space-y-3">
                {patents.pending.map((p) => (
                  <div key={p.number} className="flex items-start gap-3 bg-surface-secondary rounded-xl border border-border px-4 py-3">
                    <span className="flex-shrink-0 text-[11px] font-bold text-text-secondary bg-surface-tertiary rounded-md px-2 py-1 w-12 text-center">
                      {p.office}
                    </span>
                    <div>
                      <div className="text-sm font-semibold text-text-primary font-mono">{p.number}</div>
                      <div className="text-xs text-text-secondary">{p.desc}</div>
                    </div>
                  </div>
                ))}
              </div>

              <h3 className="text-sm font-semibold uppercase tracking-wider text-text-secondary mt-8 mb-4">
                
                🌐 Mednarodne prijave (PCT)
              </h3>
              <div className="space-y-3">
                {patents.international.map((p) => (
                  <div key={p.number} className="flex items-start gap-3 bg-surface-secondary rounded-xl border border-border px-4 py-3">
                    <span className="flex-shrink-0 text-[11px] font-bold text-text-secondary bg-surface-tertiary rounded-md px-2 py-1 w-12 text-center">
                      {p.office}
                    </span>
                    <div>
                      <div className="text-sm font-semibold text-text-primary font-mono">{p.number}</div>
                      <div className="text-xs text-text-secondary">{p.desc}</div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-6 bg-brand/10 border border-brand/20 rounded-xl p-5">
                <div className="text-sm font-bold text-text-primary mb-1">🏆 EPO je potrdil inventivno raven</div>
                <p className="text-sm text-text-secondary leading-relaxed">
                  
                  Evropski patentni urad je neodvisno potrdil novost in inventivno raven topologije AeroStator Core™.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-surface-secondary border-t border-border px-4 sm:px-6 lg:px-8 py-16">
        <div className="max-w-5xl mx-auto text-center">
          <h2 className="text-2xl font-bold text-text-primary mb-5">Oglejte si tehnologijo v praksi</h2>
          <div className="flex flex-wrap justify-center gap-4">
            <Link href="/sl/shop" className="bg-brand text-white font-bold py-3 px-8 rounded-xl hover:bg-brand-dark transition-colors">
              
              Oglejte si vse motorje
            </Link>
            <Link
              href="/sl/radial-go-and-axial-motors-technology"
              className="bg-surface-primary text-text-primary font-bold py-3 px-8 rounded-xl hover:bg-surface-tertiary transition-colors border border-border"
            >
              
              Radialni motorji GO v primerjavi z aksialnimi →
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
