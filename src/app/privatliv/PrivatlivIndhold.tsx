export const PRIVATLIV_LEAD =
  "Kort fortalt: Snakkespil ved ikke, hvem du er. Der er ingen konto, ingen cookies og ingen reklamer.";

/** The text of the page; the site wraps it in TextPage, the app in AppTextScreen */
export function PrivatlivIndhold({ app = false }: { app?: boolean }) {
  return (
    <>
      <h2>Det, du gemmer, bliver hos dig</h2>
      <p>
        Favoritter, fremskridt, statistik og dine egne spørgsmål gemmes kun i din browser eller i appen på din
        telefon. De sendes aldrig til os. Sletter du browserdata eller appen, forsvinder de også.
      </p>

      <h2>Hvad vi måler</h2>
      <p>
        Vi bruger Umami (selvhostet på vores egen server i EU, ingen cookies, ingen persondata) til at tælle sidevisninger
        og enkelte handlinger, fx at et spil bliver startet, og hvilken kategori det er. Umami gemmer hverken
        IP-adresser eller personoplysninger. Det giver din browser et anonymt besøgs-id, der er regnet ud af
        IP-adresse og browser med et hemmeligt tal, som skiftes jævnligt. Så kan Umami se, at sidevisninger inden
        for samme periode kommer fra den samme browser, men ikke hvem du er, og id&rsquo;et kan ikke føres tilbage
        til din IP-adresse.
      </p>
      <p>
        Teksten i dine egne spørgsmål bliver aldrig sendt nogen steder hen.
      </p>
      <p>
        Tallene på siden »Hvad spiller folk?« kommer fra den samme anonyme statistik og viser kun summer.
      </p>

      <h2>Nye kort i appen</h2>
      <p>
        Appen henter nye og rettede kort fra snakkespil.dk, når den starter, dog højst hver sjette time pr. sprog. Som ved ethvert besøg på en hjemmeside ser serveren din IP-adresse og tidspunktet. Vi sender ikke noget om dig, dine favoritter eller dit køb med.
      </p>

      <h2>Når du rapporterer et kort</h2>
      <p>
        Rapportér-knappen sender kortets nummer, den årsag, du vælger, og din kommentar, hvis du skriver en, til os som en
        mail. Vi får ikke dit navn, din mail eller din IP-adresse i mailen. Mailen sendes gennem mailtjenesten Resend.
        For at holde spam ude bruger formularen Cloudflare Turnstile, som tjekker, at du er et menneske. Den hentes først,
        når du åbner formularen, og sætter ikke sporings-cookies. Din IP-adresse bruges kortvarigt af Cloudflare til
        tjekket og til at begrænse, hvor mange rapporter der kan sendes fra samme adresse. Den gemmes ikke af os.
      </p>

      <h2>Appen</h2>
      <p>
        Appen til iPhone og Android gør det samme som hjemmesiden og gemmer også alt på telefonen. Hvis du slår
        påmindelser om dagens spørgsmål til, planlægges de lokalt på telefonen. Der bruges ingen push-server.
      </p>

      {app && (
        <>
          <h2>Købet i appen</h2>
          <p>
            I appen kan du købe Alle bunker som et engangskøb. Betalingen går gennem App Store eller Google Play, og vi ser
            aldrig dine kortoplysninger. For at huske dit køb bruger appen RevenueCat, som er vores databehandler. Når appen
            starter, sender den et anonymt app-id, dit køb samt enhedstype og styresystem til RevenueCat, og RevenueCat ser din
            IP-adresse. Der er ingen konto, og id&rsquo;et kan ikke føres tilbage til dig. Oplysningerne bruges kun til at vide,
            om du har købt, og til at gendanne købet på en ny telefon.
          </p>
        </>
      )}
      {!app && (
        <>
          <h2>Køb i appen</h2>
          <p>
            Hjemmesiden har ingen køb og sender intet til RevenueCat. Appen er gratis at bruge og har ét valgfrit
            engangskøb, Alle bunker. Betalingen går gennem App Store eller Google Play, og vi ser aldrig dine
            kortoplysninger. For at huske dit køb bruger appen RevenueCat, som er vores databehandler. Når appen starter,
            sender den et tilfældigt, anonymt app-id, dit køb samt enhedstype og styresystem til RevenueCat, og
            RevenueCat ser din IP-adresse. Der er ingen konto og intet navn eller mail, og id&rsquo;et kan ikke føres
            tilbage til dig. Oplysningerne bruges kun til at vide, om du har købt, og til at gendanne købet på en ny
            telefon, ikke til sporing eller reklamer.
          </p>
        </>
      )}

      <h2>Fejlrapporter fra appen</h2>
      <p>Går noget galt i appen til iPhone eller Android, sender den en teknisk fejlrapport til vores egen server hos Hetzner i Finland via Cloudflare. Rapporten indeholder fejltypen og hvor i appen fejlen skete, appens version, telefonmodel og styresystem. Vi bruger den kun til at rette fejl, og den slettes efter 90 dage. Som alle servere modtager serveren og Cloudflare teknisk den IP-adresse, rapporten kommer fra, men den gemmes ikke i rapporten.</p>

      <h2>Hvem står bag</h2>
      <p>
        Snakkespil er lavet af Mahope ved Mads Holst Jensen. Har du spørgsmål om privatliv, så skriv til{" "}
        <a href="mailto:mads@mahoje.dk">mads@mahoje.dk</a>.
      </p>
      <p className="text-sm text-blaek-2">Opdateret 26. december 2026.</p>
    </>
  );
}
