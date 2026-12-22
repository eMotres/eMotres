import { languageAlternates } from '@/i18n/locales';
import { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: "Dostava in vračila",
  alternates: {
    canonical: '/sl/delivery-returns/',
    languages: languageAlternates('/delivery-returns/'),
  },
  description:
    "Odprema, dostava, vračila in 14-dnevna pravica do odstopa od pogodbe za elektromotorje eMotres.",
};

export default function DeliveryReturnsPage() {
  return (
    <main className="bg-surface-primary min-h-screen">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <h1 className="text-4xl font-extrabold text-text-primary mb-2">Dostava in vračila</h1>
        <p className="text-sm text-text-secondary mb-10">Zadnja posodobitev: december 2026</p>

        <div className="prose prose-sm max-w-none space-y-8 text-text-secondary leading-relaxed">

          <section>
            <h2 className="text-lg font-bold text-text-primary mb-3">Dostava</h2>

            <h3 className="font-semibold text-text-primary mb-2">Dobavni rok</h3>
            <p>
              
              Motorje iz kataloga običajno odpremimo v{' '}
              <strong className="text-text-primary">1,5 do 2 mesecih</strong>  od vašega naročila. Predvideni datum odpreme potrdimo v potrditvi naročila.
            </p>

            <h3 className="font-semibold text-text-primary mb-2 mt-5">Prevozniki</h3>
            <ul className="list-disc pl-5 space-y-1">
              <li><strong className="text-text-primary">Znotraj EU:</strong>  običajno 2–5 delovnih dni po odpremi</li>
              <li><strong className="text-text-primary">Zunaj EU:</strong>  hitra kurirska dostava, običajno 3–7 delovnih dni po odpremi</li>
            </ul>

            <h3 className="font-semibold text-text-primary mb-2 mt-5">Stroški dostave</h3>
            <p>
              
              Prevoznina je odvisna od mase, velikosti paketa in namembnega kraja. Za motorje, ki se prodajajo v trgovini, je natančna cena prikazana ob zaključku nakupa pred oddajo naročila in navedena kot ločena postavka na naročilu. Za motorje po meri je vključena v ponudbo.
            </p>

            <h3 className="font-semibold text-text-primary mb-2 mt-5">Carina in uvozne dajatve</h3>
            <p>
              
              Pri dostavah zunaj EU uvozne dajatve, davke in stroške carinjenja krije <strong className="text-text-primary">kupec</strong>. Teh stroškov ne moremo oceniti vnaprej — preverite jih pri pristojnem carinskem organu.
            </p>

            <h3 className="font-semibold text-text-primary mb-2 mt-5">Sledenje</h3>
            <p>
              
              Številko za sledenje vam pošljemo po e-pošti takoj po odpremi naročila.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-text-primary mb-3">
              
              Vračila in pravica do odstopa od pogodbe
            </h2>
            <p>
              
              Katere določbe veljajo za vas, je odvisno od tega, v kakšni vlogi ste kupovali in kaj ste kupili. Spodnji trije primeri se razlikujejo, zato jih raje jasno pojasnimo, kot da bi podali en odgovor, ki bi bil za dva od njih napačen.
            </p>

            <h3 className="font-semibold text-text-primary mb-2 mt-5">
              
              1. Motor iz kataloga ste v trgovini kupili kot potrošnik
            </h3>
            <p>
              
              Imate <strong className="text-text-primary">14 dni za odstop od pogodbe</strong>, šteto od dneva, ko vi (ali tretja oseba, ki ste jo določili in ni prevoznik) pridobite dejansko posest nad motorjem. Razloga vam ni treba navesti in svoje odločitve vam ni treba utemeljevati.
            </p>
            <p className="mt-3">
              
              Dejstvo, da motor sestavimo po oddaji naročila, vam te pravice{' '}
              <strong className="text-text-primary">ne</strong>  odvzema. Izjema po slovenski zakonodaji velja za blago, izdelano po vaših natančnih navodilih in prilagojeno vašim osebnim potrebam — motor iz kataloga s fiksno specifikacijo ni ne eno ne drugo, zato pravica velja za vse, kar se prodaja v tej trgovini.
            </p>
            <ul className="list-disc pl-5 space-y-1 mt-3">
              <li>
                <strong className="text-text-primary">Obvestilo nam:</strong>  uporabite{' '}
                <Link href="/sl/withdraw/" className="text-brand hover:underline">stran za odstop od pogodbe</Link>  — ta evidentira obvestilo in vam takoj pošlje pisno potrdilo o prejemu. Na isti strani je zakonsko predpisani vzorčni obrazec. Enako veljavna je vsaka druga nedvoumna izjava: e-poštno sporočilo na{' '}
                <a href="mailto:sales@emotres.com" className="text-brand hover:underline">sales@emotres.com</a>  zadostuje, upošteva pa se datum pošiljanja.
              </li>
              <li>
                <strong className="text-text-primary">Vračilo motorja:</strong>  v 14 dneh od vašega obvestila. Neposredne stroške vračila krijete vi.
              </li>
              <li>
                <strong className="text-text-primary">Vračilo plačila:</strong>  v 14 dneh od vašega obvestila, z enakim plačilnim sredstvom, kot ste ga uporabili. Vračilo lahko zadržimo do prejema motorja ali do predložitve dokazila, da ste ga poslali nazaj.
              </li>
              <li>
                <strong className="text-text-primary">Dostava:</strong>  povrne se po naši standardni tarifi. Če ste izbrali hitrejšo dostavo od standardne, razlike ne povrnemo.
              </li>
              <li>
                <strong className="text-text-primary">Ravnanje z blagom:</strong>  motor lahko razpakirate in pregledate tako, kot bi ga v trgovini. Če se njegova vrednost zmanjša zaradi ravnanja, ki presega tak pregled — obratovanja pod obremenitvijo, vgradnje ali sprememb — lahko to zmanjšanje vrednosti odštejemo od vračila plačila.
              </li>
            </ul>
            <p className="mt-3">
              
              To določajo členi od 134 do 143 Zakona o varstvu potrošnikov (ZVPot-1), ki prenaša Direktivo 2011/83/EU. Nič na tej strani ne omejuje teh pravic; če je katera od naših navedb z njimi v nasprotju, prevlada zakon.
            </p>

            <h3 className="font-semibold text-text-primary mb-2 mt-5">
              
              2. Kupili ste kot podjetje
            </h3>
            <p>
              
              Pravica do odstopa v 14 dneh je pravica potrošnika in ne velja za nakupe podjetij. Še vedno nas lahko zaprosite za preklic — uporabite isto{' '}
              <Link href="/sl/withdraw/" className="text-brand hover:underline">stran</Link>, odgovorili pa vam bomo osebno. V praksi ustavimo vse, kar še ni v proizvodnji, in vam pošteno pojasnimo stroške poznejšega preklica, namesto da bi določili pavšalno pogodbeno kazen.
            </p>

            <h3 className="font-semibold text-text-primary mb-2 mt-5">
              
              3. Motor, izdelan po vaših specifikacijah
            </h3>
            <p>
              
              Motor, ki ga zasnujemo in navijemo po vaših zahtevah, je izdelan po vaših natančnih navodilih in prilagojen vašim potrebam, zato pravica do odstopa zanj ne velja (135. člen ZVPot-1). To velja za razvojne projekte in navitja po meri — ne pa za izdelke, ki jih lahko na tem spletnem mestu dodate v košarico. Pogoji za ta naročila so navedeni v ponudbi in pogodbi ter dogovorjeni pred začetkom proizvodnje.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-text-primary mb-3">Blago z napako ali poškodovano blago</h2>
            <p>
              
              Neodvisno od zgornjih določb in enako za potrošnike ter podjetja: če motor prispe poškodovan ali odpove v <strong className="text-text-primary">1-letnem garancijskem roku</strong>, nas obvestite čim prej:
            </p>
            <ul className="list-disc pl-5 space-y-1 mt-2">
              <li>Pišite na <a href="mailto:sales@emotres.com" className="text-brand hover:underline">sales@emotres.com</a>  in navedite številko naročila</li>
              <li>Priložite fotografije ali videoposnetek napake</li>
              <li>Opišite način odpovedi in obratovalne razmere</li>
            </ul>
            <p className="mt-3">
              
              Pri utemeljenih garancijskih zahtevkih organiziramo prevzem ali zamenjavo brez stroškov za vas. Potrošniki imajo poleg tega zakonske pravice iz naslova jamstva za skladnost blaga, ki veljajo dve leti in na katere naša garancija ne vpliva.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-text-primary mb-3">Imate vprašanja?</h2>
            <p>
              
              Če imate vprašanja o dostavi ali vračilih, nas{' '}
              <Link href="/sl/contact-us" className="text-brand hover:underline">kontaktirajte</Link>  ali si oglejte <Link href="/sl/faq" className="text-brand hover:underline">pogosta vprašanja</Link>.
            </p>
          </section>

        </div>
      </div>
    </main>
  );
}
