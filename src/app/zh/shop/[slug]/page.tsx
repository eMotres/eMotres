import { languageAlternates } from '@/i18n/locales';
import { notFound } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { products } from '@/lib/products';
import { categoryZh, getProductZhBySlug, productPriceZh, productTitleZh } from '@/lib/products.zh';
import DynoTests from '@/components/DynoTests';
import StockLine from '@/components/StockLine';
import MotorDocuments from '@/components/MotorDocuments';
import MotorComparisonSection from '@/components/MotorComparison';
import BuyButton from '@/components/BuyButton';
import AddToCart from '@/components/AddToCart';
import { isBuyable, isSellableOnline } from '@/lib/store';
import { SITE_URL } from '@/lib/site';
import { Metadata } from 'next';

export function generateStaticParams() {
  return products.map(p => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = getProductZhBySlug(slug);
  if (!product) return {};
  const url = `/zh/shop/${product.slug}/`;
  return {
    title: product.title,
    description: product.description,
    alternates: {
      canonical: url,
      languages: languageAlternates(`/shop/${product.slug}/`),
    },
    openGraph: {
      type: 'website',
      siteName: 'eMotres',
      locale: 'zh_CN',
      title: `${product.title} | eMotres`,
      description: product.description,
      url,
      images: [{ url: product.imageUrl, width: 600, height: 600, alt: product.title }],
    },
  };
}

export default async function ProductPageZh({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = getProductZhBySlug(slug);
  if (!product) notFound();

  const related = products.filter(p => p.slug !== product.slug).slice(0, 4);
  const canBuy = isBuyable(product);
  const canAddToCart = isSellableOnline(product, 'zh');

  const ps = product.performanceSpecs;
  const perfRows = ps
    ? [
        {
          label:
            ps.powerKind === 'input'
              ? '电输入功率'
              : ps.powerKind === 'shaftSim'
                ? '轴功率（仿真，台架测试待进行）'
                : '功率',
          cont: ps.continuous.power,
          peak: ps.peak.power,
        },
        ...(ps.continuous.shaftPower && ps.peak.shaftPower
          ? [{ label: '轴功率', cont: ps.continuous.shaftPower, peak: ps.peak.shaftPower }]
          : []),
        {
          label: ps.torqueSim ? '扭矩（仿真，台架测试待进行）' : '扭矩',
          cont: ps.continuous.torque,
          peak: ps.peak.torque,
        },
        ...(ps.continuous.thrust && ps.peak.thrust
          ? [{ label: '推力', cont: ps.continuous.thrust, peak: ps.peak.thrust }]
          : []),
        { label: '转速', cont: ps.continuous.speed, peak: ps.peak.speed },
        {
          label: ps.currentLabel === 'Phase current (RMS)' ? '相电流（有效值）' : '直流电流',
          cont: ps.continuous.current,
          peak: ps.peak.current,
        },
        {
          label: !ps.efficiencyLabel
            ? '效率'
            : ps.efficiencyLabel.includes('simulation')
              ? '效率（电机，仿真）'
              : ps.efficiencyLabel.includes('motor + controller')
                ? '效率（电机 + 控制器，实测）'
                : '效率',
          cont: ps.continuous.efficiency,
          peak: ps.peak.efficiency ?? '—',
        },
      ]
    : [];

  const productUrl = `${SITE_URL}/zh/shop/${product.slug}/`;
  const productSchema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    image: [`${SITE_URL}${product.imageUrl}`],
    description: product.description,
    sku: product.sku,
    category: categoryZh[product.category],
    brand: { '@type': 'Brand', name: 'eMotres' },
    offers: {
      '@type': 'Offer',
      url: productUrl,
      priceCurrency: 'CNY',
      price: product.price.replace(/[^0-9.]/g, ''),
      availability: /现货/.test(product.status ?? '')
        ? 'https://schema.org/InStock'
        : 'https://schema.org/BackOrder',
      seller: { '@type': 'Organization', name: 'eMotres' },
    },
  };
  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: '首页', item: `${SITE_URL}/zh/` },
      { '@type': 'ListItem', position: 2, name: '电机产品', item: `${SITE_URL}/zh/shop/` },
      { '@type': 'ListItem', position: 3, name: product.title, item: productUrl },
    ],
  };

  return (
    <main className="min-h-screen bg-surface-primary">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {/* Breadcrumb */}
        <nav className="text-sm text-text-secondary mb-8 flex items-center gap-2">
          <Link href="/zh/" className="shrink-0 hover:text-brand transition-colors">首页</Link>
          <span>/</span>
          <Link href="/zh/shop/" className="shrink-0 hover:text-brand transition-colors">电机产品</Link>
          <span>/</span>
          <span className="text-text-primary">{product.title}</span>
        </nav>

        {/* Main product layout */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 mb-16">

          {/* Image */}
          <div className="bg-surface-secondary rounded-2xl p-8 flex items-center justify-center aspect-square">
            <Image
              src={product.imageUrl}
              alt={product.title}
              width={480}
              height={480}
              className="object-contain w-full h-full mix-blend-multiply"
            />
          </div>

          {/* Info */}
          <div className="flex flex-col">
            <div className="flex items-center gap-3 mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-brand bg-blue-50 px-3 py-1 rounded-full">
                {categoryZh[product.category]}
              </span>
              <span className="text-xs text-text-secondary bg-surface-secondary px-3 py-1 rounded-full">
                产品编号：{product.sku}
              </span>
            </div>

            <h1 className="text-3xl font-extrabold text-text-primary mb-3 leading-tight">
              {product.title}
            </h1>

            <div className="mb-6">
              <div className="flex items-center gap-3 flex-wrap">
                <p className="text-3xl font-bold text-brand">{product.price}</p>
                {product.priceBadge && (
                  <span className="text-xs font-semibold uppercase tracking-wide text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full">
                    {product.priceBadge}
                  </span>
                )}
              </div>

              {product.priceNote && (
                <p className="text-sm text-text-secondary mt-2">{product.priceNote}</p>
              )}


              {/* The stock count the owner asked for, read from the ERP in the
                  browser. It prints nothing until there is something to print. */}
              <StockLine sku={product.sku} expectedAfter={product.expectedAfter} locale="zh" />
            </div>

            {product.keyClaim && (
              <div className="flex items-center gap-3 bg-blue-50 border border-blue-200 rounded-xl px-4 py-3.5 mb-6">
                <svg className="w-6 h-6 text-brand shrink-0" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M13 2L3 14h7l-1 8 10-12h-7l1-8z" />
                </svg>
                <p className="text-sm sm:text-base font-bold text-text-primary leading-snug">{product.keyClaim}</p>
              </div>
            )}

            <p className="text-text-secondary leading-relaxed mb-8">{product.description}</p>

            {canAddToCart && (
              <div className="mb-6">
                <AddToCart product={product} locale="zh" />
              </div>
            )}

            {/* CTAs — the shop is quote-only until STORE_ENABLED flips on */}
            <div className="flex flex-col sm:flex-row gap-4">
              {canBuy ? (
                <>
                  <BuyButton
                    product={product}
                    locale="zh"
                    className="flex-1 text-center bg-brand text-white font-bold py-4 px-8 rounded-xl hover:bg-brand-dark transition-colors shadow-lg"
                  />
                  <Link
                    href="/zh/get-a-quote/"
                    className="flex-1 text-center bg-surface-secondary text-text-primary font-bold py-4 px-8 rounded-xl hover:bg-surface-tertiary transition-colors border border-surface-tertiary"
                  >
                    获取报价
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    href="/zh/get-a-quote/"
                    className={`flex-1 text-center font-bold py-4 px-8 rounded-xl transition-colors ${
                      canAddToCart
                        ? 'bg-surface-secondary text-text-primary hover:bg-surface-tertiary border border-surface-tertiary'
                        : 'bg-brand text-white hover:bg-brand-dark shadow-lg'
                    }`}
                  >
                    获取报价
                  </Link>
                  <Link
                    href="/zh/contact-us/"
                    className="flex-1 text-center bg-surface-secondary text-text-primary font-bold py-4 px-8 rounded-xl hover:bg-surface-tertiary transition-colors border border-surface-tertiary"
                  >
                    联系我们
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Details tabs section */}
        <div className="mb-16">
          <div className="border-b border-surface-tertiary mb-8">
            <span className="inline-block border-b-2 border-brand text-brand font-semibold pb-3 text-sm uppercase tracking-wider">
              产品详情
            </span>
          </div>

          {/* Unified specifications table */}
          <div className="mb-8">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-text-secondary mb-4">技术参数</h2>
            <div className="rounded-xl overflow-x-auto border border-surface-tertiary">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-surface-secondary">
                    <th className="text-left px-3 sm:px-5 py-3 text-text-secondary font-semibold w-1/3"></th>
                    {ps ? (
                      <>
                        <th className="px-3 sm:px-5 py-3 font-bold text-text-primary text-center">持续</th>
                        <th className="px-3 sm:px-5 py-3 font-bold text-brand text-center">峰值</th>
                      </>
                    ) : (
                      <th className="px-3 sm:px-5 py-3 font-bold text-text-primary text-right">数值</th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {product.designation && (
                    <tr className="bg-surface-primary">
                      <td className="px-3 sm:px-5 py-3 text-text-secondary">型号</td>
                      {/* Spans both value columns, so it must not be pushed to
                          the right edge: there it sits under "Peak" and reads
                          as a peak value. */}
                      <td colSpan={ps ? 2 : 1} className={`px-3 sm:px-5 py-3 text-text-primary font-semibold ${ps ? 'text-center' : 'text-right'}`}>{product.designation}</td>
                    </tr>
                  )}
                  {perfRows.map((row, i) => (
                    <tr key={row.label} className={i % 2 === 0 ? 'bg-surface-primary' : 'bg-surface-secondary'}>
                      <td className="px-3 sm:px-5 py-3 text-text-secondary">{row.label}</td>
                      <td className="px-3 sm:px-5 py-3 text-text-primary font-semibold text-center whitespace-nowrap">{row.cont}</td>
                      <td className="px-3 sm:px-5 py-3 text-brand font-semibold text-center whitespace-nowrap">{row.peak}</td>
                    </tr>
                  ))}
                  {/* SKU is already shown in the header badge, so skip it here */}
                  {product.specs.filter((s) => s.label !== 'SKU').map((spec, j) => {
                    const idx = perfRows.length + j + (product.designation ? 1 : 0);
                    return (
                      <tr key={spec.label} className={idx % 2 === 0 ? 'bg-surface-primary' : 'bg-surface-secondary'}>
                        <td className="px-3 sm:px-5 py-3 text-text-secondary">{spec.label}</td>
                        <td colSpan={ps ? 2 : 1} className="px-3 sm:px-5 py-3 text-text-primary font-semibold text-right">{spec.value}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {ps?.note && (
              <p className="text-xs text-text-secondary leading-relaxed mt-3">{ps?.note}</p>
            )}
          </div>

          <MotorDocuments sku={product.sku} locale="zh" />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Applications */}
            <div className="bg-surface-secondary rounded-xl p-6">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-text-secondary mb-5">
                应用领域
              </h2>
              <p className="text-text-secondary leading-relaxed text-sm">{product.applications}</p>
            </div>

            {/* Why eMotres */}
            <div className="bg-surface-secondary rounded-xl p-6">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-text-secondary mb-4">
                为何选择 eMotres？
              </h2>
              <ul className="space-y-3 text-sm text-text-secondary">
                <li className="flex items-start gap-2">
                  <span className="text-brand mt-0.5">✓</span>
                  专利结构 —— 市场上最高的扭矩密度
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-brand mt-0.5">✓</span>
                  全系电机享 1 年质保
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-brand mt-0.5">✓</span>
                  提供定制电机设计（0.5 kW – 1 MW）
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Test results — motors with dynamometer data only */}
        {(() => {
          // One block with a dropdown per test, rather than one section each.
          const tests = [product.dynoTest, product.dynoTestFoc, product.dynoTestNctrl].filter(
            (x): x is NonNullable<typeof x> => x != null,
          );
          return tests.length > 0 ? <DynoTests tests={tests} locale="zh" /> : null;
        })()}

        {/* Head-to-head comparison — motors with comparison data only */}
        {product.comparison && (
          <MotorComparisonSection data={product.comparison} oursPoints={product.dynoTest?.points ?? []} locale="zh" />
        )}

        {/* Related products */}
        <div>
          <h2 className="text-2xl font-bold text-text-primary mb-8">相关产品</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {related.map(p => {
              const title = productTitleZh(p.slug, p.title);
              return (
                <Link
                  key={p.slug}
                  href={`/zh/shop/${p.slug}/`}
                  className="group bg-surface-secondary rounded-xl p-4 hover:shadow-lg transition-all duration-300 border border-surface-tertiary hover:-translate-y-1"
                >
                  <div className="relative h-36 mb-3 bg-surface-primary rounded-lg">
                    <Image
                      src={p.imageUrl}
                      alt={title}
                      fill
                      className="object-contain p-2 group-hover:scale-105 transition-transform duration-300 mix-blend-multiply"
                    />
                  </div>
                  <p className="text-xs font-medium text-text-primary leading-snug mb-1">{title}</p>
                  <p className="text-brand font-bold text-sm">{productPriceZh(p.slug, p.price)}</p>
                </Link>
              );
            })}
          </div>
        </div>
      </div>

    </main>
  );
}
