/* Eitt spørsmål eller éi handling per steg. Berre eksplisitte handlingar
   trekkjer kuler. Ei ny teikning av same steg endrar aldri forsøket. */
(function(L){
  'use strict';
  const {box,bold,button,forestView:V}=L;
  const {bowl,count,contents,strip,line,history,total,fraction,redCount}=V;
  const inside=s=>s.balls.filter((_,i)=>i!==s.out);
  const steps=[
    ['Tel','Gjett','Trekk','Samanlikn','Forklaring'],
    ['Gjett','Bygg','Del likt','Prøv sjølv','Forklaring'],
    ['Før trekket','Ta ut','Legg tilbake','Samanlikn','Forklaring'],
    ['Ta ut','Tel alle','Tel raude','Bygg brøken','Forklaring'],
    ['Gjett','Undersøk','Prøv fleire','Sorter','Tolk','Opne','Forklaring']
  ];

  function forestLessons(index,api){
    const {step,advance,update,tip,choices,next,action,play}=api;
    const lesson=[counting,half,replace,keep,bag][index]();
    const tags=steps[index];
    return lesson.map((build,i)=>s=>build(s,(...args)=>step(tags[i],...args)));

    function counting(){
      function pick(s,i){
        if(s.counted.length===count(s.balls))return tip('Du fann alle tre. No kan du samanlikne fargane.');
        if(!s.balls[i])return tip('Denne er blå med prikkar. Sjå etter dei raude med lyse striper.');
        if(s.counted.includes(i))return;
        update({counted:[...s.counted,i]});
      }
      function trialBall(s){
        const trial=L.trial('bowl',L.missions[0].v);
        const order=[true,false].flatMap(hit=>L.range(s.balls.length).filter(i=>s.balls[i]===hit));
        return {hit:trial.hit,slot:order[trial.cards[0]]};
      }
      function draw(s){
        const {hit,slot}=trialBall(s);
        update({draws:[...s.draws,hit]},'',slot);
      }
      function results(s){
        const series=[s.draws,...s.series];
        const rows=box('forest-series',...series.map((values,i)=>history(values,'Runde '+(i+1))).reverse());
        rows.setAttribute('role','region');
        rows.setAttribute('aria-label','Alle rundane dine, den nyaste først');
        return [bowl(s,{table:true}),contents('8 kuler i skåla',s.balls),rows];
      }
      return [
        (s,show)=>{
          const n=s.counted.length,all=n===count(s.balls);
          const tally=all?contents('I skåla',s.balls):line('Du har funne',
            s.balls.map((_,i)=>i<n?true:null),redCount(n));
          return show(all?'Du fann alle tre!':'Finn dei raude kulene',
            all?'Under skåla ser du dei same åtte kulene, sorterte etter farge.':
              'Trykk på dei raude kulene, éi om gongen. Kvar kule du tel, får eit nummer.',
            [bowl(s,{pick:i=>pick(s,i),mark:true}),tally],
            all?next('Neste steg'):button('Vis og tel éi raud kule',()=>pick(s,s.balls.findIndex((hit,i)=>hit&&!s.counted.includes(i))),'quiet'));
        },
        (s,show)=>show('Kva farge er det størst sjanse for å få?',
          'Du skal trekkje éi kule utan å sjå. Kvar av dei åtte kulene har like stor sjanse til å bli trekt.',
          [bowl(s),contents('I skåla',s.balls)],
          choices([['Raud',{}],['Blå',{}]],'Blå')),
        (s,show)=>{
          const n=s.draws.length;
          const label=n?'Trekk '+n+' · '+(s.draws[n-1]?'Raud':'Blå'):'Trekka dine';
          const record=line(label,s.draws.concat(Array(10-n).fill(null)),n+' av 10 trekk');
          const control=n===10?next('Neste steg'):action('Trekk kule '+(n+1)+' av 10',()=>draw(s));
          control.dataset.control='draw';
          return show('Trekk éi kule om gongen',
            'Vi har åtte kuler i skåla. Vi legg kula tilbake etter kvart trekk. Då kan du trekkje så mange gonger du vil. No prøver vi ti gonger.',
            [bowl(s,{table:true}),record],control);
        },
        (s,show)=>show('Må du få like mange raude i neste runde?',
          'Denne gongen fekk du raudt '+count(s.draws)+' av 10 gonger. I skåla er det framleis 3 raude av 8 kuler.',
          results(s),choices([['Ja, alltid like mange','Tenk på den første kula. Sidan vi legg henne tilbake, kan vi trekkje akkurat den same kula fleire gonger.'],
            ['Nei, det kan variere',{}]])),
        (s,show)=>show('Same sjanse, ulike resultat',
          'Vi legg kula tilbake etter kvart trekk. Sjansen for raud er difor 3 av 8 på kvart trekk. Den same kula kan bli trekt fleire gonger. Samanlikn radene. Den nyaste runden står øvst.',
          results(s),button('Trekk ti nye med tilbakelegging',()=>{
            const batch=L.range(10).map(()=>trialBall(s));
            play(batch,[],()=>update({series:[...s.series,batch.map(t=>t.hit)]}));
          },'tool'))
      ];
    }

    function half(){
      function build(s,show,n){
        const red=count(s.balls),balanced=L.matchesTarget('bowl',[red,n-red,1,1],[1,2]);
        function swap(i){
          const balls=s.balls.map((x,j)=>i===j?!x:x);
          const r=count(balls);
          update({balls},r===n/2?'':r>n/2?'No er det flest raude. Byt ei raud kule til blå.':'Det er framleis flest blå. Kva kule kan du byte?');
        }
        return show(balanced?'Like mange av kvar farge':n===4?'Lag to like store grupper':'Lag tre par med seks kuler',
          balanced?'Sjå på para. Kvart par har éi raud og éi blå kule.':
          'Trykk på ei kule i skåla for å byte farge. Få éi raud og éi blå i kvart par.',
          [bowl(s,{pick:swap}),V.pairs(s.balls)],
          balanced?next('Neste steg'):null);
      }
      return [
        (s,show)=>show('Kor mange må vere raude?',
          'I skåla er det fire kuler. Vi vil at raud og blå skal ha like stor sjanse.',
          [bowl(s),contents('No',s.balls)],
          choices([1,2,3].map(n=>[String(n),{}]),'2')),
        (s,show)=>build(s,show,4),
        (s,show)=>show('To av fire er ein halv',
          'I kvart par er éi av to kuler raud. Då er halvparten av alle kulene raude. Ein halv kan vi òg skrive som 50 %.',
          [bowl(s),V.halves(s.balls)],next('Neste steg',{balls:total(1,6)})),
        (s,show)=>build(s,show,6),
        (s,show)=>show('Tre av seks er òg ein halv',
          'Du laga tre par. Kvart par har éi raud kule. Sjansen for raud er framleis 50 %, sjølv om det er fleire kuler.',
          [bowl(s),V.halves(s.balls)])
      ];
    }

    function remove(s,show){
      return show('Ta ut ei raud kule',
        'Tenk deg at det første trekket gav raudt. Trykk på ei raud kule for å flytte henne til bordet.',
        [bowl(s,{table:true,pick:i=>s.balls[i]?advance({out:i},i):tip('Dette er ei blå kule. I dømet vårt trekte vi ei raud. Vel ei med lyse striper.')}),
          contents('Før første trekk',s.balls,true)]);
    }
    function replace(){
      return [
        (s,show)=>show('Kva er sjansen for raud?',
          'Tel dei raude kulene. Samanlikn med alle kulene du kan trekkje.',
          [bowl(s),contents('I skåla',s.balls)],
          choices([['3 av 7','Sju er berre dei blå. Du kan trekkje både raude og blå.'],['3 av 10',{}],['7 av 10','Sju av ti er blå. Kor mange er raude?']])),
        remove,
        (s,show)=>show('Kva skjer med tala?',
          'Ei raud kule ligg på bordet. Trykk på henne og sjå kva som skjer med tala. Dette kallar vi tilbakelegging.',
          [bowl(s,{returnBall:()=>advance({out:null},s.out)}),contents('Før',s.balls,true),contents('No',inside(s),true)],
          next('Legg kula tilbake',{out:null},s.out)),
        (s,show)=>show('Kva er sjansen for raud no?',
          'Kula er med igjen. Tel både dei raude og alle kulene i skåla før du svarar.',
          [bowl(s,{table:true}),contents('Før første trekk',s.balls,true),line('No',total(count(inside(s)),inside(s).length),'Etter tilbakelegging')],
          choices([['2 av 9','Det stemde medan kula låg på bordet. No er ho tilbake i skåla.'],
            ['3 av 9','Du fann alle dei raude. Hugs å telje kula du la tilbake, når du tel alle kulene òg.'],['3 av 10',{}]])),
        (s,show)=>show('Sjansen er den same',
          'Då du la tilbake den raude kula, gjekk talet på raude frå 2 til 3. Talet på alle kulene gjekk frå 9 til 10. Skåla er som før.',
          [bowl(s),contents('Før første trekk',s.balls,true),contents('Før neste trekk',inside(s),true)])
      ];
    }

    function keep(){
      function build(s,red,all){
        return [bowl(s),box('forest-builder',strip(inside(s)),box('forest-parts',
          fraction(red,all),box('forest-meaning',bold('Raude i skåla'),bold('Alle i skåla'))))];
      }
      return [
        remove,
        (s,show)=>show('Kor mange kuler ligg att i skåla?',
          'Denne gongen blir kula liggjande på bordet. Tel berre dei som er att i skåla.',
          build(s,'?','?'),choices([['10','Du talde med kula på bordet. Ho er ute av skåla.'],['9',{all:inside(s).length}],['7','Sju er talet på blå. Ta med dei raude òg.']])),
        (s,show)=>show('Kor mange av dei ni er raude?',
          'Under streken står talet på alle kulene i skåla. Over streken skal du setje talet på raude kuler.',
          build(s,'?',s.all),choices([['2',{red:count(inside(s))}],['3','Tre var raude før vi tok ut éi. Tel berre dei raude som er att.'],['7','Dei sju prikkete kulene er blå. Sjå etter raude med striper.']])),
        (s,show)=>show('Kva er sjansen for raud ved neste trekk?',
          'Kula på bordet er ute av spelet. Les brøken din frå toppen og ned.',
          build(s,s.red,s.all),choices([['2 av 10','Det er ni att i skåla. Sjå på talet under streken.'],['2 av 9',{}],['3 av 10','Det var sjansen før vi tok ut den raude kula.']])),
        (s,show)=>show('Mindre sjanse for raud',
          'På bordet ligg ei raud kule som du ikkje kan trekkje. Det er like mange blå som før, men færre raude. Difor minkar sjansen for raud.',
          [bowl(s),contents('Med tilbakelegging',s.balls,true),contents('Utan tilbakelegging',inside(s),true)])
      ];
    }

    function bag(){
      function draw(s,n){
        const batch=L.range(n).map(()=>L.trial('bag',[s.secret]));
        const before=n===90?s.draws:[];
        const draws=before.concat(batch.map(t=>t.hit));
        play(batch,before,()=>n===100?update({repeatDraws:draws}):advance({draws,afterTen:n===90?s.estimate:null}));
      }
      function estimate(s,label,fn){
        const control=delta=>{
          const b=button(delta>0?'+':'−',()=>update({estimate:s.estimate+delta}),'compact',delta>0?'Éi raud til':'Éi raud mindre');
          b.disabled=s.estimate+delta<1||s.estimate+delta>9;
          return b;
        };
        const counter=box('forest-counter',control(-1),bold('Eg trur det er '+redCount(s.estimate)),control(1));
        return box('forest-estimate',counter,strip(total(s.estimate,10)),action(label,fn));
      }
      const reveal=s=>[V.bag(true),contents('I posen',total(s.secret,10)),contents('Ditt siste forslag',total(s.estimate,10))];
      return [
        (s,show)=>show('Giss kor mange raude kuler det ligg i den lukka posen.',
          'Det er ti kuler i posen. Nokre er raude og resten blå. Bruk − og +.',
          [V.bag(false)],estimate(s,'Neste steg',()=>advance({guess:s.estimate}))),
        (s,show)=>show('Leit etter spor',
          'Du gjetta på '+redCount(s.guess)+'. Trekk ti gonger utan å sjå i posen. Vi legg kula tilbake kvar gong.',
          [V.bag(false),contents('Ditt forslag',total(s.guess,10))],action('Trekk ti gonger',()=>draw(s,10))),
        (s,show)=>show('Vil du endre det du gjetta?',
          'Du gjetta på '+redCount(s.guess)+'. Du fekk raudt '+count(s.draws)+' av 10 gonger. Vi legg kula tilbake kvar gong, så vi kan ha trekt den same fleire gonger. Bruk − og + eller hald på forslaget ditt.',
          [V.bag(false),history(s.draws)],estimate(s,'Trekk 90 til',()=>draw(s,90))),
        (s,show)=>show('Frå ti til hundre trekk',
          'Kvar rad viser ti trekk. Den øvste rada viser dei ti første. Sorter etter farge, så blir det lettare å sjå kor stor del som er raud.',
          [V.hundred(s.draws),line('Dei første ti',s.draws.slice(0,10),redCount(count(s.draws.slice(0,10)))+' av 10')],
          next('Sorter dei 100 trekka')),
        (s,show)=>{
          const red=count(s.draws),rows=Math.floor(red/10),rest=red%10;
          const groups=rows===1?'éi heil raud rad':rows+' heile raude rader';
          return show('Kor mange av dei ti kulene trur du er raude?',
            'Du har '+groups+(rest?' og '+rest+(rest===1?' raud til':' raude til'):'')+'. Kvar heil rad er ein tidel av trekka. Bruk det til å justere forslaget ditt.',
            [V.hundred(total(red,100),true)],estimate(s,'Opne posen',()=>advance()));
        },
        (s,show)=>show('Må du få like mange raude om du trekkjer 100 gonger til?',
          'I posen var det '+redCount(s.secret)+' '+(s.secret===1?'kule':'kuler')+'. Du fekk raudt '+count(s.draws)+' av 100 gonger.',
          reveal(s),choices([['Ja, alltid','Vi legg kula tilbake. Då kan vi trekkje den same kula fleire gonger, og rekkja kan bli annleis.'],['Nei, det kan variere',{}]])),
        (s,show)=>show('Trekka gir oss eit overslag',
          'I den første runden: Før du trekte, gjetta du på '+redCount(s.guess)+'. Etter 10 trekk gjetta du på '+redCount(s.afterTen)+', og etter 100 på '+redCount(s.estimate)+'. Mange trekk gir ofte eit betre overslag. Først då vi opna posen, visste vi svaret sikkert.',
          [box('forest-bag-round',bold('Første runde · 100 trekk'),V.hundred(s.draws)),
            s.repeatDraws?box('forest-bag-round',bold('Ny runde · 100 trekk'),V.hundred(s.repeatDraws)):null,
            contents('I posen',total(s.secret,10))],
          button('Trekk 100 frå same pose',()=>draw(s,100),'tool'))
      ];
    }
  }
  L.forestLessons=forestLessons;
})(Lab);
