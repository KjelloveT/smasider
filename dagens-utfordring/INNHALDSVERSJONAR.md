# Aktivering av oppgåvebank 2

Versjon 1 brukar `oppgavebank.json` og den opphavlege uttrekkinga. Versjon 2 legg til `tillegg-v2.json`. Første godkjende oppgåvedato er **7. desember 2026** etter kalenderen i Europe/Oslo. Versjonsskiftet gjeld oppgåvedatoen. Ei lagra runde brukar framleis sitt eige oppgåvesett.

1. Godkjend overgang er 6. desember kl. 23.00 UTC (7. desember kl. 00.00 i Oslo). Om filene ikkje er klare i tide, stans publiseringa og avtal ein ny framtidig dato med Kjellove.
2. Køyr `node --test dagens-utfordring/tests/*.cjs` frå rota av depotet. Køyr òg `python dagens-utfordring/tests/rollover.py` med Playwright og Chromium. Nettlesartestane startar sin eigen lokale tenar.
3. Publiser godkjende ressursar før overgangsdøgnet. Kontroller at versjonerte skript, begge JSON-filene og flagga er tilgjengelege før den nye inngangssida blir teken i bruk. Sida vel versjon 2 frå klokka 00.00 norsk tid på den avtalte datoen.
4. Frys begge publiserte bankar og uttrekkingsreglane deira. Ei seinare utviding får eiga fil, versjon og framtidig startdato. Endringar i publiserte lister kan endre både oppgåver og svaralternativ for tidlegare datoar.

Dei nye Mathdoku-bretta og Duldord-oppgåvene er laga med generatorane i depotet. Kvart brett og kvar ordoppgåve blir kontrollert mot løysaren eller ordlista i dagstestane. Dei nye flaggfilene kjem frå flag-icons v7.3.2. Kvar oppføring har lenkje til si eiga kjeldefil, og MIT-lisensen ligg under `data/flagg/`.
