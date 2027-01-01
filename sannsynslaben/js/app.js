(function(L){
  'use strict';
  const {range,box,row,panel,p,h,bold,el,art,button,fold,slider,names,defaults,valid,percent,metric}=L;
  const main=document.querySelector('.lab'),host=document.querySelector('#lab'),tabs=document.querySelector('#tabs');
  let s,board=false,page='Utforsk',timer;
  const note=t=>document.querySelector('#notice').textContent=t;
  function stop(){
    clearTimeout(timer);
    if(s)s.running=false;
  }
  function session(i){
    const [title,id,goal,...steps]=L.sessions[i];
    return fold(title+' · 45 min',bold(goal),p('Bruk tavle eller elevmaskiner i par. Ha papir og blyant klare.'),
      ...steps.map(t=>p(t.replace('|',' min · '))),row(button('Start økta',()=>open(id,defaults[id],null,i)),
      button('Del økta',()=>share(id,defaults[id],null,i))));
  }
  function nav(){
    tabs.replaceChildren();
    for(const title of ['Utforsk','Lær','Utfordringar','Undervisning']){
      const b=button(title,()=>{if(title==='Undervisning')location.hash='undervisning';else home(title);},'tool');
      b.setAttribute('aria-pressed',!s&&page===title);
      tabs.append(b);
    }
    const toggle=button(board?'Vanleg storleik':'Forstørr',()=>{
      board=!board;main.classList.toggle('board',board);nav();tabs.scrollIntoView();tabs.lastChild.focus({preventScroll:true});
    },'positive');
    tabs.prepend(L.homeLink(),L.navButton('Open tavle','tavle-fri','presentation'));tabs.append(toggle);VyrdepilDesign.initSelections(tabs);
  }
  function home(title){
    stop();s=null;page=title;nav();note('');
    history.replaceState(null,'','#'+['utforsk','laer','oppdrag','undervisning'][['Utforsk','Lær','Utfordringar','Undervisning'].indexOf(title)]);
    const list=box('lab-panel');
    if(title==='Utforsk'){
      list.className='catalog';
      list.append(L.navButton('Forskarverkstad · lag eit eige forsøk','forskar','compass'));
      for(const [id,[name,question]] of Object.entries(names)){
        const b=button('',()=>open(id,defaults[id]));
        b.className='vp-panel vp-panel--plain sample';
        b.append(id==='walk'?L.walkIcon():art(id),bold(name),el('span','',question));
        list.append(b);
      }
    }else if(title==='Undervisning')list.append(...L.sessions.map((_,i)=>session(i)));
    else L.lessons.forEach(([name,intro,...tasks],i)=>{
      const item=panel(h((i+1)+' · '+name));
      if(title==='Lær')item.append(p(intro));
      const grid=box('tasks');
      tasks.forEach(([id,v,q],j)=>{
        const btn=button(q,()=>open(id,v,[i,j]),'quiet');
        btn.prepend(art(id));grid.append(btn);
      });
      item.append(grid);list.append(item);
    });
    host.replaceChildren(list);
  }
  function open(id,values,task=null,lesson=null,seed=null){
    stop();
    s={id,v:values.slice(),task,lesson,seed,estimate:5,secret:1+L.randomInt(9),exponent:5,
      change,swap,pick,finish,render,newBag:()=>open('bag',[],s.task,s.lesson)};
    reset();nav();tabs.scrollIntoView({block:'start'});
    host.querySelector('h2')?.focus({preventScroll:true});
  }
  function reset(){
    stop();
    Object.assign(s,{data:L.series(),guess:null,estimateGuess:50,show:false,step:-1,
      pending:null,remaining:0,groups:null,feedback:'',rng:s.seed===null?L.randomInt:seeded(s.seed)});
    s.model=L.theory(s.id,values());
    if(s.id==='bowl')s.order=Vy.shuffle(range(s.v[0]+s.v[1]));
    note('');render();
  }
  function seeded(seed){
    const rng=Vy.rng(seed);
    return n=>{
      let x;
      do{x=Math.floor(rng()*4294967296);}while(x>=4294967296-4294967296%n);
      return x%n;
    };
  }
  function values(){return s.id==='bag'?[s.secret]:s.v;}
  function change(v){
    if(!valid(s.id,v)||v.join()===s.v.join())return;
    s.v=v;reset();note('Endra oppsett. Ny serie.');
  }
  function swap(x){
    const [a,b,c,d]=s.v,delta=x<a?-1:1;
    const order=s.order.slice(),boundary=delta>0?a:a-1;
    change([a+delta,b-delta,c,d]);
    const i=order.indexOf(x),j=order.indexOf(boundary);
    [order[i],order[j]]=[order[j],order[i]];
    s.order=order;render();
  }
  function pick(i){
    if(s.running||s.pending||s.remaining)return;
    s.pending=L.doors(s.v[0],i,s.rng);render();
    host.querySelector('.scene .lab-row button')?.focus();
  }
  function finish(switchDoor){
    const won=switchDoor===s.pending.hit;
    L.record(s.data,s.pending);s.pending=null;render();
    note((won?'Du fann premien!':'Du fekk ei tom dør.')+' Begge strategiane er registrerte.');
  }
  function run(n){
    if(s.running||s.pending)return;
    s.remaining=n;s.running=true;s.animate=n===1;
    tick();
  }
  function tick(){
    const v=values(),limit=performance.now()+10;
    do{
      L.record(s.data,L.trial(s.id,v,s.rng));
      s.remaining--;
    }while(s.remaining&&performance.now()<limit&&(s.remaining>1000||s.remaining%100!==0));
    s.running=s.remaining>0;
    if(!s.running&&['die','dice','coin','wheel','shuffle','cards','numbers','monty'].includes(s.id))s.animate=true;
    render();
    s.animate=false;
    if(s.running)timer=setTimeout(tick,45);
    else note(s.data.hits+' treff i '+s.data.n+' forsøk.');
  }
  function parallel(n){
    const v=values();
    s.groups=range(8).map(()=>{
      let hits=0;
      for(let i=0;i<n;i++)if(L.trial(s.id,v).hit)hits++;
      return [hits,n];
    });
    render();
  }
  function taskPanel(){
    const [i,j]=s.task,[id,v,q,answer,wrong,reason,target]=L.lessons[i][j+2];
    const card=panel(bold('Oppdrag '+(i+1)+'.'+(j+1)+' · '+q));
    function check(ok){
      s.feedback=(ok?'Det stemmer! ':'Prøv igjen. ')+reason;
      render();note(s.feedback);
    }
    if(target)card.append(button('Prøv løysinga',()=>check(L.matchesTarget(id,s.v,target))));
    else card.append(p('Svar ut frå startoppsettet.'),row(...((i+j)%2?[answer,wrong]:[wrong,answer]).map(a=>button(a,()=>check(a===answer)))));
    card.append(row(button('Hint',()=>{s.show=true;render();note(reason);}),
      button('Start oppdraget på nytt',()=>open(id,v,s.task)),
      button('Neste oppdrag',()=>{
        const a=j===3?(i+1)%6:i,b=(j+1)%4;
        const [id,v]=L.lessons[a][b+2];open(id,v,[a,b]);
      })));
    return card;
  }
  function prediction(){
    const group=box('lab-panel',h('Kva trur du?'));
    if(s.guess===null&&!s.data.n&&!s.pending){
      group.append(slider('Di gissing',s.estimateGuess,100,n=>s.estimateGuess=n),
        button('Lås gissinga',()=>{s.guess=s.estimateGuess;render();},'positive'));
    }else group.append(bold(s.guess===null?'Inga gissing':s.guess+' %'));
    group.append(p('Eitt forsøk er '+description()+'. Ein serie er alle forsøka med dette oppsettet.'));
    return group;
  }
  function description(){
    const [a,b,c]=s.v;
    return {walk:'ein tur på '+a+' steg',bowl:c===1?'eitt trekk':'to trekk',bag:'eitt trekk med tilbakelegging',cards:a===1?'eitt trekk':'to trekk',
      dice:'eit kast med begge terningane',die:'eitt kast',coin:'eitt kast',wheel:'éin snurr',numbers:'eit utval utan tilbakelegging',
      shuffle:'éi stokking',monty:'éin runde med begge strategiane'}[s.id];
  }
  function event(){
    const [a,b,c]=s.v;
    if(s.id==='walk')return L.walkGoal(s.v);
    return {bowl:c===1?'Trekk ei raud kule':'Trekk to raude kuler',bag:'Trekk ei raud kule',coin:'Få kron',wheel:'Land på raudt',
      die:'Få '+a,dice:'Få summen '+b,cards:a===1?'Trekk hjarter':'Trekk to hjarter',monty:'Finn premien ved å byte',
      shuffle:'Få same rekkjefølgje',numbers:'Få alle '+b+' rette'}[s.id];
  }
  function snapshot(){
    const {id,v,data,guess,model,show}=s;
    const content=L.settings(s,()=>{});
    const text=[...content.querySelectorAll('.stepper')].map(d=>d.firstChild.textContent+' '+d.children[2].textContent)
      .concat([...content.querySelectorAll('[aria-pressed=true],label')].map(d=>d.textContent)).join(' · ');
    return panel(bold(event()),p(text),p('Gissing · '+(guess===null?'Ingen':guess+' %')),
      p('Modell · '+(show?L.fraction(model)+' · '+percent(model.p):'Skjult')),
      metric('Serie',data.n?percent(data.hits/data.n):'Ikkje køyrt',data.hits+' av '+data.n,data.n?data.hits/data.n:null));
  }
  function render(){
    const focus=document.activeElement;
    const key=x=>x.dataset.slot||x.getAttribute('aria-label')||x.textContent;
    const active=host.contains(focus)?key(focus):null;
    const opened=[...host.querySelectorAll('details[open]')].map(d=>d.firstChild.textContent);
    const {id,v,data,show,running,remaining}=s;
    const title=h(names[id][0]+' · '+event());title.tabIndex=-1;
    const toolbar=row(button('Alle forsøk',()=>home('Utforsk')),button('Ny serie',reset),
      button('Del forsøket',()=>share(id,v,s.task,s.lesson,s.seed),'tool'));
    const work=panel(row(title,toolbar));
    if(id==='walk')toolbar.append(L.navButton('Til Kastetind','verd-2','arrowLeft'),
      L.navButton('Vis på tavla','tavle-'+encodeURIComponent(JSON.stringify([1,[[id,v,show]],100])),'presentation'));
    if(s.task)work.append(taskPanel());
    if(s.lesson!==null){
      work.append(session(s.lesson));
      if(s.lesson===3)work.append(button(id==='shuffle'?'Til trekkjemaskina':'Til kortstokken',()=>{
        const next=id==='shuffle'?'numbers':'shuffle';open(next,defaults[next],null,3);
      }));
    }
    const settings=L.settings(s,change);
    const actions=row();
    if(remaining){
      actions.append(button(running?'Pause':'Hald fram',()=>{if(running){stop();render();}else run(remaining);},'primary'),
        bold(remaining+' att'),button('Stopp',()=>{stop();s.remaining=0;render();}));
    }else if(!s.pending){
      for(const n of [1,10,100,1000,...(id==='numbers'?[100000]:[])]){
        const text=n>1?'Prøv '+L.fmt(n):id==='bowl'&&v[2]===1?'Trekk éi kule':id==='monty'?'Tilfeldig runde':'Prøv éin gong';
        actions.append(button(text,()=>run(n),n===1?'primary':'tool'));
      }
    }
    const center=box('lab-panel',L.scene(s),actions,bold(data.n?data.hits+' treff av '+data.n+' forsøk':'Ikkje køyrt'));
    work.append(box('bench',settings,center,prediction()));
    const tools=row(button(show?'Skjul modellen':id==='bag'?'Opne posen':'Vis modellen',()=>{s.show=!show;s.step=-1;render();},'positive'));
    if(id==='bowl')tools.append(button(s.step<0?'Vis meg samanhengen':'Lukk forklaringa',()=>{
      s.step=s.step<0?0:-1;s.show=true;render();
    }));
    tools.append(button('Frys som A',()=>{s.frozen=snapshot();render();note('A er frosen. Endre oppsettet og prøv B.');}));
    work.append(tools);
    if(s.step>=0){const guide=L.guide(s);guide.classList.add('guide');work.append(guide);}
    if(id==='walk')work.append(L.walkChart(s),L.walkPractice(s));
    work.append(L.results(s));
    work.append(fold('Kva skjer om …?',p({
      bowl:'… du doblar talet på kuler av begge fargar og trekkjer to utan tilbakelegging?',
      coin:'… du endrar sjansen for kron frå 50 % til 60 %? Kor mange kast treng du for å sjå skilnad?',
      die:'… åtte grupper kastar ti gonger kvar? Får alle ein seksar?',
      walk:'… du vel fem steg? Kan du ende på null etter eit oddetal steg? Prøv så seks steg.',
      dice:'… terning B får åtte sider? Finn alle summane med like mange par som sju.',
      bag:'… du ventar med å opne posen til du har trekt 100 gonger? Endrar du forslaget ditt?',
      wheel:'… du doblar alle tre vektene? Samanlikn vinklane.',
      cards:'… du trekkjer to hjarter og legg det første kortet tilbake? Frys modellen og endre regelen.',
      monty:'… du får velje mellom 100 dører? Grunngi kva du vil gjere før verten opnar dørene.',
      shuffle:'… du legg til eitt kort? Kor mange stader kan det nye kortet stå?',
      numbers:'… du vel sju av 34 tal? Kva er mest vanleg, eitt eller to rette?'
    }[id])));
    if(s.frozen)work.append(box('twins',panel(h('A'),s.frozen),panel(h('B'),snapshot())),button('Fjern samanlikninga',()=>{s.frozen=null;render();}));
    const groups=fold('Kva fekk dei andre?',p('Åtte simulerte grupper med same oppsett. Kvar linje går frå 0 til 100 %.'),
      row(...[10,100,1000].map(n=>button(n+' per gruppe',()=>parallel(n)))));
    if(s.groups)groups.lastChild.append(...s.groups.map(([hits,n],i)=>box('group',bold('Gruppe '+(i+1)),L.line(hits/n),p(hits+' av '+n))));
    work.append(groups);
    if(id!=='bag')work.append(fold('Gjenta same serie',p('Start frå eit fast frø for å gjenta den same rekkja med dei same vala. Deling tek då med frøet.'),
      button(s.seed===null?'Bruk fast frø':'Start frå frø '+s.seed,()=>{s.seed??=L.randomInt(4294967295)+1;reset();}),
      button('Tilfeldig serie',()=>{s.seed=null;reset();})));
    host.replaceChildren(work);
    VyrdepilDesign.initSelections(work);
    if(active==='Vis meg samanhengen')work.querySelector('.guide')?.scrollIntoView({block:'center'});
    for(const d of host.querySelectorAll('details'))d.open=opened.includes(d.firstChild.textContent);
    if(active)[...host.querySelectorAll('button,input,summary')].find(x=>key(x)===active)?.focus({preventScroll:true});
  }
  async function share(id,v,task,lesson,seed=null){
    const url=location.href.split('#')[0]+'#'+encodeURIComponent(JSON.stringify([1,id,v,task,lesson,seed,board]));
    try{await navigator.clipboard.writeText(url);note('Lenkja er kopiert. Ho inneheld berre oppsettet.');}
    catch{const input=el('input','vp-input');input.readOnly=true;input.value=url;input.setAttribute('aria-label','Delingslenkje');host.prepend(input);input.select();}
  }
  function route(){
    stop();
    board=false;
    main.classList.remove('board');
    if(L.trailRoute(location.hash.slice(1)))return;
    if(['#vandring','#galton'].includes(location.hash)){
      page='Utforsk';
      return open('walk',location.hash==='#galton'?[6,3,1]:defaults.walk);
    }
    const legacy=['utforsk','laer','oppdrag','undervisning'].indexOf(location.hash.slice(1));
    if(legacy>=0)return home(['Utforsk','Lær','Utfordringar','Undervisning'][legacy]);
    try{
      if(location.hash.length>500)throw Error();
      const payload=JSON.parse(decodeURIComponent(location.hash.slice(1)));
      if(!Array.isArray(payload)||payload.length!==7)throw Error();
      const [version,id,v,t,i,seed,sharedBoard]=payload;
      if(typeof sharedBoard!=='boolean')throw Error();
      if(version!==1||typeof id!=='string'||!valid(id,v)||(id==='numbers'&&L.numberPreset(v)))throw Error();
      if(t!==null&&(!Array.isArray(t)||t.length!==2||!t.every(Number.isInteger)||t[1]<0||t[1]>3||L.lessons[t[0]]?.[t[1]+2]?.[0]!==id))throw Error();
      if(i!==null&&(!Number.isInteger(i)||!L.sessions[i]||!(L.sessions[i][1]===id||i===3&&id==='numbers')))throw Error();
      if(seed!==null&&(id==='bag'||!Number.isInteger(seed)||seed<1||seed>4294967295))throw Error();
      board=sharedBoard;main.classList.toggle('board',board);
      open(id,v,t,i,seed);
    }catch{home('Utforsk');note('Lenkja har eit ukjent eller ugyldig oppsett. Vel eit forsøk.');}
  }
  window.addEventListener('hashchange',route);
  route();
})(Lab);
