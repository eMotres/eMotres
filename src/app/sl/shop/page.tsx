import { languageAlternates } from '@/i18n/locales';
import React from 'react';
import ProductCard from '@/components/ProductCard';
import { products } from '@/lib/products.sl';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: "Elektromotorji za drone, UAV in letalstvo",
  alternates: {
    canonical: '/sl/shop/',
    languages: languageAlternates('/shop/'),
  },
  description: "Raziščite našo ponudbo visokozmogljivih elektromotorjev. Ponujamo zračno in tekočinsko hlajene motorje od 5 kW do 170 kW, zasnovane za drone, letalstvo in druga zahtevna področja uporabe.",
};

const coreProducts = products.filter(p => p.technology === 'AeroStator Core');
const classicProducts = products.filter(p => p.technology === 'Classic');

const ShopPage = () => {
  return (
    <main>
      <div className="py-16 px-4 sm:px-6 lg:px-8">
        <div className="container mx-auto max-w-7xl">
          <h1 className="text-4xl font-extrabold text-center mb-3 text-text-primary">Elektromotorji</h1>
          <p className="text-center text-text-secondary mb-16">Visokozmogljivi motorji za drone, letalstvo, plovila in avtomobilsko industrijo</p>

          {/* ── AeroStator Core Section ── */}
          <div className="mb-16" style={{ isolation: 'isolate' }}>
            <div className="flex items-center gap-4 mb-2">
              <div className="h-px flex-1 bg-brand/20" />
              <span className="text-xs font-bold uppercase tracking-widest text-brand">Nova generacija</span>
              <div className="h-px flex-1 bg-brand/20" />
            </div>
            <div className="text-center mb-8">
              <h2 className="text-2xl font-extrabold text-text-primary">AeroStator Core</h2>
              <p className="text-sm text-text-secondary mt-1 max-w-xl mx-auto">
                
                Patentirana statorska arhitektura — tangencialni magneti, navitja iz pravokotne bakrene žice, hlajenje, najboljše v razredu. Najvišja gostota navora na trgu.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-3xl mx-auto">
              {coreProducts.map(product => (
                <ProductCard locale="sl"
                  key={product.slug}
                  product={product}
                  imageUrl={product.imageUrl}
                  title={product.title}
                  price={product.price}
                  priceTag={product.priceBadge ? "vzorec" : undefined}
                  productUrl={`/sl/shop/${product.slug}`}
                />
              ))}
            </div>
          </div>

          {/* ── Classic Line Section ── */}
          <div style={{ isolation: 'isolate' }}>
            <div className="flex items-center gap-4 mb-2">
              <div className="h-px flex-1 bg-border" />
              <span className="text-xs font-bold uppercase tracking-widest text-text-secondary">Klasična serija</span>
              <div className="h-px flex-1 bg-border" />
            </div>
            <div className="text-center mb-8">
              <h2 className="text-2xl font-extrabold text-text-primary">Prejšnja zasnova motorjev</h2>
              <p className="text-sm text-text-secondary mt-1 max-w-xl mx-auto">
                
                Ni več v proizvodnji. Na voljo so naročila po meri z novo tehnologijo AeroStator Core.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
              {classicProducts.map(product => (
                <ProductCard locale="sl"
                  key={product.slug}
                  product={product}
                  imageUrl={product.imageUrl}
                  title={product.title}
                  price={product.price}
                  priceTag={product.priceBadge ? "vzorec" : undefined}
                  productUrl={`/sl/shop/${product.slug}`}
                />
              ))}
            </div>
          </div>

        </div>
      </div>
    </main>
  );
};

export default ShopPage;
