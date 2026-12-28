# Ormritaren – revisjons- og testmatrise

Grunnlag er fersk main på Vyrdepil, commit 11731c8 etter #191 og #192. Oppgåve-ID-ane er dei same som i Astra sitt register. Katalog, arbeidsflate og eksisterande filformat er tekne vidare.

## Etappar og revisjonsmerknader

| Funn | Gjort | Kontroll |
| --- | --- | --- |
| T7 bruker reservert Python-ord | prosentdel i det siste steget, og eige råd ved syntaksfeil med del | CPython og Pyodide gjev 37.5 for 3 av 8 |
| Ø4 betaler ein heil termin for mykje | Siste betaling er minimum av terminbeløp og det skuldige etter renta. Restgjeld, rente, betaling og avdrag står på kvar rad. Berre visinga blir avrunda | Eksakt rekning med rasjonale tal, og Pyodide gjev 27 betalingar, 1 546,85 kr som siste betaling, 53 546,85 kr totalt og 3 546,85 kr i renter |
| Ø3, Ø4, Ø7, F6, F8 kan stå fast | Domena og null framgang får eigne svar. Ø7 skil balanse frå underskot. Nominell og effektiv rente er forklarte | Nye testkall på kantane, og alle døme og løypestega |
| Fast resultat, kommentar eller feil program får grønt | Kompilering før test. Funksjonelle prøver, skrive- og figurprøver. Eigne metodeprøver for sum/len og ordbok. Variablar blir prøvde med endra sidetal | Nokre oppgåver har fast utskrift som mål. Målretta motdøme, formatvariantar og startkodar |
| Sannsyn passar med konstantar og feil modell | 16 kodeoppgåver med styrte utfall. Heiltal og tal trekk blir prøvde. To terningar oppdaterer teljarar for alle summar | 16 konstantprøver avviste. Randrange, choice, alias og trekk med pop er prøvde. Kontrollane bruker førehandsvalde utfall med avgrensa utfallsrom |
| Prompt og taltype blir blanda | Frie leietekstar i dei to aktuelle kodeoppgåvene. Faktisk inntasting og resultat blir sjekka kvar for seg. Bool er skild frå heiltal, og tekst fell gjennom toleranseprøva | Målretta alternative program og negative motdøme i lokal kontroll |
| Rette og gale lesealternativ | Nytt forsøk med det valde svaret intakt. Sist svarte val har eiga melding. Feilval får eit råd før fasiten | 187 alternativ mot faktisk CPython-resultat, pluss elevflyt i Chromium |
| A6, F1, F3, F4, F5, F6, F7 | Avgrensa heiltalssøk, merke på begge aksar, viste figurar, loddrett særtilfelle, botn og topp, avgrensa vekstpåstand, null i nemnar | Kanttilfelle, reelle figurprøver, kontroll av turtle-segment og y-akse |
| Læreplan og Python-versjon | Lese og forklare tekstbasert programkode i Python står i den gjeldande MAT01-06-lista etter 10. trinn. Dette avvik frå revisjonen. Dei lokale øvingsmåla har eiga merking. Python kjem frå køyremiljøet. Pyodide står som teknisk metadata | [Udir 8. trinn](https://www.udir.no/lk20/mat01-06/kompetansemaal-og-vurdering/kv1027?lang=nno), [9. trinn](https://www.udir.no/lk20/mat01-06/kompetansemaal-og-vurdering/kv1028?lang=nno) og [10. trinn](https://www.udir.no/lk20/mat01-06/kompetansemaal-og-vurdering/kv1029?lang=nno). Python 3.14.2, Pyodide 314.0.4 |
| G1–G9 og fem fritt valde temaøyer | 20 korte bruer med øving. Tidleg funksjonskall i G3 og G4. Lokale forklaringar kopla til alle 47 leksjonane | Alle bruane og øvingssvara køyrde i CPython. Øyene har uavhengige adresser |
| Fem føredøme | G3 tast og type, G4 stoppkort, G5/G7 greiner og retur, S4 teljarar og ordna par, F3 tabell og graf | Chromium med seks inngangar og breiddene 320, 375, 390, 437, 768 og 1440 |
| Spor og hjelp | Ekte steg med neste linje, lokale variablar, før og etter, enkel grein og runde, retur og listeindeksar. Fire hint i kvar av 141 oppgåver | Spor frå Python, med eigen vising av førehandsvalde døme. Samansette vilkår får framleis ikkje generell operandsporing |
| Øv meir, Utforsk, lærar og deling | To nye øvingar til kvar oppgåve, valfri utforsking, lokal lærarvising og lenkjer med katalog-ID-ar som fragment. Figurdata frå same figur og siste strek frå turtle | 94 nye leseøvingar og 188 nye kodeøvingar prøvde lokalt. Elevdata og kode ligg i nettlesaren |

## Reproduser kontrollane

- Lokal CPython med `python -B verifiser_ormritaren.py`.
- Lokal Chromium med `python -B verifiser_ormritaren_nettlesar.py --chromium /absolutt/sti/til/chromium`. `--bilete` lagrar pilotbilete. Bruk `--url` med appadressa i Azure etter at førehandsvisinga er klar.
- `node --check` for skripta og `git diff --check` for innrykks- og mellomromsfeil.
- CPython tel 47 døme, 182 løypesteg, 94 referansar, 94 startkodar, 94 formatvariantar, 188 tomme eller ugyldige program, 47 leseoppgåver med 187 alternativ, 94 nye leseøvingar og 188 nye kodeøvingar. Dei tre tilsikta feila i G9 er venta resultat.
- Pyodide under Node køyrde alle dei opphavlege døma, løypestega, løysingane og startkodane. Chromium sin worker prøvde alle dei 94 kodereferansane og startkodane og 188 kodeøvingar.
- Ingen elevgruppe, fysisk mobil eller faktisk skjermlesar er prøvd. Tilgjenge er målt med semantisk HTML, tastaturnavigasjon, viewportar og redusert rørsle.
- Depotet sin felles UI-kontroll melder dei eksisterande modalstilane i Frødebrett, Heite stavrim og Ormritaren. Revisjonen endrar ikkje dei reglane.
- Azure-førehandsvising og Astra sin andre kontroll kjem etter at GitHub har teke imot greina.

## Oppfølging av Astra si kontroll på 4c56053

Med rettemotor og oppgåvedata frå 4c56053 godkjende den same matrisa 7 av dei 35 rette fargerekkjene og 9 av dei 93 gale. Den oppdaterte kontrollen brukar kvar mogleg posisjon éin gong ved trekk med tilbakelegging og kvar ordna kombinasjon av to ulike posisjonar ved trekk utan tilbakelegging. Ho følgjer opp med fleire rundar og kontrollerer nemnaren. Når choice eller sample får fargenamna, kontrollerer ho òg den faktiske samansetjinga i eska. Fargane kan stå i kva rekkjefølgje som helst.

| Funn | Motdøme eller prøve | Venta resultat |
| --- | --- | --- |
| med-1, med-3, utan-1 og utan-3 | Alle 32 rekkjene for kvar oppgåve. Prøver òg dobbelt fargebyte og feil tilbakelegging | 35 rette godkjende, 93 gale avviste. Begge tilbakeleggingsfeila avviste |
| tilf-1 og tilf-3 | Omvend rekkje i choice, desimaltal, float med heiltalsverdi, duplikat og skeiv modulo | Omvend rekkje godkjend. Alle seks heiltalsverdiar må kome éin gong i det styrte utfallsrommet |
| teo-1 | Styrte par med femmarar og utan seksarar | Ingen treff. Ein funksjon som tel femmarar som treff fell |
| Lærarvising | Opning frå elevinngangen, studentoppgåve svart rett i lærarvising, neste leksjon og redigeringsramma | Ingen gjennomgåttknapp eller elevframgang. Forkunnskapsbruene er med i begge lærarvisingane |
| Før syntaksen blir brukt | Tidleg funksjonskall, type og typenamn, oppdatering med += og -=, og kompakte vilkårsuttrykk | Synlege døme før dei relevante oppgåvene. 22 bruer køyrde med referansesvara i CPython |
| Variasjon | 47 nye utforskingsspørsmål, 18 bruksoppgåver og valfri gissing i eksisterande øvingskall | Alle dei tidlegare oppgåvene er framleis med. Dei 18 nye oppgåvene har eigne startprogram og funksjonelle testar |

Køyr verifiser_ormritaren.py for dei 145 målretta Astra-prøvene. Verifiser_ormritaren_nettlesar.py køyrer dei same programma i den faktiske Pyodide-workeren og prøver både lærarvisingane i nettlesaren. Førehandsvisingslenkja og dei konkrete Azure-resultata står i PR #193. Sannsynsprøvene dekkjer dei avgrensa trekka frå random-API-et. Algoritmar som byggjer utfallsromma med eigne generatorar krev eigne styrte prøver.

## Oppfølging av Astra si kontroll på 37c2856

Astra fann at 4 984 av 5 760 gyldige terningrekkjer fall i åtte kodeoppgåver. Dei styrte prøvene vel no den fysiske sida som oppgåva treng, ved å finne sida i den faktiske rekkja eller heiltalsrekkjefølgja programmet trekkjer frå. Kontrollane spør etter seks ulike like sannsynlege heiltalsflater.

| Funn | Prøver |
| --- | --- |
| S2 hundre-1/3, S3 store-1/3, S4 to-1/3, S8 teo-1/3 | Alle 720 rekkjefølgjer per oppgåve, til saman 5 760 program. Kvart program møter både hovudprøvene og dei to deløvingane |
| Rettferdig modell og heiltalstype | Per oppgåve referansen med randint, 2 rette randrange-variantar og 5 gale program med duplikat, verdi utanfor terningen, desimaltype, boolsk flate eller skeiv modulo. Dei 145 førre Astra-prøvene går framleis |
| Bruksoppgåvene | Fire steg før løysingsforslaget i kvar av dei 18. CPython sjekkar hintdata og køyrer oppgåvene. Chromium trykkjer fram kvart hint med Enter |
| Første førekomst | pass blir forklart ved startkoden, replace i den synlege typebrua, og append i forkunnskapsbruene i G4 og S4 |
| diag-3 og tidsgrense | Ein ny Chromium-worker ventar 11 ekstra sekund på Matplotlib-hjulet og viser førebuing under ventinga. diag-3 skal få grønt etterpå. Ei evig lykkje utløyser kodegrensa først etter at workeren har meldt kodestart |

Køyr dei same CPython- og Chromium-kommandoane ovanfor. Den faktiske Azure-køyringa og storleiken på dei klargjorde nettstadfilene er dokumenterte i PR #193.

## Oppgåver og testveg

Sjekk `testar` i modulfila for den opphavlege kontrollen, og `oving` eller `kodeoving` for dei nye tilfella. Metode og resultat står kvar for seg i rettinga. Ei øving med anna krav til programmet har eigen instruksjon og eigen testreferanse.

| Leksjon | Oppgåve | Rettar | Hint | Nye øvingar |
| --- | --- | --- | ---: | ---: |
| G1 | [print-1](moduler/grunnkurs.json) | utskrift | 4 | 2 |
| G1 | [print-2](moduler/grunnkurs.json) | 3 lesealternativ | 4 | 2 |
| G1 | [print-3](moduler/grunnkurs.json) | utskrift | 4 | 2 |
| G2 | [var-1](moduler/grunnkurs.json) | utskrift | 4 | 2 |
| G2 | [var-2](moduler/grunnkurs.json) | 4 lesealternativ | 4 | 2 |
| G2 | [var-3](moduler/grunnkurs.json) | utskrift | 4 | 2 |
| G3 | [input-1](moduler/grunnkurs.json) | utskrift | 4 | 2 |
| G3 | [input-2](moduler/grunnkurs.json) | 4 lesealternativ | 4 | 2 |
| G3 | [input-3](moduler/grunnkurs.json) | utskrift | 4 | 2 |
| G4 | [loekke-1](moduler/grunnkurs.json) | kall | 4 | 2 |
| G4 | [loekke-2](moduler/grunnkurs.json) | 4 lesealternativ | 4 | 2 |
| G4 | [loekke-3](moduler/grunnkurs.json) | utskrift | 4 | 2 |
| G5 | [val-1](moduler/grunnkurs.json) | kall | 4 | 2 |
| G5 | [val-2](moduler/grunnkurs.json) | 4 lesealternativ | 4 | 2 |
| G5 | [val-3](moduler/grunnkurs.json) | utskrift | 4 | 2 |
| G6 | [while-1](moduler/grunnkurs.json) | kall | 4 | 2 |
| G6 | [while-2](moduler/grunnkurs.json) | 4 lesealternativ | 4 | 2 |
| G6 | [while-3](moduler/grunnkurs.json) | utskrift | 4 | 2 |
| G7 | [fn-1](moduler/grunnkurs.json) | kall | 4 | 2 |
| G7 | [fn-2](moduler/grunnkurs.json) | 4 lesealternativ | 4 | 2 |
| G7 | [fn-3](moduler/grunnkurs.json) | kall | 4 | 2 |
| G8 | [mat-1](moduler/grunnkurs.json) | kall | 4 | 2 |
| G8 | [mat-2](moduler/grunnkurs.json) | 4 lesealternativ | 4 | 2 |
| G8 | [mat-3](moduler/grunnkurs.json) | utskrift | 4 | 2 |
| G9 | [feil-1](moduler/grunnkurs.json) | 4 lesealternativ | 4 | 2 |
| G9 | [feil-2](moduler/grunnkurs.json) | utskrift | 4 | 2 |
| G9 | [feil-3](moduler/grunnkurs.json) | utskrift | 4 | 2 |
| A1 | [utt-1](moduler/algebra.json) | kall | 4 | 2 |
| A1 | [utt-2](moduler/algebra.json) | 4 lesealternativ | 4 | 2 |
| A1 | [utt-3](moduler/algebra.json) | kall | 4 | 2 |
| A2 | [lik-1](moduler/algebra.json) | kall | 4 | 2 |
| A2 | [lik-2](moduler/algebra.json) | 4 lesealternativ | 4 | 2 |
| A2 | [lik-3](moduler/algebra.json) | kall | 4 | 2 |
| A3 | [reg-1](moduler/algebra.json) | naer | 4 | 2 |
| A3 | [reg-2](moduler/algebra.json) | 4 lesealternativ | 4 | 2 |
| A3 | [reg-3](moduler/algebra.json) | kall | 4 | 2 |
| A4 | [kvg-1](moduler/algebra.json) | kall | 4 | 2 |
| A4 | [kvg-2](moduler/algebra.json) | 4 lesealternativ | 4 | 2 |
| A4 | [kvg-3](moduler/algebra.json) | kall | 4 | 2 |
| A5 | [kvs-1](moduler/algebra.json) | kall | 4 | 2 |
| A5 | [kvs-2](moduler/algebra.json) | 4 lesealternativ | 4 | 2 |
| A5 | [kvs-3](moduler/algebra.json) | kall | 4 | 2 |
| A6 | [lik6-1](moduler/algebra.json) | kall | 4 | 2 |
| A6 | [lik6-2](moduler/algebra.json) | 4 lesealternativ | 4 | 2 |
| A6 | [lik6-3](moduler/algebra.json) | kall | 4 | 2 |
| A7 | [sett-1](moduler/algebra.json) | kall | 4 | 2 |
| A7 | [sett-2](moduler/algebra.json) | 4 lesealternativ | 4 | 2 |
| A7 | [sett-3](moduler/algebra.json) | kall | 4 | 2 |
| A8 | [mod-1](moduler/algebra.json) | kall | 4 | 2 |
| A8 | [mod-2](moduler/algebra.json) | 4 lesealternativ | 4 | 2 |
| A8 | [mod-3](moduler/algebra.json) | kall | 4 | 2 |
| S1 | [tilf-1](moduler/sannsyn.json) | sannsyn | 4 | 2 |
| S1 | [tilf-2](moduler/sannsyn.json) | 4 lesealternativ | 4 | 2 |
| S1 | [tilf-3](moduler/sannsyn.json) | sannsyn | 4 | 2 |
| S2 | [hundre-1](moduler/sannsyn.json) | kall | 4 | 2 |
| S2 | [hundre-2](moduler/sannsyn.json) | 4 lesealternativ | 4 | 2 |
| S2 | [hundre-3](moduler/sannsyn.json) | kall | 4 | 2 |
| S3 | [store-1](moduler/sannsyn.json) | kall | 4 | 2 |
| S3 | [store-2](moduler/sannsyn.json) | 4 lesealternativ | 4 | 2 |
| S3 | [store-3](moduler/sannsyn.json) | kall | 4 | 2 |
| S4 | [to-1](moduler/sannsyn.json) | kall | 4 | 2 |
| S4 | [to-2](moduler/sannsyn.json) | 4 lesealternativ | 4 | 2 |
| S4 | [to-3](moduler/sannsyn.json) | kall | 4 | 2 |
| S5 | [med-1](moduler/sannsyn.json) | sannsyn | 4 | 2 |
| S5 | [med-2](moduler/sannsyn.json) | 4 lesealternativ | 4 | 2 |
| S5 | [med-3](moduler/sannsyn.json) | sannsyn | 4 | 2 |
| S6 | [utan-1](moduler/sannsyn.json) | sannsyn | 4 | 2 |
| S6 | [utan-2](moduler/sannsyn.json) | 4 lesealternativ | 4 | 2 |
| S6 | [utan-3](moduler/sannsyn.json) | sannsyn | 4 | 2 |
| S7 | [monty-1](moduler/sannsyn.json) | kall | 4 | 2 |
| S7 | [monty-2](moduler/sannsyn.json) | 4 lesealternativ | 4 | 2 |
| S7 | [monty-3](moduler/sannsyn.json) | kall | 4 | 2 |
| S8 | [teo-1](moduler/sannsyn.json) | kall | 4 | 2 |
| S8 | [teo-2](moduler/sannsyn.json) | 4 lesealternativ | 4 | 2 |
| S8 | [teo-3](moduler/sannsyn.json) | kall | 4 | 2 |
| T1 | [data-1](moduler/statistikk.json) | kall | 4 | 2 |
| T1 | [data-2](moduler/statistikk.json) | 4 lesealternativ | 4 | 2 |
| T1 | [data-3](moduler/statistikk.json) | utskrift | 4 | 2 |
| T2 | [snitt-1](moduler/statistikk.json) | kall, metode | 4 | 2 |
| T2 | [snitt-2](moduler/statistikk.json) | 4 lesealternativ | 4 | 2 |
| T2 | [snitt-3](moduler/statistikk.json) | kall | 4 | 2 |
| T3 | [type-1](moduler/statistikk.json) | kall, metode | 4 | 2 |
| T3 | [type-2](moduler/statistikk.json) | 4 lesealternativ | 4 | 2 |
| T3 | [type-3](moduler/statistikk.json) | utskrift | 4 | 2 |
| T4 | [eige-1](moduler/statistikk.json) | kall | 4 | 2 |
| T4 | [eige-2](moduler/statistikk.json) | 4 lesealternativ | 4 | 2 |
| T4 | [eige-3](moduler/statistikk.json) | utskrift | 4 | 2 |
| T5 | [diag-1](moduler/statistikk.json) | kall | 4 | 2 |
| T5 | [diag-2](moduler/statistikk.json) | 4 lesealternativ | 4 | 2 |
| T5 | [diag-3](moduler/statistikk.json) | figur | 4 | 2 |
| T6 | [bilete-1](moduler/statistikk.json) | 4 lesealternativ | 4 | 2 |
| T6 | [bilete-2](moduler/statistikk.json) | kall | 4 | 2 |
| T6 | [bilete-3](moduler/statistikk.json) | figur | 4 | 2 |
| T7 | [kritisk-1](moduler/statistikk.json) | kall | 4 | 2 |
| T7 | [kritisk-2](moduler/statistikk.json) | 4 lesealternativ | 4 | 2 |
| T7 | [kritisk-3](moduler/statistikk.json) | kall | 4 | 2 |
| Ø1 | [pros-1](moduler/okonomi.json) | kall | 4 | 2 |
| Ø1 | [pros-2](moduler/okonomi.json) | 4 lesealternativ | 4 | 2 |
| Ø1 | [pros-3](moduler/okonomi.json) | utskrift | 4 | 2 |
| Ø2 | [rente-1](moduler/okonomi.json) | kall | 4 | 2 |
| Ø2 | [rente-2](moduler/okonomi.json) | 4 lesealternativ | 4 | 2 |
| Ø2 | [rente-3](moduler/okonomi.json) | utskrift | 4 | 2 |
| Ø3 | [maaned-1](moduler/okonomi.json) | kall | 4 | 2 |
| Ø3 | [maaned-2](moduler/okonomi.json) | 4 lesealternativ | 4 | 2 |
| Ø3 | [maaned-3](moduler/okonomi.json) | utskrift | 4 | 2 |
| Ø4 | [laan-1](moduler/okonomi.json) | kall | 4 | 2 |
| Ø4 | [laan-2](moduler/okonomi.json) | 4 lesealternativ | 4 | 2 |
| Ø4 | [laan-3](moduler/okonomi.json) | kall | 4 | 2 |
| Ø5 | [kred-1](moduler/okonomi.json) | kall | 4 | 2 |
| Ø5 | [kred-2](moduler/okonomi.json) | 4 lesealternativ | 4 | 2 |
| Ø5 | [kred-3](moduler/okonomi.json) | utskrift | 4 | 2 |
| Ø6 | [saml-1](moduler/okonomi.json) | kall | 4 | 2 |
| Ø6 | [saml-2](moduler/okonomi.json) | 4 lesealternativ | 4 | 2 |
| Ø6 | [saml-3](moduler/okonomi.json) | kall | 4 | 2 |
| Ø7 | [budsj-1](moduler/okonomi.json) | kall | 4 | 2 |
| Ø7 | [budsj-2](moduler/okonomi.json) | 4 lesealternativ | 4 | 2 |
| Ø7 | [budsj-3](moduler/okonomi.json) | utskrift | 4 | 2 |
| F1 | [koord-1](moduler/funksjonar.json) | kall | 4 | 2 |
| F1 | [koord-2](moduler/funksjonar.json) | 4 lesealternativ | 4 | 2 |
| F1 | [koord-3](moduler/funksjonar.json) | turtle | 4 | 2 |
| F2 | [tab-1](moduler/funksjonar.json) | kall | 4 | 2 |
| F2 | [tab-2](moduler/funksjonar.json) | 4 lesealternativ | 4 | 2 |
| F2 | [tab-3](moduler/funksjonar.json) | kall | 4 | 2 |
| F3 | [graf-1](moduler/funksjonar.json) | kall | 4 | 2 |
| F3 | [graf-2](moduler/funksjonar.json) | 4 lesealternativ | 4 | 2 |
| F3 | [graf-3](moduler/funksjonar.json) | figur | 4 | 2 |
| F4 | [stig-1](moduler/funksjonar.json) | kall | 4 | 2 |
| F4 | [stig-2](moduler/funksjonar.json) | 4 lesealternativ | 4 | 2 |
| F4 | [stig-3](moduler/funksjonar.json) | kall | 4 | 2 |
| F5 | [andre-1](moduler/funksjonar.json) | kall | 4 | 2 |
| F5 | [andre-2](moduler/funksjonar.json) | 4 lesealternativ | 4 | 2 |
| F5 | [andre-3](moduler/funksjonar.json) | kall | 4 | 2 |
| F6 | [eks-1](moduler/funksjonar.json) | kall | 4 | 2 |
| F6 | [eks-2](moduler/funksjonar.json) | 4 lesealternativ | 4 | 2 |
| F6 | [eks-3](moduler/funksjonar.json) | kall | 4 | 2 |
| F7 | [saml-f-1](moduler/funksjonar.json) | kall | 4 | 2 |
| F7 | [saml-f-2](moduler/funksjonar.json) | 4 lesealternativ | 4 | 2 |
| F7 | [saml-f-3](moduler/funksjonar.json) | figur | 4 | 2 |
| F8 | [modell-1](moduler/funksjonar.json) | kall | 4 | 2 |
| F8 | [modell-2](moduler/funksjonar.json) | 4 lesealternativ | 4 | 2 |
| F8 | [modell-3](moduler/funksjonar.json) | kall | 4 | 2 |
