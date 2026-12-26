# Sannsynslaben

Køyr `node --test sannsynslaben/tests/*.cjs` frå rota. Testane brukar Node og den felles Vyrdepil-modulen. Ingen testdata skal inn i nettlesarlageret.

## Modell og grenser

- Eitt forsøk startar med fullt utval. `population` gjev tal gunstige, tal moglege, trekk per forsøk og tilbakelegging. Treff krev at alle trekka er gunstige. Eit nytt oppsett startar ein rein serie. Eit frose samanlikningskort blir verande.
- Standardkjelda er `crypto.getRandomValues` med forkasting av den ufullstendige siste blokka før resten ved divisjon blir teken. `Vy.shuffle` får eitt slikt heiltalsval per steg i Fisher–Yates. Kortrekkja blir samanlikna med ein fast referanse. Den eksakte idealmodellen brukar BigInt.
- Frivillig gjentaking brukar `Vy.rng` med 32-bits frø. Dette er ei avgrensa øvingsrekkje. Visuell sortering og simulerte grupper brukar eigne tilfeldige tal. Ein ny hemmeleg pose blir trekt ved opning. Lenkja røper ikkje innhaldet.
- Seriar blir delte opp i tidsavgrensa bolkar med pause og stopp. Grafen tek vare på alle dei første 100 punkta, deretter eit utval med aukande avstand og siste verdi. Dei siste 20 treffa/bommane blir viste.
- Berre nummer på fullførte oppdrag i stien blir lagra lokalt med VyrdepilStorage. Delingsfragmentet inneheld versjon, modell, parametrar, eventuelle oppdrag og økter, valfritt frø og tavleval.

## Nettlesarkontroll

1. Opne framsida via serve.ps1. Vel Sannsynslaben i matematikkgruppa. Vel Meny og Utforsk. Opne alle ti forsøk, vis modell, køyr 100 gonger og del kvart oppsett. Kontroller rein serie ved ny opning. Prøv 320, 390, 720, 1024 og 1440 pikslar.
2. Med redusert rørsle og berøring, endre talet på raude kuler. Byt farge tilbake med tastatur. Samanlikn to raude utan og med tilbakelegging. Bruk Frys som A. Vent 1/15 og 9/100. Prøv åtte grupper, tavlemodus og alle fire forklaringsstega.
3. Sjekk 36 og 48 klossar i søylene, vel sum 2 og kontroller 1/48. Spel med byte og utan byte. Vel 52 kort og kontroller 52!. Trekk 7 av 34 i 100 000 rundar med pause. Ved 10^5 i reknedømet skal minst eitt fullt treff ha om lag 1,8417 % sannsyn.
4. Del eit fast frø, last inn på nytt og samanlikn treff etter 100 forsøk. Prøv ugyldig fragment. Opne hint og neste oppdrag i alle 24 oppdrag. Start alle fire undervisningsøktene.
5. Elevtest og fysisk utstyr i klasserommet krev eiga utprøving.

## Sannsynsstien og Open tavle

- Start med tom nettlesarprofil. Gå gjennom dei seks verdene med fem oppdrag i kvar. Sjekk gissing, praktisk handling, feil svar og rett svar. Last inn att og sjå at berre fullførte oppdrag blir hugsa. Prøv delingslenkja for steg 14 i ein ny profil og slett framgang i den første.
- Kontroller Vyrde langs stien, Hopp over, mjuk overgang frå skog til fjell og direkte overgang ved redusert rørsle. Sjekk skilt og knutepunkt ved 320, 390, 600, 768, 1024 og 1440 pikslar.
- Prøv kvar simulator på tavla. Køyr berre A, berre B og så begge med 100 000 forsøk. Ta pause, hald fram, endre innstillingane for B og kontroller at A er uendra. Vis og skjul teori. Del tavla og kontroller at oppsetta følgjer med utan målingar. Hemmeleg pose får nytt innhald.
- I Meny → Utfordringar → 2.2 skal to raude og to blå gi rett svar, tre raude og éi blå feil. Gjenta med eitt og to trekk både med og utan tilbakelegging.

## Trekkjeskogen

- Framsida og #sti skal vise verdskartet med ein gong. Prøv Start her, Hald fram og å gå direkte til #steg-4 i ein ny nettlesarprofil.
- Tel med tastatur eller berøring. Ei blå kule skal gi rettleiing. Kvar raud kule skal berre få eitt nummer. Vel farge, trekk éi kule og kontroller at det er ni att. Legg henne tilbake og sjå at ti kuler og ti trekk blir viste kvar for seg.
- Lag par med fire og seks kuler. Sjekk at det er like mange av kvar farge før ein kan gå vidare.
- Legg ei raud kule tilbake, og prøv òg å la henne liggje på bordet. Samanlikn 3 av 10 med 2 av 9. Bruk Førre steg og sjå at den same kula ligg på bordet att.
- Sjå etter at dei ti første trekka frå posen står øvst i rutenettet og at sortering og endra forslag bevarer talet på raude. Prøv på nytt med den same posen. Gjenta med redusert rørsle.
