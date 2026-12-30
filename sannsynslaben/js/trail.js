(function(L){
  'use strict';
  const {el,box,panel,button,h,p,bold,row,navButton:nav,missions,worlds,worldSteps,art,landscape,journey}=L;
  const root=document.querySelector('.lab'),host=document.querySelector('#lab'),tabs=document.querySelector('#tabs');
  const key='sannsynslaben';
  let last=null,stopBoard=null;
  function progress(){
    const saved=VyrdepilStorage.getGameState(key);
    return new Set((saved?.version===1&&Array.isArray(saved.done)?saved.done:[])
      .filter(i=>Number.isInteger(i)&&i>=0&&i<missions.length));
  }
  function complete(index){
    const done=progress();
    done.add(index);
    VyrdepilStorage.setGameState(key,{version:1,paths:[...L.paths.completed()],done:[...done].sort((a,b)=>a-b)});
  }
  function replace(route){
    history.replaceState(null,'','#'+route);
    trailRoute(route);
  }
  function steps(w,done){
    return row(...worldSteps[w].map((index,i)=>{
      const a=el('a','step-dot',i+1);
      a.href='#verd-'+(w+1)+'-'+(i+1);
      a.setAttribute('aria-label',missions[index].name+(done.has(index)?' · ferdig':''));
      if(done.has(index)){a.innerHTML=ICON('check',19);a.classList.add('past');}
      return a;
    }));
  }
  function shelf(done){
    const grid=box('islands');
    worlds.forEach(([name],i)=>{
      const item=el('a','vp-panel vp-panel--plain island');
      item.href='#verd-'+(i+1);
      const count=worldSteps[i].filter(id=>done.has(id)).length;
      item.append(landscape(i,'thumb'),bold((i+1)+' · '+name),el('span','',count+' av '+worldSteps[i].length));
      grid.append(item);
    });
    return panel(row(h('Alle verdene'),nav('Sjå kartet','kart','map')),grid);
  }
  function dock(index,done,atlas){
    const m=missions[index],w=m.world;
    const all=atlas&&done.size===missions.length;
    const text=box('dock-text',bold(all?'Du har fullført alle '+missions.length+' oppdraga!':atlas?'Neste oppdrag i '+worlds[w][0]:'Oppdrag '+m.number+' av '+worldSteps[w].length+(done.has(index)?' · Ferdig':'')),
      h(all?'Prøv ei verd på nytt':m.name),atlas?null:p(m.guess));
    const start=done.size?'Hald fram':'Start her';
    const label=atlas?(all?'Til Trekkjeskogen':start):(done.has(index)?'Prøv igjen':'Start oppdraget');
    const bar=panel(art(m.id),text,atlas?steps(w,done):button('Del oppdraget',()=>L.copyRoute('steg-'+(index+1)),'quiet'),
      nav(label,atlas?'verd-'+(w+1)+'-'+m.number:'steg-'+(index+1),'arrowRight','primary'));
    bar.classList.add('dock');return bar;
  }
  function transition(w){
    const view=panel(box('pass',landscape(w),landscape(w+1),L.mascot()),
      box('twins',box('story',bold('Frå '+worlds[w][0]),h(worlds[w][1]),nav('Tilbake til stien','verd-'+(w+1),'arrowLeft')),
        box('story',bold('Neste verd · '+(w+2)+' av 6'),h(worlds[w+1][0]),p(missions[worldSteps[w+1][0]].guess),
          nav('Gå til '+worlds[w+1][0],'reise-'+(w+1),'arrowRight','primary'))));
    view.classList.add('transition');host.append(view);
  }
  function menu(done){
    host.append(panel(h('Sannsynslaben'),row(nav('Verdskart','kart','map'),nav('Open tavle','tavle','presentation'),nav('Forskarverkstad','forskar','compass')),
      row(nav('Utforsk','utforsk','compass'),nav('Lær','laer','bookOpen'),nav('Utfordringar','oppdrag','target'),nav('Undervisning','undervisning','graduationCap')),
      p('Denne nettlesaren hugsar berre kva oppdrag du har fullført.'),
      button('Slett framgang',async()=>{
        if(await Vy.confirmAction('Vil du slette framgangen på Sannsynsstien på denne eininga?','Slett framgang','Slett')){
          L.paths.clear();VyrdepilStorage.clearGameState(key);location.hash='sti';
        }
      },'danger')),shelf(done));
  }
  function trailRoute(hash){
    stopBoard?.();stopBoard=null;
    const route=hash||'sti';
    const [page,a,b]=route.split('-'),w=Number(a)-1;
    const extra=L.paths.parse(route);
    const research=page==='forskar';
    const trail=page==='undervisning'||research||!!extra||/^veg-[1-6]$/.test(route)||/^(sti|kart|meny|tavle(?:-.*)?|(?:reise|overgang)-[1-5])$/.test(route)
      ||(/^verd-[1-6](?:-[1-9])?$/.test(route)&&(!b||Number(b)<=worldSteps[w].length))
      ||(/^steg-[1-9]\d?$/.test(route)&&w<missions.length);
    root.classList.toggle('trail-mode',trail);
    if(!trail){root.classList.remove("teaching");last=null;return false;}
    document.querySelector('#notice').textContent='';
    const done=progress(),next=L.nextMission(done);
    const teacher=page==='undervisning'||page==='tavle'||extra?.teacher===true;
    tabs.replaceChildren(nav(teacher?'Open tavle':'Sannsynsstien',teacher?'tavle':'sti',teacher?'presentation':'footprints'),
      teacher?nav('Til elevstien','sti','map'):nav('Open tavle','tavle','presentation'),
      nav('Meny','meny','menu'));
    host.replaceChildren();host.scrollIntoView({block:'start'});
    root.classList.toggle('teaching',teacher);
    const previous=last;last={page,w};
    if(research)L.research.open(host,route);
    else if(extra)L.paths.lesson(host,extra);
    else if(page==='veg')L.paths.fork(host,w);
    else if(teacher)stopBoard=L.openBoard(host,route);
    else if(page==='meny')menu(done);
    else if(page==='sti'||page==='kart')host.append(journey(-1,missions[next].world,done),dock(next,done,true));
    else if(page==='overgang')transition(w);
    else if(page==='reise'){
      const route='verd-'+(w+2);
      host.append(journey(-1,w+1,done,w,()=>replace(route)),
        panel(row(h('På veg til '+worlds[w+1][0]),nav('Gå rett til stien',route,'arrowRight','primary'))));
    }else if(page==='verd'){
      const id=b?worldSteps[w][Number(b)-1]:L.nextMission(done,w);
      const k=missions[id].number-1;
      const start=previous?.page==='verd'&&previous.w===w?previous.k:
        previous?.page==='steg'&&missions[previous.w].world===w?missions[previous.w].number-1:null;
      last.k=k;
      const view=journey(w,k,done,start);
      const practice=L.paths.practiceLink(w);
      const links=row(nav('Øv meir · '+(w?'8':'16')+' øvingar',practice,'footprints'),
        nav('Fordjuping – meir krevjande','veg-'+(w+1),'compass'));
      links.classList.add('fork-links');
      host.append(links,view,dock(id,done,false));
      if(w===1)host.append(row(nav('Utforsk tilfeldig vandring','vandring','footprints')));
      if(previous?.page==='reise'&&!L.reduced.matches)view.animate([{opacity:.45,transform:'scale(.97)'},{opacity:1,transform:'none'}],{duration:500});
    }else if(page==='steg'){
      const activity=missions[w].world===0?L.forest:L.worldLessons[w]??L.activity;
      activity(w,host,i=>{location.hash=L.afterMission(i);},complete);
    }
    root.scrollIntoView({block:'start'});
    if(!research&&!extra&&(page!=='steg'||missions[w].world!==0))tabs.firstChild.focus({preventScroll:true});
    return true;
  }
  L.mobile.addEventListener('change',()=>{if(['sti','verd','kart'].includes(last?.page))trailRoute(location.hash.slice(1));});
  L.trailRoute=trailRoute;
})(Lab);
