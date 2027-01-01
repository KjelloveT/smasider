/* Lærarsidene og den opne elevvisinga deler faginnhald og rekkjefølgje. */
(function(L,D){
  'use strict';
  const {el,box,p,bold,fold,art,navButton}=L;
  const {stack,line,pair,area,panel,spread,title,subtitle,action,primary,label,choice}=D;
  const lessons={
   bowl:{title:'Må vi få like mange raude?',short:'Skil sjansen i skåla frå det vi får i ein serie.',time:15,topic:'Skål og variasjon',art:'bowl',desc:'Vi legg kvar kule tilbake i skåla. Alle kulene har like stor sjanse til å bli trekte.',
   facts:'Vi blandar før kvart trekk. Kvar av dei åtte kulene har like stor sjanse. To er raude. Å leggje kula tilbake held sjansen fast.',deep:'Talet på raude i ti uavhengige trekk er i snitt 10 × 0,25 = 2,5 over mange seriar. Ein enkelt serie gir alltid eit heilt tal.',
   pit:'«No må det bli raudt.»',reply:'Peik på skåla og spør kva som har endra seg sidan førre trekk.',adapt:'Samle dei åtte kulene i fire par. La dei to raude vere saman. Kor mange av para er raude?',
   steps:[['Giss',2,'Før det første trekket','Kor mange raude trur de vi får på ti trekk?','La to og to grunngi eit giss før de ser resultata. Be dei skilje talet på kuler frå talet på trekk.'],
   ['Prøv',3,'Kor mange raude får vi?','Vi trekkjer ti gonger og legg kula tilbake kvar gong.','Peik på skåla og på rekkja. Skåla viser kva vi kan få. Rekkja viser kva vi fekk.'],
   ['Samanlikn',4,'Kva skjer om vi prøver på nytt?','Vi brukar den same skåla og legg tilbake kvar gong.','Får de like mange raude, samanlikn plassane. Får de identiske rekkjer, spør om dei må bli like neste gong.'],
   ['Forklar',4,'Kva er likt i begge rundane?','Vi legg kula tilbake. Då er to av åtte raude før kvart trekk, sjølv om vi kan få ulikt tal på raude i rundane.','Be ein elev vise éin firedel i skåla. Be ein annan peike på treffdelen i første runde.'],
   ['Avslutt',2,'Må neste kule vere raud?','Tenk at dei fem siste kulene var blå. Vi la dei tilbake.','Lytt etter at kvar kule er like sannsynleg og alle åtte er tilbake i skåla.']]},
   dice:{title:'Er 2 og 7 like sannsynlege?',short:'Finn og tel dei ulike para som gir same sum.',time:20,topic:'To terningar',art:'dice',desc:'Éin raud og éin blå terning. Begge er rettferdige og har seks sider.',
   facts:'Kvart par har sjansen 1 av 36. Berre (1, 1) gir 2. Seks ulike par gir 7. Summane deler altså ikkje sjansen likt.',deep:'To uavhengige terningar med seks og åtte sider gir 48 like sannsynlege par. Summane 7, 8 og 9 har seks par kvar.',
   pit:'«Det er elleve summar, så kvar har sjansen 1 av 11.»',reply:'Finn to ulike kast som gir 7. Klarer de å finne to som gir 2?',adapt:'Bruk to terningar med ulik farge. Byt om tala 2 og 5. La elevane peike på dei to ulike rutene.',
   steps:[['Giss',3,'Kva sum trur de kjem oftast, 2 eller 7?','Vel mellom 2 og 7, eller sei at dei er like sannsynlege.','Be elevane vise eit par som gir kvar av dei to summane. Vent med å telje alle.'],
   ['Prøv',4,'Kva skjer når vi kastar 20 gonger?','Vi legg saman auga på dei to terningane i kvart kast.','Om to kjem oftare enn sju, spør om 20 kast har vist alle dei moglege para.'],
   ['Finn par',6,'Kor mange måtar kan vi få 7 på?','Raud terning står til venstre. Blå står øvst. Tala i rutene er summane.','Finn (2, 5) og (5, 2). Same sum, to ulike ruter. Vis òg sum 2.'],
   ['Forklar',4,'Kvifor er 7 meir sannsynleg enn 2?','Alle dei 36 para har like stor sjanse. Berre eitt par gir 2, men seks ulike par gir 7.','La elevane fullføre «Ruter er like sannsynlege fordi …». Peik på dei 36 rutene og dei seks gunstige para.'],
   ['Avslutt',3,'Er 7 meir sannsynleg enn 6?','Finn para for 6 før de svarar.','Lytt etter fem par for seks og seks par for sju. Utvid med åtte sider på den blå terningen.']]}};
  lessons.die={
    title:'Må vi få ein seksar på seks kast?',short:'Prøv seks kast. Finn fleire sider som kan gi treff.',
    time:12,topic:'Éin terning',art:'die',desc:'Alle seks sidene er like sannsynlege. Vi kastar på nytt kvar gong.',
    facts:'På kvart kast er éi av seks sider ein seksar. Ein seksar i snitt på seks kast er ingen lovnad om kva vi får i éin runde.',
    deep:'Sjansen for ingen seksarar i seks uavhengige kast er (5/6)⁶ ≈ 33,5 %. Minst éin seksar har dermed sjansen 1 − (5/6)⁶ ≈ 66,5 %.',
    pit:'«Vi har fått fem ulike tal. No må det siste kome.»',reply:'Peik på undersida av terningen. Har vi fjerna ei einaste side sidan førre kast?',
    adapt:'Legg ein terning på bordet. Be elevane finne alle partala og telje kor mange sider som gir treff.',
    steps:[
      ['Giss',2,'Må vi få ein seksar på seks kast?','Sjå for dykk seks kast med den same terningen.','Be om grunngivingar for både ja og nei. Kan to kast gi same tal?'],
      ['Prøv',3,'Kva tal fekk vi i dei seks kasta?','Éin stolpe for kvart tal. Sjå etter tal som går att.','Viss de får akkurat éin seksar, spør kva anna som kunne ha skjedd. Kan nokon vise ein mogleg serie utan seksarar?'],
      ['Vel sider',3,'Kan de lage ein sjanse på ein halv?','Merk dei sidene de vil telje som treff.','La ein elev velje tre sider, og ein annan vise eit anna val med same sjanse. Tel kor mange av kasta som gir treff.'],
      ['Forklar',2,'Er det like lett å få eit partal som ein seksar?','Tre sider gir eit partal. Berre éi side gir ein seksar. Sjansen for eit partal er tre gonger så stor.','Peik på tre sider mot éi side. Skil tre gonger så stor sjanse frå tre gonger så mange treff i ein kort serie.'],
      ['Avslutt',2,'Er det lettare å få ein seksar no?','Vi har kasta fem gonger utan å få ein seksar.','Lytt etter at alle seks sidene framleis er med, og at det nye kastet er uavhengig.']
    ]
  };
  const tasks={bowl:[3,4,31,32],die:[7],dice:[8,9,10]};
  function home(m){
    const picture=kind=>box('lab-scene '+kind);
    function path(kind,headline,desc,button){
      const node=box('vp-panel vp-panel--plain desk-path',picture(kind),stack(subtitle(headline),p(desc),button));
      node.onclick=e=>{
        if(!e.target.closest('a,button')&&!window.getSelection().toString())button.click();
      };
      button.setAttribute('aria-describedby','about-'+kind);
      node.querySelector('p').id='about-'+kind;
      return node;
    }
    function link(route,name,desc){
      const a=el('a','vp-panel vp-panel--plain lab-shortcut');
      a.href='#'+route;
      a.append(picture(route),box('lab-copy',bold(name),p(desc)));
      return a;
    }
    return box('desk-stack desk-home',m.invalid?area('warm',p('Vi kjenner ikkje att denne tavlelenkja. Vel ei ny oppgåve.')):null,
      box('vp-panel lab-greeting',el('h1','desk-question','Kva vil du gjere?')),
      box('lab-routes',
        path('atlas','Verdskart','For elevar. Følg stien gjennom seks verder og lær det grunnleggjande om sannsyn.',
          navButton('Gå til verdskartet','sti','map','positive')),
        path('board','Open tavle',m.started?'For heile klassen. Hald fram med forsøket eller vel eit nytt.':
          'For heile klassen. Trekk kuler, kast terningar og samanlikn to forsøk på tavla.',
          action('Utforsk sjølv',()=>m.go('free'),'primary','presentation')),
        path('lessons','Undervisning','For lærarar. Vel ei økt med fagstoff, spørsmål og forsøk klassen kan gjere saman.',
          action('Bruk ei ferdig økt',()=>m.go('library'),'tool','bookOpen'))),
      box('lab-more',
        link('utforsk','Utforsk','For elevar som vil prøve sjølve. Endre eit forsøk og sjå kva som skjer.'),
        link('laer','Lær','For deg som treng ei forklaring. Sjå døme på korleis vi reknar ut sannsyn.'),
        link('oppdrag','Utfordringar','For deg som vil teste det du kan. Klarer du å byggje ei skål med 50 % raude kuler?'),
        link('forskar','Forskarverkstad','For elevar som vil gå djupare. Lag ein hypotese, prøv han og tolk tala.')),
      L.progressControl());
  }
  function library(m){
    const groups={
      'Alle':D.lessonIds,'Sjansar og delar':['bowl','die','coin','wheel'],
      'Trekk og val':['bag','cards','monty'],'Tel utfall':['dice','walk','shuffle','numbers']
    };
    const selected=m.filter||'Alle';
    const filters=line(...Object.keys(groups).map(text=>choice(text,()=>{m.filter=text;m.refresh();},selected===text)));
    const cards=groups[selected].map(id=>{
      const t=lessons[id];
      return box('vp-panel vp-panel--plain desk-card',id==='walk'?L.walkIcon():art(id),bold(t.topic+' · '+t.time+' min'),subtitle(t.title),p(t.short),
        action('Førebu økta',()=>{m.lesson=id;m.go('prep');},'tool','bookOpen','prep-'+id),
        action('Start i klassen',()=>m.begin(id),'primary','play','start-'+id));
    });
    return stack(panel(title('Kva vil de finne ut?'),p('5.–10. trinn · Vel «Førebu økta» for fagstoff, spørsmål og svar. «Start i klassen» viser berre elevstega.')),
      area('wood',filters),box('desk-cards',...cards),fold('Fire lengre økter · 45 min',...L.sessions.map(([text,id],i)=>
        navButton(text,encodeURIComponent(JSON.stringify([1,id,L.defaults[id],null,i,null,false])),'graduationCap'))));
  }
  function levels(m){
    return line(...['5.–7. trinn','8.–10. trinn'].map((text,i)=>choice(text,()=>{m.level=i;m.refresh();},m.level===i)));
  }
  function solution(t,i){
    if(i===0&&t.conclusion)return p(t.conclusion);
    if(i!==4||!t.exit)return null;
    const [labels,index,why]=t.exit;
    return stack(bold('Svar · '+labels[index]),p(why));
  }
  function teacherNotes(m){
    const t=lessons[m.lesson];
    return area('warm',spread(label('Lærarnotat · eige vindauge','graduationCap'),levels(m)),
      bold(t.steps[m.step][4]),solution(t,m.step),p(m.level?t.deep:t.adapt),p('Ved spegling ser klassen òg denne skjermen.'));
  }
  function trySetup(id,t){
    const setup=(title,v)=>navButton(title,D.shareSetup([{id,v,show:false}],10),'presentation');
    const values=id==='bowl'?D.starter()[1]:t.values||L.defaults[id];
    const basic=setup('Prøv forsøket på fri tavle',values);
    if(id!=='numbers')return basic;
    return stack(line(basic),area('sky',subtitle('Når utvalet blir stort'),
      p('Bruk desse simuleringane utan pengar. Start med ti trekk, auk til 1 000 og vis sjansen. Kva tyder det om ingen får alle rette?'),
      ...L.lotteryPresets.map((o,i)=>stack(line(setup(o.name,o.values)),p([
        'Kvar kjem tilleggstalet frå? Legg merke til at vi trekkjer frå dei 27 tala som er att. Sju rette krev berre dei sju hovudtala.',
        'Samanlikn seks av 48 med seks av 48 og eitt av fem vikingtal. Kvifor blir sjansen for fullt treff ein femdel så stor?',
        'Finn talet på ulike par av stjernetal. Tolv val og elleve val gir 132, men kvart par er talt to gonger. Vi får 66 par.'
      ][i]),bold('Sjansen for fullt treff · '+L.fraction(L.theory(id,o.values)))))));
  }
  function prep(m){
    const id=m.lesson,t=lessons[id];
    const sample=D.stations[id]?D.prepFigure(m,t,id):id==='bowl'?D.bowl.model(m.make(D.starter())):D.dice.model(m.make([id,L.defaults[id],false]));
    const steps=t.steps.map(([name,time,q,sub,tip],i)=>fold((i+1)+'. '+name+' · '+time+' min',
      stack(bold(q),p(sub),area('sky',bold('Prøv dette i klassen'),p(tip),solution(t,i)))));
    const links=(tasks[id]||t.tasks).map(i=>{
      if(typeof i==='number')return navButton(L.missions[i-1].name,'steg-'+i,'footprints');
      return navButton(L.paths.routes.find(route=>route.key===i).name,'tur-'+i+'-1','footprints');
    });
    return panel(spread(action('Alle øktene',()=>m.go('library'),'quiet','arrowLeft'),bold('Lærarnotat · '+t.time+' min'),
      action('Start i klassen',()=>m.begin(id),'primary','play')),
      title(t.title),p(t.short),pair(sample,stack(subtitle('Dette ligg bak'),p(t.facts),levels(m),
        area('sky',bold(m.level?'Gå djupare':'Gjer det konkret'),p(m.level?t.deep:t.adapt)),
        area('warm',bold(t.pit),p(t.reply)))),
      subtitle('Slik kan du leie økta'),...steps,
      area('wood',subtitle('La elevane øve vidare'),line(...links),trySetup(id,t)),
      spread(action('Del elevvisinga',()=>L.copyRoute('tavle-okt-'+id),'tool','link'),
        primary('Start i klassen',()=>m.begin(id),'begin-'+id)));
  }
  Object.assign(D,{home,library,teacherNotes,prep,lessons});
})(Lab,Lab.desk);
