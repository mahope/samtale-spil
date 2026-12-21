/**
 * Adult track of the New Year quiz: the fact-checked questions about 2026 (J4), checked 21/12-2026 against the
 * sources below. Only what the sources show: no new facts. The texts are in src/locales/{da,en}/nytaarsquiz-aaret.ts,
 * this file has what is the same in every language: the order, the category and the sources.
 */
import type { QuizKilde } from "./types";

export const AARET_KILDER: Record<string, { kategori: string; kilder: QuizKilde[] }> = {
  "v26-01": { kategori: "danmark", kilder: [
    { url: "https://sport.tv2.dk/live/haandbold/2026-02-01-danmark-er-europamester-efter-vild-finale", titel: "TV 2 Sport: Danmark er europamester efter vild finale", dato: "2026-02-01" },
    { url: "https://lex.dk/EM_i_h%C3%A5ndbold_for_m%C3%A6nd_2026", titel: "Lex: EM i håndbold for mænd 2026", dato: "2026-02-01" },
  ] },
  "v26-02": { kategori: "danmark", kilder: [
    { url: "https://www.eurosport.dk/hurtiglob-pa-skojter/ol-milano-cortina-2026/2026/milano-cortina-2026-viktor-hald-thorup-vinder-solv-i-gigantisk-sensation_sto23273951/story.shtml", titel: "Eurosport: Viktor Hald Thorup vinder sølv i gigantisk sensation", dato: "2026-02-21" },
    { url: "https://sport.tv2.dk/vinter-ol/medaljer", titel: "TV 2 Sport: Medaljeoverblik Vinter-OL 2026", dato: "2026-02-23" },
  ] },
  "v26-03": { kategori: "danmark", kilder: [
    { url: "https://nyheder.tv2.dk/2026-05-17-bulgarien-goer-comeback-og-vinder-eurovision-for-foerste-gang-nogensinde", titel: "TV 2: Bulgarien gør comeback og vinder Eurovision for første gang nogensinde", dato: "2026-05-17" },
    { url: "https://en.wikipedia.org/wiki/Eurovision_Song_Contest_2026", titel: "Wikipedia: Eurovision Song Contest 2026", dato: "2026-05-16" },
  ] },
  "v26-04": { kategori: "danmark", kilder: [
    { url: "https://dsn.dk/nyheder-og-arrangementer/menneskeskabt-er-aarets-ord-2026/", titel: "Dansk Sprognævn: Menneskeskabt er årets ord 2026", dato: "2026-12-15" },
  ] },
  "v26-05": { kategori: "danmark", kilder: [
    { url: "https://www.dmi.dk/nyheder/2026/varme-og-uvejr-ny-dansk-varmerekord-sat-i-baade-oedum-og-odense", titel: "DMI: Varme og uvejr: Ny dansk varmerekord sat i både Ødum og Odense", dato: "2026-06-27" },
  ] },
  "v26-06": { kategori: "danmark", kilder: [
    { url: "https://www.tvmidtvest.dk/viborg/sa-er-superligaen-afgjort-tillykke-til-agf-b56b1", titel: "TV Midtvest: Så er Superligaen afgjort: Tillykke til AGF", dato: "2026-04-06" },
    { url: "https://da.wikipedia.org/wiki/Superligaen_2025-26", titel: "Wikipedia: Superligaen 2025-26", dato: "2026-05-17" },
  ] },
  "v26-07": { kategori: "danmark", kilder: [
    { url: "https://nyheder.tv2.dk/live/samfund/2026-07-01-larven-fra-helvede-spreder-sig/larven-fra-helvede--er-ikke-saa-farlig-lyder-det-fra-forskere?entry=8a62f2f8-76fa-46e8-abaf-0ae553356b80", titel: "TV 2: 'Larven fra Helvede' er ikke så farlig, lyder det fra forskere", dato: "2026-07-01" },
  ] },
  "v26-08": { kategori: "danmark", kilder: [
    { url: "https://nyheder.tv2.dk/politik/2026-06-01-nu-faar-danmark-en-ny-regering", titel: "TV 2: Overblik: Nu får Danmark en ny regering", dato: "2026-06-01" },
    { url: "https://www.dr.dk/ligetil/indland/danmark-har-faaet-en-ny-regering-2", titel: "DR Ligetil: Danmark har fået en ny regering", dato: "2026-06-03" },
    { url: "https://da.wikipedia.org/wiki/Folketingsvalget_2026", titel: "Wikipedia: Folketingsvalget 2026 (valgdato 24. marts)", dato: "2026-03-24" },
  ] },
  "v26-09": { kategori: "danmark", kilder: [
    { url: "https://www.dr.dk/ligetil/indland/danmark-har-faaet-en-ny-regering-2", titel: "DR Ligetil: Danmark har fået en ny regering", dato: "2026-06-03" },
    { url: "https://stm.dk/presse/pressemeddelelser/2026/regeringen-mette-frederiksen-iii/", titel: "Statsministeriet: Regeringen Mette Frederiksen III (21 ministre)", dato: "2026-06-03" },
  ] },
  "v26-10": { kategori: "danmark", kilder: [
    { url: "https://9to5toys.com/2026/01/06/lego-stage-ces-2026-reveal/", titel: "9to5Toys: LEGO officially reveals new Smart Bricks and minifigs, Star Wars sets", dato: "2026-01-06" },
  ] },
  "v26-11": { kategori: "danmark", kilder: [
    { url: "https://www.vikingeskibsmuseet.dk/nyheder/marinarkaeologer-har-fundet-flagskibet-dannebroge-225-aar-efter-slaget-paa-reden-2-april-1801", titel: "Vikingeskibsmuseet: Marinarkæologer har fundet flagskibet Dannebroge 225 år efter Slaget på Reden", dato: "2026-04-02" },
  ] },
  "v26-12": { kategori: "danmark", kilder: [
    { url: "https://slowtwitch.com/cycling/thats-a-wrap-2026-tour-de-france-finishes-in-paris/", titel: "Slowtwitch: That's a Wrap: 2026 Tour de France Finishes in Paris", dato: "2026-07-26" },
    { url: "https://www.cyclingnews.com/pro-cycling/live/tour-de-france-stage-21-live-shortened-stage-around-montmartre-and-champs-elysees-brings-race-to-a-close/", titel: "Cyclingnews: Tour de France stage 21 as it happened", dato: "2026-07-26" },
  ] },
  "v26-13": { kategori: "verden", kilder: [
    { url: "https://www.ecb.europa.eu/press/pr/date/2026/html/ecb.pr260101~c830245e42.en.html", titel: "ECB: Press release on Bulgaria joining the euro area", dato: "2026-01-01" },
  ] },
  "v26-14": { kategori: "verden", kilder: [
    { url: "https://www.abc.net.au/news/2026-03-26/sarah-mullally-church-of-england-archbishop-of-canterbury/106496620", titel: "ABC News (Australia): Sarah Mullally enthroned as first female Archbishop of Canterbury", dato: "2026-03-26" },
  ] },
  "v26-15": { kategori: "verden", kilder: [
    { url: "https://nyheder.tv2.dk/2026-05-17-bulgarien-goer-comeback-og-vinder-eurovision-for-foerste-gang-nogensinde", titel: "TV 2: Bulgarien gør comeback og vinder Eurovision for første gang nogensinde", dato: "2026-05-17" },
    { url: "https://en.wikipedia.org/wiki/Eurovision_Song_Contest_2026", titel: "Wikipedia: Eurovision Song Contest 2026", dato: "2026-05-16" },
  ] },
  "v26-16": { kategori: "verden", kilder: [
    { url: "https://abc7ny.com/post/oscars-2026-battle-another-wins-best-picture-98th-academy-awards/18719481/", titel: "ABC7 New York: One Battle After Another wins best picture at 98th Academy Awards", dato: "2026-03-16" },
  ] },
  "v26-17": { kategori: "verden", kilder: [
    { url: "https://www.kswo.com/2026/11/21/grand-theft-auto-vi-sets-record-with-379b-first-day-retail-sales/?outputType=amp", titel: "KSWO (AP): Grand Theft Auto VI sets record with $3.79B first-day retail sales", dato: "2026-11-21" },
  ] },
  "v26-18": { kategori: "verden", kilder: [
    { url: "https://sagradafamilia2026.org/en/", titel: "Sagrada Família 2026: official centenary site", dato: "2026-06-10" },
    { url: "https://www.yahoo.com/news/articles/spirit-sky-barcelonas-sagrada-fam-100427173.html", titel: "Euronews via Yahoo: Barcelona's Sagrada Família becomes the world's tallest church", dato: "2025-10-31" },
  ] },
  "v26-19": { kategori: "verden", kilder: [
    { url: "https://en.wikipedia.org/wiki/Super_Bowl_LX_halftime_show", titel: "Wikipedia: Super Bowl LX halftime show", dato: "2026-02-08" },
  ] },
  "v26-20": { kategori: "verden", kilder: [
    { url: "https://www.screendaily.com/news/cristian-mungius-fjord-wins-palme-dor-at-2026-cannes-film-festival/5217162.article", titel: "Screen Daily: Cristian Mungiu's Fjord wins Palme d'Or at 2026 Cannes Film Festival", dato: "2026-05-23" },
  ] },
  "v26-21": { kategori: "sport", kilder: [
    { url: "https://www.dr.dk/sporten/fodbold/vm/tiden-stod-stille-da-spanien-vandt-vm-og-messi-mistede-magten", titel: "DR Sporten: Tiden stod stille, da Spanien vandt VM, og Messi mistede magten", dato: "2026-07-19" },
    { url: "https://lex.dk/VM_i_fodbold_for_m%C3%A6nd", titel: "Lex: VM i fodbold for mænd", dato: "2026-07-19" },
    { url: "https://en.wikipedia.org/wiki/2026_FIFA_World_Cup_final", titel: "Wikipedia: 2026 FIFA World Cup final", dato: "2026-07-19" },
  ] },
  "v26-22": { kategori: "sport", kilder: [
    { url: "https://sport.tv2.dk/vinter-ol/medaljer", titel: "TV 2 Sport: Medaljeoverblik Vinter-OL 2026", dato: "2026-02-23" },
    { url: "https://en.wikipedia.org/wiki/2026_Winter_Olympics", titel: "Wikipedia: 2026 Winter Olympics", dato: "2026-02-22" },
  ] },
  "v26-23": { kategori: "sport", kilder: [
    { url: "https://www.cbsnews.com/news/2026-olympic-mascots-stoats-tina-milo/", titel: "CBS News: Meet the 2026 Winter Olympic mascots, the Milano Cortina stoats Tina and Milo", dato: "u.d." },
  ] },
  "v26-24": { kategori: "sport", kilder: [
    { url: "https://sports.yahoo.com/articles/kimi-antonelli-crowned-youngest-f1-231832108.html", titel: "Yahoo Sports: Antonelli crowned youngest F1 champion in Mexico", dato: "2026-11-01" },
    { url: "https://www.formula1.com/en/latest/article/this-is-just-the-beginning-antonelli-reflects-on-historic-title-triumph-as-he-receives-world-championship-trophy-at-fia-awards.2Rs13ay4pwKZsEFtaO7ndg", titel: "Formula1.com: Antonelli reflects on historic title triumph at FIA Awards", dato: "2026-12" },
  ] },
  "v26-25": { kategori: "sport", kilder: [
    { url: "https://slowtwitch.com/cycling/thats-a-wrap-2026-tour-de-france-finishes-in-paris/", titel: "Slowtwitch: That's a Wrap: 2026 Tour de France Finishes in Paris", dato: "2026-07-26" },
    { url: "https://www.cyclingnews.com/pro-cycling/live/tour-de-france-stage-21-live-shortened-stage-around-montmartre-and-champs-elysees-brings-race-to-a-close/", titel: "Cyclingnews: Tour de France stage 21 as it happened", dato: "2026-07-26" },
  ] },
  "v26-26": { kategori: "kultur", kilder: [
    { url: "https://www.nasa.gov/blogs/missions/2026/04/10/artemis-ii-flight-day-10-re-entry-live-updates/", titel: "NASA: Artemis II Flight Day 10: Live Re-Entry Updates", dato: "2026-04-10" },
    { url: "https://www.nasa.gov/gallery/artemis-ii-splashdown-and-recovery/", titel: "NASA: Artemis II Splashdown and Recovery", dato: "2026-04-10" },
  ] },
  "v26-27": { kategori: "kultur", kilder: [
    { url: "https://www.esa.int/media/total-solar-eclipse-12-august-2026-map-of-totality-in-spain", titel: "ESA: Total solar eclipse 12 August 2026, map of totality in Spain", dato: "2026-08-12" },
    { url: "https://www.astronomy.com/observing/total-solar-eclipse-2026-live-updates-from-iceland-and-spain/", titel: "Astronomy: Total solar eclipse 2026, as it happened from Iceland and Spain", dato: "2026-08-12" },
  ] },
  "v26-28": { kategori: "kultur", kilder: [
    { url: "https://www.nasa.gov/news-release/nasas-voyager-1-makes-history-reaching-one-light-day-from-earth/", titel: "NASA: Voyager 1 makes history reaching one light-day from Earth", dato: "2026-11-18" },
  ] },
  "v26-29": { kategori: "kultur", kilder: [
    { url: "https://www.aljazeera.com/news/2026/10/5/nobel-medicine-prize-honours-us-and-german-scientists-for-optogenetics-work", titel: "Al Jazeera: Nobel medicine prize honours US and German scientists for optogenetics work", dato: "2026-10-05" },
  ] },
  "v26-30": { kategori: "kultur", kilder: [
    { url: "https://www.kva.se/en/news/the-nobel-prize-in-physics-2026/", titel: "Royal Swedish Academy of Sciences: The Nobel Prize in Physics 2026", dato: "2026-10-06" },
  ] },
  "v26-31": { kategori: "sport", kilder: [
    { url: "https://en.wikipedia.org/wiki/Super_Bowl_LX", titel: "Wikipedia: Super Bowl LX", dato: "2026-02-08" },
  ] },
  "v26-32": { kategori: "sport", kilder: [
    { url: "https://www.nba.com/news/how-the-knicks-won-the-2026-nba-championship", titel: "NBA.com: Closer look at how the Knicks won the 2026 NBA championship", dato: "2026-06-14" },
  ] },
  "v26-33": { kategori: "sport", kilder: [
    { url: "https://sports.yahoo.com/articles/ballon-dor-2026-live-updates-140001627.html", titel: "Yahoo Sports: Ballon d'Or 2026 live updates and results", dato: "2026-10-26" },
  ] },
  "v26-34": { kategori: "sport", kilder: [
    { url: "https://www.uefa.com/uefachampionsleague/news/02a5-20c02e59f219-15e92acdc717-1000--paris-retain-champions-league-holders-edge-arsenal-on-pena/", titel: "UEFA.com: Paris retain Champions League: Holders edge Arsenal on penalties", dato: "2026-05-30" },
    { url: "https://en.wikipedia.org/wiki/2026_UEFA_Champions_League_final", titel: "Wikipedia: 2026 UEFA Champions League final", dato: "2026-05-30" },
  ] },
  "v26-35": { kategori: "sport", kilder: [
    { url: "https://sports.yahoo.com/article/maple-zayu-clutch-fifa-reveals-162935450.html", titel: "Yahoo Sports: Maple, Zayu and Clutch, FIFA reveals World Cup 2026 mascots", dato: "2025-09-25" },
  ] },
  "v26-36": { kategori: "kultur", kilder: [
    { url: "https://en.wikipedia.org/wiki/2026_Nobel_Prize_in_Literature", titel: "Wikipedia: 2026 Nobel Prize in Literature", dato: "2026-10-08" },
    { url: "https://lex.dk/Nobelprisen", titel: "Lex: Nobelprisen (modtagere 2026)", dato: "2026-10-08" },
  ] },
  "v26-37": { kategori: "kultur", kilder: [
    { url: "https://corp.oup.com/word-of-the-year/", titel: "Oxford University Press: Word of the Year", dato: "2026-12" },
  ] },
  "v26-38": { kategori: "kultur", kilder: [
    { url: "https://www.10news.com/us-news/merriam-websters-2026-word-of-the-year-reflects-the-growing-influence-of-ai", titel: "10News: Merriam-Webster's 2026 word of the year reflects the growing influence of AI", dato: "2026-12" },
    { url: "https://www.englishwithdev.com/2026/12/words-of-the-year-2026-new-dictionary-words.html", titel: "English with Dev: Words of the Year 2026", dato: "2026-12" },
  ] },
  "v26-39": { kategori: "verden", kilder: [
    { url: "https://www.aljazeera.com/news/2026/2/2/grammy-winners-2026-bad-bunny-kendrick-lamar-and-ice-criticism", titel: "Al Jazeera: Grammy winners 2026", dato: "2026-02-02" },
  ] },
  "v26-40": { kategori: "verden", kilder: [
    { url: "https://abc7ny.com/post/oscars-2026-battle-another-wins-best-picture-98th-academy-awards/18719481/", titel: "ABC7 New York: Oscars 2026 winners and records", dato: "2026-03-16" },
  ] },
};
