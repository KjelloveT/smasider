# Sjakkstien

Sjakkstien er Vyrdepil sitt lokale sjakkbrett. Opne Vyrdepil og vel **Sjakkstien**, eller bruk `/sjakk/`. Elevane kan øve på ei brikke, spele ein ven eller Stockfish og løyse graderte sjakknøtter. Tavla opnar med fasiten skjult.

## Kva blir hugsa?

Visingsval, oppgåveframgang og dei ti siste spelte partia blir lagra automatisk på nettlesarprofilen. Delte profilar deler òg historikken. Vel Innstillingar for å fjerne framgang, parti eller fråkopla pakkar kvar for seg. Nettlesaren kan fjerne data. Når lagring er sperra, kan du framleis øve i økta.

## Ein skuletime

1. På tavla vel læraren **Springaren hoppar**. La klassen føreslå kva ruter springaren når frå d4. Merk forslaga før du viser svaret.
2. I par går elevane frå **Rutehagen** til **Springaren ved kanten**. Byt kven som forklarer og kven som flyttar. Spør kvifor det er færre mål ved kanten enn i midten.
3. Prøv **Matt på bakre rad** eller vel nivå sjølv. Be eleven peike på fluktrutene før trekket.
4. Spel ei kort runde med to på same eining. Etterpå kan paret prøve det siste trekket om att og sjå Stockfish si vurdering.

Fråkopla omstart krev at eininga fyrst har opna sida og fått meldinga **Klar utan nett**. Opne Sjakknøtter med nett for automatisk nedlasting og sjå etter «30 108 nøtter klare utan nett». Opne Full-motoren med nett før du brukar han fråkopla. «Klar utan nett» gjeld sjakkgrunnpakka, ikkje resten av Vyrdepil. For ei heilt fråkopla eining kan skulen leggje den distribuerte nettstadpakka på ein lokal tenar. Sjå lisens- og byggjeoversikta i [KJELDER.md](KJELDER.md).

## Tren på opningar med varierande motspel

**Opningar** har 28 opningsfamiliar. Dei 280 valde teorilinene omfattar 279 ulike trekkrekkjer. Éi eksisterande line blir brukt i både slavisk og dronninggambit. Bruk opningsgruppe eller søk på namn, variant eller ECO. Vel kvit eller svart og to, opptil fire eller opptil åtte eigne trekk. Korte liner stoppar ved den siste dokumenterte stillinga.

Med blanda motspel vekslar verkstaden mellom dokumenterte svar ved same posisjon. Du kan òg velje ei grein og øve planane i henne. Pila viser nøkkeltrekket eller det siste motspelet. Hinta byrjar med planen og går vidare til brikke, pil og ei konkret fortsetjing. Verkstaden viser internasjonal SAN med norsk brikkebokstav i parentes der han er ulik.

Dronninggambit har 33 liner fordelte på ti val. Dei dekkjer avslege utvikling og avbyte, ortodoks, Carlsbad, Tarrasch, semi-Tarrasch, slavisk, semi-slavisk, Chigorin, Albin og akseptert. I blanda øving møter kvit fem ulike fyrstereaksjonar etter 1.d4 d5 2.c4.

Linene er redaksjonelt valde utdrag frå den lokale CC0-opningsboka. ECO og variantnamn viser dokumentasjon. Knappen **Spør Stockfish Lite** reknar i den faktiske stillinga og viser ei separat, rask vurdering. På same nettlesarprofil hugsar eininga automatisk talet på repetisjonar og om du brukte hint. Dei 3 865 linene i den fulle boka er til oppslag på tvers av opningar.

## Matt, taktikk og forsvar

Grunnpakka har 300 mattnøtter. Dei automatiske mattpakkane tek samlinga opp i 30 000. Du får òg ni små temapakkar med gaffel, binding, spidding, avdekt angrep, uverna brikke, avleiing, materiellvinst, forsvar og sluttspel. Etter nedlasting tek **Blanda** med både matt og taktikk når begge typar finst for den valde sida.

## Køyre lokalt

Frå rota i ei arbeidskopi med Python 3 og Node.js 24:

```sh
node --test sjakk/tests/*.test.mjs
python3 sjakk/tests/serve.py . 8173
```

Opne `http://127.0.0.1:8173/` og start Sjakkstien frå katalogen. Den lokale tenaren legg på dei same CSP- og MIME-reglane som sjakkruta. For nettlesarprøvene trengst Playwright for Python og Chromium. Køyr `python3 sjakk/tests/browser.py` med same tenar, eller gje programmet ei anna basisadresse som fyrste argument. Om naudsynt, set `SJAKK_CHROMIUM` til den lokale Chromium-binærfila.

Sjakkstien kan importere hovudlinja åleine eller opne nøsta PGN-greiner. Kommentarar, persondata og eksterne lenkjer følgjer ikkje med. Du kan bla, prøve alternative trekk, leggje motorlinjer i treet og eksportere treet som anonym PGN med internasjonal SAN. Ved «Finn vendepunkt» samanliknar motoren opptil 24 stillingar og viser opptil fem tydelege forskjellar. Utslaga er motorvurderingar, med eit avgrensa søk. FEN blir validert for spelbare stillingar. Full historisk oppnåelegheit kan ikkje alltid provast frå FEN åleine.

Sjakkreglane skil krav ved tre stillingsrepetisjonar eller 50 trekk frå automatisk remis ved fem stillingsrepetisjonar eller 75 trekk. Matt går føre automatisk remis på siste trekk. Daud stilling og mogleg hjelpmatt blir avgjorde for dei vanlege materialtilfella. Låste stillingar som krev uttømmande søk er eit manuelt dommarspørsmål. Ved tidsfall og oppgjeving kan dei gi eit anna utfall enn den automatiske materialkontrollen. Klokka set partiet på pause ved skjult fane, søvnpause eller motorfeil. Ho er laga for øving i klasserommet.

## Status for planen

- Etappe 0 er prøvd i lokal Chromium med eige brett, ekte motor, opningsoppslag og fråkopla omstart. Faktisk skjermlesar og skulen sitt svakaste utstyr står att.
- Etappe 1 har 40 oppdrag og 300 nøtter, lokal tospeling og Lite, klokke, angre, enkelt partioppslag, lærartavle og fråkopla grunnpakke. Skuletime med elevar, pedagogisk faglesing og sjeldne dommartilfelle står att.
- Etappe 2 har lokal framgang, opningsoppslag, lærarsekvens med to prøvegreiner og utskrift med eiga fasit, stillingseditor, repetisjon, deling med lokal QR og ei valfri utvida pakke med 3 000 graderte mattnøtter totalt. Prøving med elevar og lærarar står att.
- Etappe 3 legg til varianttre, fleire motorvurderte vendepunkt, øving med kvit og svart i tre opningar, sluttspel og strategi, 30 000 nøtter og valfri fullmotor. Etappe 4 har lokale lærarhefte med separat fasit. Fysisk utprøving, lyd og vurdering av sluttspelstabellar står att.

## Lokal samspelstest med Dagens utfordringar

Bruk Dagens frå main ved 843cdee0e7089152eb2ccedb9edf9a1d8a360ef0 i ei eiga testmappe. Legg inn sjakkappen og registrer henne i den kopierte appkatalogen. Ta med sjakkavsnittet om personvern, og bygg sjakkmanifestet etter at fellesfilene er på plass. Køyr python3 sjakk/tests/daily_browser.py STIG_TIL_TESTMAPPE med Playwright og Chromium. Prøva kontrollerer begge opningsrekkjefølgjene, cache-fallback for feil filtype, motortrekk og nøttene etter ein kald, fråkopla omstart, og at Talsmia-resultatet og dagsmerket framleis er der.

## Øv i ditt eige tempo

- Vel **Sjå teorien** i Dronninggambit. Gå til kvit sin andre bonde og samanlikn dei fem svara. Bruk lista under greina for å velje ei djupare line. **Øv sjølv** startar ei ny stilling med motspel og farge frå øvingsvala. Pila viser berre eit spela trekk eller eit hint du sjølv har bede om.
- I **Sluttspel og strategi** kjem seks praktiske planar i kvar gruppe etter dei fem grunnoppgåvene. Dei øver på bestemte mål og døme på motspel. Lærarhefta har startdiagram og fasit med alternative greiner.
- **Sjakknøtter** bruker dei opphavlege Lichess-tala. Lett er under 1000, middels frå 1000 til 1599 og avansert frå 1600. Grunnpakka har berre lette nøtter. Resten kjem automatisk når du opnar Sjakknøtter på nett. Fullførte og hoppa over nøtter er brukte til du sjølv vel å gjenta eit oppbrukt utval. Ved omlasting startar ei uferdig nøtt frå si eiga startstilling.
- VyrdepilStorage tek vare på inntil 30 108 brukte nøtte-ID-ar og inntil 32 000 meistringsresultat, inkludert læringsstien. Slett framgang nullstiller begge. Nettlesaren kan avgrense eller slette lokal lagring.
