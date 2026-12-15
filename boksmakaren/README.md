# Boksmakaren

Opne /boksmakaren/ via den lokale Vyrdepil-tenaren. Motiva og skriftene blir handsama i nettlesarøkta.

## Bruk

- Vel innvendig lengd, breidd og høgd og mål tjukkleiken på MDF-plata. Utvendige mål står under dei innvendige. For skyvelok er den frie innvendige høgda målt til undersida av støttelistene.
- Vel open boks, skyvelok eller lok som går utanpå. Klaring for utanpåliggjande lok blir fordelt på to sider. Fugestramming og skjerebreidd er separate innstillingar.
- Vel ei enkeltflate frå miniatyrane over arbeidsflata. Vel «Tekst» og klikk på flata for å leggje til tekst, eller på ein tekst som finst, for å redigere. Under «Motiv» kan du velje frå dei siste motiva eller opne motivbanken. Du kan velje fleire motiv og plassere dei etter tur.
- Bruk «Flytt» for panorering og pluss og minus for zoom. Klikk på prosenttalet for å tilpasse visinga. Med teikneflata i fokus kan du òg bruke piltastane, pluss, minus og 0.
- Under «Eksport» vel du kva bitar som skal vere med. Du kan hente ei PDF, ei samla SVG eller ein ZIP med éi SVG-fil per bit. I den samla SVG-fila ligg eventuelle fleire plater under kvarandre i målestokk 1:1.

## 3D-boks

Opne «3D-boks» for å sjå delane, fingerfugene og dekoren i samansetjing. Dra på boksen for å snu han, eller bruk piltastane når «Vel» er valt. «Eksploder» flyttar delane frå kvarandre. Handverktøyet panorerer.

## Mønsterfyll

Vel ei sideplate eller loket øvst på arbeidsflata og opne «Mønsterfyll» til høgre. Vel fiskebein, fletteverk eller rosettgitter, og juster varianten og måla på flata. Mørke felt viser opningane. «Overrask meg» vel ein variant i den aktive familien.

«Bruk mønster» gjer at opningane følgjer den valde delen i PDF-en. Framlegget på skjermen kan justerast fram til du brukar det. Mønsteret høyrer til delen i den gjeldande nettlesarøkta. Endra mål eller utskjeringar kan sperre eksport av ein del til mønsteret har nok klaring.

## PDF og prøvebitar

Kvar PDF-side er 400 × 300 mm. PDF-en har raude skjerebanar, svarte fylte flater til gravering og eventuelt blå tekstkonturar for ein eigen vektorprosess. Målestokk og rekkjefølgje følgjer dei pakka platene. Delnummer, linjalar og rutenett høyrer til førehandsvisinga.

Bruk 100 % utan skalering i Dashboard. I «Prøvebitar og rettleiing» ligg prøvefiler for hjørnefuger, botnfuger og anten skinner til skyvelok eller ein liten boks med utanpåliggjande lok. Læraren godkjenner materialet og kontrollerer passform og maskininnstillingar.

## Lokale kjelder

Den godkjende motivbanken med 20 grantre- og snøfnuggmotiv ligg i `js/motivbank.js`. Dei to enkle standardformene ligg i `js/decor.js`. Skrifttypane DejaVu Sans og DejaVu Serif Bold følgjer med saman med OpenType.js 1.3.4 og dei tilhøyrande lisensane i `../_libs/boksmakaren`. «Opne skriftfil» les .ttf og .otf lokalt.

Køyr geometri-, dekor- og mønstertestane med `node --test boksmakaren/tests/*.test.js` frå rota av arbeidskopien.

## Motivimport

Opne ei JSON-fil med ei liste over motiv, eller eit objekt med nøkkelen `motifs`. Kvart motiv har `name`, `w`, `h`, `points` og valfritt `holes`. Kvart punkt er eit koordinatpar mellom 0 og 1. Bruk motiv du har løyve til å bruke.
