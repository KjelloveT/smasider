/* Dei same spørsmåla er brukte i førebuinga og på tavla. Siste steg flyttar ideen til eit nytt døme. */
(function(L,D){
  'use strict';
  Object.assign(D.lessons,{
    coin:{
      conclusion:'Begge sidene har like stor sjanse. Mynten hugsar ikkje dei tre siste kasta.',
      topic:'Myntkast',title:'Hugsar mynten førre kast?',short:'Skil mellom ein serie vi alt har sett og det neste kastet.',time:12,
      values:[50],count:10,tasks:[6,18,'skeiv'],guess:['Kron','Mynt','Like stor sjanse'],
      facts:'Ein rettferdig mynt har like stor sjanse for kvar side. Tre kron på rad endrar ikkje neste kast. Før to nye kast finst det fire like sannsynlege par.',
      deep:'To kron på rad har sjansen ½ × ½ = ¼. Når vi allereie veit at det første kastet gav kron, er sjansen for ein ny kron ½.',
      adapt:'Skriv K og M på kvar si side av to brikker. Snu éi om gongen og legg dei fire ulike para i eit kvadrat.',
      pit:'«No har vi fått så mange kron at det må bli mynt.»',reply:'Vis fram mynten. Kva er annleis med sidene hans no?',
      steps:[
        ['Giss',2,'Kva er mest sannsynleg no?','Tenk at dei tre siste kasta gav kron. Vi kastar den same rettferdige mynten på nytt.','Be elevane grunngi om gamle kast kan påverke eit nytt. Vent med å seie kva som er rett.'],
        ['Kast',2,'Får vi fem av kvar?','Vi startar ein ny serie på ti kast. K står for kron og M for mynt.','Leit etter to like på rad. Om rekkja vekslar perfekt, spør om ho må halde fram slik.'],
        ['Finn par',3,'Kva tyder «minst éin»?','Tenk på to nye kast. Les alltid det første kastet først.','Prøv kron–mynt og mynt–kron. Spør kvifor begge må telje. Kron–kron er også eit treff.'],
        ['Forklar',3,'Kva endrar seg frå kast til kast?','Talet på kron i serien kan endre seg. Sjansen for kron på neste kast er framleis ein halv.','Samanlikn treffdelen med 50 %. Kva ville de ha svart etter ti kron på rad?'],
        ['Prøv sjølve',2,'Kva er sjansen for minst éin mynt?','Vi kastar ein rettferdig mynt to gonger.','La elevane peike ut det eine paret som gir bom og forklare kvifor dei tre andre tel.']
      ],exit:[['1 av 4','2 av 4','3 av 4'],2,'Berre kron og kron gir ingen mynt. Dei tre andre para av fire gir minst éin mynt.']
    },
    wheel:{
      conclusion:'Raudt dekkjer halve hjulet. Blått og gult dekkjer ein firedel kvar.',
      topic:'Lukkehjul',title:'Har kvar farge like stor sjanse?',short:'Sjå korleis storleiken på sektorane bestemmer sjansen.',time:15,
      values:[2,1,1],count:12,tasks:[11,13,14,'sektor'],guess:['Raud','Blå','Gul','Alle er like'],
      facts:'Eit rettferdig hjul stoppar like gjerne i kvar like stor vinkel. To av fire like delar er raude. Det svarar til halve sirkelen, sjølv om det finst tre fargar.',
      deep:'Legg saman vinklane til alle felta med same farge og del på 360°. To raude felt på 45° kvar gir 90/360 = ¼.',
      adapt:'Brett ein papirsirkel i fire like delar. Fargelegg to raude og hald dei to andre saman over den raude halvdelen.',
      pit:'«Tre fargar gir ein tredel kvar.»',reply:'Del det raude feltet i to med fingeren. Har vi endra kvar pila kan stoppe?',
      steps:[
        ['Giss',2,'Kva farge har størst sjanse?','Vi snurrar eit hjul med raudt, blått og gult. Pila står i ro øvst.','Be ein elev følgje kvar farge langs kanten. Tel like store delar i staden for fargenamn.'],
        ['Snurr',3,'Kva skjer på tolv snurr?','Sjå kvar pila peikar. Kvar bokstav viser eitt resultat.','Må det bli akkurat seks raude? Kva fortel stolpane om vår serie?'],
        ['Bygg',4,'Kan de lage ein halv på ein annan måte?','Her er eit nytt hjul med åtte like store delar. Byt farge på delane.','La to elevar lage kvar sitt mønster og snurre sitt eige hjul. Flytt ein raud del utan å endre talet på raude. Kva endra seg?'],
        ['Forklar',3,'Kvifor kan ulike hjul ha same sjanse?','Tilbake på det første hjulet er 2 av 4 delar raude. På det nye hjulet gir 4 av 8 same del.','Samanlikn 2/4, 4/8 og 180°. Spør kva som må vere likt når vi tel delar.'],
        ['Prøv sjølve',3,'Kor mange delar må vere blå for å gi ein firedel?','Eit nytt hjul har tolv like store delar.','Be klassen dele dei tolv i fire like grupper og peike ut éi gruppe.']
      ],exit:[['3','4','6'],0,'Tolv delte på fire gir tre. Tre av tolv er ein firedel av hjulet, altså 90°.']
    },
    bag:{
      topic:'Hemmeleg pose',title:'Kva kan trekka røpe om posen?',short:'Juster eit overslag når de får fleire observasjonar.',time:17,
      values:[],count:10,tasks:[5,31,'pose'],
      facts:'Innhaldet er ukjent og står fast gjennom heile økta. Vi legg kvar kule tilbake og blandar. Treffer vi raudt i om lag 40 % av trekka, er fire raude av ti eit rimeleg giss.',
      deep:'I 100 uavhengige trekk er standardavviket til treffdelen om lag ein tredel av det vi har i ti trekk. Ein lengre serie kan likevel treffe dårlegare i ein einskild runde.',
      adapt:'Legg fram ti brikker. Bruk dei til å vise gisset før og etter trekka. La ein elev skilje brikkene frå det som faktisk er i posen.',
      pit:'«Vi fekk sju raude, så det ligg sju raude i posen.»',reply:'Kan de ha trekt den same raude kula fleire gonger? Kva veit vi sikkert, og kva trur vi?',
      steps:[
        ['Giss',2,'Kor mange raude ligg i posen?','Posen har ti kuler. Ingen får sjå inni enno.','La elevane bli samde om eit første giss. Alle tala frå éin til ni er moglege.'],
        ['Trekk',3,'Kva ser de etter ti trekk?','Vi legg kula tilbake før kvart nytt trekk. Tel raude i rekkja.','Spør kva dei ville ha gissa no. Ta vare på det første gisset.'],
        ['Juster',5,'Vil de endre gisset?','Trekk 90 til frå den same posen. Dei ti første er med i dei hundre.','Samanlikn 10 og 100 som ulike nemnarar. Be om grunngiving også når nokon held fast på gisset.'],
        ['Opne',4,'Kor nær kom de?','No opnar vi posen. Samanlikn det siste gisset med innhaldet og trekka.','Kva ville halde seg likt om de gjorde hundre trekk til? Spør kvifor det første gisset kan ha vore nærast.'],
        ['Prøv sjølve',3,'Kva er eit rimeleg overslag?','Frå ein ny pose med ti kuler får vi raudt 62 av 100 gonger. Vi legg alltid tilbake.','Lytt etter både «om lag seks» og «vi veit det ikkje sikkert».']
      ],exit:[['Nøyaktig 62','Om lag 6','Sikkert 6'],1,'62 av 100 er nær 6 av 10. Seks er eit godt overslag, men fleire ulike posar kan gi den same serien.']
    },
    cards:{
      conclusion:'Når eitt hjarter er ute, blir sjansen mindre. Det er 12 hjarter att av 51 kort.',
      topic:'Korttrekking',title:'Kva blir att i kortstokken?',short:'Finn sjansen for neste kort når det første ligg på bordet.',time:16,
      values:[2,0],count:10,tasks:[16,17,20,'grein'],guess:['Mindre','Like stor','Større'],
      facts:'Ein kortstokk utan jokrar har 13 hjarter av 52 kort. Etter eit hjarter utan tilbakelegging står vi att med 12 av 51. Etter ein spar er det derimot 13 av 51.',
      deep:'Begge hjarter utan tilbakelegging har sjansen 13/52 × 12/51 = 1/17. Med tilbakelegging får vi 1/4 × 1/4 = 1/16. Skil neste hjarter frå to hjarter i same forsøk.',
      adapt:'Bruk fire par med ulike symbol. Fjern eitt kort. Tel først kort med rett symbol og så alle korta som er att.',
      pit:'«Det er alltid ein firedel hjarter.»',reply:'Vis kva som blir borte i både teljar og nemnar når de legg eit hjarter på bordet.',
      steps:[
        ['Giss',2,'Korleis endrar sjansen for hjarter seg?','Det første kortet er hjarter. Vi held det utanfor stokken og trekkjer eitt kort til.','Be elevane samanlikne neste trekk med det aller første.'],
        ['Trekk par',3,'Kor ofte får vi to hjarter?','Trekk to kort utan å leggje tilbake. Vi startar med alle 52 korta i kvart nytt forsøk.','Finn det første kortet i siste par. Kva var sjansen for hjarter like før det andre kortet?'],
        ['Undersøk',5,'Kva skjer om det første kortet er ein spar?','Vel det første kortet. Prøv både med og utan tilbakelegging.','Byt hjarter til spar medan kortet er ute. Kva tal står fast, og kva tal endrar seg?'],
        ['Forklar',4,'Kvifor må vi gonge to brøkar?','For to hjarter må det første vere hjarter. Etterpå treng vi eit nytt hjarter frå dei 51 korta som er att.','Peik på kvar brøk. Skil 12/51 for neste trekk frå 1/17 for heile paret. Null treff på ti forsøk er mogleg.'],
        ['Prøv sjølve',2,'Kva er sjansen for kløver no?','Vi har trekt ein ruter og held han utanfor stokken.','La ein elev forklare kvifor teljaren ikkje endrar seg her.']
      ],exit:[['12 av 51','13 av 52','13 av 51'],2,'Ein ruter er ute. Alle 13 kløver er framleis med, og det er 51 kort att.']
    },
    monty:{
      conclusion:'Byte vinn oftast i lengda. Då vinn vi kvar gong vi valde feil først.',
      topic:'Dørmysteriet',title:'Bør vi byte dør?',short:'Prøv begge strategiane mot den same premien.',time:18,
      values:[3],count:10,tasks:[21,22,24,25,'vert'],guess:['Byt','Bli','Like ofte'],
      facts:'Premien ligg tilfeldig bak éi dør. Verten kjenner plasseringa, opnar alltid ei tom dør som ikkje er vald, og tilbyr alltid byte. Ved fleire moglege dører trekkjer verten lodd.',
      deep:'Førstevalet er rett med sjanse 1/3. Når det er feil, må verten la premiedøra stå att. Byte vinn då i 2/3 av rundane. Ein vert som opnar tilfeldig utan å vite, gir eit anna problem.',
      adapt:'Bruk tre koppar og ei brikke. Hald førstevalet fast og legg brikka under kvar kopp etter tur. Spel begge strategiane kvar gong.',
      pit:'«To dører att, så det er femti–femti.»',reply:'Kva veit verten som de ikkje veit? Kan han opne kva dør han vil?',
      steps:[
        ['Giss',3,'Kva strategi trur de vinn oftast?','Vel ei dør. Verten veit kvar premien er og opnar ei tom dør du ikkje valde. Så får du alltid tilbod om å byte.','La to grupper forsvare kvar sin strategi før de vel.'],
        ['Spel',4,'Kva ville skjedd med det andre valet?','Spel den første runden sjølve. Vi ser på begge strategiane i kvar runde.','Be eleven velje, stå eller byte og grunngi. Køyr resten av dei ti rundane. Kvifor summerer stolpane seg til ti?'],
        ['Flytt premien',5,'Når vinn byte?', 'Bruk den same første døra og legg premien bak kvar av dei tre dørene etter tur.','Tel tilfella med feil førsteval. I kvart av dei står premien att som det einaste alternativet.'],
        ['Forklar',4,'Kvifor gir byte ein fordel?','Den første døra vinn berre når de valde rett med ein gong. Byte vinn i alle dei andre tilfella.','Samanlikn dykkar ti rundar med alle moglege plasseringar. Ein kort serie kan gi flest sigrar til «Bli».'],
        ['Prøv sjølve',2,'Kor ofte vil byte vinne i lengda?','Vi har ti dører. Verten opnar åtte tomme og følgjer dei same reglane.','Be om sjansen for feil førsteval før de spør om byte.']
      ],exit:[['1 av 10','9 av 10','1 av 2'],1,'Førstevalet er feil i ni av ti tilfelle i lengda. Då må verten la premiedøra stå att.']
    },
    walk:{
      conclusion:'Midten er mest sannsynleg. Det er seks vegar dit og berre éin heilt til høgre.',
      topic:'Tilfeldig vandring',title:'Er alle endepunkta like sannsynlege?',short:'Bygg vegar til same stad og tel kor mange som finst.',time:16,
      values:[4,2,1],count:12,tasks:['galton',6],guess:['Midten','Heilt til høgre','Like ofte'],
      facts:'Vi tek fire uavhengige steg med 50 % sjanse kvar veg. To steg til kvar side fører tilbake til midten. Seks av dei seksten like sannsynlege vegane har akkurat to høgresteg.',
      deep:'Vel kva to av dei fire stega som skal gå mot høgre. Det gir 4 × 3 / 2 = 6 vegar. Tala i kvar rad i teljetreet er summen av tala som fører inn ovanfrå.',
      adapt:'Teikn ei tallinje på golvet. La fire elevar velje retning etter tur. Vis korleis VH og HV sluttar på same stad.',
      pit:'«Det er fem plassar, så kvar har sjansen ein femdel.»',reply:'Finn to vegar til midten. Kan de òg finne to ulike vegar heilt til høgre?',
      steps:[
        ['Giss',2,'Kvar trur de kula hamnar oftast?','Kula startar på null. Ved kvar pinne går ho tilfeldig mot venstre eller høgre.','Peik på mål 0 og plass 4. Be om ein veg til kvar.'],
        ['Prøv',3,'Kvar enda turane våre?','Vi prøver tolv turar med fire steg i kvar. V er venstre og H er høgre.','Stopp ved ein tur og gå gjennom stega. Skil talet på turar frå talet på steg.'],
        ['Bygg',5,'Kor mange vegar går til midten?','Lag eigne vegar med fire steg. Finn minst to ulike vegar til null.','Start med VVHH. La elevane byte to ulike steg. Kva står fast når dei kjem tilbake til midten?'],
        ['Forklar',4,'Kvifor er det fleire vegar i midten?','Ved kanten fører berre éin veg inn. Lenger inne kan kula kome frå begge sider. Legg saman tala over kvar pinne.','Les nedste rad som 1, 4, 6, 4, 1. Legg saman til 16 og sjå etter dei seks midtvegane.'],
        ['Prøv sjølve',2,'Kva er sjansen for å ende i midten?','Denne gongen tek vi berre to steg frå null.','Teikn fire vegar og peik ut VH og HV.']
      ],exit:[['2 av 4','1 av 3','1 av 4'],0,'VH og HV endar begge i midten. VV og HH endar på kvar sin kant. Det gir to av fire vegar.']
    },
    shuffle:{
      conclusion:'Det finst seks rekkjer. Éi av dei er lik startrekkja.',
      topic:'Kortstokking',title:'Kor mange rekkjer kan vi lage?',short:'Finn alle rekkjefølgjene og sjå kva eit nytt kort gjer.',time:15,
      values:[3],count:12,tasks:[26,27,30,'sjeldan'],guess:['3','6','9'],
      facts:'Vi stokkar tre ulike kort. Tre val til første plass, to til neste og eitt til slutt gir seks like sannsynlege rekkjer. Berre éi er lik startrekkja.',
      deep:'Med fire kort finst 4! = 24 rekkjefølgjer. Med 52 kort er det om lag 8,07 × 10⁶⁷. Sjansen for ei bestemt rekkje er svært liten, men positiv.',
      adapt:'Skriv A, 2 og 3 på tre lappar. Fest A først og byt dei to andre. Gjenta med 2 og med 3 først.',
      pit:'«Alle korta er jo dei same, så rekkja er lik.»',reply:'Byt første og siste kort. Samanlikn dei to rekkjene plass for plass.',
      steps:[
        ['Giss',2,'Kor mange ulike rekkjer kan vi få?','Vi har eit ess, ein toar og ein trear. Alle tre skal brukast éin gong.','Be elevane vise kva det tyder at to rekkjer er ulike.'],
        ['Stokk',3,'Kjem startrekkja tilbake?','Vi stokkar tolv gonger. Berre ei heilt lik rekkje gir treff.','Vis ein runde med eitt kort på same plass. Kan akkurat to av tre bli verande? Kvifor ikkje?'],
        ['Ordne',5,'Finn alle rekkjene.','Vel eitt kort om gongen. Prøv å halde det første kortet fast.','La elevane lage to rekkjer for kvart startkort og sjekke at ingen er talde to gonger.'],
        ['Forklar',3,'Kva tyder 3 × 2 × 1?','Etter kvart val har vi eitt kort mindre å velje mellom. Den merkte rekkja er startrekkja.','Peik på dei seks rekkjene. Vis skilnaden mellom seks moglege rekkjer og tolv faktiske stokkingar.'],
        ['Prøv sjølve',2,'Kor mange rekkjer gir fire ulike kort?','Set eit fjerde kort inn i kvar av dei seks rekkjene.','Tel plassane før, mellom og etter dei tre gamle korta.']
      ],exit:[['8','12','24'],2,'Det nye kortet har fire moglege plassar i kvar av seks rekkjer. Det gir 4 × 6 = 24.']
    },
    numbers:{
      conclusion:'Vi kan trekkje ti ulike par. Dei same to tala gir eitt par, uansett rekkjefølgje.',
      topic:'Taltrekking',title:'Er 1 og 3 det same som 3 og 1?',short:'Finn ulike talpar og forklar kvifor rekkjefølgja kan sjåast bort frå.',time:15,
      values:[5,2],count:20,tasks:[28,29,'sjeldan'],guess:['5','10','20'],
      facts:'Vi trekkjer to ulike tal frå 1 til 5 utan tilbakelegging. Det finst 5 × 4 ordna trekk. Kvart par kjem i to rekkjefølgjer. Vi deler på to og får ti ulike par.',
      deep:'Ved å velje sju av 34 får vi 5 379 616 ulike utval. Ingen fulle treff på 100 000 forsøk er heilt mogleg. Skil eit svært lite sannsyn frå eit umogleg utfall.',
      adapt:'Legg ut fem nummererte lappar. Lag alle para med 1 først, så nye par med 2 og hald fram. Tel 4 + 3 + 2 + 1.',
      pit:'«Fem val og fire val gir tjue ulike par.»',reply:'Legg 1 og 3 på bordet. Byt plass. Har de fått to nye tal?',
      steps:[
        ['Giss',2,'Kor mange ulike par kan vi få?','Vi trekkjer to ulike tal frå 1 til 5. Tala kan kome i kva rekkjefølgje som helst.','La gruppa avgjere om 1 og 3 er same par som 3 og 1.'],
        ['Trekk',3,'Kor ofte får vi både 1 og 2?','Vi trekkjer tjue par. Begge tala må vere rette, men rekkjefølgja tel ikkje.','Sjå på tala som fekk ramme. Eitt rett tal er ikkje eit heilt par.'],
        ['Finn par',5,'Kan de finne alle para?', 'Vel to tal. Prøv først 1 og 3, deretter 3 og 1.','Spør kvifor talet på funn ikkje auka då de bytte rekkjefølgje. Sorter etter det minste talet.'],
        ['Forklar',3,'Kvifor deler vi på to?','Fem val og så fire gir tjue ordna trekk. Kvart par står to gonger, så vi har ti ulike par.','Samanlikn med kortstokking. Kva var det som gjorde éi kortrekkje ulik ei anna?'],
        ['Prøv sjølve',2,'Kor mange ulike par finst det no?','Vi trekkjer to ulike tal frå 1 til 6.','La ein elev vise både 5 + 4 + 3 + 2 + 1 og 6 × 5 delt på 2.']
      ],exit:[['15','30','12'],0,'Det finst 6 × 5 = 30 ordna trekk. Kvart par er talt to gonger. 30 delt på 2 er 15.']
    }
  });
})(Lab,Lab.desk);
