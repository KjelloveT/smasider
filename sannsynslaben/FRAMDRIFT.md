# Vidare arbeid med Sannsynsstien

## Frå avstikkar til fri simulator

Før denne etappen hadde Utforsk og Open tavle ti forsøk. Skål, pose, mynt, éin og to terningar, hjul, korttrekk, dører, stokking og talutval hadde eigne modellar. Dei 32 oppdraga, dei 12 avstikkarane og dei 56 øvingane gav styrt arbeid. To-terningmatrisa fanst både i Kastetind og som del av forsøket med to terningar. Galtonbrettet hadde to styrte oppdrag med tre og fire val.

Forsøk 11 er tilfeldig vandring i Kastetind. Etter det andre Galton-oppdraget kan eleven gå vidare til det frie brettet. Dei to visingane brukar dei same registrerte vala. Elevane kan byggje ein veg, telje vegar og skrive ein brøk for kvar av 63 kombinasjonar av lengd og mål. Dei kan også samanlikne A og B på tavla. Ingen nye krav til framgang.

## Forskarverkstad

Vel Forskarverkstad frå Meny eller Utforsk. Frå eit spørsmål byggjer eleven to oppsett og formulerer ei hypotese før første runde. Skåla endrar tilbakelegging, terningane sidetalet på den andre terningen, hjulet grensa mellom raudt og blått, og vandringa talet på steg. Treffkravet og serielengda er felles. Dette gir 112 ordna par og fem serielengder, til saman 560 planar.

Etter A kan eleven gjenta A med uendra reglar. Denne kontrollserien blir halden utanfor A/B-samanlikninga. Etter B får eleven sjå både teoretiske sjansar og faktiske treffdelar. Ei stipla teorilinje viser at modellen ligg fast også når serien varierer. Tre hint på kvart arbeidssteg støttar eleven fram mot ein eigen konklusjon. Notatet er til eigenkontroll. Verkstaden vurderer ikkje fritekst og lagrar ikkje svar eller data.

### Vidare etappar

1. Utvida lærarverktøy. Prøv ut kva klassen treng utover dagens deling, to tavlefelt og skjult teori.
2. Programmering. Knyt val, løkker og teljarar til eit kjent forsøk. Samanlikn resultat med den same matematiske modellen.

Kontroller plassen i Azure med den ferdige distribusjonen før kvar etappe.

## Historikk

Grunnlag er b7107a38bccdf88ced3f257845c80c4ac0db64d2, squash-merge av PR #187. Produksjonen returnerte 200 og viste dei nye skogmodulane. Framsida og endringsloggen samsvara på 2.4.1. Arbeidet ligg i den separate arbeidskopien sannsynsverder på feat/sannsynslaben-verder.

| Etappe | Status | Neste kontroll |
| --- | --- | --- |
| Didaktisk standard | Skriven | Bruk han som sjekkliste etter kvar verd |
| Hemmeleg pose | Ferdig testa | Dei første 100 trekka ligg fast ved det første estimatet, med nyaste serie under |
| Kastetind | Ferdig testa | Fem oppdrag med mynt, seksar, ordna par og summar |
| Snurrsletta | Ferdig testa | Sektor, vinkel og sjanse frå same data |
| Haustbrua | Ferdig testa | Med og utan tilbakelegging, union og trekk i tre |
| Dørberget | Ferdig testa | Regelen til verten og samanlikna strategiar |
| Stjernevika | Ferdig testa | Rekkjer, utval og svært små sannsyn |
| Felles regresjon | Ferdig lokalt | Kart, alle direkte lenkjer, Open tavle, lydprøver og lokal framgang |

Opne ei samla PR for gjennomgang når verda er ferdig testa. Hald fram lokalt fram til då. Ingen ny lyd i denne etappen.


Kastetind og pose: 37 automatiske testar bestod. Edge køyrde alle fem oppdraga ved 320 og 918 px, med direkte lenkjer, gissing, øving, to feilforsøk, rett svar, overgang og ingen konsollfeil. To nye posarundar beheldt første serie. Open tavle opna. Neste arbeid er Snurrsletta via same oppdragsramme og eksisterande hjulmodell.


Snurrsletta og Haustbrua: 37 automatiske testar bestod. Edge ved 320 og 918 px gjekk gjennom alle ti oppdraga via direkte lenkjer. Byggjemål, serielengder, feilrespons, fasit, vegval, 51 attverande kort, neste oppdrag og overgang vart kontrollerte utan konsollfeil. Kastetind vart testa på nytt etter at tala i den smale tabellen fekk meir plass.


Dørberget og Stjernevika: Alle ti oppdraga bestod ved 320 og 918 px i Edge med direkte lenkjer, rette og galne svar, oppdragsbyte og ingen konsollfeil. Opna og valde dører, summerte strategirundar, kortplasseringar og svært liten sjanse vart kontrollerte. Eit nytt rutetesttilfelle stadfestar at alle 25 oppdraga er registrerte i den stegvise løysinga. No 38 automatiske testar. Alle ti tavlesimulatorane bestod med uavhengig A/B, 100 000 forsøk, pause, framhald, delingslenkje, nullstilling og regresjon av 2.2. Alle sju skogoppdraga bestod. Edge testa 16 øvingar og 64 hjelpenivå, begge lydprøvane, posarundar, rørsle, deling og lagring. Skjermbreidder 320–1440 px. Neste steg er gjennomgang av PR og Azure. Felles designkontroll fann tre eksisterande modalavvik utanfor Sannsynslaben.
