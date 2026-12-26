(function(L){
  'use strict';
  const {el,box,panel,button,h,p,bold,row,navButton:nav,missions,worlds,art,landscape,journey}=L;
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
    VyrdepilStorage.setGameState(key,{version:1,done:[...done].sort((a,b)=>a-b)});
  }
  function replace(route){
    history.replaceState(null,'','#'+route);
    trailRoute(route);
  }
  function steps(w,done){
    return row(...L.range(5).map(i=>{
      const index=w*5+i;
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
      const count=L.range(5).filter(j=>done.has(i*5+j)).length;
      item.append(landscape(i,'thumb'),bold((i+1)+' · '+name),el('span','',count+' av 5'));
      grid.append(item);
    });
    return panel(row(h('Alle verdene'),nav('Sjå kartet','kart','map')),grid);
  }
  function landing(done,next){
    const w=Math.floor(next/5),fresh=!done.size,all=done.size===30;
    const cover=landscape(w,'cover');
    cover.append(L.mascot());
    const text=box('story',bold('Verd '+(w+1)+' av 6'),h(worlds[w][0]),p(worlds[w][1]),
      fresh?null:steps(w,done),el('h3','',all?'Du har fullført alle 30 oppdraga!':missions[next].name),
      all?p('Du kan gå tilbake og prøve alle oppdraga igjen.'):p(missions[next].guess),
      nav(fresh?'Start her':all?'Vel ei verd':'Hald fram',all?'kart':'verd-'+(w+1)+'-'+(next%5+1),'arrowRight','primary'));
    const intro=panel(cover,text);intro.classList.add('trail-intro');
    host.append(intro,shelf(done));
  }
  function dock(index,done,atlas){
    const m=missions[index],w=Math.floor(index/5);
    const text=box('dock-text',bold(atlas?'Du er i '+worlds[w][0]:'Oppdrag '+(index%5+1)+' av 5'+(done.has(index)?' · Ferdig':'')),
      h(m.name),atlas?null:p(m.guess));
    const bar=panel(art(m.id),text,atlas?steps(w,done):button('Del oppdraget',()=>L.copyRoute('steg-'+(index+1)),'quiet'),
      nav(atlas?'Hald fram':done.has(index)?'Prøv igjen':'Start oppdraget',atlas?'verd-'+(w+1)+'-'+(index%5+1):'steg-'+(index+1),'arrowRight','primary'));
    bar.classList.add('dock');return bar;
  }
  function transition(w){
    const view=panel(box('pass',landscape(w),landscape(w+1),L.mascot()),
      box('twins',box('story',bold('Frå '+worlds[w][0]),h(worlds[w][1]),nav('Tilbake til stien','verd-'+(w+1),'arrowLeft')),
        box('story',bold('Neste verd · '+(w+2)+' av 6'),h(worlds[w+1][0]),p(missions[(w+1)*5].guess),
          nav('Gå til '+worlds[w+1][0],'reise-'+(w+1),'arrowRight','primary'))));
    view.classList.add('transition');host.append(view);
  }
  function menu(done){
    host.append(panel(h('Sannsynslaben'),row(nav('Mi verd','sti','footprints'),nav('Verdskart','kart','map'),nav('Open tavle','tavle','presentation')),
      row(nav('Utforsk','utforsk','compass'),nav('Lær','laer','bookOpen'),nav('Utfordringar','oppdrag','target'),nav('Undervisning','undervisning','graduationCap')),
      p('Denne nettlesaren hugsar berre kva oppdrag du har fullført.'),
      button('Slett framgang',async()=>{
        if(await Vy.confirmAction('Vil du slette framgangen på Sannsynsstien på denne eininga?','Slett framgang','Slett')){
          VyrdepilStorage.clearGameState(key);location.hash='sti';
        }
      },'danger')),shelf(done));
  }
  function trailRoute(hash){
    stopBoard?.();stopBoard=null;
    const route=hash||'sti';
    const trail=/^(sti|kart|meny|tavle(?:-.*)?|verd-[1-6](?:-[1-5])?|steg-(?:[1-9]|[12]\d|30)|(?:reise|overgang)-[1-5])$/.test(route);
    root.classList.toggle('trail-mode',trail);
    if(!trail){root.classList.remove("teaching");last=null;return false;}
    document.querySelector('#notice').textContent='';
    const done=progress(),next=Math.max(0,missions.findIndex((_,i)=>!done.has(i)));
    const [page,a,b]=route.split('-'),w=Number(a)-1;
    const teacher=page==='tavle';
    tabs.replaceChildren(nav(teacher?'Open tavle':'Sannsynsstien',teacher?'tavle':'sti',teacher?'presentation':'footprints'),
      teacher?nav('Til elevstien','sti','map'):nav('Open tavle','tavle','presentation'),
      nav('Meny','meny','menu'));
    host.replaceChildren();host.scrollIntoView({block:'start'});
    root.classList.toggle('teaching',teacher);
    const previous=last;last={page,w};
    if(teacher)stopBoard=L.openBoard(host,route);
    else if(page==='meny')menu(done);
    else if(page==='sti')landing(done,next);
    else if(page==='kart')host.append(journey(-1,Math.floor(next/5),done),dock(next,done,true));
    else if(page==='overgang')transition(w);
    else if(page==='reise'){
      const route='verd-'+(w+2);
      host.append(journey(-1,w+1,done,w,()=>replace(route)),
        panel(row(h('På veg til '+worlds[w+1][0]),nav('Gå rett til stien',route,'arrowRight','primary'))));
    }else if(page==='verd'){
      const k=b?Number(b)-1:Math.max(0,L.range(5).findIndex(i=>!done.has(w*5+i)));
      const start=previous?.page==='verd'&&previous.w===w?previous.k:
        previous?.page==='steg'&&Math.floor(previous.w/5)===w?previous.w%5:null;
      last.k=k;
      const view=journey(w,k,done,start);
      host.append(view,dock(w*5+k,done,false));
      if(previous?.page==='reise'&&!L.reduced.matches)view.animate([{opacity:.45,transform:'scale(.97)'},{opacity:1,transform:'none'}],{duration:500});
    }else if(page==='steg'){
      L.activity(w,host,i=>{
        location.hash=i===29?'sti':i%5===4?'overgang-'+(1+Math.floor(i/5)):'verd-'+(1+Math.floor(i/5))+'-'+(i%5+2);
      },complete);
    }
    root.scrollIntoView({block:'start'});
    tabs.firstChild.focus({preventScroll:true});
    return true;
  }
  L.mobile.addEventListener('change',()=>{if(['verd','kart'].includes(last?.page))trailRoute(location.hash.slice(1));});
  L.trailRoute=trailRoute;
})(Lab);
