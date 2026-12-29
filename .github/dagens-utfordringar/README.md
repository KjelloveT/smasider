# Dagens utfordringar

Datoen kjem frå `DagensCalendar` i Europe/Oslo. Lenkjer identifiserer berre
ISO-dato og spel. Statusnøklane i VyrdepilStorage er versjonerte. Ein ferdig
utfordring held plassen sin i registeret om framgangen i enkeltappen seinare
blir endra. Historikken i registeret kan ikkje gi ny opptening.

## Dagsbankar

- Vyrderunden held på dei opphavlege oppsetta til og med 28. desember 2026.
  Frå 29. desember bruker runden ein lokal spørsmålsreserve. Dei vekedagsstyrte
  oppgåvene bruker talet på spørsmål, klokkeintervall, minnebrikker og rekneartar.
- Duldord bevarer indeksane og fasitorda frå 4. august 2026 til 3. august 2027.
  Frå 4. august 2027 held ein liten kuratert, vekedagsdelt nynorsk bank fram med
  nye dato-ID-ar. Orda kan kome att etter eit omløp. Ein større, redaksjonelt
  kontrollert neste årgang kan leggjast til frå ein framtidig datogrense.
- UvissaOrd held på dei tre eksisterande dagssetta og ID-ane fram til 1. august
  2027. Frå 2. august startar dei publiserte setta eit nytt omløp med datoen
  i kvar ny ID. Samlinga vel dagens nivå etter vekedag.
- Sudoku bevarer datoane til og med 28. desember 2026. For seinare datoar fordeler
  `classic-weekdays.js` dei attverande bretta i faste band etter logiske
  løysingsteknikkar. Alle 730 bretta blir brukte før banda går i omløp.
- Mathdoku har åtte førehandsvaliderte grunnbrett for kvar vekedag. Rotasjon og
  spegling gjev 64 veker med same storleik og reglar per vekedag. Bankbygget
  blir køyrt lokalt og nettlesaren får berre dei ferdige bretta. Minusbur med
  fleire ruter bruker regelen som allereie finst i Sudoku-motoren.
- Talsmia, Vidfaren og Ordsmia nyttar dei versjonerte oppskriftene i
  `js/dagens-oppgaver.js`. Testane sjekkar uttrykka, ordkrava, geografisvara
  og at lokale ressursar finst. Ved vesentlege endringar bør ein setje ei
  ny datogrense for oppskrifta, slik at tidlegare datoar kan reproduserast.

## Testar

```sh
node --test dagens-utfordring/tests/*.cjs uvissaord/tests/*.cjs sudoku/tests/*.cjs
CHROMIUM=/sti/til/chromium python3 dagens-utfordring/tests/collection_browser.py
```

Set `DAILY_BASE` til den fullstendige førehandsvisingsadressa med skråstrek
på slutten for å køyre den same nettlesartesten mot Azure.
