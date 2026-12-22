import { languageAlternates } from '@/i18n/locales';
import { Metadata } from 'next';
import CookieSettingsButton from '@/components/CookieSettingsButton';

export const metadata: Metadata = {
  title: "Politika zasebnosti",
  alternates: {
    canonical: '/sl/privacy-policy/',
    languages: languageAlternates('/privacy-policy/'),
  },
  description: "Politika zasebnosti družbe MOTRES d.o.o. — kako zbiramo, uporabljamo in varujemo vaše osebne podatke v skladu s Splošno uredbo o varstvu podatkov (GDPR).",
};

export default function PrivacyPolicyPage() {
  return (
    <main className="bg-surface-primary min-h-screen">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <h1 className="text-4xl font-extrabold text-text-primary mb-2">Politika zasebnosti</h1>
        <p className="text-sm text-text-secondary mb-10">Zadnja posodobitev: december 2026</p>

        <div className="prose prose-sm max-w-none space-y-8 text-text-secondary leading-relaxed">

          <section>
            <h2 className="text-lg font-bold text-text-primary mb-3">1. Kdo je odgovoren</h2>
            <p>
              <strong className="text-text-primary">MOTRES d.o.o.</strong>, Kotnikova ulica 34, 1000 Ljubljana, Slovenija (EU), je upravljavec vaših osebnih podatkov.<br />
              
              Matična št.: 7255691000 · ID za DDV: SI22399933<br />
              
              E-pošta: <a href="mailto:sales@emotres.com" className="text-brand hover:underline">sales@emotres.com</a>
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-text-primary mb-3">2. Kaj obdelujemo, zakaj in kako dolgo</h2>
            <ul className="list-disc pl-5 space-y-2 mt-2">
              <li><strong className="text-text-primary">Kontaktni obrazci in obrazci za ponudbo.</strong>  Hranimo vaše ime, e-poštni naslov, zadevo, sporočilo, vrsto in jezik obrazca, čas, vaš naslov IP, vrsto brskalnika in naprave (uporabniški agent) ter stran, s katere ste prišli. Vaše sporočilo uporabljamo za odgovor: če zahtevate ukrepe pred sklenitvijo pogodbe z vami, na podlagi člena 6(1)(b) GDPR; pri drugih povpraševanjih, tudi v imenu podjetja, na podlagi našega zakonitega interesa, da nanje odgovorimo (člen 6(1)(f)). Tehnične podatke uporabljamo za preprečevanje zlorab obrazcev, kar je prav tako naš zakoniti interes. Povpraševanje, vključno z našo e-poštno kopijo, hranimo največ 3 leta po zadnjem stiku v zvezi z njim, razen če ga potrebujemo dlje za izpolnitev zakonske obveznosti ali obravnavo pravnega zahtevka.</li>
              <li><strong className="text-text-primary">Naročila in računi.</strong>  Če pri nas naročite, obdelujemo podatke, potrebne za izpolnitev naročila in izdajo računa, kot zahtevata pogodba in davčna zakonodaja. Pravna podlaga: pogodba (člen 6(1)(b)) in naše zakonske obveznosti (člen 6(1)(c)). Račune hranimo 10 let po koncu leta, na katero se nanašajo, kot zahteva slovenska davčna zakonodaja.</li>
              <li><strong className="text-text-primary">Strežniški dnevniki.</strong>  Vaš naslov IP, čas in zahtevana stran. Uporabljamo jih za delovanje spletnega mesta in njegovo zaščito pred napadi. Pravna podlaga: zakoniti interes (člen 6(1)(f)). Dnevnike spletnega strežnika hranimo 14 dni. Tehnični dnevnik storitve obrazcev lahko vsebuje tudi naslove IP; prepiše se, ko doseže omejitev velikosti, običajno v enem letu.</li>
              <li><strong className="text-text-primary">Google Analytics in Google Ads.</strong>  Samo z vašo privolitvijo. Glejte razdelek 3.</li>
            </ul>
            <p className="mt-3">
              
              To spletno mesto lahko berete, ne da bi izpolnili obrazec ali sprejeli Google Analytics ali Google Ads. Tehnični podatki o povezavi v strežniških dnevnikih se obdelujejo v vsakem primeru. Uporaba obrazcev je prostovoljna; brez vašega imena, e-poštnega naslova in sporočila vam ne moremo odgovoriti.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-text-primary mb-3">3. Piškotki, Google Analytics in Google Ads</h2>
            <p>
              
              Ob prvem obisku vas vprašamo, ali smemo uporabljati dve Googlovi storitvi. Dokler ne privolite, se njuni skripti ne naložita in ne nastavita piškotkov. Privolite lahko v uporabo ene ali obeh storitev ali pa zavrnete obe. Spletno mesto v vseh primerih deluje enako.
            </p>
            <ul className="list-disc pl-5 space-y-2 mt-2">
              <li><strong className="text-text-primary">Google Analytics</strong>  nam pokaže, katere strani so obiskane. Uporablja piškotka <code>_ga</code>, ki razlikuje med brskalniki, in <code>_ga_6BEVZ36QEB</code>, ki ohranja stanje obiska. Veljata do 2 leti in se lahko ob ponovnem obisku obnovita; vaš brskalnik ju lahko izbriše prej. Google prejme podatke o obiskanih straneh, vaši približni lokaciji ter vašem brskalniku in napravi. Podatke o posameznih dogodkih v našem računu hranimo največ 14 mesecev. Zbirna poročila brez posameznih obiskovalcev hranimo dlje.</li>
              <li><strong className="text-text-primary">Google Ads</strong>  nam pokaže, ali je oseba, ki je prišla prek našega oglasa, poslala povpraševanje. Uporablja piškotke, ki se začnejo z <code>_gcl_</code>, na primer <code>_gcl_au</code>  in po kliku na oglas <code>_gcl_aw</code>, lahko pa uporablja tudi piškotke, ki se začnejo z <code>_gac_</code>. Veljajo do 90 dni. V lokalni shrambi vašega brskalnika lahko hrani tudi vnos <code>_gcl_ls</code>, ki ostane, dokler tukaj ne prekličete privolitve ali počistite shrambe. Google nato meritev hrani tudi na svojih strežnikih po svojih pravilih. Te storitve ne uporabljamo za prikazovanje prilagojenih oglasov.</li>
            </ul>
            <p className="mt-3">
              
              Pravna podlaga: vaša privolitev (člen 6(1)(a) GDPR in 225. člen Zakona o elektronskih komunikacijah, ZEKom-2). Za katero koli storitev jo lahko kadar koli prekličete: <CookieSettingsButton />. Nato to storitev na tem spletnem mestu prenehamo uporabljati in izbrišemo, kar je shranila pod naslovom našega spletnega mesta. S tem ne izbrišemo podatkov, ki jih je Google že prejel, ali piškotkov na Googlovih domenah. Preklic ne vpliva na zakonitost obdelave, izvedene na podlagi privolitve pred njenim preklicem.
            </p>
            <p className="mt-3">
              
              Da si zapomni vašo izbiro, spletno mesto v lokalni shrambi vašega brskalnika hrani en vnos, <code>emotres.consent.v1</code>, z vašim odgovorom in časom odgovora. Po enem letu vas vprašamo znova.
            </p>
            <p className="mt-3">
              
              Kontaktna stran vsebuje povezavo do Google Zemljevidov. Na našem spletnem mestu se iz te storitve ne naloži ničesar. Če sledite povezavi, velja Googlova politika zasebnosti.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-text-primary mb-3">4. Kdo prejme vaše podatke</h2>
            <p>
              
              Vaših podatkov ne prodajamo in ne oddajamo v najem. Po potrebi jih prejmejo:
            </p>
            <ul className="list-disc pl-5 space-y-2 mt-2">
              <li>Hetzner Online GmbH, Nemčija: strežnik, na katerem delujejo to spletno mesto in njegovi obrazci</li>
              <li>Google Ireland Limited: naša e-pošta in, če privolite, Google Analytics, oboje v našem imenu. Pri Google Ads, če privolite, je Google odgovoren za lastno obdelavo</li>
              <li>Pri povpraševanjih, poslanih s kitajskih strani: tudi naš partner na Kitajskem, ki nam pomaga odgovarjati v kitajščini</li>
              <li>Kurirska podjetja: ime, naslov in kontaktni podatki za dostavo</li>
              <li>Naši računovodje in pravni svetovalci, ki so zavezani k zaupnosti, ter javni organi, kadar to zahteva zakon</li>
            </ul>
            <p className="mt-3">
              
              Google lahko podatke obdeluje zunaj Evropskega gospodarskega prostora, tudi v Združenih državah Amerike. Za Google LLC velja sklep Evropske komisije o ustreznosti okvira za varstvo zasebnosti podatkov med EU in ZDA; kadar ne velja, Googlovi pogoji vključujejo standardne pogodbene klavzule Komisije. <a href="https://policies.google.com/privacy/frameworks" target="_blank" rel="noopener noreferrer" className="text-brand hover:underline">Googlovi okviri za prenos podatkov</a>. Za Kitajsko sklepa o ustreznosti ni. Povpraševanje s kitajskih strani posredujemo samo zato, da odgovorimo na zahtevo, ki ste jo navedli v njem (člen 49(1)(b) GDPR).
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-text-primary mb-3">5. Vaše pravice</h2>
            <p>
              
              Od nas lahko zahtevate dostop do svojih podatkov, njihov popravek, izbris ali omejitev obdelave ter kopijo v strojno berljivi obliki. Vsako privolitev lahko kadar koli prekličete.
            </p>
            <p className="mt-3">
              <strong className="text-text-primary">Pravica do ugovora: kadar koli lahko iz razlogov, povezanih z vašim posebnim položajem, ugovarjate obdelavi, ki temelji na našem zakonitem interesu.</strong>
            </p>
            <p className="mt-3">
              
              Pišite na <a href="mailto:sales@emotres.com" className="text-brand hover:underline">sales@emotres.com</a>. Odgovorimo v enem mesecu. Pritožbo lahko vložite tudi pri Informacijskem pooblaščencu (<a href="https://www.ip-rs.si" target="_blank" rel="noopener noreferrer" className="text-brand hover:underline">ip-rs.si</a>) ali pri organu za varstvo podatkov v državi, kjer prebivate.
            </p>
            <p className="mt-3">
              
              Odločitev, ki bi imele za vas pravne ali podobno pomembne učinke, ne sprejemamo zgolj z avtomatiziranimi sredstvi, vključno z oblikovanjem profilov. Samodejna preverjanja le filtrirajo neželeno vsebino in omejujejo pogostost pošiljanja obrazcev.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-text-primary mb-3">6. Varnost</h2>
            <p>
              
              Povezava s tem spletnim mestom je šifrirana, dostop do vaših podatkov pa imajo samo osebe, ki jih potrebujejo za svoje delo.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-bold text-text-primary mb-3">7. Spremembe</h2>
            <p>
              
              Če spremenimo način obdelave podatkov, posodobimo to stran in datum na vrhu. Če sprememba zahteva vašo privolitev, vas zanjo prosimo znova.
            </p>
          </section>

        </div>
      </div>
    </main>
  );
}
