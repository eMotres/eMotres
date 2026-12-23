'use client';

/**
 * Every bench test of one motor, in one block.
 *
 * The page used to stack a full section per test — three of them on the
 * CIANO14 40_12, each with four charts and its own 40-row table. That is a lot
 * of screen for data nobody can compare: to see what the FOC controller does
 * to efficiency you had to scroll between two charts a page apart.
 *
 * Now there is one chart and one table, and two dropdowns: which test
 * (controller + propeller + bus voltage) and which quantity to plot. Switching
 * either redraws in place, so two tests are compared by flicking between them
 * with the axes unchanged.
 */

import { useState } from 'react';
import { DynoTest } from '@/lib/products';
import type { Locale } from '@/i18n/dictionaries';
import DynoChart from '@/components/DynoChart';

const strings = {
  en: {
    heading: 'Test Results',
    pickTest: 'Test',
    pickChart: 'Chart',
    hover: ' Hover over the chart or tap it to read the values at each point.',
    throttle: 'Throttle',
    thrust: 'Thrust (g)',
    torque: 'Torque (N·m)',
    temp: 'Temp (°C)',
    pElec: 'P elec (W)',
    pShaft: 'P shaft (W)',
    sysEff: 'Sys eff (%)',
    thrustEff: 'Thrust eff (gf/W)',
    chartSysEff: 'System efficiency (%) — motor + controller',
    chartThrustEff: 'Thrust efficiency (gf/W)',
    chartTorque: 'Shaft torque (N·m)',
    chartPower: 'Electric power (W)',
    footnote:
      'System efficiency = shaft power / electric power — measured at the bus, so it includes the controller (motor + ESC), not the motor alone. Thrust efficiency = thrust / electric power. Peak system-efficiency point highlighted.',
    setup: ' Setup:',
  },
  sl: {
  "heading": "Rezultati preskusov",
  "pickTest": "Preskus",
  "pickChart": "Graf",
  "hover": " Za prikaz vrednosti posamezne točke pomaknite kazalec na graf ali se ga dotaknite.",
  "throttle": "Plin",
  "thrust": "Potisk (g)",
  "torque": "Navor (N·m)",
  "temp": "Temp. (°C)",
  "pElec": "P elektr. (W)",
  "pShaft": "P gredi (W)",
  "sysEff": "Izkor. sistema (%)",
  "thrustEff": "Učink. potiska (gf/W)",
  "chartSysEff": "Izkoristek sistema (%) — motor + krmilnik",
  "chartThrustEff": "Učinkovitost potiska (gf/W)",
  "chartTorque": "Navor na gredi (N·m)",
  "chartPower": "Električna moč (W)",
  "footnote": "Izkoristek sistema = moč na gredi / električna moč — merjeno na enosmernem vodilu, zato vključuje krmilnik (motor + ESC), ne le motorja. Učinkovitost potiska = potisk / električna moč. Točka najvišjega izkoristka sistema je poudarjena.",
  "setup": " Postavitev:"
},
  zh: {
    heading: '测试结果',
    pickTest: '测试',
    pickChart: '图表',
    hover: ' 将鼠标悬停在图表上或点按图表，即可读取各点的数值。',
    throttle: '油门',
    thrust: '推力 (g)',
    torque: '扭矩 (N·m)',
    temp: '温度 (°C)',
    pElec: '电功率 (W)',
    pShaft: '轴功率 (W)',
    sysEff: '系统效率 (%)',
    thrustEff: '推力效率 (gf/W)',
    chartSysEff: '系统效率 (%) —— 电机 + 控制器',
    chartThrustEff: '推力效率 (gf/W)',
    chartTorque: '轴端扭矩 (N·m)',
    chartPower: '电功率 (W)',
    footnote:
      '系统效率 = 轴功率 / 电功率 —— 在母线端测量，因此包含控制器（电机 + 电调），而非电机单体效率。推力效率 = 推力 / 电功率。系统效率峰值点已高亮显示。',
    setup: ' 测试配置：',
  },
} as const;

type MetricKey = 'elecEff' | 'sysEff' | 'torque' | 'pElec';

// The browser's own caret: a hand-drawn one has to be positioned, and a
// mispositioned arrow beside a <select> looks like a bug, which it was.
const SELECT_CLASS =
  'w-full sm:w-auto bg-surface-primary border border-border rounded-lg ' +
  'px-3 py-2 text-base sm:text-sm font-semibold text-text-primary cursor-pointer ' +
  'hover:border-brand focus:outline-none focus:ring-2 focus:ring-brand/40';

export default function DynoTests({ tests, locale = 'en' }: { tests: DynoTest[]; locale?: Locale }) {
  const t = strings[locale];
  const [testIndex, setTestIndex] = useState(0);
  const [metric, setMetric] = useState<MetricKey>('elecEff');

  const test = tests[Math.min(testIndex, tests.length - 1)];

  const effVals = test.points.map((p) => p.elecEff).filter((v): v is number => v != null);
  const peakEff = effVals.length ? Math.max(...effVals) : null;
  const hasThrottle = test.points.some((p) => p.throttle != null);
  const hasTemp = test.points.some((p) => p.temp != null);
  const maxTorque = Math.max(...test.points.map((p) => p.torque));
  const torqueDec = maxTorque >= 10 ? 1 : 3; // table
  const torqueYDec = maxTorque >= 10 ? 0 : 1; // chart axis
  const torqueTipDec = maxTorque >= 10 ? 1 : 3; // chart tooltip

  // Thrust efficiency is the one quantity that belongs against thrust, not rpm.
  const charts: Record<MetricKey, React.ComponentProps<typeof DynoChart>> = {
    elecEff: { points: test.points, xKey: 'rpm', yKey: 'elecEff', title: t.chartSysEff, xUnit: 'rpm', yUnit: '%', xAxis: 'rpm', yDecimals: 0, tipDecimals: 1, locale },
    sysEff: { points: test.points, xKey: 'thrust', yKey: 'sysEff', title: t.chartThrustEff, xUnit: 'g', yUnit: 'gf/W', xAxis: 'int', yDecimals: 0, tipDecimals: 2, locale },
    torque: { points: test.points, xKey: 'rpm', yKey: 'torque', title: t.chartTorque, xUnit: 'rpm', yUnit: 'N·m', xAxis: 'rpm', yDecimals: torqueYDec, tipDecimals: torqueTipDec, locale },
    pElec: { points: test.points, xKey: 'rpm', yKey: 'pElec', title: t.chartPower, xUnit: 'rpm', yUnit: 'W', xAxis: 'rpm', yDecimals: 0, tipDecimals: 1, locale },
  };

  const metricOptions: { key: MetricKey; label: string }[] = [
    { key: 'elecEff', label: t.chartSysEff },
    { key: 'sysEff', label: t.chartThrustEff },
    { key: 'torque', label: t.chartTorque },
    { key: 'pElec', label: t.chartPower },
  ];

  const cols = [
    ...(hasThrottle ? [t.throttle] : []),
    'RPM',
    'V',
    'A',
    t.thrust,
    t.torque,
    ...(hasTemp ? [t.temp] : []),
    t.pElec,
    t.pShaft,
    t.sysEff,
    t.thrustEff,
  ];

  return (
    <section className="mb-16">
      <div className="border-b border-surface-tertiary mb-6">
        <span className="inline-block border-b-2 border-brand text-brand font-semibold pb-3 text-sm uppercase tracking-wider">
          {t.heading}
        </span>
      </div>

      {/* The two dropdowns */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        {tests.length > 1 && (
          <label className="block">
            <span className="block text-xs font-semibold text-text-secondary mb-1">{t.pickTest}</span>
            <select
              className={SELECT_CLASS}
              value={testIndex}
              onChange={(e) => setTestIndex(Number(e.target.value))}
            >
              {tests.map((x, i) => (
                <option key={i} value={i}>
                  {x.selectLabel ?? x.title ?? `#${i + 1}`}
                </option>
              ))}
            </select>
          </label>
        )}

        <label className="block">
          <span className="block text-xs font-semibold text-text-secondary mb-1">{t.pickChart}</span>
          <select
            className={SELECT_CLASS}
            value={metric}
            onChange={(e) => setMetric(e.target.value as MetricKey)}
          >
            {metricOptions.map((m) => (
              <option key={m.key} value={m.key}>
                {m.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <p className="text-sm text-text-secondary mb-6 max-w-3xl">
        {test.intro}
        {t.hover}
      </p>

      {test.link && (
        <p className="text-sm mb-6 -mt-3">
          <a
            href={test.link.url}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-brand hover:underline"
          >
            {test.link.label} ↗
          </a>
        </p>
      )}

      {/* Highlights */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-8">
        {test.highlights.map((h) => (
          <div key={h.label} className="bg-surface-secondary rounded-xl border border-border p-4">
            <div className="text-2xl font-extrabold text-brand">{h.value}</div>
            <div className="text-xs font-semibold text-text-primary mt-1">{h.label}</div>
            {h.sub && <div className="text-xs text-text-secondary mt-0.5">{h.sub}</div>}
          </div>
        ))}
      </div>

      {/* The one chart. Capped in width: full-bleed, a 360x224 drawing is
          blown up to about twice the size it was drawn for. */}
      <div className="mb-8 max-w-2xl">
        <DynoChart {...charts[metric]} />
      </div>

      {/* The one table */}
      <div className="rounded-xl border border-border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm whitespace-nowrap">
            <thead>
              <tr className="bg-surface-secondary text-text-secondary">
                {cols.map((h) => (
                  <th key={h} className="px-3 py-2.5 text-right font-semibold first:text-left">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {test.points.map((p, i) => {
                const peak = p.elecEff != null && p.elecEff === peakEff;
                return (
                  <tr key={i} className={peak ? 'bg-brand/10' : i % 2 ? 'bg-surface-secondary' : 'bg-surface-primary'}>
                    {hasThrottle && (
                      <td className="px-3 py-2 text-left font-semibold text-text-primary">{p.throttle}{locale === 'sl' ? ' %' : '%'}</td>
                    )}
                    <td className="px-3 py-2 text-right text-text-primary first:text-left first:font-semibold">{p.rpm.toLocaleString(locale === 'sl' ? 'sl-SI' : 'en-US')}</td>
                    <td className="px-3 py-2 text-right text-text-secondary">{p.voltage.toFixed(2).replace('.', locale === 'sl' ? ',' : '.')}</td>
                    <td className="px-3 py-2 text-right text-text-secondary">{p.current.toFixed(2).replace('.', locale === 'sl' ? ',' : '.')}</td>
                    <td className="px-3 py-2 text-right text-text-primary">{p.thrust.toLocaleString(locale === 'sl' ? 'sl-SI' : 'en-US')}</td>
                    <td className="px-3 py-2 text-right text-text-primary">{p.torque.toFixed(torqueDec).replace('.', locale === 'sl' ? ',' : '.')}</td>
                    {hasTemp && (
                      <td className="px-3 py-2 text-right text-text-secondary">{p.temp != null ? p.temp.toFixed(1).replace('.', locale === 'sl' ? ',' : '.') : '—'}</td>
                    )}
                    <td className="px-3 py-2 text-right text-text-primary">{p.pElec.toFixed(1).replace('.', locale === 'sl' ? ',' : '.')}</td>
                    <td className="px-3 py-2 text-right text-text-secondary">{p.pShaft.toFixed(1).replace('.', locale === 'sl' ? ',' : '.')}</td>
                    <td className="px-3 py-2 text-right font-semibold text-brand">{p.elecEff != null ? p.elecEff.toFixed(1).replace('.', locale === 'sl' ? ',' : '.') : '—'}</td>
                    <td className="px-3 py-2 text-right text-text-primary">{p.sysEff != null ? p.sysEff.toFixed(2).replace('.', locale === 'sl' ? ',' : '.') : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <p className="text-xs text-text-secondary mt-3 max-w-3xl">
        {t.footnote}
        {test.note ? ` ${test.note}` : ''}
        {t.setup} {test.setup.map((s) => `${s.label} ${s.value}`).join(' · ')}.
      </p>
    </section>
  );
}
