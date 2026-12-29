# Sjakkstien · kjelder, lisensar og bygging

**Sjakkstien** © 2026 Kjellove Bjørge. Den nye programkoden, oppdraga og den nye applogoen og det genererte kartet i pieces/stien.webp er lisensierte under **GNU GPL versjon 3**, med lisenstekst i [COPYING](COPYING). Programmet blir levert utan garanti. Tidlegare felles Vyrdepil-kode, ressursar og varemerke følgjer dei eksisterande vilkåra i [rotlisensen](../LICENSE). Dei er felles nettstadintegrasjon. Sjakkprogrammet kan køyre utan dei. Komponentar med eigne løyve står nedanfor.

| Komponent | Opphav og vilkår | Bruk og kjelde |
| --- | --- | --- |
| chess.js 1.4.0 | Jeff Hlywa og bidragsytarar, BSD-2-Clause. [Utgjeving](https://www.npmjs.com/package/chess.js/v/1.4.0) | `_libs/chess-js-1.4.0/chess.mjs` er byteidentisk med `package/dist/esm/chess.js` i npm-pakka. Same fil er med i Sjakkbrettet 1.7. `source/chess-js-1.4.0.tar.gz` er den publiserte npm-pakka. `source/chess-js-1.4.0-source.tar.gz` inneheld den tagga kjelda med TypeScript, grammatikk, byggjefil og låsefil. |
| Stockfish.js 19.0.2 Lite Single | Stockfish-bidragsytarane, Nathan Rugg og Chess.com, GPLv3. [Utgjeving v19.0.2](https://github.com/nmrugg/stockfish.js/releases/tag/v19.0.2) | Uendra JS og WASM frå dei to utgjevingsfilene, i `sjakk/vendor/stockfish-19.0.2/` slik at arbeidstråden ligg innanfor den fråkopla ruta. Den samsvarande, komplette tagga kjelda ligg i `source/stockfish-js-19.0.2.tar.gz`. |
| Stockfish.js 19.0.2 Full Single | Same GPLv3-utgjeving. Fullnettet `nn-1a298aa575a0.nnue` er CC0. | Valfri nedlasting frå same nettstad. Distribuerte SHA-256 og reproduksjonskommando står i `source/install-full.py` og [FULLMOTOR.md](source/FULLMOTOR.md). [Korresponderande kjelde for Full](source/stockfish-full-kjelde.zip). |
| `nn-61e7af4bb97d.nnue` | Chris Bao (sscg13), offisielt Stockfish-nett, CC0. [Lisens](https://github.com/official-stockfish/networks/blob/master/LICENSE), [nettfil](https://tests.stockfishchess.org/api/nn/nn-61e7af4bb97d.nnue) | Redigerbar vektfil frå Sjakkbrettet 1.7, med sjekksum som samsvarer med det versjonsbundne filnamnet i Stockfish-kjelda. WASM-fila har nettet innebygt. |
| Cburnett | Colin M. L. Burnett, GPL-2.0-or-later. [Lisensoversikt](https://github.com/lichess-org/lila/blob/eab0a91b911ee3ff50b29743fe017000c4e68932/COPYING.md), [SVG-kjelde](https://github.com/lichess-org/lila/tree/eab0a91b911ee3ff50b29743fe017000c4e68932/public/piece/cburnett) | Tolv redigerbare originalar i `pieces/` med GPLv2-tekst. Ti identiske SVG-filer frå Sjakkbrettet. Dei to løparane kjem direkte frå den siterte revisjonen. GPLv3 er vald i kombinasjon med Sjakkstien. |
| Lichess-opningar | [chess-openings](https://github.com/lichess-org/chess-openings), CC0 | Dei fem TSV-filene i `source/` er frå Sjakkbrettet 1.7 si kjeldesamling. Byggjefila indekserer lovleg UCI-trekkrekkje og stillingsnøkkel. 3 865 oppslagslinjer. |
| qrcode-generator 1.4.4 | Kazuhiko Arase, MIT. [Opphav](https://github.com/kazuhikoarase/qrcode-generator) | Uendra, redigerbar JavaScript i `_libs/qrcode-arase/qrcode.js`. Sjå `_libs/CREDITS.md` og `source/QR-MIT.txt`. |
| Lichess-nøtter | [Lichess Open Database](https://database.lichess.org/#puzzles), CC0 | Utdrag frå `lichess_db_puzzle.csv.zst`, henta 28. desember 2026. `source/puzzles.csv` bevarer dei 300 grunnradene med ID, FEN, innleiande trekk, løysing, rating, uvisse, popularitet, tal på forsøk og tema. Parti-ID, nettadresser og dagsdato er fjerna. |
| Sjakkbrettet 1.7 | Arkiv lagra 15. desember 2026. SHA-256 `30149f981080259bd89c95c99218378e4cbae8d8435048a2e2f8d518434e5ff1`. | Berre dei stadfesta komponentane over er førte vidare. Den gamle Windows-appen, eigen programkode, opningstekstar, historienotisar og partipersondata er haldne utanfor. |

Sjekksummar per fil ligg i [source/SHA256SUMS](source/SHA256SUMS). Dei fyrste 45 000 CSV-linjene i nøtteutdraget (med hovudraden) hadde SHA-256 `a38af3c72b6b5924d9b2ef83f6a1a5935aafcd9959cbfc7ab516e8185e610f3d`. Grunnutvalet har 75 nøtter per kombinasjon av side og matt i eitt/to. Den utvida pakka har 675 fleire per kombinasjon med same reint lokale format. `source/puzzles-extra.csv` inneheld rågrunnlaget for utvidinga. Ved matt i to går løysingstreet gjennom kvart lovleg forsvar og kvar alternativ løysing innan fristen. Den separate `source/tema/*.csv` kjem frå same CC0-eksport, henta 28. desember 2026. Det ukomprimerte utdraget før filtrering hadde SHA-256 `61c0a14067847cc17999315801280e252e61e457bde36cfbeb7786c8540750fd`. Det er ni valfrie temapakkar à 3 000, med 1 500 kvite og 1 500 svarte oppgåver i kvar. Dei valde radene omfattar opning, midtspel, sluttspel, bakre rad, kongeangrep og offer. Alle er graderte mattoppgåver. Pakke-ID-en i siste kolonne fastset fordeling ved nytt bygg.

## Taktikk utan matt

Dei ni valfrie taktikkpakkane byggjer på 108 rader frå den opne CC0-eksporten til Lichess. Radene ligg i [source/taktikk](source/taktikk/). Kvart tema har to stillingar per kombinasjon av farge og ratingband (under 1400, 1400–1749 og 1750 eller meir). Elevane spelar to eller tre eigne trekk. Stockfish 19 Lite samanliknar fleire kandidatar ved 5 000 og 18 000 nodar og undersøkjer dei godtekne elevtrekka frå stillinga etter trekket. Materielloppgåver krev gevinst også etter alle lovlege gjenslag ved enden av greina. Ustabile vurderingar fell ut. Temamerka kjem frå Lichess. Dei avgrensa taktikkgreinene er skilte frå dei uttømmande mattbevisa, og lovlege trekk utanfor dei kontrollerte greinene får eit nøytralt svar.

## Utvalet til opningsverkstaden

Dei ni fyrste familiane og 62 linene er bevarte. Dei nye linene er redaksjonelt valde frå dei same lokale Lichess-TSV-filene i CC0-tabellen. Opningsmodulen oppgjev kjelde-ECO og fullstendig kjeldnamn per ny line. Testane kan kontrollere kvart utdrag som eit prefiks av det aktuelle bokoppslaget, og spelar alle trekka med sjakkreglane. Gjensidige planar, hint og norsk tekst er nye GPL-bidrag. Boka dokumenterer teori. Eit motoralternativ er ei eiga vurdering i ei stilling og endrar ikkje kva verkstaden reknar som dokumentert.

## Korresponderande kjelde

[Last ned kjeldearkivet](source/sjakkstien-kjelde.zip). Det inneheld den redigerbare nettlesarkoden, oppdraga, data, grafikkoriginalar, testane, skripta og tredjepartskjeldene for dei distribuerte filene. Dei ferdige regel- og motorfilene følgjer med så pakken kan prøvast utan kompilator. Felles designressursar som er med i arkivet, ligg som eigne filer under dei opphavlege vilkåra.

Pakk ut i ei ny mappe. Bruk adressa `http://127.0.0.1:8173/sjakk/` når du køyrer frå kjeldearkivet. Frå rota, køyr desse stega for å regenerere nettstaddataa og samanlikne sjekksummane:

```sh
node sjakk/source/build-data.mjs
node sjakk/source/build-extra-pack.mjs
node sjakk/source/build-theme-packs.mjs
node sjakk/source/build-tactics.mjs --replay
node sjakk/source/build-cache.mjs
sha256sum -c sjakk/source/SHA256SUMS
node --test sjakk/tests/*.test.mjs
python3 sjakk/tests/serve.py . 8173
```

Logo kan byggjast på nytt med Python og Pillow, `python3 sjakk/source/make-logo.py`.

### Bygg chess.js

Pakk ut `sjakk/source/chess-js-1.4.0-source.tar.gz`, gå til `chess.js-1.4.0/` og køyr `npm ci --ignore-scripts` og `npm run build`. Bruk `dist/esm/chess.js` som `_libs/chess-js-1.4.0/chess.mjs`. Den publiserte npm-utgåva er også verifisert direkte mot fila som er med her.

### Bygg Stockfish Lite

Installer [Emscripten 6.0.9](https://emscripten.org/docs/getting_started/downloads.html), Node.js og vanlege byggjeverktøy (inkludert make, clang og Python). Bruk Emscripten-versjonen i utgjevinga. Stockfish-skriptet brukar den versjonsfesta terser-utgåva som er oppgjeven i `package.json`.

```sh
tar -xzf sjakk/source/stockfish-js-19.0.2.tar.gz
cp sjakk/source/nn-61e7af4bb97d.nnue stockfish.js-19.0.2/src/
cd stockfish.js-19.0.2
npm install --ignore-scripts --no-audit --no-fund
node build.js --lite --single-threaded --no-split --strict-em-check --do-not-verify-nets
```

Denne bygginga gav same SHA-256 som utgjevingsfilene for begge filene. Resultatet skal vere `src/stockfish-19-lite-single.js` og `src/stockfish-19-lite-single.wasm`. Skift alltid begge filene saman, og bruk ei ny mappe om du oppgraderer til ei seinare utgåve. Ta vare på byggjeflagga og ny sjekksum ved eventuelle endringar. Sjakkstien si UCI-prøve sjekkar at motoren fungerer med lokalt lasta JS og WASM.
