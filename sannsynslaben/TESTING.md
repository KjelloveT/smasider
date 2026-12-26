# Sannsynslaben

Køyr `node --test sannsynslaben/tests/model.test.cjs` frå rota. Testane brukar Node og den felles Vyrdepil-modulen. Ingen testdata skal inn i nettlesarlageret.

## Modell og grenser

- Eitt forsøk startar med fullt utval. `population` gjev tal gunstige, tal moglege, trekk per forsøk og tilbakelegging. Treff krev at alle trekka er gunstige. Eit nytt oppsett startar ein rein serie. Eit frose samanlikningskort blir verande.
- Standardkjelda er `crypto.getRandomValues` med forkasting av den ufullstendige siste blokka før resten ved divisjon blir teken. `Vy.shuffle` får eitt slikt heiltalsval per steg i Fisher–Yates. Kortrekkja blir samanlikna med ein fast referanse. Den eksakte idealmodellen brukar BigInt.
- Frivillig gjentaking brukar `Vy.rng` med 32-bits frø. Dette er ei avgrensa øvingsrekkje. Visuell sortering og simulerte grupper brukar eigne tilfeldige tal. Ein ny hemmeleg pose blir trekt ved opning. Lenkja røper ikkje innhaldet.
- Seriar blir delte opp i tidsavgrensa bolkar med pause og stopp. Grafen tek vare på alle dei første 100 punkta, deretter eit utval med aukande avstand og siste verdi. Dei siste 20 treffa/bommane blir viste.
- Ingen lagring av elevaktivitet. Delingsfragmentet inneheld versjon, modell, parametrar, eventuelle oppdrag og økter, valfritt frø og tavleval.

## Nettlesarkontroll

1. Opne framsida via serve.ps1. Vel Sannsynslaben i matematikkgruppa. Opne alle ti forsøk, vis modell, køyr 100 gonger og del kvart oppsett. Kontroller rein serie ved ny opning. Prøv 320, 390, 720, 1024 og 1440 pikslar.
2. Med redusert rørsle og berøring, endre talet på raude kuler. Byt farge tilbake med tastatur. Samanlikn to raude utan og med tilbakelegging. Bruk Frys som A. Vent 1/15 og 9/100. Prøv åtte grupper, tavlemodus og alle fire forklaringsstega.
3. Sjekk 36 og 48 klossar i søylene, vel sum 2 og kontroller 1/48. Spel med byte og utan byte. Vel 52 kort og kontroller 52!. Trekk 7 av 34 i 100 000 rundar med pause. Ved 10^5 i reknedømet skal minst eitt fullt treff ha om lag 1,8417 % sannsyn.
4. Del eit fast frø, last inn på nytt og samanlikn treff etter 100 forsøk. Prøv ugyldig fragment. Opne hint og neste oppdrag i alle 24 oppdrag. Start alle fire undervisningsøktene.
5. Elevtest og fysisk utstyr i klasserommet krev eiga utprøving.
