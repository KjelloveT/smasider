/* Eitt spørsmål eller éi handling per steg. Berre eksplisitte handlingar
   trekkjer kuler. Ei ny teikning av same steg endrar aldri forsøket. */
(function(L){
  'use strict';
  const {box,bold,button,forestView:V}=L;
  const {bowl,count,contents,strip,line,history,total,fraction,redCount}=V;
  const inside=s=>s.balls.filter((_,i)=>i!==s.out);
  const steps=[
    ['Tel','Gjett','Trekk','Legg tilbake','Prøv fleire','Samanlikn','Forklaring'],
    ['Gjett','Bygg','Del likt','Prøv sjølv','Forklaring'],
    ['Før trekket','Ta ut','Legg tilbake','Samanlikn','Forklaring'],
    ['Ta ut','Tel alle','Tel raude','Bygg brøken','Forklaring'],
    ['Gjett','Undersøk','Prøv fleire','Sorter','Tolk','Opne','Forklaring']
  ];

  function forestLessons(index,api){
    const {step,advance,update,tip,choices,next,action}=api;
    const lesson=[counting,half,replace,keep,bag][index]();
    const tags=steps[index];
    return lesson.map((build,i)=>s=>build(s,(...args)=>step(tags[i],...args)));

    function counting(){
      const label=s=>s.draws[0]?'raud':'blå';
      function pick(s,i){
        if(s.counted.length===count(s.balls))return tip('Du fann alle tre. No kan du samanlikne fargane.');
        if(!s.balls[i])return tip('Denne er blå med prikkar. Sjå etter dei raude med lyse striper.');
        if(s.counted.includes(i))return;
        update({counted:[...s.counted,i]});
      }
      function first(s){
        const draw=L.trial('bowl',L.missions[0].v);
        const ordered=[true,false].flatMap(hit=>L.range(s.balls.length).filter(i=>s.balls[i]===hit));
        const out=ordered[draw.cards[0]];
        advance({out,draws:[draw.hit]},out);
      }
      function more(s){
        const v=L.missions[0].v;
        advance({draws:s.draws.concat(L.range(9).map(()=>L.trial('bowl',v).hit))});
      }
      const evidence=s=>[bowl(s),contents('I skåla',s.balls),
        s.previous?line('Førre ti trekk',s.previous,redCount(count(s.previous))+' av 10'):null,
        history(s.draws)];
      return [
        (s,show)=>{
          const n=s.counted.length,all=n===count(s.balls);
          const tally=all?contents('I skåla',s.balls):line('Du har funne',
            s.balls.map((_,i)=>i<n?true:null),redCount(n));
          return show(all?'Du fann alle tre!':'Finn dei raude kulene',
            all?'Under skåla ser du dei same ti kulene, sorterte etter farge.':
              'Trykk på dei raude kulene, éi om gongen. Kvar kule du tel, får eit nummer.',
            [bowl(s,{pick:i=>pick(s,i),mark:true}),tally],
            all?next('Samanlikn fargane'):button('Vis meg ei raud kule',()=>pick(s,s.balls.findIndex((hit,i)=>hit&&!s.counted.includes(i))),'quiet'));
        },
        (s,show)=>show('Kva farge er det størst sjanse for å få?',
          'Du skal trekkje éi kule utan å sjå. Kvar av dei ti kulene har like stor sjanse til å bli trekt.',
          [bowl(s),contents('I skåla',s.balls)],
          choices([['Raud',()=>advance({guess:true})],['Blå',()=>advance({guess:false})]])),
        (s,show)=>show('Trekk éi kule',
          (s.guess?'Du gjetta raud. Berre 3 av 10 er raude.':'Du gjetta blå. 7 av 10 er blå.')+
          ' Det er størst sjanse for blå, men du kan òg få raud.',
          [bowl(s,{table:true}),contents('I skåla',s.balls)],
          action('Trekk éi kule',()=>first(s))),
        (s,show)=>show('Du fekk ei '+label(s)+' kule',
          'No ligg kula på bordet. Legg henne tilbake slik at alle ti kan bli trekte neste gong.',
          [bowl(s,{returnBall:()=>advance({out:null},s.out)}),contents('Att i skåla',inside(s))],
          next('Legg kula tilbake',{out:null},s.out)),
        (s,show)=>show('Prøv ni gonger til',
          'Alle ti kulene er i skåla igjen. Vi legg kula tilbake etter kvart trekk. Under skåla ser du kva du har trekt så langt.',
          [bowl(s),line('Trekka dine',s.draws.concat(Array(9).fill(null)),'1 av 10 trekk')],
          action('Trekk ni til',()=>more(s))),
        (s,show)=>show('Må du få raudt akkurat tre gonger?',
          'Det er 3 raude i skåla. Du fekk raudt '+count(s.draws)+' av 10 gonger. Tenk på kva som kan skje om du prøver på nytt.',
          evidence(s),choices([['Ja, alltid tre',count(s.draws)===3?'Du fekk tre denne gongen. Kan den same raude kula bli trekt fleire gonger?':'Sjå på den nedste rekkja. Du fekk eit anna tal enn tre, sjølv om skåla var den same.'],
            ['Nei, det kan variere',()=>advance()]])),
        (s,show)=>show('Same sjanse, ulike resultat',
          'Sjansen for raud er 3 av 10 kvar gong. Den same kula kan bli trekt fleire gonger. Difor kan du få både færre og fleire enn tre raude.',
          evidence(s),button('Prøv ti nye trekk',()=>update({previous:s.draws,draws:L.range(10).map(()=>L.trial('bowl',L.missions[0].v).hit)}),'tool'))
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
        return show(balanced?'Like mange av kvar farge':n===4?'Lag to like store grupper':'Klarer du det med seks kuler?',
          balanced?'Sjå på para. Kvart par har éi raud og éi blå kule.':
          (n===4?'Du gjetta på '+s.guess+' av 4. ':'')+'Trykk på ei kule i skåla for å byte farge. Få éi raud og éi blå i kvart par.',
          [bowl(s,{pick:swap}),V.pairs(s.balls)],
          balanced?next(n===4?'Sjå kva ein halv tyder':'Sjekk dei seks kulene'):null);
      }
      return [
        (s,show)=>show('Kor mange må vere raude?',
          'Det er fire kuler. Vi vil at raud og blå skal ha like stor sjanse. Gjett kor mange av dei fire som må vere raude.',
          [bowl(s),contents('No',s.balls)],
          choices([1,2,3].map(n=>[String(n),()=>advance({guess:n})]))),
        (s,show)=>build(s,show,4),
        (s,show)=>show('To av fire er ein halv',
          'I kvart par er éi av to kuler raud. Då er halvparten av alle kulene raude. Ein halv kan vi òg skrive som 50 %.',
          [bowl(s),V.halves(s.balls)],next('Prøv med seks kuler',{balls:total(1,6)})),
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
          choices([['3 av 7','Sju er berre dei blå. Du kan trekkje både raude og blå.'],['3 av 10',()=>advance()],['7 av 10','Sju av ti er blå. Kor mange er raude?']])),
        remove,
        (s,show)=>show('Kva skjer med tala?',
          'Ei raud kule ligg på bordet. Trykk på henne og sjå kva som skjer med tala. Dette kallar vi tilbakelegging.',
          [bowl(s,{returnBall:()=>advance({out:null},s.out)}),contents('Før',s.balls,true),contents('No',inside(s),true)],
          next('Legg kula tilbake',{out:null},s.out)),
        (s,show)=>show('Kva er sjansen for raud no?',
          'Kula er med igjen. Tel både dei raude og alle kulene i skåla før du svarar.',
          [bowl(s,{table:true}),contents('Før første trekk',s.balls,true),line('No',total(count(inside(s)),inside(s).length),'Etter tilbakelegging')],
          choices([['2 av 9','Det stemde medan kula låg på bordet. No er ho tilbake i skåla.'],
            ['3 av 9','Du fann alle dei raude. Hugs å telje kula du la tilbake, når du tel alle kulene òg.'],['3 av 10',()=>advance()]])),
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
          build(s,'?','?'),choices([['10','Du talde med kula på bordet. Ho er ute av skåla.'],['9',()=>advance({all:inside(s).length})],['7','Sju er talet på blå. Ta med dei raude òg.']])),
        (s,show)=>show('Kor mange av dei ni er raude?',
          'Under streken står talet på alle kulene i skåla. Over streken skal du setje talet på raude kuler.',
          build(s,'?',s.all),choices([['2',()=>advance({red:count(inside(s))})],['3','Tre var raude før vi tok ut éi. Tel berre dei raude som er att.'],['7','Dei sju prikkete kulene er blå. Sjå etter raude med striper.']])),
        (s,show)=>show('Kva fortel brøken din?',
          'Les brøken frå toppen og ned. Kva er sjansen for raud ved neste trekk?',
          build(s,s.red,s.all),choices([['2 av 10','Det er ni att i skåla. Sjå på talet under streken.'],['2 av 9',()=>advance()],['3 av 10','Det var sjansen før vi tok ut den raude kula.']])),
        (s,show)=>show('Mindre sjanse for raud',
          'På bordet ligg ei raud kule som du ikkje kan trekkje. Det er like mange blå som før, men færre raude. Difor minkar sjansen for raud.',
          [bowl(s),contents('Med tilbakelegging',s.balls,true),contents('Utan tilbakelegging',inside(s),true)])
      ];
    }

    function bag(){
      function draw(s,n){
        const extra=L.range(n).map(()=>L.trial('bag',[s.secret]).hit);
        advance({draws:s.draws.concat(extra)});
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
        (s,show)=>show('Kor mange raude er gøymde?',
          'Posen har ti kuler. Nokre er raude og resten blå. Bruk − og + for å gjette. Du treng ikkje treffe.',
          [V.bag(false)],estimate(s,'Gå til første trekk',()=>advance({guess:s.estimate}))),
        (s,show)=>show('Leit etter spor',
          'Du gjetta på '+redCount(s.guess)+'. Trekk ti gonger utan å sjå i posen. Vi legg kula tilbake kvar gong.',
          [V.bag(false),contents('Ditt forslag',total(s.guess,10))],action('Trekk ti gonger',()=>draw(s,10))),
        (s,show)=>show('Du fekk raudt '+count(s.draws)+' av 10 gonger',
          'Vi kan ha trekt den same kula fleire gonger. Vi prøver 90 gonger til for å få eit betre grunnlag.',
          [V.bag(false),history(s.draws)],action('Trekk 90 til',()=>draw(s,90))),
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
        (s,show)=>show('Posen hadde '+redCount(s.secret)+' '+(s.secret===1?'kule':'kuler'),
          'Du fekk raudt '+count(s.draws)+' av 100 gonger. Må du få like mange raude om du trekkjer 100 gonger til?',
          reveal(s),choices([['Ja, alltid','Vi legg kula tilbake. Då kan vi trekkje den same kula fleire gonger, og rekkja kan bli annleis.'],['Nei, det kan variere',()=>advance()]])),
        (s,show)=>show('Trekka gir oss eit overslag',
          'Du gjetta først på '+redCount(s.guess)+' og til slutt på '+redCount(s.estimate)+'. Mange trekk gir oss ofte eit betre overslag. For å vite talet sikkert måtte vi opne posen og telje.',
          [V.hundred(s.draws),contents('I posen',total(s.secret,10))],
          button('Trekk 100 frå same pose',()=>update({draws:L.range(100).map(()=>L.trial('bag',[s.secret]).hit)}),'tool'))
      ];
    }
  }
  L.forestLessons=forestLessons;
})(Lab);
