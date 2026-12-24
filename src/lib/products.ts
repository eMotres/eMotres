export interface PerformanceSpecs {
  /** Row label of the current, when it is not the bench DC current (e.g. a simulated phase current). */
  currentLabel?: string;
  /** Row label of the efficiency, when it is not the bench system efficiency. */
  efficiencyLabel?: string;
  /** What the power row is: 'input' = electrical input (bench), 'shaftSim' = shaft power from simulation, not bench-tested. */
  powerKind?: 'input' | 'shaftSim';
  /** Mark the torque row as simulation (no bench test yet). */
  torqueSim?: boolean;
  /** Note shown under the specification table. */
  note?: string;
  continuous: {
    power: string;
    shaftPower?: string;
    torque: string;
    speed: string;
    current: string;
    efficiency: string;
    thrust?: string;
  };
  peak: {
    power: string;
    shaftPower?: string;
    torque: string;
    speed: string;
    current: string;
    efficiency?: string;
    thrust?: string;
  };
}

/** One operating point from a propeller-dynamometer sweep. */
export interface DynoPoint {
  throttle?: number; // % (optional — some sweeps are stepped by power/RPM, not throttle)
  rpm: number;
  voltage: number; // V
  current: number; // A
  thrust: number; // gram-force
  torque: number; // N·m
  temp?: number; // °C (optional — some controller logs have no temperature channel)
  pElec: number; // electric power, W
  pShaft: number; // shaft (mechanical) power, W
  elecEff?: number; // system efficiency (motor + controller), % — omit when the bench reading is invalid
  sysEff?: number; // thrust efficiency, gf/W — omit when not derivable
}

export interface DynoTest {
  title?: string;
  /** Short label for the test dropdown: controller + propeller + bus voltage. */
  selectLabel?: string;
  intro: string;
  conditions?: string;
  date?: string;
  note?: string;
  setup: { label: string; value: string }[];
  highlights: { label: string; value: string; sub?: string }[];
  /** Optional external link (e.g. the test-bench / ESC manufacturer). */
  link?: { label: string; url: string };
  points: DynoPoint[];
}

/** What the page shows of a test. The test's description, notes and set-up stay
 *  here as the record of the measurement; the owner wants none of it on the
 *  page (2026-12-23), so it is not sent to the browser either. */
export type ChartTest = Pick<DynoTest, 'title' | 'selectLabel' | 'highlights' | 'link' | 'points'>;

export function chartTests(product: Pick<Product, 'dynoTest' | 'dynoTestFoc' | 'dynoTestNctrl'>): ChartTest[] {
  return [product.dynoTest, product.dynoTestFoc, product.dynoTestNctrl]
    .filter((test): test is DynoTest => Boolean(test))
    .map(({ title, selectLabel, highlights, link, points }) => ({ title, selectLabel, highlights, link, points }));
}

export interface ComparisonRow {
  label: string;
  ours: string;
  theirs: string;
  win: 'ours' | 'theirs' | 'tie';
}

/** A point on a competitor's measured propeller curve (for overlay charts). */
export interface ComparisonPoint {
  thrust: number; // gram-force
  current: number; // A
  pElec: number; // electric power, W
  sysEff: number; // thrust efficiency, gf/W
  elecEff: number; // system efficiency (motor + controller), %
}

export interface MotorComparison {
  competitor: string;
  ourName: string;
  intro: string;
  highlights: { value: string; label: string }[];
  rows: ComparisonRow[];
  theirsPoints: ComparisonPoint[];
  note: string;
}

export interface Product {
  slug: string;
  sku: string;
  /** Standard motor designation, e.g. "CIANO14 40_12 7F2SY". Shown beside "Specifications"; the SKU when unset. */
  designation?: string;
  title: string;
  price: string;
  priceBadge?: string;
  priceNote?: string;
  /** Not shown on the site since 2026-12-21: the owner wants no promise about
   *  a future price. Kept because the figure is real and may come back. */
  priceComingSoon?: string;
  keyClaim?: string;
  inStock?: boolean;            // currently available to buy now (vs made-to-order)
  stripePaymentLink?: string;   // Stripe Payment Link URL — enables the "Buy now" button

  // ── Shop fields (spec v1) ──────────────────────────────────────────────────
  // `price` above is display copy for the marketing pages. The shop must never
  // parse it: it computes from `priceNetEur` on the server, adds the VAT of the
  // destination and returns the total before payment.
  /** Net unit price in EUR, excluding VAT. Unset = quote-only, no Buy button. */
  priceNetEur?: number;
  /**
   * ISO date after which the next motors are expected (owner, 2026-12-22).
   * Shown only while nothing is in stock, and not once the date has passed.
   */
  expectedAfter?: string;
  /** Item code in the ERP, used to look up stock and to write the order line. */
  erpSku?: string;
  /**
   * The product in its own box, needed to quote a carrier rate before payment
   * (spec §5). With `perMailer` set, up to that many boxes travel together in
   * one padded bubble mailer; shop-service works out the mailer. Without it,
   * each box is a parcel of its own.
   *
   * Gross weight is the bare motor plus 20 g of packaging — the owner's rule
   * of 2026-12-21 (bare motor weight + 20 g packaging). The bare weight is
   * the one in this product's own `specs`, so the two cannot drift apart.
   *
   * Unset means the parcel has not been established: shop-service then
   * refuses to quote carriage rather than invent a box, which is deliberate.
   */
  packaging?: {
    weightKg: number;   // gross, product in its box
    lengthMm: number;
    widthMm: number;
    heightMm: number;
    perMailer?: number; // boxes that share one bubble mailer
  };
  imageUrl: string;
  category: 'Air-cooled' | 'Liquid-cooled';
  technology: 'AeroStator Core' | 'Classic';
  power: string;
  /** Lead-time sentence. The two motors on sale no longer carry one: the owner
   *  took the promise off the site on 2026-12-21 and a stock count from the ERP
   *  takes its place. Quote-only products may still state one. */
  status?: string;
  description: string;
  applications: string;
  kvOptions?: string[];
  voltageOptions?: string[];
  specs: { label: string; value: string }[];
  performanceSpecs?: PerformanceSpecs;
  dynoTest?: DynoTest;
  dynoTestFoc?: DynoTest;
  dynoTestNctrl?: DynoTest;
  comparison?: MotorComparison;
}

export const products: Product[] = [
  {
    slug: 'ciano-40-12',
    sku: 'CIANO14 40_12',
    designation: 'CIANO14 40_12 7F2SY',
    title: 'CIANO14 40_12 — Compact High-Torque Motor',
    price: '€100',
    priceBadge: 'Pre-production sample',
    priceNote: 'Hand-built and individually bench-tested.',
    keyClaim: '8.1 kW/kg continuous shaft power (1,014 W for 30 min, independent test) — about 3× the continuous power of a standard 3115-class motor (e.g. T-Motor V3115 or Hobbywing).',
    inStock: false, // → set true + add stripePaymentLink to sell CIANO14 directly (see src/lib/store.ts)
    // €100 NET, excluding VAT — the shop adds VAT on top (owner, 2026-12-21:
    // the price pair is 40_12 €100 / 40_20 €150).
    priceNetEur: 100,
    expectedAfter: '2027-01-10',
    // 0.125 kg bare (see specs below) + 20 g packaging = 0.145 kg gross.
    // The retail box, outside, from packaging spec v8 (2026-12-12); it is the
    // same box for both 40-series motors. Up to four go in one bubble mailer
    // (owner, 2026-12-22).
    packaging: { weightKg: 0.145, lengthMm: 81, widthMm: 51, heightMm: 51, perMailer: 4 },
    imageUrl: '/ciano14-40-12-v2.webp',
    category: 'Air-cooled',
    technology: 'AeroStator Core',
    // Electrical input at the continuous bench point, 1,038 W (table below).
    // The 40_20 quotes the same quantity, 1.4 kW, so the two compare.
    power: '1.0 kW continuous',
    description: 'The CIANO14 40_12 is a compact precision motor built on the AeroStator Core platform. Tangential magnet polarization delivers exceptional torque density in a minimal footprint — ideal for racing UAVs and precision aerial systems.',
    applications: 'Racing drones, precision UAVs, light aerial robotics. Compatible with 10″–12″ propellers.',
    kvOptions: ['KV 850'],
    voltageOptions: ['15–25 V (6S LiPo)'],
    specs: [
      { label: 'SKU', value: 'CIANO14 40_12' },
      { label: 'Configuration', value: '14 Poles / 12 Slots' },
      { label: 'KV', value: '~850 rpm/V' },
      { label: 'Torque Constant (Kt)', value: '0.011 Nm/A' },
      { label: 'Voltage', value: '15–25 V (6S LiPo)' },
      { label: 'Cooling', value: 'Air' },
      { label: 'Protection', value: 'Open frame' },
      { label: 'Dimensions (D×L)', value: '40 × 49 mm' },
      { label: 'Weight', value: '0.125 kg' },
      { label: 'Max winding temperature', value: '150 °C recommended continuous · insulation class 200 °C' },
      { label: 'Warranty', value: '1 year' },
    ],
    performanceSpecs: {
      powerKind: 'input',
      note: 'Power, current and efficiency in this table are from the BLDC-ESC bench sweep; power is electrical input (DC current × bus voltage), shaft power = torque × speed. Independent measurement (FOURnamics, nCTRL ESC, 24.6 V / 55 A): 1,014 W continuous shaft power held for 30 minutes — 8.11 kW/kg.',
      continuous: {
        power: '1,038 W',
        shaftPower: '≈770 W',
        torque: '0.56 Nm',
        speed: '13,081 rpm',
        current: '44 A',
        efficiency: '74.2%',
        thrust: '3,455 g',
      },
      peak: {
        power: '1,402 W',
        shaftPower: '≈1,059 W',
        torque: '0.70 Nm',
        speed: '14,524 rpm',
        current: '62 A',
        efficiency: '75.5%',
        thrust: '4,304 g',
      },
    },
    dynoTest: {
      title: 'BLDC controller (trapezoidal)',
      selectLabel: 'BLDC · 10.5x5 3-blade · 24 V',
      intro: 'First propeller-dynamometer sweep of the CIANO14 40_12 on a 3-blade 10.5×5 (HQ1050) propeller at 24 V (2026-06-16) — system efficiency (motor + controller) holds a 75–77 % plateau to the top of the range while the winding stays cool.',
      conditions: '10.5×5 (HQ1050) · 3-blade propeller · 24 V bus · ambient 31.3 °C',
      date: '2026-06-16',
      note: 'Temperatures are from an automatic ramp (transient, not steady-state).',
      setup: [
        { label: 'Test bench', value: 'LY-10KGF dynamometer' },
        { label: 'Propeller', value: '10.5×5 (HQ1050) · 3-blade' },
        { label: 'ESC', value: '80 A' },
        { label: 'Bus voltage', value: '24 V' },
        { label: 'Ambient', value: '31.3 °C / 74.7 % RH' },
        { label: 'Air pressure', value: '100.70 kPa' },
      ],
      highlights: [
        { label: 'Peak system efficiency', value: '76.9 %', sub: 'at 80 % throttle' },
        { label: 'Max thrust', value: '4304 g', sub: '14,524 rpm @ 24 V' },
        { label: 'Power at max thrust', value: '1402 W', sub: 'at 61.9 A' },
      ],
      points: [
        { throttle: 10, rpm: 1871, voltage: 24.28, current: 0.33, thrust: 48, torque: 0.011, temp: 29.4, pElec: 8.0, pShaft: 2.2, elecEff: 26.8, sysEff: 5.97 },
        { throttle: 20, rpm: 4006, voltage: 24.26, current: 1.65, thrust: 252, torque: 0.047, temp: 29.4, pElec: 40.1, pShaft: 19.7, elecEff: 49.2, sysEff: 6.29 },
        { throttle: 30, rpm: 5533, voltage: 24.19, current: 3.64, thrust: 528, torque: 0.093, temp: 29.6, pElec: 87.9, pShaft: 53.9, elecEff: 61.3, sysEff: 6.01 },
        { throttle: 40, rpm: 7040, voltage: 24.05, current: 6.81, thrust: 911, torque: 0.151, temp: 30.0, pElec: 163.7, pShaft: 111.3, elecEff: 68.0, sysEff: 5.57 },
        { throttle: 50, rpm: 8719, voltage: 23.82, current: 12.19, thrust: 1438, torque: 0.231, temp: 30.6, pElec: 290.2, pShaft: 210.9, elecEff: 72.7, sysEff: 4.96 },
        { throttle: 60, rpm: 10222, voltage: 23.59, current: 19.32, thrust: 1993, torque: 0.317, temp: 31.5, pElec: 455.8, pShaft: 339.3, elecEff: 74.4, sysEff: 4.37 },
        { throttle: 70, rpm: 11557, voltage: 23.29, current: 28.31, thrust: 2605, torque: 0.414, temp: 32.5, pElec: 659.5, pShaft: 501.0, elecEff: 76.0, sysEff: 3.95 },
        { throttle: 80, rpm: 12819, voltage: 23.06, current: 39.96, thrust: 3305, torque: 0.528, temp: 33.8, pElec: 921.4, pShaft: 708.8, elecEff: 76.9, sysEff: 3.59 },
        { throttle: 90, rpm: 13990, voltage: 22.80, current: 54.00, thrust: 3976, torque: 0.639, temp: 35.6, pElec: 1231.2, pShaft: 936.2, elecEff: 76.0, sysEff: 3.23 },
        { throttle: 100, rpm: 14524, voltage: 22.66, current: 61.89, thrust: 4304, torque: 0.696, temp: 38.0, pElec: 1402.2, pShaft: 1058.6, elecEff: 75.5, sysEff: 3.07 },
      ],
    },
    dynoTestFoc: {
      title: 'FOC controller (sinusoidal)',
      selectLabel: 'FOC · 10x4.5 · 22 V',
      intro: 'The same CIANO14 40_12 driven by a field-oriented (FOC / sinusoidal) controller on a 2-blade 10×4.5 propeller at 22 V (2026-07-09). Moving from trapezoidal BLDC to FOC lifts peak system efficiency to 84.2 % — about 7 points higher — across a smoother sweep.',
      conditions: '10×4.5 (1045) · 2-blade propeller · 22 V bus · FOC controller',
      date: '2026-07-09',
      note: 'Efficiency is system efficiency (motor + controller) = shaft power / electric power. This controller log has no temperature channel. This run differs from the BLDC run in more than the controller — different dynamometer (DET G10-10KGF vs LY-10KGF), propeller (2-blade 10×4.5 vs 3-blade 10.5×5) and bus voltage (22 V vs 24 V). The two are therefore separate data points, not a controlled A/B: neither the thrust nor the efficiency difference can be attributed to the controller alone.',
      setup: [
        { label: 'Test bench', value: 'DET G10-10KGF dynamometer' },
        { label: 'Propeller', value: '10×4.5 (1045) · 2-blade' },
        { label: 'Controller', value: 'FOC (sinusoidal)' },
        { label: 'Bus voltage', value: '22 V' },
        { label: 'Signal', value: '50 Hz PWM sweep' },
      ],
      highlights: [
        { label: 'Peak system efficiency', value: '84.2 %', sub: 'at ~8,500 rpm / 1,579 g' },
        { label: 'Efficiency vs BLDC', value: '+7 pp', sub: '84.2 % vs 76.9 % (trapezoidal)' },
        { label: 'Max thrust', value: '3622 g', sub: '12,606 rpm @ 21.2 V' },
      ],
      points: [
        { rpm: 1935, voltage: 22.11, current: 0.377, thrust: 55, torque: 0.0196, pElec: 8.3, pShaft: 4.0, elecEff: 47.5, sysEff: 6.54 },
        { rpm: 3087, voltage: 22.09, current: 1.025, thrust: 177, torque: 0.0424, pElec: 22.6, pShaft: 13.7, elecEff: 60.5, sysEff: 7.84 },
        { rpm: 4159, voltage: 22.08, current: 2.110, thrust: 348, torque: 0.0706, pElec: 46.6, pShaft: 30.7, elecEff: 65.9, sysEff: 7.48 },
        { rpm: 6215, voltage: 22.04, current: 6.199, thrust: 822, torque: 0.1626, pElec: 136.6, pShaft: 105.8, elecEff: 77.4, sysEff: 6.02 },
        { rpm: 7078, voltage: 21.98, current: 9.059, thrust: 1078, torque: 0.2132, pElec: 199.1, pShaft: 157.9, elecEff: 79.3, sysEff: 5.41 },
        { rpm: 7936, voltage: 21.93, current: 12.783, thrust: 1381, torque: 0.2785, pElec: 280.3, pShaft: 231.4, elecEff: 82.5, sysEff: 4.93 },
        { rpm: 8467, voltage: 21.90, current: 15.637, thrust: 1579, torque: 0.3253, pElec: 342.4, pShaft: 288.3, elecEff: 84.2, sysEff: 4.61 },
        { rpm: 9963, voltage: 21.74, current: 26.294, thrust: 2254, torque: 0.4557, pElec: 571.6, pShaft: 475.2, elecEff: 83.1, sysEff: 3.94 },
        { rpm: 10825, voltage: 21.62, current: 34.602, thrust: 2703, torque: 0.5468, pElec: 748.1, pShaft: 619.5, elecEff: 82.8, sysEff: 3.61 },
        { rpm: 11601, voltage: 21.48, current: 44.240, thrust: 3088, torque: 0.6276, pElec: 950.3, pShaft: 762.1, elecEff: 80.2, sysEff: 3.25 },
        { rpm: 12260, voltage: 21.32, current: 54.231, thrust: 3412, torque: 0.7018, pElec: 1156.3, pShaft: 900.6, elecEff: 77.9, sysEff: 2.95 },
        { rpm: 12606, voltage: 21.22, current: 60.537, thrust: 3622, torque: 0.7425, pElec: 1284.6, pShaft: 979.6, elecEff: 76.3, sysEff: 2.82 },
      ],
    },
    dynoTestNctrl: {
      title: 'FOC — FOURnamics nCTRL ESC',
      selectLabel: 'FOC · FOURnamics nCTRL · AERONAUT 12x5 · 24.5 V',
      intro:
        'Benchmarked together with FOURnamics GmbH on their test bench, driven by their nCTRL ESC on a 2-blade AERONAUT 12×5 propeller at 6S (2026-08-12). Peak system efficiency (motor + ESC) reaches 90.4 % and max thrust climbs to 5,764 g — the highest thrust measured on the CIANO14 so far.',
      conditions: 'AERONAUT 12×5 · 2-blade propeller · 24.5 V (6S) · FOURnamics nCTRL ESC',
      date: '2026-08-12',
      note: 'Full bench sweep shown. At light load (below 60 % throttle) the bench’s electrical-power channel under-read (P elec at or below shaft power), so system efficiency is not shown for those rows. The 60 % step reads 93.6 %, which is the same channel error one step further on rather than a real figure, so it is left out as well; the rest of that row is measured and stays. Current is derived from electric power at the 24.5 V bus.',
      setup: [
        { label: 'Test bench', value: 'FOURnamics test bench' },
        { label: 'ESC', value: 'FOURnamics nCTRL (FOC)' },
        { label: 'Propeller', value: 'AERONAUT 12×5 · 2-blade' },
        { label: 'Bus voltage', value: '24.5 V (6S)' },
      ],
      highlights: [
        { label: 'Peak system efficiency', value: '90.4 %', sub: 'at 70 % throttle / 11.5k rpm' },
        { label: 'Max thrust', value: '5764 g', sub: '14,255 rpm @ 24.5 V' },
        { label: 'Max electric power', value: '1813 W', sub: 'at 74 A / 24.5 V' },
      ],
      link: { label: 'nCTRL ESC by FOURnamics GmbH', url: 'https://fournamics.com/' },
      points: [
        { throttle: 10, rpm: 2240, voltage: 24.5, current: -0.1, thrust: 135, torque: 0.073, pElec: -2, pShaft: 17 },
        { throttle: 20, rpm: 4126, voltage: 24.5, current: 1.3, thrust: 489, torque: 0.135, pElec: 33, pShaft: 59, sysEff: 15.0 },
        { throttle: 30, rpm: 5924, voltage: 24.5, current: 4.2, thrust: 965, torque: 0.212, pElec: 103, pShaft: 132, sysEff: 9.4 },
        { throttle: 40, rpm: 7529, voltage: 24.5, current: 9.1, thrust: 1581, torque: 0.301, pElec: 222, pShaft: 237, sysEff: 7.1 },
        { throttle: 50, rpm: 9108, voltage: 24.5, current: 16.0, thrust: 2314, torque: 0.412, pElec: 393, pShaft: 393, sysEff: 5.9 },
        { throttle: 60, rpm: 10309, voltage: 24.5, current: 24.0, thrust: 2964, torque: 0.51, pElec: 588, pShaft: 551, sysEff: 5.04 },
        { throttle: 70, rpm: 11498, voltage: 24.5, current: 34.4, thrust: 3728, torque: 0.633, pElec: 843, pShaft: 762, elecEff: 90.4, sysEff: 4.42 },
        { throttle: 80, rpm: 12532, voltage: 24.5, current: 45.7, thrust: 4430, torque: 0.745, pElec: 1120, pShaft: 977, elecEff: 87.3, sysEff: 3.96 },
        { throttle: 90, rpm: 13370, voltage: 24.5, current: 59.3, thrust: 5160, torque: 0.872, pElec: 1454, pShaft: 1221, elecEff: 84.0, sysEff: 3.55 },
        { throttle: 100, rpm: 14255, voltage: 24.5, current: 74.0, thrust: 5764, torque: 0.979, pElec: 1813, pShaft: 1461, elecEff: 80.5, sysEff: 3.18 },
      ],
    },
  },
  {
    slug: 'ciano-40-20',
    sku: 'CIANO14 40_20',
    designation: 'CIANO14 40_20 7F2SY',
    title: 'CIANO14 40_20 — Compact High-Torque Motor, Long Stack',
    price: '€150',
    priceBadge: 'Pre-production sample',
    inStock: false,
    // €150 NET, excluding VAT (owner, 2026-12-21: 40_12 €100 / 40_20 €150).
    priceNetEur: 150,
    expectedAfter: '2027-01-10',
    // 0.18 kg bare (see specs below) + 20 g packaging = 0.20 kg gross. The same
    // box and the same mailer as the 40_12.
    packaging: { weightKg: 0.20, lengthMm: 81, widthMm: 51, heightMm: 51, perMailer: 4 },
    imageUrl: '/ciano14-40-20.webp',
    category: 'Air-cooled',
    technology: 'AeroStator Core',
    // Electrical input at the continuous bench point, 1,343.7 W (table below),
    // the same quantity as the 40_12's 1.0 kW. The owner picked both points of
    // the table from the FOC 48 V sweep on 2026-12-21.
    power: '1.4 kW continuous',
    description: 'The CIANO14 40_20 is the longer-stack version of the CIANO14 40_12: the same 40 mm, 14-pole / 12-slot AeroStator Core motor with a 20 mm stack instead of 12 mm, for 1,187 W at the shaft at the continuous point and 1,631 W at the peak point, measured on the bench with an FOC controller at 48 V.',
    applications: 'Propeller applications.',
    kvOptions: ['KV 490'],
    voltageOptions: ['36–50 V (12S LiPo)'],
    specs: [
      { label: 'SKU', value: 'CIANO14 40_20' },
      { label: 'Configuration', value: '14 Poles / 12 Slots' },
      { label: 'KV', value: '~490 rpm/V' },
      { label: 'Torque Constant (Kt)', value: '0.019 Nm/A' },
      { label: 'Voltage', value: '36–50 V (12S LiPo)' },
      { label: 'Cooling', value: 'Air' },
      { label: 'Protection', value: 'Open frame' },
      { label: 'Dimensions (D×L)', value: '40 × 57 mm' },
      { label: 'Weight', value: '0.18 kg' },
      { label: 'Max winding temperature', value: '150 °C recommended continuous · insulation class 200 °C' },
      { label: 'Warranty', value: '1 year' },
    ],
    // Simulation values from the application (die "CIANO14 40 new", configuration L20, coupled EM-thermal points of
    // 2026-10-19): motor only, phase current RMS. The bench sweeps below are a
    // different thing: propeller load, motor + controller, transient steps.
    // The two points the owner chose from the FOC 48 V bench sweep (2026-12-21)
    // to stand for continuous and peak. Bench quantities throughout: DC bus
    // volts and amps, efficiency of motor AND controller together. The
    // simulated rated point this table used to show (1,110 W shaft at 13,000
    // rpm, motor only, phase RMS) is gone - it was a different thing measured
    // a different way, and two of them on one page cannot both be the rating.
    performanceSpecs: {
      currentLabel: 'DC current',
      efficiencyLabel: 'Efficiency (motor + controller, measured)',
      powerKind: 'input',
      note: 'Measured on the propeller bench with an FOC controller at 48 V (10x4.5 propeller). Power is electrical input (DC current x bus voltage); shaft power = torque x speed. Steps are a few seconds each and the stand logged no winding temperature, so the continuous point is the owner\u2019s choice of a point the motor runs at, not an endurance result.',
      continuous: {
        power: '1,344 W',
        shaftPower: '1,187 W',
        torque: '0.87 Nm',
        speed: '13,012 rpm',
        current: '28.4 A',
        efficiency: '88.3%',
        thrust: '4,390 g',
      },
      peak: {
        power: '1,849 W',
        shaftPower: '1,631 W',
        torque: '1.09 Nm',
        speed: '14,314 rpm',
        current: '39.6 A',
        efficiency: '88.2%',
        thrust: '5,420 g',
      },
    },
    // Two factory-stand sweeps of 2026-12-16 (DET G10-10KGF-5). Short steps,
    // no winding-temperature channel, no throttle channel (the stand logs the
    // 50 Hz pulse width instead) and no calibration record - transient sweep
    // points, not a continuous rating. The torque column of the FOC file came
    // out negative; the cause is not established, only the sign was changed.
    dynoTest: {
      title: 'BLDC controller (trapezoidal), 24 V',
      selectLabel: 'BLDC · 10x4.5 · 24 V',
      intro:
        'First propeller-dynamometer sweep of the CIANO14 40_20, driven by a trapezoidal BLDC controller at 24 V on a 2-blade 10x4.5 (1045) propeller (2026-12-16). System efficiency (motor + controller) climbs onto a 91-92 % plateau from about 9,900 rpm and holds it to the top of the range; 24 V caps the sweep at 691 W of shaft power.',
      conditions: '10x4.5 (1045) 2-blade propeller · 24 V bus · BLDC (trapezoidal)',
      date: '2026-12-16',
      note: 'The stand logged no winding temperature, no ambient conditions and no throttle percentage. Steps are a few seconds each, so these are transient points.',
      setup: [
        { label: 'Test bench', value: 'DET G10-10KGF-5 dynamometer' },
        { label: 'Propeller', value: '10x4.5 (1045) 2-blade' },
        { label: 'Controller', value: 'BLDC' },
        { label: 'Bus voltage', value: '24 V' },
        { label: 'Signal', value: '50 Hz PWM, 7 pole pairs' },
      ],
      highlights: [
        { label: 'Peak system efficiency', value: '92.1 %', sub: 'at 10,875 rpm, motor + controller' },
        { label: 'Max thrust', value: '3017 g', sub: '10,875 rpm @ 23.5 V' },
        { label: 'Shaft power there', value: '691 W', sub: '750 W in, 31.9 A' },
      ],
      points: [
        { rpm: 2577, voltage: 24.07, current: 0.748, thrust: 154, torque: 0.0330, pElec: 18.0, pShaft: 8.9, elecEff: 49.5, sysEff: 8.55 },
        { rpm: 2873, voltage: 24.06, current: 0.934, thrust: 193, torque: 0.0406, pElec: 22.5, pShaft: 12.2, elecEff: 54.4, sysEff: 8.57 },
        { rpm: 3181, voltage: 24.04, current: 1.186, thrust: 236, torque: 0.0491, pElec: 28.5, pShaft: 16.4, elecEff: 57.4, sysEff: 8.28 },
        { rpm: 3487, voltage: 24.03, current: 1.425, thrust: 283, torque: 0.0589, pElec: 34.2, pShaft: 21.5, elecEff: 62.9, sysEff: 8.27 },
        { rpm: 3758, voltage: 24.04, current: 1.678, thrust: 332, torque: 0.0684, pElec: 40.3, pShaft: 26.9, elecEff: 66.7, sysEff: 8.24 },
        { rpm: 4038, voltage: 24.04, current: 1.985, thrust: 386, torque: 0.0786, pElec: 47.7, pShaft: 33.3, elecEff: 69.7, sysEff: 8.09 },
        { rpm: 4290, voltage: 24.03, current: 2.304, thrust: 438, torque: 0.0891, pElec: 55.4, pShaft: 40.0, elecEff: 72.3, sysEff: 7.91 },
        { rpm: 4567, voltage: 24.04, current: 2.706, thrust: 500, torque: 0.1017, pElec: 65.1, pShaft: 48.6, elecEff: 74.7, sysEff: 7.69 },
        { rpm: 4844, voltage: 24.02, current: 3.149, thrust: 564, torque: 0.1145, pElec: 75.6, pShaft: 58.1, elecEff: 76.8, sysEff: 7.46 },
        { rpm: 5105, voltage: 24.02, current: 3.603, thrust: 626, torque: 0.1270, pElec: 86.5, pShaft: 67.9, elecEff: 78.4, sysEff: 7.23 },
        { rpm: 5394, voltage: 24.01, current: 4.154, thrust: 700, torque: 0.1417, pElec: 99.7, pShaft: 80.0, elecEff: 80.2, sysEff: 7.02 },
        { rpm: 5641, voltage: 24.01, current: 4.697, thrust: 767, torque: 0.1544, pElec: 112.8, pShaft: 91.2, elecEff: 80.9, sysEff: 6.80 },
        { rpm: 5934, voltage: 24.00, current: 5.362, thrust: 853, torque: 0.1713, pElec: 128.7, pShaft: 106.4, elecEff: 82.7, sysEff: 6.63 },
        { rpm: 6198, voltage: 23.98, current: 6.076, thrust: 935, torque: 0.1868, pElec: 145.7, pShaft: 121.2, elecEff: 83.2, sysEff: 6.42 },
        { rpm: 6437, voltage: 23.96, current: 6.732, thrust: 1010, torque: 0.2014, pElec: 161.3, pShaft: 135.8, elecEff: 84.2, sysEff: 6.26 },
        { rpm: 6696, voltage: 23.94, current: 7.534, thrust: 1100, torque: 0.2189, pElec: 180.4, pShaft: 153.5, elecEff: 85.1, sysEff: 6.10 },
        { rpm: 6954, voltage: 23.93, current: 8.335, thrust: 1186, torque: 0.2361, pElec: 199.5, pShaft: 171.9, elecEff: 86.2, sysEff: 5.95 },
        { rpm: 7212, voltage: 23.92, current: 9.233, thrust: 1276, torque: 0.2540, pElec: 220.9, pShaft: 191.9, elecEff: 86.9, sysEff: 5.78 },
        { rpm: 7436, voltage: 23.90, current: 10.082, thrust: 1357, torque: 0.2700, pElec: 241.0, pShaft: 210.2, elecEff: 87.2, sysEff: 5.63 },
        { rpm: 7674, voltage: 23.89, current: 11.009, thrust: 1447, torque: 0.2873, pElec: 263.0, pShaft: 230.9, elecEff: 87.8, sysEff: 5.50 },
        { rpm: 7902, voltage: 23.87, current: 11.975, thrust: 1533, torque: 0.3059, pElec: 285.8, pShaft: 253.1, elecEff: 88.6, sysEff: 5.36 },
        { rpm: 8113, voltage: 23.85, current: 12.902, thrust: 1610, torque: 0.3222, pElec: 307.7, pShaft: 273.7, elecEff: 89.0, sysEff: 5.23 },
        { rpm: 8323, voltage: 23.83, current: 13.982, thrust: 1704, torque: 0.3414, pElec: 333.2, pShaft: 297.5, elecEff: 89.3, sysEff: 5.11 },
        { rpm: 8529, voltage: 23.82, current: 15.030, thrust: 1791, torque: 0.3589, pElec: 358.0, pShaft: 320.6, elecEff: 89.5, sysEff: 5.00 },
        { rpm: 8777, voltage: 23.80, current: 16.389, thrust: 1906, torque: 0.3811, pElec: 390.1, pShaft: 350.2, elecEff: 89.8, sysEff: 4.89 },
        { rpm: 9014, voltage: 23.78, current: 17.723, thrust: 2018, torque: 0.4024, pElec: 421.5, pShaft: 379.8, elecEff: 90.1, sysEff: 4.79 },
        { rpm: 9213, voltage: 23.74, current: 19.101, thrust: 2132, torque: 0.4252, pElec: 453.5, pShaft: 410.2, elecEff: 90.5, sysEff: 4.70 },
        { rpm: 9443, voltage: 23.72, current: 20.509, thrust: 2237, torque: 0.4472, pElec: 486.5, pShaft: 442.3, elecEff: 90.9, sysEff: 4.60 },
        { rpm: 9656, voltage: 23.70, current: 21.928, thrust: 2344, torque: 0.4686, pElec: 519.7, pShaft: 473.8, elecEff: 91.2, sysEff: 4.51 },
        { rpm: 9879, voltage: 23.67, current: 23.581, thrust: 2461, torque: 0.4929, pElec: 558.2, pShaft: 509.9, elecEff: 91.4, sysEff: 4.41 },
        { rpm: 10078, voltage: 23.63, current: 24.951, thrust: 2539, torque: 0.5094, pElec: 589.6, pShaft: 537.6, elecEff: 91.2, sysEff: 4.31 },
        { rpm: 10289, voltage: 23.62, current: 26.705, thrust: 2666, torque: 0.5357, pElec: 630.8, pShaft: 577.2, elecEff: 91.5, sysEff: 4.23 },
        { rpm: 10493, voltage: 23.58, current: 28.492, thrust: 2790, torque: 0.5603, pElec: 671.8, pShaft: 615.7, elecEff: 91.6, sysEff: 4.15 },
        { rpm: 10672, voltage: 23.56, current: 30.119, thrust: 2895, torque: 0.5835, pElec: 709.6, pShaft: 652.1, elecEff: 91.9, sysEff: 4.08 },
        { rpm: 10869, voltage: 23.52, current: 31.852, thrust: 3003, torque: 0.6062, pElec: 749.2, pShaft: 689.9, elecEff: 92.1, sysEff: 4.01 },
        { rpm: 10875, voltage: 23.53, current: 31.873, thrust: 3017, torque: 0.6067, pElec: 750.0, pShaft: 691.0, elecEff: 92.1, sysEff: 4.02 },
      ],
    },
    dynoTestFoc: {
      title: 'FOC controller (sinusoidal), 48 V',
      selectLabel: 'FOC · 10x4.5 · 48 V',
      intro:
        'The same CIANO14 40_20 on the same stand and the same 10x4.5 propeller, driven by a field-oriented (FOC / sinusoidal) controller at 48 V (2026-12-16). The higher bus takes the motor to 14,314 rpm and 5,420 g of thrust at 1.63 kW of shaft power; system efficiency (motor + controller) peaks at 89.0 % and sits on an 88-89 % plateau from about 10,500 rpm.',
      conditions: '10x4.5 (1045) 2-blade propeller · 48 V bus · FOC (sinusoidal)',
      date: '2026-12-16',
      note: 'As above: no temperature, ambient or throttle channel, transient steps. The last step of the sweep (14,449 rpm) was dropped: its torque rose 3.5 % for 0.9 % more rpm, which is a measurement artefact rather than a real efficiency gain. Efficiency below about 3,000 rpm is genuinely low - that is the propeller, not the motor.',
      setup: [
        { label: 'Test bench', value: 'DET G10-10KGF-5 dynamometer' },
        { label: 'Propeller', value: '10x4.5 (1045) 2-blade' },
        { label: 'Controller', value: 'FOC' },
        { label: 'Bus voltage', value: '48 V' },
        { label: 'Signal', value: '50 Hz PWM, 7 pole pairs' },
      ],
      highlights: [
        { label: 'Peak system efficiency', value: '89.0 %', sub: 'at 12,714 rpm, motor + controller' },
        { label: 'Max thrust', value: '5420 g', sub: '14,314 rpm @ 46.7 V' },
        { label: 'Shaft power there', value: '1631 W', sub: '1849 W in, 39.6 A' },
      ],
      points: [
        { rpm: 2525, voltage: 48.05, current: 0.430, thrust: 149, torque: 0.0289, pElec: 20.7, pShaft: 7.7, elecEff: 37.0, sysEff: 7.20 },
        { rpm: 2858, voltage: 48.04, current: 0.541, thrust: 194, torque: 0.0351, pElec: 26.0, pShaft: 10.5, elecEff: 40.4, sysEff: 7.45 },
        { rpm: 3160, voltage: 48.03, current: 0.662, thrust: 236, torque: 0.0433, pElec: 31.8, pShaft: 14.3, elecEff: 45.1, sysEff: 7.41 },
        { rpm: 3478, voltage: 48.03, current: 0.809, thrust: 289, torque: 0.0533, pElec: 38.9, pShaft: 19.4, elecEff: 50.0, sysEff: 7.44 },
        { rpm: 3812, voltage: 48.02, current: 0.988, thrust: 348, torque: 0.0648, pElec: 47.4, pShaft: 25.9, elecEff: 54.5, sysEff: 7.35 },
        { rpm: 4114, voltage: 48.01, current: 1.172, thrust: 409, torque: 0.0759, pElec: 56.3, pShaft: 32.7, elecEff: 58.1, sysEff: 7.27 },
        { rpm: 4447, voltage: 48.00, current: 1.403, thrust: 479, torque: 0.0889, pElec: 67.3, pShaft: 41.4, elecEff: 61.5, sysEff: 7.12 },
        { rpm: 4748, voltage: 47.99, current: 1.636, thrust: 549, torque: 0.1018, pElec: 78.5, pShaft: 50.6, elecEff: 64.5, sysEff: 6.99 },
        { rpm: 5082, voltage: 47.97, current: 1.934, thrust: 630, torque: 0.1171, pElec: 92.8, pShaft: 62.3, elecEff: 67.2, sysEff: 6.79 },
        { rpm: 5400, voltage: 47.96, current: 2.256, thrust: 715, torque: 0.1333, pElec: 108.2, pShaft: 75.4, elecEff: 69.7, sysEff: 6.60 },
        { rpm: 5702, voltage: 47.97, current: 2.588, thrust: 797, torque: 0.1490, pElec: 124.1, pShaft: 88.9, elecEff: 71.6, sysEff: 6.42 },
        { rpm: 6037, voltage: 47.96, current: 2.997, thrust: 893, torque: 0.1671, pElec: 143.7, pShaft: 105.6, elecEff: 73.5, sysEff: 6.21 },
        { rpm: 6338, voltage: 47.97, current: 3.412, thrust: 989, torque: 0.1860, pElec: 163.7, pShaft: 123.4, elecEff: 75.4, sysEff: 6.04 },
        { rpm: 6672, voltage: 47.95, current: 3.920, thrust: 1098, torque: 0.2083, pElec: 188.0, pShaft: 145.6, elecEff: 77.4, sysEff: 5.84 },
        { rpm: 6974, voltage: 47.95, current: 4.401, thrust: 1198, torque: 0.2270, pElec: 211.0, pShaft: 165.8, elecEff: 78.6, sysEff: 5.68 },
        { rpm: 7291, voltage: 47.94, current: 4.953, thrust: 1306, torque: 0.2484, pElec: 237.4, pShaft: 189.7, elecEff: 79.9, sysEff: 5.50 },
        { rpm: 7624, voltage: 47.93, current: 5.636, thrust: 1442, torque: 0.2754, pElec: 270.1, pShaft: 219.9, elecEff: 81.4, sysEff: 5.34 },
        { rpm: 7927, voltage: 47.91, current: 6.301, thrust: 1568, torque: 0.3001, pElec: 301.9, pShaft: 249.1, elecEff: 82.5, sysEff: 5.20 },
        { rpm: 8260, voltage: 47.88, current: 7.131, thrust: 1716, torque: 0.3305, pElec: 341.4, pShaft: 285.8, elecEff: 83.7, sysEff: 5.02 },
        { rpm: 8562, voltage: 47.88, current: 7.843, thrust: 1846, torque: 0.3515, pElec: 375.5, pShaft: 315.1, elecEff: 83.9, sysEff: 4.92 },
        { rpm: 8896, voltage: 47.87, current: 8.766, thrust: 2001, torque: 0.3832, pElec: 419.6, pShaft: 357.0, elecEff: 85.1, sysEff: 4.77 },
        { rpm: 9197, voltage: 47.86, current: 9.675, thrust: 2138, torque: 0.4118, pElec: 463.0, pShaft: 396.6, elecEff: 85.6, sysEff: 4.62 },
        { rpm: 9514, voltage: 47.84, current: 10.719, thrust: 2295, torque: 0.4433, pElec: 512.8, pShaft: 441.7, elecEff: 86.1, sysEff: 4.48 },
        { rpm: 9849, voltage: 47.80, current: 11.845, thrust: 2459, torque: 0.4748, pElec: 566.2, pShaft: 489.7, elecEff: 86.5, sysEff: 4.34 },
        { rpm: 10152, voltage: 47.79, current: 12.955, thrust: 2616, torque: 0.5085, pElec: 619.1, pShaft: 540.6, elecEff: 87.3, sysEff: 4.22 },
        { rpm: 10484, voltage: 47.77, current: 14.366, thrust: 2808, torque: 0.5470, pElec: 686.3, pShaft: 600.5, elecEff: 87.5, sysEff: 4.09 },
        { rpm: 10787, voltage: 47.74, current: 15.811, thrust: 3006, torque: 0.5888, pElec: 754.8, pShaft: 665.1, elecEff: 88.1, sysEff: 3.98 },
        { rpm: 11120, voltage: 47.71, current: 17.266, thrust: 3192, torque: 0.6258, pElec: 823.8, pShaft: 728.8, elecEff: 88.5, sysEff: 3.87 },
        { rpm: 11436, voltage: 47.66, current: 18.660, thrust: 3348, torque: 0.6578, pElec: 889.3, pShaft: 787.8, elecEff: 88.6, sysEff: 3.77 },
        { rpm: 11740, voltage: 47.61, current: 20.459, thrust: 3573, torque: 0.7047, pElec: 974.1, pShaft: 866.3, elecEff: 88.9, sysEff: 3.67 },
        { rpm: 12059, voltage: 47.55, current: 22.248, thrust: 3766, torque: 0.7441, pElec: 1057.9, pShaft: 939.7, elecEff: 88.8, sysEff: 3.56 },
        { rpm: 12374, voltage: 47.45, current: 24.502, thrust: 4034, torque: 0.7979, pElec: 1162.6, pShaft: 1033.9, elecEff: 88.9, sysEff: 3.47 },
        { rpm: 12714, voltage: 47.36, current: 26.389, thrust: 4222, torque: 0.8358, pElec: 1249.8, pShaft: 1112.8, elecEff: 89.0, sysEff: 3.38 },
        { rpm: 13012, voltage: 47.30, current: 28.409, thrust: 4390, torque: 0.8709, pElec: 1343.7, pShaft: 1186.6, elecEff: 88.3, sysEff: 3.27 },
        { rpm: 13331, voltage: 47.16, current: 30.810, thrust: 4634, torque: 0.9214, pElec: 1453.0, pShaft: 1286.4, elecEff: 88.5, sysEff: 3.19 },
        { rpm: 13665, voltage: 47.05, current: 33.430, thrust: 4877, torque: 0.9685, pElec: 1572.9, pShaft: 1385.9, elecEff: 88.1, sysEff: 3.10 },
        { rpm: 13964, voltage: 46.87, current: 36.437, thrust: 5159, torque: 1.0290, pElec: 1707.8, pShaft: 1504.6, elecEff: 88.1, sysEff: 3.02 },
        { rpm: 14314, voltage: 46.69, current: 39.594, thrust: 5420, torque: 1.0881, pElec: 1848.6, pShaft: 1631.1, elecEff: 88.2, sysEff: 2.93 },
      ],
    },
  },
  {
    slug: 'ciano-150-30',
    sku: 'CIANO42 150_30',
    title: 'CIANO42 150_30 — Mid-Range Aviation Motor',
    price: '€1,000.00',
    imageUrl: '/ciano28-150-30.webp',
    category: 'Air-cooled',
    technology: 'AeroStator Core',
    power: '15 kW',
    status: 'Made to order (~2 months)',
    description: 'The CIANO42 150_30 delivers 8 kW of continuous power (14.4 kW peak) in an open-frame construction, with IP65 sealing available as an option. Built on the AeroStator Core platform with rectangular copper windings, it achieves the highest torque-to-weight ratio in its class — purpose-built for demanding UAV and light aviation applications.',
    applications: 'Heavy-lift UAVs, light manned aircraft, marine propulsion. Compatible with 55″–65″ propellers.',
    kvOptions: ['KV 43'],
    voltageOptions: ['47–76 V (18S LiPo)'],
    specs: [
      { label: 'SKU', value: 'CIANO42 150_30' },
      { label: 'Configuration', value: '42 Poles / 36 Slots' },
      { label: 'KV', value: '43 rpm/V' },
      { label: 'Torque Constant (Kt)', value: '0.22 Nm/A' },
      { label: 'Voltage', value: '47–76 V (18S LiPo)' },
      { label: 'Cooling', value: 'Air' },
      { label: 'Protection', value: 'Open frame' },
      { label: 'Dimensions (D×L)', value: '150 × 64 mm' },
      { label: 'Weight', value: '3 kg' },
      { label: 'Max Temperature', value: '150 °C' },
      { label: 'Warranty', value: '1 year' },
    ],
    performanceSpecs: {
      // Not shaft power over input power like the rows above it: that is the
      // drive with its controller, 85.9 % and 85.2 %.
      efficiencyLabel: 'Efficiency (motor alone)',
      powerKind: 'input',
      continuous: {
        power: '8,104 W',
        shaftPower: '≈6,960 W',
        torque: '29 Nm',
        speed: '2,293 rpm',
        current: '108 A',
        efficiency: '90.3%',
        thrust: '48.8 kg',
      },
      peak: {
        power: '14,405 W',
        shaftPower: '12,280 W',
        torque: '43.4 Nm',
        speed: '2,700 rpm',
        current: '211 A',
        efficiency: '92.3%',
        thrust: '67.2 kg',
      },
    },
    dynoTest: {
      intro: 'Propeller-dynamometer sweep of the CIANO42 150_30 on a 56″ propeller — sustaining ~49 kg of continuous thrust at 8.1 kW, with system efficiency (motor + controller) peaking at 86.6 % and the motor alone at 92.3 %.',
      conditions: '56″ propeller · high-voltage bus · ambient 26 °C',
      note: 'System efficiency in the table is electric → shaft (drive, includes the controller); the motor alone peaks at 92.3 %. The continuous point (≈49 kg @ 8.1 kW) was measured at 74.9 V.',
      setup: [
        { label: 'Propeller', value: '56″' },
        { label: 'Bus voltage', value: '~70 V sweep / 74.9 V continuous' },
        { label: 'Ambient', value: '26 °C / 56 % RH' },
        { label: 'Motor weight', value: '3.0 kg' },
      ],
      highlights: [
        { label: 'Continuous thrust', value: '48.8 kg', sub: '8.1 kW · 2,293 rpm · motor η 90.3 %' },
        { label: 'Peak thrust', value: '67.2 kg', sub: '14.4 kW · 2,700 rpm' },
        { label: 'Peak system efficiency', value: '86.6 %', sub: 'motor alone 92.3 %' },
      ],
      points: [
        { rpm: 1200, voltage: 70.2, current: 19.09, thrust: 12604, torque: 8.54, temp: 25.5, pElec: 1340.1, pShaft: 1073.2, elecEff: 80.1, sysEff: 9.40 },
        { rpm: 1470, voltage: 70.1, current: 34.40, thrust: 19474, torque: 13.18, temp: 27.0, pElec: 2411.4, pShaft: 2028.9, elecEff: 84.1, sysEff: 8.10 },
        { rpm: 1680, voltage: 69.8, current: 49.59, thrust: 25824, torque: 16.68, temp: 29.3, pElec: 3461.4, pShaft: 2934.5, elecEff: 84.8, sysEff: 7.50 },
        { rpm: 1860, voltage: 69.7, current: 67.74, thrust: 33150, torque: 20.71, temp: 33.0, pElec: 4721.5, pShaft: 4033.9, elecEff: 85.4, sysEff: 7.00 },
        { rpm: 2010, voltage: 69.5, current: 87.27, thrust: 39189, torque: 24.96, temp: 37.5, pElec: 6065.3, pShaft: 5253.7, elecEff: 86.6, sysEff: 6.50 },
        { rpm: 2220, voltage: 68.7, current: 115.93, thrust: 45660, torque: 29.49, temp: 41.4, pElec: 7964.4, pShaft: 6855.8, elecEff: 86.1, sysEff: 5.70 },
        { rpm: 2400, voltage: 68.4, current: 150.24, thrust: 54736, torque: 35.10, temp: 47.8, pElec: 10276.4, pShaft: 8821.6, elecEff: 85.8, sysEff: 5.30 },
        { rpm: 2640, voltage: 67.4, current: 208.72, thrust: 66254, torque: 42.84, temp: 56.4, pElec: 14067.7, pShaft: 11843.6, elecEff: 84.2, sysEff: 4.70 },
        { rpm: 2700, voltage: 68.3, current: 210.91, thrust: 67174, torque: 43.43, temp: 57.1, pElec: 14405.2, pShaft: 12279.5, elecEff: 85.2, sysEff: 4.70 },
      ],
    },
  },
  {
    slug: '5-kw-air-cooled-electric-motor',
    sku: 'CIAG 125_25',
    title: '5 kW air-cooled electric motor CIAG 125_25',
    price: '€1,500.00',
    imageUrl: '/CIAG_125_25_2025-Apr-17_04-52-17PM-000_CustomizedView3927969501-768x576.png',
    category: 'Air-cooled',
    technology: 'Classic',
    power: '5 kW',
    status: 'Made to order (~2 months)',
    description: 'Compact 5 kW continuous power fully sealed IP65 PMSM motor with air cooling. Patented construction delivers outstanding torque density for lightweight drone and UAV applications.',
    applications: 'Ideal for drone applications. Compatible with small to mid-size propellers.',
    kvOptions: ['KV 37', 'KV 74'],
    voltageOptions: ['50V–120V'],
    specs: [
      { label: 'SKU', value: 'CIAG 125_25' },
      { label: 'Motor Type', value: 'PMSM' },
      { label: 'Continuous Power', value: '5 kW @ 4000 rpm' },
      { label: 'Peak Power', value: '8 kW @ 5000 rpm' },
      { label: 'KV', value: '36 / 74 rpm/V' },
      { label: 'DC Voltage', value: '50V – 120V' },
      { label: 'Weight', value: '2.2 kg' },
      { label: 'Protection', value: 'IP65' },
      { label: 'Cooling', value: 'Air' },
      { label: 'Sensor', value: 'PT1000' },
      { label: 'Warranty', value: '1 year' },
    ],
  },
  {
    slug: '12-kw-air-cooled-electric-motor',
    sku: 'CIAG 150_40',
    title: '12 kW air-cooled electric motor',
    price: '€2,000.00',
    imageUrl: '/12-kW-electric-motor-150-40-600x600-1-300x300.webp',
    category: 'Air-cooled',
    technology: 'Classic',
    power: '12 kW',
    status: 'In stock (Slovenia warehouse)',
    description: '12 kW continuous power fully sealed IP65 PMSM motor with air cooling. Utilizes grain-oriented steel and rectangular copper wire for superior efficiency.',
    applications: 'Designed for large drone applications. Compatible with 60″–63″ propellers.',
    kvOptions: ['KV 8.5', 'KV 17', 'KV 34'],
    voltageOptions: ['100V', '200V', '400V'],
    specs: [
      { label: 'SKU', value: 'CIAG 150_40' },
      { label: 'Motor Type', value: 'PMSM' },
      { label: 'Continuous Power', value: '12 kW @ 2000 rpm' },
      { label: 'Peak Power', value: '15 kW @ 2500 rpm' },
      { label: 'Continuous Torque', value: '58 Nm' },
      { label: 'Peak Torque', value: '95 Nm' },
      { label: 'KV', value: '8.5 / 17 / 34 rpm/V' },
      { label: 'DC Voltage', value: '100V / 200V / 400V' },
      { label: 'Weight', value: '4.9 kg' },
      { label: 'Protection', value: 'IP65' },
      { label: 'Cooling', value: 'Air' },
      { label: 'Sensor', value: 'Sensorless' },
      { label: 'Warranty', value: '1 year' },
    ],
  },
  {
    slug: '13-kw-air-cooled-electric-motor',
    sku: 'CIAG 200_30',
    title: '13 kW air-cooled electric motor',
    price: '€2,500.00',
    imageUrl: '/20-kW-electric-motor-200-30-600x600-1-300x300.webp',
    category: 'Air-cooled',
    technology: 'Classic',
    power: '13 kW',
    status: 'Made to order (~2 months)',
    description: '13 kW continuous power fully sealed IP65 PMSM motor with air cooling. High efficiency design with customizable voltage range for heavy drone applications.',
    applications: 'Ideal for high efficiency big drone applications. Compatible with 65″–73″ propellers.',
    kvOptions: ['KV 4', 'KV 8'],
    voltageOptions: ['400V', '800V'],
    specs: [
      { label: 'SKU', value: 'CIAG 200_30' },
      { label: 'Motor Type', value: 'PMSM' },
      { label: 'Continuous Power', value: '13 kW @ 1600 rpm' },
      { label: 'Peak Power', value: '20 kW @ 2000 rpm' },
      { label: 'Continuous Torque', value: '78 Nm' },
      { label: 'Peak Torque', value: '96 Nm' },
      { label: 'KV', value: '4 / 8 rpm/V' },
      { label: 'DC Voltage', value: '400V / 800V' },
      { label: 'Weight', value: '7 kg' },
      { label: 'Protection', value: 'IP65' },
      { label: 'Cooling', value: 'Air' },
      { label: 'Sensor', value: 'Sensorless' },
      { label: 'Warranty', value: '1 year' },
    ],
  },
  {
    slug: '20-kw-air-cooled-electric-motor',
    sku: 'CIAG 200_45',
    title: '20 kW air-cooled electric motor',
    price: '€3,000.00',
    imageUrl: '/20-kW-electric-motor-200-45-600x600-1-300x300.webp',
    category: 'Air-cooled',
    technology: 'Classic',
    power: '20 kW',
    status: 'Made to order (~2 months)',
    description: '20 kW continuous power fully sealed IP65 PMSM motor with air cooling. Robust design for demanding aviation and drone applications with high peak torque output.',
    applications: 'Ideal for big drone applications. Compatible with 70″–73″ propellers.',
    kvOptions: ['KV 5', 'KV 10'],
    voltageOptions: ['400V', '800V'],
    specs: [
      { label: 'SKU', value: 'CIAG 200_45' },
      { label: 'Motor Type', value: 'PMSM' },
      { label: 'Continuous Power', value: '20 kW @ 2000 rpm' },
      { label: 'Peak Power', value: '40 kW @ 2400 rpm' },
      { label: 'Continuous Torque', value: '96 Nm' },
      { label: 'Peak Torque', value: '160 Nm' },
      { label: 'KV', value: '5 / 10 rpm/V' },
      { label: 'DC Voltage', value: '400V / 800V' },
      { label: 'Weight', value: '10 kg' },
      { label: 'Protection', value: 'IP65' },
      { label: 'Cooling', value: 'Air' },
      { label: 'Sensor', value: 'Sensorless' },
      { label: 'Warranty', value: '1 year' },
    ],
  },
  {
    slug: '50-kw-air-cooled-electric-motor',
    sku: 'CIAG 250_50',
    title: '50 kW air-cooled electric motor',
    price: '€4,000.00',
    imageUrl: '/50-kW-electric-motor-200-50-600x600-1-300x300.webp',
    category: 'Air-cooled',
    technology: 'Classic',
    power: '50 kW',
    status: 'Made to order (~2 months)',
    description: '50 kW continuous power fully sealed IP65 PMSM motor with air cooling. High-power solution for large UAVs and small aircraft with exceptional torque density.',
    applications: 'Ideal for big drone and small aircraft applications. Compatible with 70″–82″ propellers.',
    kvOptions: ['KV 4.3', 'KV 8.6'],
    voltageOptions: ['400V', '800V'],
    specs: [
      { label: 'SKU', value: 'CIAG 250_50' },
      { label: 'Motor Type', value: 'PMSM' },
      { label: 'Continuous Power', value: '50 kW @ 2000 rpm' },
      { label: 'Peak Power', value: '75 kW @ 2400 rpm' },
      { label: 'Continuous Torque', value: '239 Nm' },
      { label: 'Peak Torque', value: '298 Nm' },
      { label: 'KV', value: '4.3 / 8.6 rpm/V' },
      { label: 'DC Voltage', value: '400V / 800V' },
      { label: 'Weight', value: '18 kg' },
      { label: 'Protection', value: 'IP65' },
      { label: 'Cooling', value: 'Air' },
      { label: 'Sensor', value: 'Sensorless' },
      { label: 'Warranty', value: '1 year' },
    ],
  },
  {
    slug: 'liquid-cooled-50-kw-electric-motor',
    sku: 'CILG 200_50',
    title: '50 kW liquid-cooled electric motor',
    price: '€5,000.00',
    imageUrl: '/Liquid-cooled-50-kW-electric-motor-600x600-1-300x300.webp',
    category: 'Liquid-cooled',
    technology: 'Classic',
    power: '50 kW',
    status: 'Made to order (~2 months)',
    description: '50 kW continuous power fully sealed IP65 PMSM motor with liquid cooling system. Magnetic encoder for precise FOC control. Ideal for continuous heavy-duty operations.',
    applications: 'Ideal for big drone and marine applications. Customizable voltage from 200V to 400V.',
    kvOptions: ['KV 11', 'KV 22'],
    voltageOptions: ['200V', '400V'],
    specs: [
      { label: 'SKU', value: 'CILG 200_50' },
      { label: 'Motor Type', value: 'PMSM' },
      { label: 'Continuous Power', value: '50 kW @ 4000 rpm' },
      { label: 'Peak Power', value: '75 kW @ 4000 rpm' },
      { label: 'Continuous Torque', value: '120 Nm' },
      { label: 'Peak Torque', value: '180 Nm' },
      { label: 'KV', value: '11 / 22 rpm/V' },
      { label: 'DC Voltage', value: '200V / 400V' },
      { label: 'Weight', value: '12 kg' },
      { label: 'Protection', value: 'IP65' },
      { label: 'Cooling', value: 'Liquid' },
      { label: 'Sensor', value: 'Encoder' },
      { label: 'Warranty', value: '1 year' },
    ],
  },
  {
    slug: '110-kw-liquid-cooled-electric-motor',
    sku: 'CILG 250_50',
    title: '110 kW liquid-cooled electric motor',
    price: '€7,000.00',
    imageUrl: '/110-kW-liquid-cooled-electric-motor-250-50-600x600-1-300x300.webp',
    category: 'Liquid-cooled',
    technology: 'Classic',
    power: '110 kW',
    status: 'Made to order (~2 months)',
    description: '110 kW continuous power fully sealed IP65 PMSM motor with liquid cooling. Industrial-grade performance for high-power aircraft and heavy marine vessels.',
    applications: 'Ideal for big drone and marine applications. Voltage configurable from 400V to 800V.',
    kvOptions: ['KV 7', 'KV 14'],
    voltageOptions: ['400V', '800V'],
    specs: [
      { label: 'SKU', value: 'CILG 250_50' },
      { label: 'Motor Type', value: 'PMSM' },
      { label: 'Continuous Power', value: '110 kW @ 4000 rpm' },
      { label: 'Peak Power', value: '150 kW @ 4000 rpm' },
      { label: 'Continuous Torque', value: '350 Nm' },
      { label: 'Peak Torque', value: '400 Nm' },
      { label: 'KV', value: '7 / 14 rpm/V' },
      { label: 'DC Voltage', value: '400V / 800V' },
      { label: 'Weight', value: '20 kg' },
      { label: 'Protection', value: 'IP65' },
      { label: 'Cooling', value: 'Liquid' },
      { label: 'Sensor', value: 'Encoder' },
      { label: 'Warranty', value: '1 year' },
    ],
  },
  {
    slug: '170-kw-liquid-cooled-electric-motor',
    sku: 'CILG 300_70',
    title: '170 kW liquid-cooled electric motor',
    price: '€11,000.00',
    imageUrl: '/170-kW-liquid-cooled-electric-motor-300-70-600x600-1-300x300.webp',
    category: 'Liquid-cooled',
    technology: 'Classic',
    power: '170 kW',
    status: 'Made to order (~2 months)',
    description: '170 kW continuous power fully sealed IP65 PMSM motor with liquid cooling. Our most powerful motor — the pinnacle of eMotres engineering for full-scale electric aircraft and heavy marine propulsion.',
    applications: 'Ideal for big drone and marine applications. Voltage configurable from 400V to 800V.',
    kvOptions: ['KV 6', 'KV 12'],
    voltageOptions: ['400V', '800V'],
    specs: [
      { label: 'SKU', value: 'CILG 300_70' },
      { label: 'Motor Type', value: 'PMSM' },
      { label: 'Continuous Power', value: '170 kW @ 4000 rpm' },
      { label: 'Peak Power', value: '250 kW @ 4000 rpm' },
      { label: 'Continuous Torque', value: '670 Nm' },
      { label: 'Peak Torque', value: '700 Nm' },
      { label: 'KV', value: '6 / 12 rpm/V' },
      { label: 'DC Voltage', value: '400V / 800V' },
      { label: 'Weight', value: '38 kg' },
      { label: 'Protection', value: 'IP65' },
      { label: 'Cooling', value: 'Liquid' },
      { label: 'Sensor', value: 'Encoder' },
      { label: 'Warranty', value: '1 year' },
    ],
  },
];

export function getProductBySlug(slug: string): Product | undefined {
  return products.find(p => p.slug === slug);
}

/**
 * Look a product up by the SKU the shop uses. The cart stores SKUs, not
 * slugs, because the SKU is what shop-service and the ERP agree on — the slug
 * is a URL that may be renamed for SEO without anything else noticing.
 */
export function getProductBySku(sku: string): Product | undefined {
  return products.find(p => p.sku === sku);
}
