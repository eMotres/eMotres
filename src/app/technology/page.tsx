import { languageAlternates } from '@/i18n/locales';
import Link from 'next/link';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'AeroStator Core™ — Patented Motor Technology',
  alternates: {
    canonical: '/technology/',
    languages: languageAlternates('/technology/'),
  },
  description:
    'AeroStator Core™ combines tangential magnet polarization, rectangular copper wire, shortest-path cooling, a simplified winding, single-piece foil coils and ceramic insulation into the highest torque-density electric motor available — plus IP65 sealing and a multi-jurisdiction patent portfolio.',
};

const stats = [
  { value: '1.5×', label: 'Higher magnetic field vs radial' },
  { value: '~75%', label: 'Copper fill factor vs 35% round wire' },
  { value: '15', label: 'N·m/kg specific torque density — proven' },
  { value: 'IP65', label: 'Optional fully-sealed construction' },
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
    title: 'Tangential Magnet Polarization',
    tagline: 'Flux concentration beyond standard Halbach arrays — no adhesive, easy re-magnetization.',
    img: '/images/tech-tangential.webp',
    points: [
      {
        h: '1.5× higher magnetic field',
        d: 'The tangential magnet arrangement concentrates flux more effectively than standard radial or Halbach arrays — more torque from the same magnet volume.',
      },
      {
        h: 'No adhesive required',
        d: 'Magnets are mechanically constrained — no epoxy. Easy removal for re-magnetization or field replacement without specialist tooling.',
      },
      {
        h: 'Best torque-to-weight ratio',
        d: 'Inrunner topology with tangential magnets outperforms outrunner motors of equivalent diameter and mass in specific torque (N·m/kg).',
      },
    ],
  },
  {
    title: 'Rectangular Copper Wire',
    tagline: '~75% slot fill factor vs ~35% for round wire — lower resistance, higher current density, less heat.',
    img: '/images/tech-wire.webp',
    points: [
      {
        h: '~75% fill factor vs ~35% round wire',
        d: 'Rectangular (flat) wire fills the slot cross-section far more efficiently. More copper per slot means less resistance for the same winding geometry.',
      },
      {
        h: 'Lower winding resistance = less heat',
        d: 'Lower resistance directly reduces I²R copper losses. The motor runs cooler at the same output, or makes more power at the same temperature limit.',
      },
      {
        h: 'Higher current density',
        d: 'The same slot area carries significantly more current, enabling higher peak torque without increasing motor size or weight.',
      },
    ],
  },
  {
    title: 'High-Efficiency Cooling System',
    tagline: 'Yoke cutouts give cooling the shortest possible path from winding to ambient — air or liquid.',
    img: '/images/tech-cooling.webp',
    points: [
      {
        h: 'Shortest thermal path',
        d: 'Cutouts in the yoke directly above each coil eliminate the thick iron barrier between winding and cooler. Heat path is 2–5× shorter than a standard stator.',
      },
      {
        h: '2× larger cooling surface',
        d: 'The cutout geometry doubles the effective contact area between the winding and the cooling medium — air or liquid. More surface = faster heat transfer.',
      },
      {
        h: 'Air or liquid cooling',
        d: 'The same thermal architecture works with both media — centrifugal fan for air, manifold on the yoke cutouts for liquid. No redesign between options.',
      },
    ],
  },
  {
    title: 'Single Layer Winding',
    tagline: '2× fewer coils than standard designs — less winding time, lower cost, higher reliability.',
    img: '/images/tech-simplicity.webp',
    points: [
      {
        h: '2× fewer coils than standard',
        d: 'A concentrated winding topology with half the coil count of a standard distributed winding for the same slot/pole configuration. Less winding time, lower labour cost.',
      },
      {
        h: 'Simpler assembly',
        d: 'Fewer coils means fewer connections, fewer failure points and simpler quality control. Each coil is individually accessible for inspection and replacement.',
      },
      {
        h: 'Lower production cost',
        d: 'Reduced coil count cuts both material and assembly time. Combined with rectangular wire’s high fill factor, the motor is cheaper to wind and more reliable in service.',
      },
    ],
  },
  {
    title: 'Foil Coil Technology',
    tagline: 'Single-piece flat-sheet coil — zero welded joints, eliminated eddy-current loss points, increased fill factor.',
    img: '/images/aerostator/foil-coil.jpg',
    status: 'In development now',
    patented: true,
    caption: 'Copper & aluminium foil-coil prototypes',
    specs: [
      { k: 'Made from', v: '1 flat sheet' },
      { k: 'Welded joints', v: 'Zero' },
      { k: 'Cut variants', v: '2 types' },
      { k: 'Process', v: '3 steps' },
      { k: 'Tooling', v: 'Standard' },
      { k: 'Eddy sources', v: 'Eliminated' },
    ],
    why: 'No welds means fewer eddy-current loss points, and standard cut-and-bend tooling makes the coil mass-production ready.',
  },
  {
    title: 'Ceramic Coil Insulation',
    tagline: '3-sided heat transfer — ≥100× higher thermal conductivity vs polymer. Enables fully sealed IP65 construction.',
    img: '/images/aerostator/ceramic-insulation.jpg',
    patented: true,
    caption: 'Al₂O₃ ceramic insulation plates',
    specs: [
      { k: 'Plates per slot', v: '3' },
      { k: 'Material', v: 'Al₂O₃ / AlN' },
      { k: 'Thickness', v: '0.1–0.5 mm' },
      { k: 'k (Al₂O₃)', v: '≥25 W/m·K' },
      { k: 'k (AlN)', v: '≥140 W/m·K' },
      { k: 'vs polymer', v: '<0.2 W/m·K' },
    ],
    why: 'Three-sided coupling (vs two-sided) insulates and conducts heat at once, enabling higher current density at a lower coil temperature.',
  },
];

const cooling = {
  air: [
    'Centrifugal fan draws air through the yoke cutouts',
    'Effective for most drone and aviation applications',
    'Simpler installation — no liquid lines or manifolds',
    'Suitable for open or IP65-sealed configurations',
    'Operational range up to ~60 °C ambient',
  ],
  liquid: [
    'Coolant manifold attached directly to the yoke cutouts',
    '2–5× lower thermal resistance vs air cooling',
    'Enables continuous high-power operation',
    'Required for motors above 10 kW continuous',
    'Compatible with water-glycol or oil circuits',
  ],
};

const patents = {
  granted: [
    { office: 'SI', number: 'SI No. 26604', desc: 'Slovenia · Short-term patent · Jul 31 2025' },
    { office: 'CN', number: 'ZL 202390000194.8', desc: 'China · Utility model · May 2 2025' },
    { office: 'DE', number: 'DE 21 2023 000 117', desc: 'Germany · Utility model · Oct 18 2024' },
    { office: 'FR', number: 'FR No. 24 07270', desc: 'France · Utility certificate · Jul 11 2025' },
  ],
  international: [
    { office: 'PCT', number: 'PCT/IB2023/057129', desc: 'International application · Jul 12 2023' },
    { office: 'PCT', number: 'PCT/IB2025/058444', desc: 'Ceramic insulation · Aug 21 2025' },
    { office: 'PCT', number: 'PCT/IB2025/060049', desc: 'Coil for electric machine · Oct 6 2025' },
    { office: 'PCT', number: 'PCT/IB2026/053894', desc: 'Core AeroStator Core™ topology · Apr 20 2026' },
  ],
  pending: [
    { office: 'EP', number: 'EP 4287460', desc: 'European patent application · In examination' },
    { office: 'ES', number: 'ESU202490013', desc: 'Spain · In examination' },
    { office: 'IN', number: '202517116950', desc: 'India · Filed Nov 25 2025' },
  ],
};

export default function TechnologyPage() {
  return (
    <main className="min-h-screen bg-surface-primary">
      {/* Hero */}
      <section className="px-4 sm:px-6 lg:px-8 pt-16 pb-10">
        <div className="max-w-5xl mx-auto text-center">
          <span className="text-xs font-semibold uppercase tracking-widest text-brand bg-tint px-3 py-1 rounded-full">
            AeroStator Core™ Technology
          </span>
          <h1 className="text-4xl md:text-5xl font-extrabold text-text-primary mt-5 mb-5">
            Patented Motor Technology
          </h1>
          <p className="text-xl text-text-secondary max-w-2xl mx-auto leading-relaxed">
            Six patented technologies in one motor architecture — the highest torque-density electric motor
            available, built for drones, UAVs, aviation, EVs and robotics.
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
          <h2 className="text-3xl font-extrabold text-text-primary mb-3">Six technologies, one motor</h2>
          <p className="text-text-secondary mb-12 max-w-2xl">
            Every eMotres motor integrates the same six innovations — four production-proven, plus two patented
            firsts at the coil — that together push torque density beyond what conventional designs can achieve.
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
                        <span className="font-semibold text-text-primary">Why it matters: </span>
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
          <span className="text-xs font-semibold uppercase tracking-widest text-brand">IP65 sealing</span>
          <h2 className="text-3xl font-extrabold text-text-primary mt-3 mb-3">One architecture, two cooling options</h2>
          <p className="text-text-secondary mb-10 max-w-2xl">
            The same sealed stator works with air or liquid cooling without a redesign — choose the medium that
            fits the duty cycle.
          </p>

          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-surface-primary rounded-2xl border border-border p-7">
              <h3 className="text-lg font-bold text-text-primary mb-4">💨 Air cooling</h3>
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
              <h3 className="text-lg font-bold text-text-primary mb-4">💧 Liquid cooling</h3>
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
            <span className="font-semibold text-text-primary">IP65:</span> complete protection against dust ingress
            and low-pressure water jets from any direction — available as a factory option on all CIANO motors.
          </p>
        </div>
      </section>

      {/* Model naming */}
      <section className="bg-surface-secondary border-y border-border px-4 sm:px-6 lg:px-8 py-16">
        <div className="max-w-5xl mx-auto">
          <span className="text-xs font-semibold uppercase tracking-widest text-brand">Naming</span>
          <h2 className="text-3xl font-extrabold text-text-primary mt-3 mb-2">Model naming</h2>
          <p className="text-text-secondary mb-6">Every eMotres model name is read left to right: one letter per feature from the table (e.g. CIANO), optional letters, the number of poles, then stator diameter_stator length.</p>
          <div className="overflow-x-auto rounded-xl border border-border bg-surface-primary">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="bg-surface-tertiary text-text-primary">
                  <th className="px-4 py-2 font-semibold">Letter</th>
                  <th className="px-4 py-2 font-semibold">Meaning</th>
                </tr>
              </thead>
              <tbody>
                  <tr className="border-t border-border">
                    <td className="px-4 py-2 font-mono font-semibold text-text-primary whitespace-nowrap">C / D</td>
                    <td className="px-4 py-2 text-text-secondary">Concentrated winding / Distributed winding</td>
                  </tr>
                  <tr className="border-t border-border">
                    <td className="px-4 py-2 font-mono font-semibold text-text-primary whitespace-nowrap">I / O</td>
                    <td className="px-4 py-2 text-text-secondary">Inrunner / Outrunner</td>
                  </tr>
                  <tr className="border-t border-border">
                    <td className="px-4 py-2 font-mono font-semibold text-text-primary whitespace-nowrap">A / L / O</td>
                    <td className="px-4 py-2 text-text-secondary">Air cooling / Liquid cooling / Oil cooling</td>
                  </tr>
                  <tr className="border-t border-border">
                    <td className="px-4 py-2 font-mono font-semibold text-text-primary whitespace-nowrap">N / G / C</td>
                    <td className="px-4 py-2 text-text-secondary">Non-oriented steel / Grain-oriented steel / FeCo alloy</td>
                  </tr>
                  <tr className="border-t border-border">
                    <td className="px-4 py-2 font-mono font-semibold text-text-primary whitespace-nowrap">O / C</td>
                    <td className="px-4 py-2 text-text-secondary">Open construction / Closed, IP65</td>
                  </tr>
                  <tr className="border-t border-border">
                    <td className="px-4 py-2 font-mono font-semibold text-text-primary whitespace-nowrap">D · F · A (optional)</td>
                    <td className="px-4 py-2 text-text-secondary">Double winding · Ferrite magnets · Aluminium coils</td>
                  </tr>
                  <tr className="border-t border-border">
                    <td className="px-4 py-2 font-mono font-semibold text-text-primary whitespace-nowrap">Number</td>
                    <td className="px-4 py-2 text-text-secondary">Number of poles</td>
                  </tr>
                  <tr className="border-t border-border">
                    <td className="px-4 py-2 font-mono font-semibold text-text-primary whitespace-nowrap">Diameter_length</td>
                    <td className="px-4 py-2 text-text-secondary">Stator diameter and stator length, mm</td>
                  </tr>
              </tbody>
            </table>
          </div>
          <p className="text-sm text-text-secondary mt-4">
            <span className="font-semibold text-text-primary">Example:</span> CIANO42 150_30 = concentrated winding, inrunner, air cooling, non-oriented steel, open construction, 42 poles, Ø150 × 30 mm stator.
          </p>
        </div>
      </section>

      {/* Patent portfolio */}
      <section className="px-4 sm:px-6 lg:px-8 py-20">
        <div className="max-w-5xl mx-auto">
          <span className="text-xs font-semibold uppercase tracking-widest text-brand">Intellectual property</span>
          <h2 className="text-3xl font-extrabold text-text-primary mt-3 mb-2">Patent portfolio</h2>
          <p className="text-text-secondary mb-10">
            {patents.granted.length} granted / registered · {patents.international.length} international (PCT) applications ·{' '}
            {patents.pending.length} national / regional applications pending ·
            EPO inventive step confirmed.
          </p>

          <div className="grid md:grid-cols-2 gap-8">
            <div>
              <h3 className="text-sm font-semibold uppercase tracking-wider text-text-secondary mb-4">
                ✓ Granted / registered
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
                ⏳ Pending / under examination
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
                🌐 International (PCT) applications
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
                <div className="text-sm font-bold text-text-primary mb-1">🏆 EPO inventive step confirmed</div>
                <p className="text-sm text-text-secondary leading-relaxed">
                  The European Patent Office independently validated the novelty and inventive step of the
                  AeroStator Core™ topology.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-surface-secondary border-t border-border px-4 sm:px-6 lg:px-8 py-16">
        <div className="max-w-5xl mx-auto text-center">
          <h2 className="text-2xl font-bold text-text-primary mb-5">See the technology in action</h2>
          <div className="flex flex-wrap justify-center gap-4">
            <Link href="/shop" className="bg-brand text-white font-bold py-3 px-8 rounded-xl hover:bg-brand-dark transition-colors">
              View All Motors
            </Link>
            <Link
              href="/radial-go-and-axial-motors-technology"
              className="bg-surface-primary text-text-primary font-bold py-3 px-8 rounded-xl hover:bg-surface-tertiary transition-colors border border-border"
            >
              Radial GO vs Axial →
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
