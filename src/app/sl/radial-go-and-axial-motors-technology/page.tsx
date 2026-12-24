import { languageAlternates } from '@/i18n/locales';
import Link from 'next/link';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: "Primerjava tehnologije radialnih in aksialnih motorjev",
  alternates: {
    canonical: '/sl/radial-go-and-axial-motors-technology/',
    languages: languageAlternates('/radial-go-and-axial-motors-technology/'),
  },
  description: "Tehnična primerjava radialnih motorjev z jedri iz orientirane elektropločevine (GO) in aksialnih motorjev (YASA, Emrax). Analiza materiala jedra, navitja, magnetnih sistemov in izkoristka.",
};

export default function RadialGoAxialPage() {
  return (
    <main className="min-h-screen bg-surface-primary">

      <article className="container mx-auto px-4 sm:px-6 lg:px-8 py-16 max-w-4xl">
        <nav className="text-sm text-text-secondary mb-8 flex items-center gap-2">
          <Link href="/sl/" className="hover:text-brand transition-colors">Domov</Link>
          <span>/</span>
          <Link href="/sl/blog" className="hover:text-brand transition-colors">Tehnologija</Link>
          <span>/</span>
          <span className="text-text-primary">Tehnologija radialnih motorjev GO in aksialnih motorjev</span>
        </nav>

        <header className="mb-12">
          <span className="text-xs font-semibold uppercase tracking-wider text-brand bg-tint px-3 py-1 rounded-full">Tehnologija</span>
          <h1 className="text-4xl md:text-5xl font-extrabold text-text-primary mt-4 mb-6 leading-tight">
            
            Tehnologija radialnih motorjev GO in aksialnih motorjev
          </h1>
          <p className="text-xl text-text-secondary leading-relaxed mb-8">
            
            Tehnična primerjava radialnih motorjev z jedri iz orientirane elektropločevine (GO) in aksialnih motorjev proizvajalcev YASA in Emrax — analiza zmogljivosti z več inženirskih vidikov.
          </p>
          <img src="/images/motres-cooling-system.png" width={1000} height={600} alt="Primerjava radialnega motorja GO in aksialnega motorja" className="w-full rounded-2xl shadow-lg" />
        </header>

        <div className="prose prose-lg max-w-none text-text-primary">

          <div className="grid grid-cols-2 gap-4 mt-12 mb-8">
            <img src="/images/soft-magnetic-composite.png" width={617} height={617} alt="Mehkomagnetni kompozit" className="rounded-xl w-full" />
            <img src="/images/Grain-Oriented-Steel.jpg" width={476} height={476} alt="Orientirana elektropločevina" className="rounded-xl w-full" />
          </div>
          <h2 className="text-2xl font-bold mt-4 mb-4 text-text-primary">Material jedra</h2>
          <p className="text-text-secondary leading-relaxed mb-6">
            
            Temeljna razlika med tema tehnologijama motorjev se začne pri materialu jedra. Aksialni motorji proizvajalcev, kot sta YASA in Emrax, običajno uporabljajo <strong>mehkomagnetni kompozit (SMC)</strong>  — material, ki omogoča preprostejšo proizvodnjo, vendar ima nižjo magnetno permeabilnost.
          </p>
          <p className="text-text-secondary leading-relaxed mb-6">
            
            Radialni motorji eMotres uporabljajo <strong>orientirano elektropločevino (GO)</strong>, ki zahteva zahtevnejše proizvodne postopke, vendar dosega bistveno višjo magnetno permeabilnost — do <strong>nasičenja pri 1,9 T</strong>. To neposredno omogoča večji magnetni pretok in višjo gostoto navora.
          </p>
          <div className="bg-surface-secondary rounded-xl p-6 mb-8">
            <h3 className="font-semibold text-text-primary mb-3">Primerjava proizvodnih postopkov:</h3>
            <ul className="space-y-2 text-text-secondary text-sm">
              <li className="flex gap-2"><span className="text-brand font-bold">YASA:</span>  Stiskanje kompozita SMC</li>
              <li className="flex gap-2"><span className="text-brand font-bold">Emrax:</span>  Štancanje kompozita SMC</li>
              <li className="flex gap-2"><span className="text-brand font-bold">eMotres:</span>  Elektroerozijsko rezanje v kombinaciji s štancanjem orientirane elektropločevine GO</li>
            </ul>
          </div>

          <h2 className="text-2xl font-bold mt-12 mb-4 text-text-primary">Zasnova navitja</h2>
          <p className="text-text-secondary leading-relaxed mb-6">
            
            Pritrditev tuljav pri aksialnih motorjih je konstrukcijsko zahtevnejša. YASA uporablja plastični zgornji nosilec, Emrax pa aluminijasto cev — kar <em>»bistveno zmanjša faktor polnjenja in poveča izgube zaradi vrtinčnih tokov.«</em>
          </p>
          <p className="text-text-secondary leading-relaxed mb-6">
            
            Pri aksialnih zasnovah celotna žica sodeluje pri ustvarjanju navora. Vendar omejitve aksialne geometrije omejujejo praktične izboljšave faktorja polnjenja. Pri radialnih zasnovah z notranjim rotorjem in utornim navitjem eMotres uporablja <strong>pravokotno bakreno žico</strong>  za čim večji faktor polnjenja in čim manjše uporovne izgube.
          </p>

          <div className="grid grid-cols-3 gap-4 mt-12 mb-4">
            <img src="/images/Axial-magnet.png" width={800} height={737} alt="Aksialni magnet" className="rounded-xl w-full" />
            <img src="/images/Radial-magnet.png" width={800} height={737} alt="Radialni magnet" className="rounded-xl w-full" />
            <img src="/images/Motres_magnets.png" width={800} height={800} alt="Tangencialni magneti eMotres" className="rounded-xl w-full" />
          </div>
          <h2 className="text-2xl font-bold mt-4 mb-4 text-text-primary">Magnetni sistemi</h2>
          <p className="text-text-secondary leading-relaxed mb-6">
            
            Aksialni motorji zahtevajo <strong>segmentirane magnete</strong>  z aksialnim magnetenjem, kar zahteva lepljenje in posebne ukrepe za zmanjšanje izgub zaradi vrtinčnih tokov. Segmentacija poveča zahtevnost proizvodnje in lahko vpliva na zanesljivost.
          </p>
          <p className="text-text-secondary leading-relaxed mb-6">
            
            Radialna zasnova z notranjim rotorjem uporablja <strong>tangencialno namagnetene magnete</strong>  — patentirano konstrukcijo, uporabljeno v motorjih eMotres. Ta zasnova ustvari močnejše magnetno polje in hkrati odpravi potrebo po segmentaciji magnetov, s čimer poenostavi proizvodnjo in izboljša zanesljivost.
          </p>
          <div className="bg-tint border border-tint-border rounded-xl p-6 mb-8">
            <p className="text-blue-900 dark:text-text-primary font-medium">
              
              Tangencialno magnetenje poveča jakost magnetnega polja do <strong>1,5×</strong>  v primerjavi s standardno radialno zasnovo — neposredno poveča izhodni navor pri enaki velikosti in masi motorja.
            </p>
          </div>

          <img src="/images/axial_vs_radial.png" width={821} height={712} alt="Graf primerjave izkoristka aksialnega in radialnega motorja" className="w-full rounded-xl shadow-md mt-8 mb-4" />
          <h2 className="text-2xl font-bold mt-8 mb-4 text-text-primary">Ključne ugotovitve</h2>
          <p className="text-text-secondary leading-relaxed mb-6">
            
            Analiza zmogljivosti kaže, da pravilno zasnovani radialni motorji GO dosegajo primerljiv ali višji izkoristek kot aksialne zasnove, kar postavlja pod vprašaj razširjeno domnevo v panogi o premoči aksialnih motorjev.
          </p>
          <p className="text-text-secondary leading-relaxed mb-6">
            
            Radialni motorji eMotres ponujajo:
          </p>
          <ul className="space-y-3 mb-8">
            {[
              "Višjo gostoto navora kot enakovredni motorji z aksialnim magnetnim pretokom",
              "Višji izkoristek zaradi orientirane elektropločevine GO in navitja iz pravokotne bakrene žice",
              "Nižje proizvodne stroške zaradi odprave segmentacije magnetov",
              "Večjo zanesljivost s popolnoma zatesnjenim ohišjem IP65",
              "Preprostejšo integracijo s standardnimi krmilniki FOC",
            ].map(item => (
              <li key={item} className="flex items-start gap-3 text-text-secondary">
                <span className="text-brand mt-1 font-bold">✓</span>
                {item}
              </li>
            ))}
          </ul>

          <h2 className="text-2xl font-bold mt-12 mb-4 text-text-primary">Sklep</h2>
          <p className="text-text-secondary leading-relaxed mb-6">
            
            Čeprav so motorji z aksialnim magnetnim pretokom v zadnjih letih postali priljubljeni, podatki kažejo, da radialni motorji z orientirano elektropločevino in tangencialnim magnetenjem lahko dosežejo ali presežejo njihove ključne kazalnike zmogljivosti — ob prednostih pri stroških, zanesljivosti in zatesnitvi.
          </p>
          <p className="text-text-secondary leading-relaxed">
            
            Motorji eMotres združujejo vse te tehnologije v eni patentirani zasnovi, zato so motorji z najvišjo gostoto navora, ki so danes na voljo na trgu.
          </p>
        </div>

        <div className="mt-16 pt-10 border-t border-surface-tertiary">
          <h3 className="text-xl font-bold text-text-primary mb-6">Raziščite naše motorje</h3>
          <div className="flex flex-wrap gap-4">
            <Link href="/sl/shop" className="bg-brand text-white font-bold py-3 px-8 rounded-xl hover:bg-brand-dark transition-colors">
              
              Oglejte si vse motorje
            </Link>
            <Link href="/sl/get-a-quote" className="bg-surface-secondary text-text-primary font-bold py-3 px-8 rounded-xl hover:bg-surface-tertiary transition-colors border border-surface-tertiary">
              
              Zahtevajte ponudbo
            </Link>
          </div>
        </div>
      </article>    </main>
  );
}
