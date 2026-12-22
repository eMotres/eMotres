import { languageAlternates } from '@/i18n/locales';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: "Novice",
  alternates: {
    canonical: '/sl/news/',
    languages: languageAlternates('/news/'),
  },
  description:
    "Novosti iz eMotres — rezultati preskusov, mejniki in objave programa AeroStator Core™: preskusi CIANO14 40_12 in CIANO42 150_30 na preskuševališču, primerjave izkoristka s T-Motor in rekordi trajne moči.",
};

type NewsItem = {
  date: string;
  title: string;
  image?: string;
  /** Extra stills rendered stacked under the intro (LinkedIn-style gallery). */
  images?: string[];
  video?: string;
  intro: string[];
  metrics?: { k: string; v: string }[];
  outro?: string[];
  url: string;
};

// Newest first.
const news: NewsItem[] = [
  {
    date: '13. avgust 2026',
    title: "8 kW/kg trajne moči — pri motorju z maso 125 g",
    images: ['/images/news/news-aug13-8kwkg-table.png', '/images/news/news-aug13-8kwkg-thermal.webp'],
    intro: [
      "Pravkar smo pri motorju CIANO14 40_12 izmerili 1.014 W trajne moči na gredi — 8,11 kW/kg pri motorju z maso 125 gramov, s 3-krakim propelerjem 10×5 pri 24,6 V / 55 A.",
      "Kaj to omogoča: topologija AeroStator Core™ zagotavlja dvakrat večjo hladilno površino statorja kot običajna zasnova; tuljave iz pravokotne žice prepolovijo upornost navitja — polni bakreni presek pa obenem deluje kot toplotni ponor, zato isti del, ki ustvari manj toplote, to tudi odvaja; ter optimiziran pogon, razvit skupaj s podjetjem FOURnamics GmbH in njihovim ESC nCTRL.",
    ],
    metrics: [
      { k: "Trajna moč na gredi", v: "1.014 W" },
      { k: "Gostota moči (na gredi)", v: "8,11 kW/kg" },
      { k: "Potisk", v: "4.300 g" },
      { k: "Vrtilna hitrost", v: "14.400 rpm" },
      { k: "Izkoristek sistema", v: "74,9 %" },
      { k: "Temperatura tuljave", v: "201 °C (IR, največ)" },
    ],
    outro: [
      "Topologija statorja lahko zagotovi le toliko, kolikor dopušča ESC — in nCTRL ji je omogočil vse.",
    ],
    url: 'https://www.linkedin.com/posts/vadim-shcherbakov-4b2aa020_8-kwkg-continuous-on-a-125-g-motor-we-ugcPost-7493606955014483968-Obrg',
  },
  {
    date: '12. avgust 2026',
    title: "Polovica mase, enak razred potiska — CIANO14 v primerjavi z motorji 4215 za velike tovore",
    images: [
      '/images/news/news-aug12-4215-photo.webp',
      '/images/news/news-aug12-4215-table.png',
      '/images/news/news-aug12-4215-charts.png',
    ],
    intro: [
      "Želite svojemu kvadrokopterju odvzeti pol kilograma, ne da bi žrtvovali izkoristek? Poglejte motorje — tam se skriva masa. Motorji razreda 4215, ki poganjajo večino kvadrokopterjev za velike tovore, imajo vsak maso 257–262 g. CIANO14 40_12 ima le 125 g — in pokriva povsem enako območje potiska.",
      "Skupaj s podjetjem FOURnamics GmbH in njihovim ESC nCTRL smo CIANO14 40_12 primerjali s tremi motorji razreda 4215 na istem preskuševališču 6S (AERONAUT 12×5, 2-kraki):",
    ],
    metrics: [
      { k: "Najvišji izkoristek sistema", v: "93,6 % (motor + ESC)" },
      { k: "Najboljši 4215 na preskusu", v: "78,1 %" },
      { k: "Pri polnem plinu", v: "80,5 % v primerjavi z 71,3 %" },
      { k: "Prihranek mase", v: ">125 g na motor · ~500 g na kvadrokopter" },
      { k: "Potisk pri 1.500 W", v: "5.237 g — najboljši na preskusu" },
      { k: "Potisk na gram motorja", v: "41,9 — 2,1× najboljši 4215" },
    ],
    outro: [
      "Vse aerodinamične prednosti so bile na strani konkurentov — njihovi 3-kraki 13″ propelerji imajo ~17 % večjo površino diska kot naš 2-kraki 12″ — kljub temu je CIANO14 dosegel višji izkoristek.",
      "In 500 g manj mase zračnega plovila nikoli ne pomeni le 500 g: pomeni manjši potreben potisk za lebdenje, manjšo porabo toka in daljši čas letenja — ali možnost prevoza 500 g dodatnega tovora brez poslabšanja zmogljivosti. Polovica mase. Enak razred potiska. Višji izkoristek.",
    ],
    url: 'https://www.linkedin.com/posts/vadim-shcherbakov-4b2aa020_electricmotors-uav-dronetechnology-ugcPost-7493171849166573569-l_DV',
  },
  {
    date: '21. julij 2026',
    title: "Dva koaksialna motorja ali en večji propeler? Prednost je daljši čas letenja",
    image: '/images/news/news-jul21-coaxial.webp',
    intro: [
      "Pogosta zasnova za velike tovore: koaksialni par motorjev T-Motor V3115 z 10″ propelerjema — 600 W moči na gredi. Toda koaksialna propelerja tekmujeta za isti zrak — spodnji v toku za zgornjim izgubi ~20 % izkoristka.",
      "Naš predlog: zamenjajte ju z enim CIANO14 40_12 z 12″ propelerjem, prilagojenim za enak potisk. Na osnovi tehnologije AeroStator Core™. Enak potisk (~2.865 g), enaka baterija:",
    ],
    metrics: [
      { k: "Standardni BLDC", v: "−21 % moči · +27 % časa letenja" },
      { k: "S krmilnikom FOC", v: "−28 % moči · +39 % časa letenja" },
      { k: "Odstranjena masa", v: "~167 g (1 motor + 1 ESC)" },
      { k: "En 12″ propeler", v: "506 W na gredi · 9.300 rpm" },
      { k: "Potreben navor", v: "~2× v primerjavi z 10″" },
      { k: "Izkoristek", v: "~69 % (BLDC) → ~76 % (FOC, ocena)" },
    ],
    outro: [
      "Posebnost: en 12″ propeler deluje pri ~2× večjem navoru — tu se izkaže naše navitje iz ploščate žice, ki ohranja velik navor in visok izkoristek brez pregrevanja.",
      "Te vrednosti so ocene — delovna točka za 12″ je modelirana na podlagi naših izmerjenih podatkov za 10″. Naslednji korak je preverjanje na preskuševališču z 12″ propelerjem; rezultate bomo objavili. AeroStator Core™ je na voljo partnerjem za licenciranje in skupno proizvodnjo.",
    ],
    url: 'https://www.linkedin.com/posts/vadim-shcherbakov-4b2aa020_drones-uav-evtol-activity-7485227310363860992-R9El',
  },
  {
    date: '18. julij 2026',
    title: "84,2 % izkoristek sistema s FOC — CIANO14 40_12 zaključi preskus s sinusnim krmiljenjem",
    image: '/images/news/news-jul18-foc.webp',
    video: '/videos/news-jul18-foc.mp4',
    intro: [
      "Pravkar smo zaključili preskus FOC z motorjem CIANO14 40_12 — našim motorjem z notranjim rotorjem razreda 3115 z maso 125 gramov, zasnovanim na AeroStator Core™. Najvišji izkoristek sistema (krmilnik + motor, merjeno na enosmernem vodilu) je dosegel 84,2 %, pri čemer je v delovnem območju ostajal na platoju 82–84 %. Za primerjavo: prejšnji preskus s krmilnikom BLDC s trapezno komutacijo je dosegel največ 76,9 %.",
    ],
    metrics: [
      { k: "Najvišji izkoristek sistema", v: "84,2 %" },
      { k: "Plato izkoristka", v: '82–84 %' },
      { k: "v primerjavi s trapeznim BLDC", v: "+7 pp (največ 76,9 %)" },
      { k: "Propeler", v: "10×4,5 · 2-kraki" },
      { k: "Napetost vodila", v: '22 V' },
      { k: "Preskušanje", v: "Preskuševališče s propelerjem · meritev v 12 točkah" },
    ],
    outro: [
      "Zakaj je to pomembno: standardni motor 3115 dosega največ približno 300–350 W trajne moči. Ta motor vzdržuje 6 kW/kg — več kot 2,5× trajno moč katerega koli motorja razreda 3115, s katerim smo ga primerjali. Enake zunanje mere, 2,5× trajna izhodna moč. Pri pogonu UAV vsaka prihranjena vatna ura pomeni več tovora in daljši čas letenja.",
    ],
    url: 'https://www.linkedin.com/posts/vadim-shcherbakov-4b2aa020_foc-electricmotors-uav-ugcPost-7483804372259246080-Yv2D',
  },
  {
    date: '23. junij 2026',
    title: "6 kW/kg trajne moči — CIANO14 40_12 deluje neprekinjeno 30 minut",
    image: '/images/news/news-jun23-continuous.jpg',
    video: '/videos/news-jun23-continuous.mp4',
    intro: [
      "CIANO14 40_12 smo na propelerjskem preskuševališču poganjali neprekinjeno 30 minut — pri približno 2,5× trajni moči katerega koli motorja razreda 3115 na trgu. Preskuševališče je v 29. minuti zabeležilo naslednje vrednosti (motor z maso 125 g):",
    ],
    metrics: [
      { k: "Potisk", v: "3.455 g" },
      { k: "Moč na gredi", v: "770 W (6,16 kW/kg)" },
      { k: "Električna vhodna moč", v: "1.038 W" },
      { k: "Izkoristek sistema", v: "74,2 %" },
      { k: "Tok", v: "43,85 A @ 23,7 V" },
      { k: "Najvišja temperatura", v: "150 °C (ustaljeno)" },
    ],
    outro: [
      "Standardni motor 3115 doseže največ 300–350 W trajne moči, preden doseže toplotne omejitve. Enake zunanje mere — 2,5× trajna moč. Navitje ves čas ostaja znotraj temperaturne omejitve izolacije 200 °C.",
    ],
    url: 'https://www.linkedin.com/posts/vadim-shcherbakov-4b2aa020_electricmotors-bldc-aerostatorcore-activity-7475080394271358976-39zl',
  },
  {
    date: '16. junij 2026',
    title: "Motor z notranjim rotorjem, ki prekaša vodilni motor z zunanjim rotorjem v razredu",
    image: '/images/news/news-jun16-vs-tmotor.jpg',
    video: '/videos/news-jun16-vs-tmotor.mp4',
    intro: [
      "Prvi preskusi CIANO14 40_12, zasnovanega na AeroStator Core™, postavljajo pod vprašaj temeljno domnevo tega razreda. Splošno prepričanje je, da motorji z zunanjim rotorjem pri pogonu dronov prevladujejo po izkoristku in gostoti potiska — naši prvi podatki kažejo drugače.",
      "Primerjava z vodilnim motorjem z zunanjim rotorjem T-Motor V3115 v razredu, z enakim propelerjem in pri enakih 24 V:",
    ],
    metrics: [
      { k: "Izkoristek sistema", v: "+12–13 pp pri velikem potisku" },
      { k: "Najvišji izkoristek sistema", v: "76,9 % (plato 75–77 %)" },
      { k: "T-Motor V3115 pri največji vrednosti", v: '~64 %' },
    ],
    outro: [
      "To so rezultati s trapeznim BLDC — na FOC še nismo prešli, zato je prostor za izboljšanje očiten. Sledi: krmilnik, vgrajen neposredno v motor, pločevina debeline 0,15 mm in folijske (ploščate) tuljave.",
    ],
    url: 'https://www.linkedin.com/posts/vadim-shcherbakov-4b2aa020_drones-uav-electricmotors-activity-7472592376310468608-pxKm',
  },
  {
    date: '7. maj 2026',
    title: "Prvi rezultati preskusov — 150_30 doseže 50 kg trajnega potiska",
    image: '/images/news/news-may-150-30.jpg',
    intro: [
      "Prvi motor za pogon dronov, zasnovan na AeroStator Core™, je zaključil začetne preskuse na preskuševališču potiska. Pri 50 kg trajnega potiska (56″ propeler, krmilnik BLDC):",
    ],
    metrics: [
      { k: "Trajni potisk", v: "50 kg" },
      { k: "Moč na gredi", v: "~7.800 W" },
      { k: "Navor", v: "~32 N·m (10,7 N·m/kg)" },
      { k: "Specifična moč", v: "2.600 W/kg" },
      { k: "Izkoristek motorja", v: '91 %' },
      { k: "Obratovalna temperatura", v: "115 °C (zračno hlajenje)" },
    ],
    outro: [
      "Arhitektura AeroStator Core™ pretvori statorski jarem v aktivno hladilno strukturo — omogoča tangencialno magnetenje s standardnimi magneti F45SH pri zmogljivostih, ki običajno zahtevajo bistveno težje ali dražje hlajenje. Načrt razvoja: 60 kg trajnega potiska pri enaki masi 3 kg, z integracijo FOC, analizo 28- in 42-polne zasnove ter preskusi s 63″ propelerjem.",
    ],
    url: 'https://www.linkedin.com/posts/vadim-shcherbakov-4b2aa020_motres-aerostatorcore-dronemotors-activity-7458072864370462720-A9jB',
  },
];

export default function NewsPage() {
  return (
    <main className="min-h-screen bg-surface-primary">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-16 max-w-3xl">
        <header className="text-center mb-14">
          <span className="text-xs font-semibold uppercase tracking-widest text-brand bg-blue-50 px-3 py-1 rounded-full">
            
            Novice
          </span>
          <h1 className="text-4xl md:text-5xl font-extrabold text-text-primary mt-4 mb-5">
            
            Novosti iz eMotres
          </h1>
          <p className="text-lg text-text-secondary max-w-2xl mx-auto leading-relaxed">
            
            Rezultati preskusov, mejniki in objave programa AeroStator Core™.
          </p>
        </header>

        <div className="space-y-8">
          {news.map((item) => (
            <article key={item.url} className="bg-surface-secondary rounded-2xl border border-border p-7 sm:p-8">
              {item.video ? (
                <div className="rounded-xl overflow-hidden mb-5 bg-black flex justify-center">
                  <video
                    controls
                    preload="metadata"
                    playsInline
                    poster={item.image}
                    className="max-h-[30rem] w-auto"
                  >
                    <source src={item.video} type="video/mp4" />
                  </video>
                </div>
              ) : item.images ? (
                <div className="space-y-3 mb-5">
                  {item.images.map((src) => (
                    <div key={src} className="rounded-xl overflow-hidden bg-surface-tertiary flex justify-center">
                      <img src={src} alt={item.title} loading="lazy" className="max-h-[30rem] w-auto max-w-full object-contain" />
                    </div>
                  ))}
                </div>
              ) : item.image ? (
                <div className="rounded-xl overflow-hidden mb-5 bg-surface-tertiary flex justify-center">
                  <img src={item.image} alt={item.title} loading="lazy" className="max-h-96 w-auto object-contain" />
                </div>
              ) : null}
              <time className="text-xs font-semibold uppercase tracking-wider text-brand">{item.date}</time>
              <h2 className="text-2xl font-bold text-text-primary mt-2 mb-4 leading-tight">{item.title}</h2>

              {item.intro.map((p) => (
                <p key={p} className="text-text-secondary leading-relaxed mb-4">
                  {p}
                </p>
              ))}

              {item.metrics && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 my-5">
                  {item.metrics.map((m) => (
                    <div key={m.k} className="bg-surface-primary rounded-lg border border-border px-3 py-2">
                      <div className="text-xs text-text-secondary">{m.k}</div>
                      <div className="text-sm font-bold text-text-primary">{m.v}</div>
                    </div>
                  ))}
                </div>
              )}

              {item.outro?.map((p) => (
                <p key={p} className="text-text-secondary leading-relaxed mb-4">
                  {p}
                </p>
              ))}

              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-sm font-semibold text-brand hover:gap-3 transition-all mt-1"
              >
                
                Preberite na LinkedInu
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                </svg>
              </a>
            </article>
          ))}
        </div>
      </div>
    </main>
  );
}
