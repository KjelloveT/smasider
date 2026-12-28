# Sjakkstien

Sjakkstien er Vyrdepil sitt lokale sjakkbrett. Opne Vyrdepil og vel **Sjakkstien**, eller bruk `/sjakk/`. Elevane kan øve på ei brikke, spele ein ven eller Stockfish og løyse graderte mattnøtter. Tavla opnar med fasiten skjult.

## Ei skuletime

1. På tavla vel læraren **Springaren hoppar**. La klassen føreslå kva ruter springaren når frå d4. Merk forslaga før du viser svaret.
2. I par går elevane frå **Finn ruta** til **Springaren ved kanten**. Byt kven som forklarer og kven som flyttar. Spør kvifor det er færre mål ved kanten enn i midten.
3. Prøv **Matt på bakre rad** eller fem mattnøtter. Be eleven peike på fluktrutene før trekket.
4. Spel ei kort runde med to på same eining. Etterpå kan paret prøve det siste trekket om att og sjå Stockfish si vurdering.

Sida bruker øktmodus som standard. Innstillingane gjev eit aktivt val for lokal framgang. Fråkopla omstart krev at eininga fyrst har opna sida og fått meldinga **Klar utan nett**. Vil du ha ei valfri temapakke eller Full-motoren fråkopla, må du opne den pakken fyrst medan du har nett. «Klar utan nett» gjeld sjakkgrunnpakka, ikkje resten av Vyrdepil. For ei heilt fråkopla eining kan skulen leggje den distribuerte nettstadpakka på ein lokal tenar. Sjå lisens- og byggjeoversikta i [KJELDER.md](KJELDER.md).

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
