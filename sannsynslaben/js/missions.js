(function(L){
  'use strict';
  const worlds=[
    ['Trekkjeskogen','Kuler, pose og tilbakelegging','treePine'],
    ['Kastetind','Mynt, terningar og utfallsrom','mountain'],
    ['Snurrsletta','Sektorar, brøk og prosent','wheat'],
    ['Haustbrua','Fleire trekk og hendingar','treeDeciduous'],
    ['Dørberget','Ny informasjon og strategi','doorOpen'],
    ['Stjernevika','Rekkjefølgjer og sjeldne treff','moon']
  ];
  // Prediction, practical investigation, reflection and reason. A prediction
  // never gates progress. The reflection always refers to the stated model.
  const missions=[
    ['Tel kulene','bowl',[3,5,1,1],'Kva farge er det størst sjanse for å trekkje?'],
    ['Lag ein halv','bowl',[1,3,1,1],'Korleis kan du gi begge fargane like stor sjanse?'],
    ['Legg tilbake','bowl',[3,7,1,1],'Kva skjer med sjansen når du legg kula tilbake?'],
    ['Utan tilbakelegging','bowl',[3,7,2,0],'Kva skjer når ei raud kule blir liggjande på bordet?'],
    ['Hemmeleg pose','bag',[],'Kan du finne ut kva som er i posen utan å sjå?'],
    ['Kron eller mynt','coin',[50],'Trur du det blir flest kron, flest mynt eller like mange på tjue kast?','Kron|Mynt|Like mange','Kast mynten tjue gonger. Sjå etter fleire like på rad.','Etter fem kron på rad, kva er sjansen for kron på neste kast?','50 %|Mindre enn 50 %|Meir enn 50 %','Kasta er uavhengige. Mynten hugsar ikkje dei førre kasta.'],
    ['Ein seksar','die',[6],'Kor mange seksarar trur du at du får på seks kast?','Ingen|Éin|Fleire','Kast seks gonger. Prøv gjerne fleire seriar.','Må du få ein seksar på seks kast?','Nei|Ja','Kvart kast gir 1/6 sjanse. Éin seksar i snitt tyder ikkje éin i kvar serie.'],
    ['To terningar','dice',[6,7],'Kor mange ulike ordna par kan du få med to vanlege terningar?','12|21|36','Finn paret der A viser 2 og B viser 5. Vel ruta i tabellen.','Kor mange ordna par er det i alt?','36|12|11','For kvar av dei seks radene er det seks kolonnar. (2, 5) og (5, 2) er ulike par.'],
    ['Kvifor sju?','dice',[6,7],'Kva sum kjem oftast i lengda?','2|7|12','Merk alle para som gir summen 7. Trykk på ei rute igjen for å fjerne merket.','Kva er sjansen for sum 7?','6/36|1/11|7/36','Seks av 36 like sannsynlege par gir sju. Berre eitt par gir to.'],
    ['Byt terning','dice',[8,8],'Kan fleire summar dele førsteplassen når B har åtte sider?','Ja|Nei','Finn alle para som gir summen 8. Samanlikn med summen 7.','Kva summar har seks par kvar?','7, 8 og 9|Berre 7|2 og 14','A kan vise 1 til 6. For kvar av summane 7, 8 og 9 finst det éin passande B-verdi for kvar A. Det gir 6/48 per sum.'],
    ['Like delar','wheel',[1,1,1],'Er alle fargane like sannsynlege?','Ja|Nei','Snurr 30 gonger og tel kor ofte det blir raudt.','Kor stor del av hjulet er raud?','1/3|1/2|1/4','Tre like store sektorar gir 120° kvar. Ein tredel er litt meir enn 33 %.'],
    ['Størst sjanse','wheel',[5,3,2],'Kva farge trur du kjem oftast?','Raud|Blå|Gul','Snurr 100 gonger. Samanlikn raud sektor med dei to andre til saman.','Kva er sjansen for raud?','50 %|33 %|5 %','Raud har fem av ti delar. Vinkelen er 180°, like mykje som blå og gul til saman.'],
    ['Ein firedel','wheel',[2,2,1],'Kor mange gradar er ein firedel av hjulet?','45°|90°|120°','Juster delane slik at raudt dekkjer ein firedel.','Kor mange prosent er raudt no?','25 %|20 %|40 %','Ein firedel av 360° er 90°. Like store delar har same sjanse.'],
    ['Bygg eit hjul','wheel',[1,2,1],'Kan tre fargar gi 50 % sjanse for éin av dei?','Ja|Nei','Lag eit hjul med halvparten raudt og like mykje blått som gult.','Kor stor del er gul?','1/4|1/3|1/2','Blå og gul deler den andre halvdelen likt. Kvar får 25 %.'],
    ['Rettferdig?','wheel',[4,2,3],'Kva må vere likt for at alle tre fargane skal ha same sjanse?','Vinklane|Namna|Talet på snurr','Gjer alle tre fargane like sannsynlege.','Må ni snurr gi tre av kvar farge?','Nei|Ja','Like store sektorar gir lik sjanse i kvart snurr. Tilfeldig variasjon gjer at tala kan bli ulike.'],
    ['Trekk eit kort','cards',[1,0],'Er det meir enn ti hjarter i ein vanleg kortstokk utan jokrar?','Ja|Nei','Trekk 52 gonger. Kvar gong startar du med full stokk.','Kva er sjansen for hjarter?','13/52|1/52|4/52','Det er fire kortsortar med tretten kort kvar. Hjarter utgjer ein firedel.'],
    ['To hjarter','cards',[2,0],'Du tek ut eitt hjarter. Blir eit nytt hjarter meir eller mindre sannsynleg?','Meir|Mindre|Like sannsynleg','Trekk to kort utan tilbakelegging. Undersøk kva som er att etter første kort.','Dersom det første var hjarter, kva er sjansen for hjarter på det andre?','12/51|13/52|12/52','Eitt hjarter er borte. Sjansen for to hjarter frå start er 13/52 × 12/51 = 1/17.'],
    ['Minst eitt','coin',[50],'Kva er mest sannsynleg på to kast?','Minst éin kron|Ingen kron','Merk alle rekkjene med minst éin kron. K tyder kron, M tyder mynt.','Kor stor er sjansen for minst éin kron?','3/4|1/2|1/4','KK, KM og MK gir treff. Berre MM manglar kron.'],
    ['«Og» og «eller»','die',[6],'Kan eit tal vere både partal og større enn tre?','Ja|Nei','Vel alle tala som er partal eller større enn tre, eller begge delar.','Kor mange tal gir treff?','4|5|6','Tala er 2, 4, 5 og 6. Fire og seks oppfyller begge vilkåra, men skal berre teljast éin gong.'],
    ['Følg greinene','bowl',[3,7,2,0],'Kan du få to raude utan å leggje tilbake den første?','Ja|Nei','Vel vegen til to raude i treet. Følg korleis skåla endrar seg.','Kor stor er sjansen for to raude frå start?','1/15|9/100|2/9','Følg begge greinene. 3/10 × 2/9 = 6/90 = 1/15.'],
    ['Vel ei dør','monty',[3],'Bak éi av tre dører er det ein premie. Kva trur du om førstevalet?','Eg treff|Eg bommar','Vel ei dør. Verten opnar ei anna tom dør. Vel om du vil byte.','Kva var sjansen for at førstevalet var rett?','1/3|1/2|2/3','Premien var like sannsynleg bak kvar av dei tre dørene.'],
    ['Kva veit verten?','monty',[3],'Kan verten opne premiedøra i dette spelet?','Ja|Nei','Vel ei dør. Sjå kva for ei dør verten opnar før du vel strategi.','Kvifor gir handlinga til verten informasjon?','Verten veit kvar premien er|Verten vel heilt fritt|Premien flyttar seg','Verten må opne ei tom dør som du ikkje valde. Når det er fleire lovlege val, trekkjer verten lodd.'],
    ['Byt eller bli','monty',[3],'Kva strategi vil du prøve?','Byt|Bli','Køyr begge strategiane i dei same 100 rundane.','Når vinn du om du byter?','Når førstevalet var feil|Når førstevalet var rett|Alltid','I kvar runde vinn akkurat éin strategi. Førstevalet er feil med sannsyn 2/3.'],
    ['Tre plasseringar','monty',[3],'Du vel dør 1. I kor mange av dei tre tilfella vinn du ved å byte?','Éi|To|Tre','Merk alle plasseringane der byte vinn når du startar med dør 1.','Kva er sjansen for å vinne ved byte?','2/3|1/3|1/2','Med premie bak dør 2 eller 3 må verten halde nett den døra stengd. Byte vinn i begge tilfella.'],
    ['Hundre dører','monty',[100],'Verten opnar 98 tomme dører. Vil du byte?','Byt|Bli','Prøv strategiane i 1\u00a0000 rundar med 100 dører.','Kva er sjansen for å vinne ved byte?','99 %|50 %|1 %','Førstevalet har 1 % sjanse. I dei andre 99 % av tilfella står premiedøra att som einaste byteval.'],
    ['Tre kort','shuffle',[3],'Kor mange rekkjefølgjer finst for tre ulike kort?','3|6|9','Stokk korta. Finn den nye rekkja blant alle dei moglege.','Kva er sjansen for den opphavlege rekkja?','1/6|1/3|1/9','Tre val først, så to, så eitt. 3 × 2 × 1 = 6 ulike rekkjer.'],
    ['Eitt kort til','shuffle',[4],'Kor mange plassar kan det fjerde kortet setjast inn på?','3|4|6','Vel alle stadene du kan setje inn kort 4 utan å flytte om på dei tre andre.','Kor mange rekkjer gir fire ulike kort?','24|12|16','Kvar av dei seks opphavlege rekkjene gir fire nye. 6 × 4 = 24.'],
    ['Finn alle par','numbers',[5,2],'Tel 1 og 3 som det same paret som 3 og 1?','Ja|Nei','Finn alle para med to ulike tal frå 1 til 5. Rekkefølgja tel ikkje.','Kor mange par fann du?','10|20|25','Det finst 5 × 4 ordna trekk. Kvart par er talt to gonger. 20 delt på 2 er 10.'],
    ['Sju av 34','numbers',[34,7],'Trur du at du får alle rette på 1\u00a0000 forsøk?','Ja|Nei','Vi vel 1 til 7 og trekkjer sju ulike tal frå 34. Prøv 1\u00a0000 gonger.','Kva tyder null fulle treff?','Det kan framleis skje|Det er umogleg|Neste gong må det skje','Berre eitt av 5\u00a0379\u00a0616 utval gir alle rette. I ein serie på 1\u00a0000 forsøk er det vanleg å få null fulle treff. Neste forsøk har same sjanse som det første.'],
    ['52 kort','shuffle',[52],'Kan to stokkingar gi nøyaktig same rekkje?','Ja|Nei','Stokk 52 kort. Sjå kor mange som hamnar på same plass.','Kva må stemme for at heile rekkja skal vere lik?','Alle 52 plassane|Berre første og siste kort|At alle korta er med','Eitt kort på feil plass er nok til å endre rekkja. Berre éi rekkje har alle 52 korta på rett plass.'],
    ['Éin sjanse, tre skrivemåtar','bowl',[3,7,1,1],'Korleis kan du skrive den same sjansen som brøk, desimaltal og prosent?'],
    ['Øv på sannsyn','bowl',[3,7,1,1],'Bygg skåler, les rutenett og samanlikn sjansar i 16 øvingar.']
  ].map(([name,id,v,guess,choices,action,question,answers,why])=>({
    name,id,v,guess,choices:choices?.split('|'),action,question,answers:answers?.split('|'),why
  }));
  // Indeksane er faste i lagra framgang og delte lenkjer. Berre denne lista
  // avgjer rekkjefølgja langs stien og oppdragsnummeret i kvar verd.
  const worldSteps=[
    [0,1,2,3,4,30,31],
    [5,6,7,8,9],
    [10,11,12,13,14],
    [15,16,17,18,19],
    [20,21,22,23,24],
    [25,26,27,28,29]
  ];
  worldSteps.forEach((ids,world)=>ids.forEach((id,i)=>{
    Object.assign(missions[id],{world,number:i+1});
  }));
  // Øv på sannsyn har framleis lenkjene #verd-1-7 og #steg-32 og same lagra ID.
  // Som øvingane i dei andre verdene er ho utanfor den nummererte hovudstien.
  const forestPracticeId=31;
  const mainSteps=worldSteps.map(ids=>ids.filter(id=>id!==forestPracticeId));
  function nextMission(done,world){
    const ids=world===undefined?mainSteps.flat():mainSteps[world];
    return ids.find(id=>!done.has(id))??ids[0];
  }
  function afterMission(id){
    const {world,number}=missions[id];
    if(number<mainSteps[world].length)return 'verd-'+(world+1)+'-'+(number+1);
    return world===worlds.length-1?'sti':'overgang-'+(world+1);
  }
  Object.assign(L,{missions,worlds,worldSteps,mainSteps,forestPracticeId,nextMission,afterMission});
})(Lab);
