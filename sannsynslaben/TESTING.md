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

- Opne Sannsynslaben frå Vyrdepil. Tomt fragment, `#tavle` og den gamle lenkja `#meny` gir same framside. Prøv alle sju inngangane, logoen attende og snarvegen til ei fri tavle med eitt forsøk.
- Vel «Gå til verdskartet» i ein tom nettlesarprofil. Følg dei seks hovudoppdraga i Trekkjeskogen og fem i kvar av dei andre verdene. Prøv båe sidegreinene i alle seks kart og gå òg rett til utgangen. Prøv Vandring i Kastetind og begge dei gamle lenkjene `#verd-1-7` og `#steg-32` til dei 16 valfrie skogøvingane. Sjekk gissing, praktisk handling, feil svar og rett svar. Last inn att og sjå at berre fullførte oppdrag blir hugsa. Prøv delingslenkja for steg 14 i ein ny profil og slett framgang i den første.
- Kontroller Vyrde langs stien, Hopp over, mjuk overgang frå skog til fjell og direkte overgang ved redusert rørsle. Sjekk skilt og knutepunkt ved 320, 390, 600, 768, 1024 og 1440 pikslar.
- Prøv kvar simulator på tavla. Køyr berre A, berre B og så begge med 100 000 forsøk. Ta pause, hald fram, endre innstillingane for B og kontroller at A er uendra. Vis og skjul teori. Del tavla og kontroller at oppsetta følgjer med utan målingar. Hemmeleg pose får nytt innhald.
- Frå framsida → Utfordringar → 2.2 skal to raude og to blå gi rett svar, tre raude og éi blå feil. Gjenta med eitt og to trekk både med og utan tilbakelegging.

## Open tavle med skål og terningar

1. Gå frå framsida via Sannsynslaben til «Open tavle». Prøv «Ny på tavla?» og tel elleve trekk. Vel «Utforsk sjølv». Start med éi skål. Dra, trykk eller bruk Enter på ei raud kule. Sjekk 1/7 når ho ligg på bordet og 2/8 når ho er tilbake. Flytting skal aldri telje som eit tilfeldig trekk.
2. Trekk ti. Prøv pause og «Vis resten no». Samanlikn med ei ny skål. Endre berre B til to trekk utan tilbakelegging. Prøv begge, éi om gongen og nullstill med angring. Skjul B, vis B igjen og sjekk at serien er intakt. Opne graf og tabell.
3. Kast mynten og trill terningane enkeltvis og i serie. Sjekk samsvar mellom toppsida, summen og statistikken i begge vindauga. Når rørsle er redusert, skal utfallet visast direkte. Vel sidene 2, 4 og 6 på éin terning. Sjekk 3/6. Med to terningar, lag eit par sjølv og finn ruta. Merk para for summen 7. Byt til åtte sider på blå og sjekk 1/48 for sum 14. Dei sjølvvalde para skal aldri auke talet på kast.
4. Følg kvar av dei tre korte øktene frå «Bruk ei ferdig økt» og via `#tavle-okt-bowl`, `#tavle-okt-die` og `#tavle-okt-dice`. Gjer eitt forsøk, deretter resten. Gå attende utan å få nye data. Kontroller lærarstoff, deling, øvingslenkjer, samtale og siste spørsmål. Sjekk dei fire lengre øktene under `#undervisning`.
5. På éin PC med utvida skrivebord, vel «Opne elevskjerm», flytt vindauget til tavla og vel «Vis på elevskjermen». Byt på å styre med begge vindauga. Sjekk lærarlås, graf, skjult vising, lærarnotat, lukking og blokkert sprettoppvindauge. Ved spegling blir alt på lærarskjermen synleg. Bruk då berre elevstega i klassen.
6. Prøv redusert rørsle, berøring, tastatur, fullskjerm og skjermbreidder frå 320 til 1920. Test på fysisk tavle i tillegg til nettlesarkontroll.

## Åtte nye forsøk og klasseøkter på Open tavle

1. Gå frå «Bruk ei ferdig økt» til «Alle», «Sjansar og delar», «Trekk og val» og «Tel utfall». Vent 11, 4, 3 og 4 kort. Kvar økt har fem steg. Prøv «Førebu økta» på begge trinna, elevoppdraga og snarvegen til fri tavle. Del elevvisinga og sjekk at ho startar utan lærarnotat og tidlegare seriar.
2. Prøv alle åtte gjennom «Start i klassen» og direkte med `#tavle-okt-` og ID-en nedanfor. Giss, køyr eitt og så resten, undersøk, gå attende og sjekk at dei same observasjonane står der. Prøv eit feilsvar og eit rett svar på siste steg. Sjekk at «Vis forklaringa» viser rett forklaring. Gjenta med to vindauge. Styr frå begge, lås og sjekk at fasiten i lærarnotata er skjult på elevskjermen til de viser forklaringa.
3. På fri tavle skal eigne konstruksjonar halde seg skilde frå tilfeldige seriar. Kvar rad har ei konkret utprøving.

| ID | Handling og kontroll |
| --- | --- |
| `coin` | Merk KK, KM og MK for minst éin kron. Sjekk 3/4. Med kron på 25 % er sjansen 7/16. |
| `wheel` | Gjer to gule felt raude. Flytt fargane og hald fire av åtte raude. Snurr, sjekk pila og byt eit felt direkte på det roterte hjulet og med tastatur. Hovudserien skal stå fast. |
| `bag` | Giss fire. Trekk ti og deretter 90 til. Endre til seks og gå attende. Sjekk første giss, dei første ti trekka, begge gissa og same pose etter hundre trekk. |
| `cards` | Hald eit hjarter utanfor. Prøv så ein spar. Sjekk 12/51 og 13/51 for neste hjarter. Legg tilbake og sjekk 13/52. To hjarter gir 1/17 utan og 1/16 med tilbakelegging. |
| `monty` | Vel dør og bli eller byt. Kontroller begge strategiane i dei same rundane. Flytt premien bak kvar dør med fast førsteval. Prøv 3, 10 og 100 dører. |
| `walk` | Lag VH VH og VV HH, og prøv ein veg to gonger. Vent to av seks vegar til null på fire steg. Vis siste tur stegvis og byt vising. |
| `shuffle` | Byt om ess og toar. Begge rekkjer tel. Finn alle seks. Med 52 kort skal sjansen vere positiv også etter ein serie utan treff. |
| `numbers` | Vel 1 og 2, så 2 og 1. Det er eitt par av ti. Prøv òg dei tre ferdige taloppsetta frå lærarrettleiinga. Kontroller kva tal som tel med for fullt treff. |

4. Sjekk rørsle, redusert rørsle, pause, gå rett til siste resultat, nullstilling, angring og samtidskøyring på to ulike forsøk. Prøv ei lita skjermbreidd også etter at hjulet har rotert og med 52 kort eller 100 dører.

## Trekkjeskogen

- Framsida og #sti skal vise verdskartet med ein gong. Prøv Start her, Hald fram og å gå direkte til #steg-4 i ein ny nettlesarprofil.
- Tel med tastatur eller berøring. Ei blå kule skal gi rettleiing. Kvar raud kule skal berre få eitt nummer. Skåla har 3 raude og 5 blå kuler. Vel farge. Trykk ti gonger og sjekk at berre eitt nytt resultat kjem per trykk, og at den rette kula går til bordet og attende til skåla. Prøv fleire rundar med ti trekk og sjå at alle rundane blir ståande. Prøv pause, framhald og å hoppe over animasjonen. Åtte kuler og ti trekk er ulike mengder.
- Kontroller at spørsmålet står rett over vala og at rett og feil svar viser både spørsmålet og svaret. Lag par med fire og seks kuler. Start og stopp opplesinga på steg 3 og 5 i «Lag ein halv». Ho skal òg stoppe når du går vidare. Sjekk at det er like mange av kvar farge før ein kan gå vidare.
- Legg ei raud kule tilbake, og prøv òg å la henne liggje på bordet. Samanlikn 3 av 10 med 2 av 9. Kulene skal ha same storleik i begge radene, med siste plass tom i den kortaste rada. Bruk Førre steg og sjå at den same kula ligg på bordet att.
- Følg kulene ut og inn av den opne posen ved 10, 90 og 100 trekk. Byt side medan avspelinga står på pause. Juster forslaget etter ti trekk. Sjå etter at dei ti første trekka frå posen står øvst i rutenettet og at sortering og endra forslag bevarer talet på raude. Prøv på nytt med den same posen. Gjenta med redusert rørsle.
- Opne #steg-31. Sjekk at tre av ti kuler svarar til tre raude rader, 0,3 og 30 %. Byt mellom fire, fem og ti kuler. Sjekk plassane for tidelar og hundredelar. Berre tal som endrar seg, skal rulle, og berre utan redusert rørsle.
- Opne #steg-32. Løys dei 16 øvingane. Prøv likeverdige brøkar, nemnar lik null, komma og punktum, meir enn eitt val og feil svar. Prøv fire feil svar på rad i kvar øving. Sjekk at kvart bilete byggjer på tala i oppgåva, og at eleven får ny hjelp utan at bileta hopar seg opp. Prøv Førre steg og sjå at tala står fast. Gå vidare til Kastetind (#steg-6) og kontroller at berre fullførte oppdrag blir lagra.

## Tilfeldig vandring og Galtonbrett

- Opne Kastetind og vel «Utforsk tilfeldig vandring». Prøv også «Utforsk», «Open tavle» og snarvegen etter Galtonbrettet 2. Direkte inngangar er `#vandring` og `#galton`.
- Start på null. Etter n uavhengige, rettferdige val gir k høgresteg plass 2k − n. Det er C(n,k) vegar dit av 2ⁿ like sannsynlege vegar. Oppsettet `walk` har forma [n, k, vising] der n er 2–10, k er 0–n og vising er 0 eller 1.
- Sjekk at avspeling, visingsbyte og eigne konstruksjonar ikkje tel nye turar. Fire steg og mål null skal gi 6/16 = 3/8 = 0,375 = 37,5 %. Prøv to rette rekkjefølgjer, feil svar, tre hint og ein likeverdig brøk.
- Kontroller alle måla i begge visingar. Prøv tastatur, smal skjerm, forstørring av teljetreet, deling i ny fane, skjult teori, A/B, pause, framhald og nullstilling.
- For å måle førehandsvisinga, pakk ut `git archive HEAD` i ei tom mappe, køyr `node .github/frodebrett/daily-news.mjs MAPPE` som i Azure og summer filstorleikane i byte.

## Forskarverkstad

- Opne via Meny og Utforsk. Test alle fire spørsmåla ved 320, 390 og 1280 px. Endre planen og sjekk at treffkravet og talet på rundar er felles. Sjekk tre hint på kvart arbeidssteg.
- Prøv éin runde, så resten. Gjenta A før B og sjekk at opphavlege A står fast. Samanlikn tabell, figurar og grafar, og gjenta begge med uendra plan. Lik treffdel kan oppstå sjølv når sjansane er ulike.
- Skriv ei grunngiving, gå tilbake til data og sjekk at utkastet er der. Opne den delte planen i ein ny fane. Sjekk at han byrjar på plansteget utan hypotese, konklusjon eller resultat. Fragmentet har berre versjon, modell, to innstillingar, fellesparameter og serielengd. Ugyldige fragment skal gå til spørsmålsvalet.
- Kontroller nettverk og lagring før og etter, og prøv dei gamle oppdraga og tavla. Ingen svar skal ut av nettlesaren, og forsøket skal ikkje endre framgang på stien.
