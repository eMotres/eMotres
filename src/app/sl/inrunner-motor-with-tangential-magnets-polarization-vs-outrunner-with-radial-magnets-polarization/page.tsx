import { languageAlternates } from '@/i18n/locales';
import Link from 'next/link';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: "Motor z notranjim rotorjem in tangencialnimi magneti v primerjavi z zunanjim rotorjem in radialnimi magneti",
  alternates: {
    canonical: '/sl/inrunner-motor-with-tangential-magnets-polarization-vs-outrunner-with-radial-magnets-polarization/',
    languages: languageAlternates('/inrunner-motor-with-tangential-magnets-polarization-vs-outrunner-with-radial-magnets-polarization/'),
  },
  description: "Tehnična analiza motorjev z notranjim rotorjem in tangencialnim magnetenjem v primerjavi z motorji z zunanjim rotorjem in radialnim magnetenjem. Rezultati simulacij, enačbe navora in podatki o zmogljivosti.",
};

export default function InrunnerVsOutrunnerPage() {
  return (
    <main className="min-h-screen bg-surface-primary">

      <article className="container mx-auto px-4 sm:px-6 lg:px-8 py-16 max-w-4xl">
        <nav className="text-sm text-text-secondary mb-8 flex items-center gap-2">
          <Link href="/sl/" className="shrink-0 hover:text-brand transition-colors">Domov</Link>
          <span>/</span>
          <Link href="/sl/blog" className="shrink-0 hover:text-brand transition-colors">Tehnologija</Link>
          <span>/</span>
          <span className="text-text-primary">Motor z notranjim rotorjem v primerjavi z zunanjim rotorjem</span>
        </nav>

        <header className="mb-12">
          <span className="text-xs font-semibold uppercase tracking-wider text-brand bg-tint px-3 py-1 rounded-full">Tehnologija</span>
          <h1 className="text-4xl md:text-5xl font-extrabold text-text-primary mt-4 mb-6 leading-tight">
            
            Motor z notranjim rotorjem in tangencialnim magnetenjem v primerjavi z motorjem z zunanjim rotorjem in radialnim magnetenjem
          </h1>
          <p className="text-xl text-text-secondary leading-relaxed">
            
            Analiza na podlagi simulacij prikazuje, kako tangencialno magnetenje pri motorjih z notranjim rotorjem omogoča bistveno večji navor kot zasnove z zunanjim rotorjem in radialnim magnetenjem.
          </p>
        </header>

        <div className="text-text-primary">

          <a href="/images/outranner-vs-inranner-1024x479.webp" target="_blank" rel="noopener"><img src="/images/outranner-vs-inranner-1024x479.webp" width={1154} height={540} alt="Primerjava motorjev z zunanjim in notranjim rotorjem" className="w-full rounded-2xl shadow-lg mb-12" /></a>
          <h2 className="text-2xl font-bold mt-4 mb-4 text-text-primary">Enačba navora pri sinhronskih motorjih</h2>
          <p className="text-text-secondary leading-relaxed mb-6">
            
            Navor sinhronskega motorja ali generatorja je premosorazmeren jakosti statorskega polja, jakosti rotorskega polja in sinusu kota med njima ter površini reže med statorjem in rotorjem.
          </p>
          <p className="text-text-secondary leading-relaxed mb-4">To lahko poenostavimo v osnovno enačbo navora:</p>

          <div className="bg-surface-secondary rounded-xl p-6 mb-8 text-center">
            <p className="text-2xl font-bold text-text-primary font-mono">T<sub>e</sub>  ~ R × R × Sc × B</p>
            <div className="mt-4 grid grid-cols-2 gap-3 text-left max-w-sm mx-auto text-sm text-text-secondary">
              <div><strong className="text-text-primary">R</strong>  — polmer reže</div>
              <div><strong className="text-text-primary">Sc</strong>  — presek tuljave</div>
              <div><strong className="text-text-primary">B</strong>  — magnetno polje v reži</div>
              <div><strong className="text-text-primary">T<sub>e</sub></strong>  — elektromagnetni navor</div>
            </div>
          </div>

          <p className="text-text-secondary leading-relaxed mb-6">
            
            Pri motorjih z enakim premerom, dolžino, maso in gostoto toka se enačba poenostavi in pokaže, da sta <strong>jakost magnetnega polja (B)</strong>  in presek tuljave glavni razliki med zasnovami motorjev.
          </p>

          <h2 className="text-2xl font-bold mt-12 mb-4 text-text-primary">Magnetno polje v zračni reži — motor z zunanjim rotorjem</h2>
          <a href="/images/air-gap-for-outrunner-motor-1024x466.webp" target="_blank" rel="noopener"><img src="/images/air-gap-for-outrunner-motor-1024x466.webp" width={1280} height={582} alt="Zračna reža motorja z zunanjim rotorjem" className="w-full rounded-xl shadow-md mb-6" /></a>
          <p className="text-text-secondary leading-relaxed mb-6">
            
            Pri običajnem motorju z zunanjim rotorjem in radialnim magnetenjem je magnetno polje v zračni reži omejeno z geometrijo radialne razporeditve magnetov. Magneti so namagneteni pravokotno na površino rotorja, gostota magnetnega pretoka v zračni reži pa je omejena s kakovostnim razredom in prostornino magnetov.
          </p>
          <p className="text-text-secondary leading-relaxed mb-6">
            
            Poleg tega zasnove z zunanjim rotorjem običajno zahtevajo večje zračne reže in imajo konstrukcijske omejitve, ki zmanjšujejo učinkovito magnetno polje, ki doseže statorska navitja.
          </p>

          <h2 className="text-2xl font-bold mt-12 mb-4 text-text-primary">Magnetno polje v zračni reži — motor z notranjim rotorjem</h2>
          <a href="/images/air-gap-for-inrunner-motor.webp" target="_blank" rel="noopener"><img src="/images/air-gap-for-inrunner-motor.webp" width={1280} height={552} alt="Zračna reža motorja z notranjim rotorjem in tangencialnimi magneti" className="w-full rounded-xl shadow-md mb-6" /></a>
          <p className="text-text-secondary leading-relaxed mb-6">
            
            Zasnova z notranjim rotorjem in <strong>tangencialnim magnetenjem</strong>  ustvari bistveno drugačen magnetni krog. Magneti so namagneteni tangencialno (v smeri vrtenja), kar povzroči koncentracijo magnetnega pretoka med sosednjimi magneti.
          </p>

          <div className="bg-tint border border-tint-border rounded-xl p-6 mb-8">
            <p className="text-blue-900 dark:text-text-primary font-semibold mb-2">Ključna prednost:</p>
            <p className="text-blue-800 dark:text-text-primary">
              
              Tangencialna razporeditev magnetov pri motorjih z notranjim rotorjem lahko poveča jakost magnetnega polja do <strong>1,5×</strong>  v primerjavi s standardno radialno razporeditvijo magnetov — pri motorjih enake velikosti, mase in gostote toka.
            </p>
          </div>

          <p className="text-text-secondary leading-relaxed mb-6">
            
            Izboljšanje izhaja iz koncentracije magnetnega pretoka med tangencialno namagnetenimi magneti, podobne Halbachovi razporeditvi. Koncentrirano polje poveča B v enačbi navora in neposredno pomnoži izhodni navor, ne da bi povečalo velikost ali maso motorja.
          </p>

          <a href="/images/Tangential-magnetic-polarization.webp" target="_blank" rel="noopener"><img src="/images/Tangential-magnetic-polarization.webp" width={1280} height={649} alt="Tangencialno magnetenje" className="w-full rounded-xl shadow-md mt-8 mb-4" /></a>
          <h2 className="text-2xl font-bold mt-8 mb-4 text-text-primary">Rezultati simulacij</h2>
          <p className="text-text-secondary leading-relaxed mb-4">
            
            Simulacijski podatki za primerjavo dveh motorjev z enakimi specifikacijami:
          </p>
          <div className="bg-surface-secondary rounded-xl overflow-x-auto mb-8">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-surface-tertiary">
                  <th className="text-left px-2 py-3 sm:p-4 font-semibold text-text-primary">Parameter</th>
                  <th className="text-center px-2 py-3 sm:p-4 font-semibold text-text-primary">Zunanji rotor (radialno)</th>
                  <th className="text-center px-2 py-3 sm:p-4 font-semibold text-brand">Notranji rotor (tangencialno)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-tertiary">
                <tr>
                  <td className="px-2 py-3 sm:p-4 text-text-secondary">Premer</td>
                  <td className="px-2 py-3 sm:p-4 text-center text-text-primary">150 mm</td>
                  <td className="px-2 py-3 sm:p-4 text-center text-text-primary">150 mm</td>
                </tr>
                <tr>
                  <td className="px-2 py-3 sm:p-4 text-text-secondary">Masa</td>
                  <td className="px-2 py-3 sm:p-4 text-center text-text-primary">5,4 kg</td>
                  <td className="px-2 py-3 sm:p-4 text-center text-text-primary">5,4 kg</td>
                </tr>
                <tr>
                  <td className="px-2 py-3 sm:p-4 text-text-secondary">Magnetenje</td>
                  <td className="px-2 py-3 sm:p-4 text-center text-text-primary">Radialno</td>
                  <td className="px-2 py-3 sm:p-4 text-center font-semibold text-brand">Tangencialno</td>
                </tr>
                <tr>
                  <td className="px-2 py-3 sm:p-4 text-text-secondary">Polje v zračni reži (B)</td>
                  <td className="px-2 py-3 sm:p-4 text-center text-text-primary">1,0×</td>
                  <td className="px-2 py-3 sm:p-4 text-center font-semibold text-brand">do 1,5×</td>
                </tr>
                <tr>
                  <td className="px-2 py-3 sm:p-4 text-text-secondary">Izhodni navor</td>
                  <td className="px-2 py-3 sm:p-4 text-center text-text-primary">Izhodišče</td>
                  <td className="px-2 py-3 sm:p-4 text-center font-semibold text-brand">+30–50 % več</td>
                </tr>
              </tbody>
            </table>
          </div>

          <h2 className="text-2xl font-bold mt-12 mb-4 text-text-primary">Sklep</h2>
          <p className="text-text-secondary leading-relaxed mb-6">
            
            Rezultati simulacij potrjujejo, da motorji z notranjim rotorjem in tangencialnim magnetenjem zagotavljajo bistveno večji navor kot motorji z zunanjim rotorjem enake velikosti in mase. To je osrednja tehnologija patentirane zasnove motorjev eMotres.
          </p>
          <p className="text-text-secondary leading-relaxed">
            
            V kombinaciji s statorskimi jedri iz orientirane elektropločevine, navitji iz pravokotne bakrene žice in neposrednim hlajenjem statorja motorji eMotres dosegajo najvišjo gostoto navora na trgu — presegajo tako običajne radialne motorje z zunanjim rotorjem kot motorje z aksialnim magnetnim pretokom.
          </p>
        </div>

        <div className="mt-16 pt-10 border-t border-surface-tertiary">
          <h3 className="text-xl font-bold text-text-primary mb-6">Glejte tudi</h3>
          <div className="flex flex-wrap gap-4">
            <Link href="/sl/radial-go-and-axial-motors-technology" className="bg-surface-secondary text-text-primary font-semibold py-3 px-6 rounded-xl hover:bg-surface-tertiary transition-colors border border-surface-tertiary text-sm">
              
              Radialni motorji GO v primerjavi z aksialnimi →
            </Link>
            <Link href="/sl/shop" className="bg-brand text-white font-bold py-3 px-8 rounded-xl hover:bg-brand-dark transition-colors">
              
              Oglejte si vse motorje
            </Link>
          </div>
        </div>
      </article>    </main>
  );
}
