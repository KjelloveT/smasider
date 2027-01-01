(function(L,D){
  'use strict';
  const {el,box,p,bold,range}=L;
  const {stack,spread,panel,pair,line,area,title,subtitle,action,choice,primary,prompt}=D;
  const {dish,model,tracks}=D.bowl;
  const {toss,distribution,grid,face}=D.dice;
  function stepBar(i,total,step,topic){
    const steps=box('desk-progress',...range(total).map(j=>el('i',i===j?'current':i>j?'done':'')));
    steps.setAttribute('aria-hidden','true');
    return stack(spread(D.label('Steg '+(i+1)+' av '+total+' · '+step,'footprints'),bold(topic)),steps);
  }
  function at(m,step){
    m.step=step;m.refresh();
  }
  function guess(m,s,question){
    const opts={bowl:range(11),die:['Ja','Nei'],dice:['2','7','Like ofte']}[s.id];
    const choices=line(...opts.map(v=>choice(v,()=>{m.guess=v;m.refresh();},m.guess===v)));
    return pair(s.id==='bowl'?dish(m,s,false):toss(m,{...s,data:{}},false),
      area('sky',subtitle(s.id==='bowl'?'Kor mange raude trur de vi får på ti trekk?':question),
        choices,p('Bli samde om eit giss, eller snakk saman og gå vidare.')));
  }
  function comparison(m){
    return stack(...m.rounds.map((s,i)=>area(i?'purple':'sky',spread(subtitle('Runde '+(i+1)),bold('Raudt i '+s.data.hits+' av '+s.data.n+' trekk')),tracks(s))));
  }
  function theory(m,s){
    if(s.id==='bowl')return pair(comparison(m),model(s));
    if(s.id==='die'){
      const group=(a,t)=>area('mint',subtitle(t),box('desk-face-line',...range(6).map(i=>{
        const f=face(i+1);if(a.includes(i+1))f.classList.add('is-hit');return f;
      })),D.equivalent(L.ratio(a.length,6)));
      return pair(group([2,4,6],'Partal'),group([6],'Seksar'));
    }
    return pair(...[2,7].map(goal=>{
      const view=D.dice.model({v:[6,goal],id:'dice',model:L.theory('dice',[6,goal])});
      view.append(bold('I våre kast · '+(s.data.bins[goal]||0)+' av '+s.data.n));
      return view;
    }));
  }
  function exit(m,s,question){
    const [options,correct,reply]={
      bowl:[['Ja','Nei'],1,'Alle åtte kulene er tilbake. Vi kan framleis få blått. To av åtte er raude.'],
      die:[['Ja','Nei'],1,'Det neste kastet er uavhengig av dei fem førre. Framleis gir berre éi av seks sider ein seksar.'],
      dice:[['Ja','Nei'],0,'Fem par gir 6. Seks par gir 7. Alle dei 36 para er like sannsynlege.']
    }[s.id];
    const optionsRow=line(...options.map((v,i)=>choice(v,()=>{m.exit=i;m.answer=false;m.refresh();},m.exit===i)));
    const answer=m.exit===null?'Slik kan de tenkje':m.exit===correct?'Rett!':'Sjå ein gong til.';
    return pair(s.id==='bowl'?dish(m,s,false):s.id==='dice'?area('wood',D.dice.matrix(m,{v:[6],goal:6},true),bold('Para som gir 6')):
      toss(m,{...s,data:{}},false),
      area(m.answer?'mint':'sky',subtitle(question),optionsRow,
        m.answer?stack(subtitle(answer),p(reply)):action('Vis forklaringa',()=>{m.answer=true;m.refresh();},'positive','eye')));
  }
  function lesson(m){
    if(m.lesson==='guide')return guide(m);
    if(D.stations[m.lesson])return D.seminar(m);
    const id=m.lesson,t=D.lessons[id],i=m.step;
    const [name,,q,desc]=t.steps[i];
    const [s,second]=m.rounds,bowl=id==='bowl';
    const trial=i===1||i===2&&bowl;
    const current=i===2&&bowl?second:s;
    const count={bowl:10,die:6,dice:20}[id];
    const ready=current.data.n===count;
    const next=D.next(m,()=>at(m,i+1));
    const back=i?action('Førre steg',()=>at(m,i-1),'quiet','arrowLeft','prev'):null;
    let content,go=next;
    if(i===0)content=guess(m,s,q);
    else if(trial){
      const message=m.guess===null?'':bowl?'De gissa '+L.forestView.redCount(m.guess)+'.':'De svarte «'+m.guess+'».';
      const report=ready&&!m.job&&i===2?pair(comparison(m),prompt('Har sjansen for raudt endra seg?','Bruk det de veit om skåla til å forklare svaret.')):null;
      const observations=current.data.n?bowl?D.bowl.results(m,current):distribution(m,current,false):
        i===2?area('sky',L.forestView.history(s.data.recent,'Runde 1'),p('Kva ventar de i runde 2?')):
        prompt('Kva skal vi sjå etter?',bowl?'Tel kor mange gonger vi får raudt.':id==='die'?'Sjå etter seksarar.':'Samanlikn stolpane for 2 og 7.');
      content=report||pair(bowl?dish(m,current,false):toss(m,current,false),stack(message?bold(message):null,observations));
      if(!ready){
        const left=count-current.data.n;
        const all=(bowl?'Trekk ':'Kast ')+left+(left<count?' til':' gonger');
        go=line(primary((bowl?'Trekk':'Kast')+' éin gong',()=>m.run([current],1),'once'),
          left>1?action(all,()=>m.run([current],left),'tool',null,'perform'):null);
      }
    }else if(i===2){
      content=grid(m,s);
      if(!s.peek)go=null;
      else if(id==='die')content=stack(content,area(s.marks.length===3?'mint':'warm',
        bold(s.marks.length===3?'Tre av seks er halvparten. Finn de eit anna val?':'Prøv igjen. Kor mange sider er halvparten av seks?')));
    }else if(i===3)content=theory(m,s);
    else{
      content=exit(m,s,q);
      go=action('Avslutt økta',()=>m.go('home'),'positive','check');
    }
    let heading=q;
    if(i===0&&!bowl)heading='Før det første kastet';
    if(i===4)heading='Eitt siste spørsmål';
    if(trial&&ready&&!m.job)heading=bowl?(i===2?'Samanlikn dei to rundane':'Dette fekk vi på ti trekk'):
      id==='die'?'Kva viser dei seks kasta?':'Kva viser dei 20 kasta?';
    return panel(stepBar(i,t.steps.length,name,t.topic),title(heading),p(i===0&&bowl?t.desc:desc),
      content,m.job?D.progress(m,false):spread(line(back),go));
  }
  function guide(m){
    const s=m.rounds[0],n=s.data.n;
    const i=n===0?0:n<11?1:s.show?3:2;
    const views=[
      ['Prøv eitt trekk','Trekk ei kule. Ho kjem tilbake i skåla.',primary('Trekk éi kule',()=>m.run([s],1))],
      ['Prøv ein serie','Legg til ti trekk. Det første trekket er framleis med.',primary('Trekk 10 til',()=>m.run([s],10))],
      ['Samanlikn','De har trekt 11 gonger. Stemmer delen raude med sjansen i skåla?',primary('Vis sjansen',()=>{s.show=true;m.refresh();})],
      ['No kan de prøve sjølve','Med «Endre skåla» vel de fargane. «Samanlikn» gir dykk ei skål til.',primary('Utforsk sjølv',()=>m.go('free'))]
    ];
    const [step,description,go]=views[i];
    return panel(stepBar(i,4,step,'Ny på tavla?'),title(step),p(description),
      pair(dish(m,s,false),stack(D.bowl.results(m,s),s.show?model(s):null)),
      m.job?D.progress(m,false):spread(action('Til framsida',()=>m.go('home'),'quiet','arrowLeft'),go));
  }
  Object.assign(D,{lesson,stepBar});
})(Lab,Lab.desk);
