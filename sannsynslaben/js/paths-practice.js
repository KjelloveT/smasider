(function(L){
  'use strict';
  const {range,box,bold,el,row,art,fmt,card}=L;
  const P=L.paths;
  const {question:q,setTask:set,tiles,chip,bars,wheel,faces,matrix,group,describe}=P;
  function practice(w,num,s,update){
    const {pick,counter}=P.controls(s,update);
    const r=s.seed, n=w===5&&num===3?3+r%3:2+r%4, k=1+r%3, a=1+r%6, b=1+Math.floor(r/6)%6;
    const selected=s.picks??[];
    const choices=(...labels)=>({choices:[...labels.slice(r%labels.length),...labels.slice(0,r%labels.length)]});
    const rate={unit:'%'};
    const items=(total,fn)=>range(total).map(i=>fn(i+1));
    const build=(title,view,ask,target,value,why,one,two)=>
      q(title,view,ask,target,why,one,two,{built:value===target,current:String(value)});
    const dice=()=>{
      const target=n+1,m=6+2*(r%2);
      const coin=range(10).map(i=>(r>>(i%10))&1);
      const heads=P.sum(coin);
      const pairs=items(6,i=>i).filter(i=>target-i>0&&target-i<=6);
      const even=r%2===0;
      const match=items(6,i=>i).filter(i=>i%2===Number(!even));
      const total=7+r%3;
      const hits=items(6,i=>total-i).filter(j=>j>0&&j<=m).length;
      const diagram=matrix(6,m,(i,j)=>chip(i+j,s.help>=2&&i+j===total));
      const goal=items(6,i=>i).filter(i=>i>=n);
      return [
        ()=>q('Les ein kastserie',tiles(coin.map(x=>chip(x?'K':'M',x))),
          'K er kron. Kor mange prosent av desse ti kasta gav kron?',heads*10,heads+' av 10 kast gav kron. Det seier kva som hende i denne serien.',
          'Tel K i begge radene.','Kvart kast utgjer 10 %. Gong '+heads+' med 10.',rate),
        ()=>q('Neste myntkast',box('path-picture',art('coin'),tiles(range(n).map(()=>chip('K',true)),n)),
          'Ein rettferdig mynt gav kron '+n+' gonger på rad. Kva er sjansen for kron no?',[1,2],
          'Mynten har to like sannsynlege sider på kvart kast.','Sjå berre på neste kast.','Av K og M er det berre K som gir treff.'),
        ()=>set('Sorter terningauga',box('path-picture',faces(),tiles(items(6,i=>pick(''+i,i)),3)),
          'Merk alle '+(even?'partala':'oddetala')+'.',selected,match,'Kvart andre tal passar. Tre av seks er ein halv.',
          'Lag par av naboane 1 og 2, 3 og 4, 5 og 6.',even?'Vel det siste talet i kvart par.':'Vel det første talet i kvart par.'),
        ()=>q('Minst så mange',box('path-picture',faces(),tiles(items(6,i=>chip(i,s.help>=2&&i>=n)),6)),
          'Kva er sjansen for minst '+n+' auge på ein vanleg terning?',[goal.length,6],
          'Minst tek med sjølve grensa. '+goal.join(', ')+' gir treff.','Ta med '+n+' og alle større tal.','Tel dei merkte tala og del på seks.'),
        ()=>q('Kven viste kva?',tiles([chip('A · '+a,true),chip('B · '+b,false)],2),
          'Kva ordna par skriv vi når A kjem først?',a+', '+b,'Første plass er alltid A, andre plass er B.',
          'Les bokstavane frå venstre.','Skriv '+a+' først og '+b+' etterpå.',choices(...new Set([a+', '+b,b+', '+a,(a+b)+', 0','0, '+(a+b)]))),
        ()=>set('Bygg ein sum',tiles(items(6,i=>pick(i+' + '+(target-i>0?target-i:'('+ (target-i)+')'),i)),3),
          'B må vise 1 til 6. Merk alle moglege par som gir '+target+'.',selected,pairs,
          'A kan vere frå 1 til '+(target-1)+'. B må ha minst eitt auge.','Sjå etter null eller negative tal.','Ta berre med par der begge tala er frå 1 til 6.'),
        ()=>q('Tel i tabellen',diagram,'A har seks sider og B har '+m+'. Kor mange par gir sum '+total+'?',hits,
          'Tel ei rute per rad der summen passar. Det er '+hits+' av '+(6*m)+' par.','Start i rada for A = 1.','Følg dei merkte rutene på skrå nedover.'),
        ()=>q('To like',matrix(6,6,(i,j)=>chip(i+'·'+j,s.help>=2&&i===j)),
          'Du kastar to vanlege terningar. Kva er sjansen for to like?',[6,36],
          'Kvar rad har éi rute der tala er like. 6/36 = 1/6.','Finn (1, 1) og (2, 2).','Tel diagonalen og del på 6 × 6.')
      ];
    };
    const spinner=()=>{
      const red=s.red??(num===7?4:1),other=2+k,den=other+a;
      const times=3+r%6,delta=Math.floor(r/3)%3-1;
      const bins=[times,9-times,1];
      const sectors=wheel([a,other-1,1]);
      const make=()=>box('path-picture',wheel([red,other-1,1]),counter('raud','red',red,1,12));
      return [
        ()=>q('Les sektorane',sectors,'Kor mange like store delar er det i alt?',den,
          'Raud, blå og gul fyller heile hjulet.','Les kor mange delar kvar farge har.',a+' + '+(other-1)+' + 1 gir heile hjulet.'),
        ()=>q('Skriv sjansen',sectors,'Kor stor brøk av hjulet er raud?',[a,den],describe(a,den),
          'Tel raude delar først.','Skriv '+a+' over talet på alle dei '+den+' delane.'),
        ()=>build('Bygg ein halv',make(),'Gjer halve hjulet raudt.',other,red,'Raud må dekkje like mykje som resten til saman.',
          'Samanlikn raud med blå og gul.','Blå og gul har '+other+' delar til saman.'),
        ()=>q('Finn vinkelen',wheel([k,5-k,1]),'Kor mange gradar er den raude sektoren?',k*60,
          'Ein heil sirkel har 360°. Vi deler på seks og gongar med '+k+'.','Det er seks like store delar.','Kvar del har 60°.',{unit:'°'}),
        ()=>q('Frå hjul til prosent',wheel([a,9-a,1]),'Kor mange prosent er blått?',(9-a)*10,
          'Ti like delar gir 10 % per del.','Finn B.','Gong '+(9-a)+' med 10.',rate),
        ()=>q('Samanlikn to hjul',box('path-pair',wheel([k,4-k]),wheel([2*k+delta,8-2*k-delta])),
          'Kvar er sjansen for raud størst?',['Første hjul','Like stor','Andre hjul'][delta+1],'Skriv begge som åttedelar og samanlikn teljarane.',
          'Samanlikn arealet, ikkje talet på delar.',k+'/4 = '+2*k+'/8. Det andre har '+(2*k+delta)+'/8.',choices('Første hjul','Like stor','Andre hjul')),
        ()=>build('To blå per raud',box('path-picture',wheel([red,2*k]),counter('raud','red',red,1,8)),
          'Gjer blå sektor dobbelt så stor som raud.',k,red,'Av tre like delar er to blå og éin raud.',
          'Blå har '+2*k+' delar.','Del talet på blå delar på to.'),
        ()=>q('Hjul og forsøk',box('path-picture',wheel([1,1,1]),bars('Ti registrerte snurr',bins,['Raud','Blå','Gul'])),
          'Kor mange prosent av snurra gav raudt?',times*10,'Serien viser '+times+' av 10. Hjulet gir framleis 1/3 på neste snurr.',
          'Bruk søylene for serien.','Del '+times+' på 10 og gong med 100.',rate)
      ];
    };
    const bridge=()=>{
      const deck=box('path-picture',...items(2,j=>tiles(items(n,i=>card((j-1)*13+i-1)),n)));
      const labels=['KK','KM','MK','MM'];
      const cond=r%2===0;
      const picks=items(6,i=>pick(''+i,i));
      const goal=items(6,i=>i).filter(i=>i%2===0||i>n);
      const left=s.left??1;
      return [
        ()=>q('Ein liten kortstokk',deck,'Kva er sjansen for hjarter i denne stokken?',[n,2*n],
          'Det er like mange hjarter og spar.','Tel hjarter på øvste rad.','Del '+n+' på '+2*n+'.'),
        ()=>q('Eitt kort på bordet',box('path-picture',bold('På bordet'),card(0),bold('Att i stokken'),
          tiles([...items(n-1,i=>card(i)),...items(n,i=>card(12+i))],n)),
          'Kva er sjansen for hjarter på neste trekk?',[n-1,2*n-1],
          'Eitt hjarter er ute av både hjartergruppa og stokken.','Sjå berre på korta som er att.',(n-1)+' hjarter er att av '+(2*n-1)+' kort.'),
        ()=>q('Tilbake i stokken',deck,'Du la hjarter ess tilbake og blanda. Kor mange kort kan du trekkje no?',2*n,
          'Stokken er heil igjen.','Tel begge radene.','Kvar rad har '+n+' kort.'),
        ()=>set('Minst eitt treff',tiles(labels.map(x=>pick(x,x)),2),'K er kron og M er mynt. Merk alle med minst éin '+(cond?'kron.':'mynt.'),
          selected,labels.filter(x=>x.includes(cond?'K':'M')),'Berre eitt av fire par manglar treff.','Begge plassane tel.','Ta også med to treff.'),
        ()=>set('Eller',tiles(picks,3),'Merk partal eller tal større enn '+n+'.',selected,goal,'Ta med begge gruppene og tel kvart tal éin gong.',
          'Byrj med 2, 4 og 6.','Legg til oddetal over '+n+'.'),
        ()=>q('Begge krava',tiles(items(6,i=>chip(i,s.help>=2&&i>n&&i%2===0)),3),
          'Kor mange partal er større enn '+n+'?',[2,4,6].filter(x=>x>n).length,'Begge krava må gjelde samtidig.',
          'Sjå på 2, 4 og 6.','Hald berre på dei over '+n+'.'),
        ()=>build('Fyll skåla',box('path-picture',L.forestView.contents('Skåla',L.forestView.total(left,10)),counter('raud','left',left,0,10)),
          'Etter eitt raudt trekk utan tilbakelegging skal det vere '+n+' raude att. Bygg startskåla.',n+1,left,
          'Før trekket hadde du éi raud til.','Tenk baklengs.','Legg éi til '+n+'.'),
        ()=>q('To på rad',box('path-picture',L.forestView.contents('Før',L.forestView.total(n,6)),L.forestView.contents('Etter raud',L.forestView.total(n-1,5))),
          'Kva er sjansen frå start for to raude utan tilbakelegging?',[n*(n-1),30],
          'Gong sjansane langs vegen. '+n+'/6 × '+(n-1)+'/5.','Bruk skåla før kvart trekk.','Gong teljarane og deretter nemnarane.')
      ];
    };
    const doors=()=>{
      const total=[3,5,10][r%3],first=r%total+1,prize=(first%total)+1;
      const order=items(total,i=>i);
      const show=tiles(order.map(i=>chip('Dør '+i,i===first)),Math.min(3,total));
      const wins=51+r%31;
      const marked=s.marked??0;
      const cases=tiles(order.map(i=>pick((num===2?'Dør ':'Premie ')+i,i)),3);
      return [
        ()=>q('Førsteval',show,'Du valde dør '+first+'. Kva er sjansen for treff før verten opnar noko?',[1,total],
          'Premien er like sannsynleg bak kvar dør.','Tel alle dørene.','Du har valt éi av '+total+'.'),
        ()=>set('Kva kan verten opne?',cases,'Verten må opne ei anna, tom dør. Du valde dør '+first+'. Premien er bak dør '+prize+'. Merk alle dørene verten har lov til å opne.',
          selected,order.filter(i=>i!==first&&i!==prize),'Verten vernar førstevalet og premiedøra.',
          'Hald av førstevalet.','Ta også bort døra med premien.'),
        ()=>q('Att etter opning',show,'Verten lèt to dører stå stengde. Kor mange opnar han?',total-2,
          'Førstevalet og bytevalet står att.','Legg til side to av dørene.',total+' − 2 er talet på opne dører.'),
        ()=>set('Finn rundane der byte vinn',cases,'Førstevalet er dør '+first+'. Verten opnar berre tomme dører til eitt byteval står att. Merk premieplasseringane der byte vinn.',
          selected,order.filter(i=>i!==first),'Ein bom på førstevalet blir eit treff ved byte.','Kva skjer når du valde rett først?','Vel alle plasseringar utanom '+first+'.'),
        ()=>q('Sjanse ved byte',show,'Verten opnar berre tomme dører og lèt eitt byteval stå att. Kva er sjansen for gevinst ved byte?',[total-1,total],
          'Byte vinn i alle tilfelle der førstevalet var feil.','Tel dei andre dørene.','Del '+(total-1)+' på '+total+'.'),
        ()=>build('Bygg ein serie',box('path-picture',bars('Ti rundar',[marked,10-marked],['Bli','Byte'],10),counter('bli','marked',marked,0,10)),
          'Still inn talet på sigrar med bli slik at byte vinn '+n+' av ti rundar.',10-n,marked,
          'Berre éin strategi vinn kvar runde.','Søylene skal til saman gi ti.','Trekk '+n+' frå 10.'),
        ()=>q('Les av forsøket',bars('Same 100 rundar med tre dører',[wins,100-wins],['Byte','Bli'],100),
          'Kor mange fleire rundar vann byte enn bli?',2*wins-100,'Dette er skilnaden i serien. I modellen vinn byte to av tre i lengda.',
          'Samanlikn lengdene.','Rekn ut '+wins+' − '+(100-wins)+'.'),
        ()=>q('Neste runde',bars('100 rundar med tre dører',[wins,100-wins],['Byte','Bli'],100),
          'Ny premieplassering. Verten opnar ei anna tom dør. Kva er sjansen for å vinne ved å bli?',[1,3],
          'Førstevalet har éin av tre sjansar uansett kva som hende sist.','Skil ny runde frå søylene.','Du valde éi av tre like sannsynlege dører.')
      ];
    };
    const stars=()=>{
      const total=n+1,pairCount=total*(total-1)/2;
      const cards=tiles(items(n,i=>card(i-1)),n);
      const ids=range(n).map(i=>(i+r%n)%n);
      const old=range(n);[old[0],old[n-1]]=[old[n-1],old[0]];
      const pairList=items(total,i=>items(total,j=>i<j?i+'·'+j:null).filter(Boolean)).flat();
      const runs=2+r%5;
      return [
        ()=>q('Plass til eit kort',cards,'Kor mange stader kan du setje inn eit nytt kort utan å flytte om på dei andre?',n+1,
          'Du får eitt mellomrom meir enn talet på kort.','Ta også med begge endane.','Tel '+(n-1)+' mellomrom og legg til to.'),
        ()=>q('Kven står først?',tiles(ids.map(i=>card(i)),n),'Kva er sjansen for at esset kjem først etter ei ny tilfeldig stokking?',[1,n],
          'Kvart kort har like stor sjanse til å stå først.','Tel korta.','Berre eitt av dei '+n+' korta er ess.'),
        ()=>set('Finn dei som står fast',box('path-picture',cards,tiles(old.map(i=>card(i)),n),tiles(items(n,i=>pick(''+i,i)),n)),
          'Merk plassane som har same kort i begge radene.',selected,items(n,i=>i).slice(1,-1),
          'Berre første og siste kort har bytt plass.','Les radene ovanfrå og ned.','Når to kort skiftar plass, står '+(n-2)+' kort fast.'),
        ()=>q('Ordna val',group(total,0),'Kor mange ordna par av ulike tal kan du lage?',total*(total-1),
          'For kvart førsteval mistar du eitt val til andreplassen.','Tel førstevala.','Gong '+total+' med '+(total-1)+'.'),
        ()=>q('Eitt par kvar gong',tiles(pairList,Math.min(4,total)),'Kor mange par er det når rekkjefølgja ikkje tel?',pairCount,
          'Kvart par kan lesast begge vegar. Del talet på ordna par på to.','Les kvar rute éin gong.',total+' × '+(total-1)+' delt på 2.'),
        ()=>q('Eitt bestemt par',tiles(pairList.map(v=>chip(v,v==='1·2')),Math.min(4,total)),
          'Kva er sjansen for 1 og 2 når du trekkjer to ulike tal tilfeldig?',[1,pairCount],
          'Alle para er like sannsynlege. Berre eitt er markert.','Tel alle rutene.','Skriv 1 over '+pairCount+'.'),
        ()=>q('Heile rekkja',cards,'Kor mange rekkjefølgjer kan desse korta ha?',Number(L.factorial(n)),
          'For kvar plass minkar talet på ledige kort med eitt.','Start med '+n+' val.','Gong '+items(n,i=>i).reverse().join(' × ')+'.'),
        ()=>q('Ingen treff enno',tiles(range(runs).map(i=>chip('Bom '+(i+1),false)),3),
          'Vi trekkjer to av tala 1 til '+total+' på nytt kvar gong. Kan neste forsøk gi paret 1 og '+(r%2?2:total+1)+'?',r%2?'Ja':'Nei',
          r%2?'Kvart nytt forsøk byrjar med alle tala. Eitt av '+pairCount+' par gir treff.':'Talet '+(total+1)+' er utanfor utvalet. Tidlegare bom endrar ingenting.',
          'Sjå på tala du startar med.','Er begge tala med blant dei '+total+' tala?',choices('Nei','Ja'))
      ];
    };
    return [dice,spinner,bridge,doors,stars][w-1]()[num-1]();
  }
  P.practice=practice;
})(Lab);
