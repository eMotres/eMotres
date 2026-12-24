import { languageAlternates } from '@/i18n/locales';
import React from 'react';
import Image from 'next/image';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: "Storitve razvoja motorjev po meri",
  alternates: {
    canonical: '/sl/motor-development-services/',
    languages: languageAlternates('/motor-development-services/'),
  },
  description: "eMotres ponuja celovite storitve razvoja motorjev, od zasnove do serijske proizvodnje. Specializirani smo za motorje in generatorje po meri (od 0,5 kW do 1 MW) z uporabo naprednih elektromagnetnih, mehanskih in toplotnih simulacij.",
};

const ServicePage = () => {
  return (
    <main>
      <div className="bg-surface-page py-12">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <h1 className="text-4xl font-extrabold text-center mb-12">Storitve razvoja motorjev</h1>
          <div className="prose lg:prose-xl max-w-none">
            <p>V podjetju Motres smo specializirani za zasnovo in razvoj motorjev ter generatorjev po meri, prilagojenih vašim posebnim zahtevam in specifikacijam. Ne glede na to, ali potrebujete prilagojeno rešitev za obstoječi projekt ali začenjate od začetka, vam naša ekipa lahko pomaga pri razvoju pogonskih sistemov za različna področja uporabe. Imamo izkušnje z razvojem motorjev in generatorjev od 0,5 kW do 1 MW za različne namene.</p>
            <h2>Naš celoviti postopek razvoja motorjev:</h2>
            <h3>1. Od zasnove do prototipa:</h3>
            <p>Ponujamo celoten razvojni cikel motorja, v katerem vašo začetno zamisel pretvorimo v delujoč prototip. Naš pristop zagotavlja natančnost, učinkovitost in uspešnost na vsaki stopnji postopka.</p>
            <h3>2. Napredne simulacijske zmogljivosti:</h3>
            <p><strong>Elektromagnetna simulacija:</strong>  Z orodjem Ansys Maxwell izvajamo podrobne elektromagnetne simulacije za optimizacijo izkoristka in zmogljivosti motorja.</p>
            <p><strong>Mehanska simulacija:</strong>  Naša ekipa za mehanske simulacije uporablja Fusion 360, s čimer zagotavlja konstrukcijsko celovitost in vzdržljivost motorja v različnih obratovalnih razmerah.</p>
            <p><strong>Toplotna simulacija:</strong>  S programom Fusion 360 izvajamo toplotne simulacije za učinkovito odvajanje toplote ter zagotavljanje dolgoročne zanesljivosti in zmogljivosti.</p>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 my-12">
              <Image src="/images/elect2.webp" alt="Elektromagnetna simulacija" width={500} height={300} className="rounded-lg shadow-md" />
              <Image src="/images/mech2-993x1024.webp" alt="Mehanska simulacija" width={500} height={300} className="rounded-lg shadow-md" />
              <Image src="/images/therm1.webp" alt="Toplotna simulacija" width={500} height={300} className="rounded-lg shadow-md" />
            </div>
            <h3>3. Podrobne risbe:</h3>
            <p>Naše strokovno znanje v programu Fusion 360 nam omogoča izdelavo natančnih tehničnih risb, ki zvesto prikazujejo zasnovo motorja za nemoteno proizvodnjo.</p>
            <h3>4. Izdelava prototipov in validacija:</h3>
            <p>Organiziramo izdelavo vzorcev, ki jim sledijo temeljiti preskusi in validacija za potrditev zmogljivosti in zanesljivosti motorja.</p>
            <h3>5. Serijska proizvodnja:</h3>
            <p>Po validaciji zasnove podpiramo prehod v serijsko proizvodnjo in zagotavljamo, da vsak motor izpolnjuje naše visoke standarde kakovosti.</p>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 my-12">
                <Image src="/images/motor4.png" alt="Motor 4" width={500} height={300} className="rounded-lg shadow-md" />
                <Image src="/images/motor2-1011x1024.png" alt="Motor 2" width={500} height={300} className="rounded-lg shadow-md" />
                <Image src="/images/motor1.png" alt="Motor 1" width={500} height={300} className="rounded-lg shadow-md" />
            </div>
            <h3>Partnersko sodelovanje:</h3>
            <p>Ponosni smo na sodelovalni pristop: s strankami tesno sodelujemo skozi celoten razvoj, da končni izdelek izpolni njihove posebne potrebe. Naša ekipa je predana inovativnim rešitvam in odličnim storitvam na vsaki stopnji razvojnega cikla motorja.</p>
            <div className="my-12">
              <Image src="/images/Many1-1024x794.png" alt="Partnersko sodelovanje" width={1024} height={794} className="rounded-lg shadow-md mx-auto" />
            </div>
          </div>
        </div>
      </div>    </main>
  );
};

export default ServicePage;
