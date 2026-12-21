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
  /** Keep the value in the data table but leave it out of the efficiency chart (measurement outlier). */
  effChartOutlier?: boolean;
}

export interface DynoTest {
  title?: string;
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
  /** Standard motor designation, e.g. "CIANO14 40_12 7F2SY". Shown on the product page when set. */
  designation?: string;
  title: string;
  price: string;
  priceBadge?: string;
  priceNote?: string;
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
  /** Item code in the ERP, used to look up stock and to write the order line. */
  erpSku?: string;
  /**
   * Packed parcel, needed to quote a carrier rate before payment (spec §5).
   *
   * Gross weight is the bare motor plus 20 g of packaging — the owner's rule
   * of 2026-12-21 («вес голого мотора + 20 г упаковка»). The bare weight is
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
  };
  imageUrl: string;
  category: 'Air-cooled' | 'Liquid-cooled';
  technology: 'AeroStator Core' | 'Classic';
  power: string;
  status: string;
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
    priceComingSoon: 'Series price €60 — coming soon at production volume.',
    keyClaim: '8.1 kW/kg continuous shaft power (1,014 W for 30 min, independent test) — about 3× the continuous power of a standard 3115-class motor (e.g. T-Motor V3115 or Hobbywing).',
    inStock: false, // → set true + add stripePaymentLink to sell CIANO14 directly (see src/lib/store.ts)
    // €100 NET, excluding VAT — the shop adds VAT on top (owner, 2026-12-21:
    // the price pair is 40_12 €100 / 40_20 €150).
    priceNetEur: 100,
    // 0.125 kg bare (see specs below) + 20 g packaging = 0.145 kg gross.
    // The box holds a 40 mm Ø x 47 mm motor with padding on every side; it is
    // the same carton for both 40-series motors.
    packaging: { weightKg: 0.145, lengthMm: 100, widthMm: 100, heightMm: 90 },
    imageUrl: '/ciano14-40-12-v2.png',
    category: 'Air-cooled',
    technology: 'AeroStator Core',
    // Peak electrical power measured on the dynamometer (1402 W at 14,524 rpm,
    // see dynoTest below). Was "4 kW", which matched neither the bench sweep nor
    // the continuous shaft figure in keyClaim. Corrected by the owner 2026-12-21.
    power: '1.4 kW',
    status: 'Pre-production samples — ready within one month',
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
      { label: 'Dimensions (D×L)', value: '40 × 47 mm' },
      { label: 'Weight', value: '0.125 kg' },
      { label: 'Max winding temperature', value: '150 °C recommended continuous · insulation class 220 °C' },
      { label: 'Warranty', value: '1 year' },
    ],
    performanceSpecs: {
      powerKind: 'input',
      note: 'Power, current and efficiency in this table are from the BLDC-ESC bench sweep; power is electrical input (DC current × bus voltage), shaft power = torque × speed. Independent measurement (FOURnamics, nCTRL ESC, 24.6 V / 55 A): 1,014 W continuous shaft power held for 30 minutes — 8.11 kW/kg.',
      continuous: {
        power: '1,038 W',
        shaftPower: '≈767 W',
        torque: '0.56 Nm',
        speed: '13,081 rpm',
        current: '44 A',
        efficiency: '74.2%',
        thrust: '3,455 g',
      },
      peak: {
        power: '1,402 W',
        shaftPower: '≈1,065 W',
        torque: '0.70 Nm',
        speed: '14,524 rpm',
        current: '62 A',
        efficiency: '76.9%',
        thrust: '4,304 g',
      },
    },
    dynoTest: {
      title: 'BLDC controller (trapezoidal)',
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
      intro:
        'Benchmarked together with FOURnamics GmbH on their test bench, driven by their nCTRL ESC on a 2-blade AERONAUT 12×5 propeller at 6S (2026-08-12). Peak system efficiency (motor + ESC) reaches 93.6 % — the best figure measured on the CIANO14 so far — and max thrust climbs to 5,764 g.',
      conditions: 'AERONAUT 12×5 · 2-blade propeller · 24.5 V (6S) · FOURnamics nCTRL ESC',
      date: '2026-08-12',
      note: 'Full bench sweep shown. At light load (below 60 % throttle) the bench’s electrical-power channel under-read (P elec at or below shaft power), so system efficiency is not shown for those rows; the 60 % reading stays in the table but is left out of the efficiency chart as an outlier. Current is derived from electric power at the 24.5 V bus.',
      setup: [
        { label: 'Test bench', value: 'FOURnamics test bench' },
        { label: 'ESC', value: 'FOURnamics nCTRL (FOC)' },
        { label: 'Propeller', value: 'AERONAUT 12×5 · 2-blade' },
        { label: 'Bus voltage', value: '24.5 V (6S)' },
      ],
      highlights: [
        { label: 'Peak system efficiency', value: '93.6 %', sub: 'at 60 % throttle / 10.3k rpm' },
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
        { throttle: 60, rpm: 10309, voltage: 24.5, current: 24.0, thrust: 2964, torque: 0.51, pElec: 588, pShaft: 551, elecEff: 93.6, sysEff: 5.04, effChartOutlier: true },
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
    // 0.18 kg bare (see specs below) + 20 g packaging = 0.20 kg gross. The same
    // carton as the 40_12: the stack is 8 mm longer, which the padding absorbs.
    packaging: { weightKg: 0.20, lengthMm: 100, widthMm: 100, heightMm: 90 },
    imageUrl: '/ciano14-40-20.png',
    category: 'Air-cooled',
    technology: 'AeroStator Core',
    power: '1.11 kW',
    status: 'Pre-production samples — ready within one month',
    description: 'The CIANO14 40_20 is the longer-stack version of the CIANO14 40_12: the same 40 mm, 14-pole / 12-slot AeroStator Core motor with a 20 mm stack instead of 12 mm, for 1.11 kW at the rated point and 1.42 kW at the peak point (simulation, bench test pending).',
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
      { label: 'Max winding temperature', value: '150 °C recommended continuous · insulation class 220 °C' },
      { label: 'Warranty', value: '1 year' },
    ],
    // Simulation values from the application (die "CIANO14 40 new", configuration L20, coupled EM-thermal points of
    // 2026-10-19): motor only, phase current RMS. No bench sweep of the 40_20 yet, so no thrust row.
    performanceSpecs: {
      currentLabel: 'Phase current (RMS)',
      efficiencyLabel: 'Efficiency (motor, simulation)',
      powerKind: 'shaftSim',
      torqueSim: true,
      continuous: {
        power: '1,110 W',
        torque: '0.82 Nm',
        speed: '13,000 rpm',
        current: '37 A',
        efficiency: '92.8%',
      },
      peak: {
        power: '1,420 W',
        torque: '0.94 Nm',
        speed: '14,400 rpm',
        current: '42 A',
        efficiency: '92.5%',
      },
    },
  },
  {
    slug: 'ciano-150-30',
    sku: 'CIANO42 150_30',
    title: 'CIANO42 150_30 — Mid-Range Aviation Motor',
    price: '€1,000.00',
    imageUrl: '/ciano28-150-30.png',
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
