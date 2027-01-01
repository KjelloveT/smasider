(function(L){
  'use strict';
  const {box,el,bold,p,h,row,button,navButton:nav,panel,range,art}=L;
  const P=L.paths,records=new Map(),key='sannsynslaben';
  const level='Fordjuping – meir krevjande';
  function completed(){
    const data=VyrdepilStorage.getGameState(key);
    return new Set(Array.isArray(data?.paths)?data.paths.filter(id=>P.parse(id)&&id.startsWith('tur-')):[]);
  }
  function mark(id){
    const data=VyrdepilStorage.getGameState(key),paths=completed();
    paths.add(id);
    VyrdepilStorage.setGameState(key,{version:1,done:Array.isArray(data?.done)?data.done:[],paths:[...paths]});
  }
  const idFor=(r,num)=>'tur-'+r.key+'-'+num;
  function next(r,done=completed()){
    return (range(r.count).find(i=>!done.has(idFor(r,i+1)))??0)+1;
  }
  function detours(w,missionsDone,done=completed()){
    const routes=P.routes.filter(r=>r.w===w);
    const practice=routes.find(r=>r.practice);
    const count=r=>range(r.count).filter(i=>done.has(idFor(r,i+1))).length;
    const advanced=routes.filter(r=>!r.practice);
    const total=advanced.reduce((n,r)=>n+r.count,0);
    const finished=advanced.reduce((n,r)=>n+count(r),0);
    const n=practice?count(practice):0;
    const stops=[
      {key:'practice',icon:'footprints',name:practice?'Øv meir':L.missions[L.forestPracticeId].name,
        detail:practice?(n?n+' av '+practice.count:practice.count+' øvingar'):'16 øvingar',
        url:practice?idFor(practice,next(practice,done)):'steg-'+(L.forestPracticeId+1),
        passed:practice?n===practice.count:missionsDone.has(L.forestPracticeId)},
      {key:'advanced',icon:'compass',name:'Fordjuping',detail:finished?finished+' av '+total:'Meir krevjande',
        url:'veg-'+(w+1),passed:finished===total}
    ];
    if(w===1)stops.push({key:'walk',icon:'footprints',name:'Vandring',detail:'Utforsk sjølv',url:'vandring'});
    return stops;
  }
  function picker(r,teacher=false){
    const done=completed();
    const links=range(r.count).map(i=>nav((r.practice?'Øving ':'Oppdrag ')+(i+1)+(done.has(idFor(r,i+1))?' ✓':''),
      teacher?'vis-'+r.key+'-'+(i+1):idFor(r,i+1),null,'compact'));
    return L.fold(r.practice?'Vel øving':'Vel oppdrag',row(...links));
  }
  function info(r){
    const first=next(r);
    const group=panel(row(art(r.art),h(r.name)),
      bold(level),p(r.about),p('Før turen er det nyttig å kunne '+r.before+'.'),
      nav(first===1?'Start':'Hald fram',idFor(r,first),'arrowRight','primary'),picker(r));
    group.classList.add('path-info');
    return group;
  }
  function fork(host,w){
    const routes=P.routes.filter(r=>r.w===w&&!r.practice);
    const field=L.landscape(w,'path-fork');
    const node=(label,x,y,route,sign)=>{
      const a=nav(label,route,null,'quiet');
      a.style.left=x+'%';a.style.top=y+'%';
      a.classList.add('fork-sign',sign);
      field.append(a);return a;
    };
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 1000 420');svg.setAttribute('preserveAspectRatio','none');
    svg.setAttribute('aria-hidden','true');field.append(svg);
    const figure=L.mascot();
    const roads=['M500 345 Q500 250 500 65','M500 345 C500 200 215 330 230 175','M500 345 C500 200 785 330 770 175'];
    roads.forEach((d,i)=>{
      for(const cls of ['edge','sand','dashes']){
        const line=document.createElementNS(svg.namespaceURI,'path');
        line.setAttribute('d',d);line.setAttribute('class',cls);
        svg.append(line);
      }
    });
    const main=node('Hovudstien',50,15,'verd-'+(w+1),'main-road');
    const done=completed();
    const signs=routes.map((r,i)=>{
      const complete=done.has(idFor(r,1))&&done.has(idFor(r,2));
      const name=r.name.replace(/^(Pose|Galton|Bursdags|Grein)/,'$1\u00ad');
      return node((i?'B · ':'A · ')+name+(complete?' ✓':''),i?77:23,41,idFor(r,next(r)),'detour');
    });
    field.append(figure);
    let walk;
    function travel(e,i){
      if(e.ctrlKey||e.shiftKey||e.altKey||e.metaKey||L.reduced.matches)return;
      e.preventDefault();
      const hash=e.currentTarget.hash;
      if(walk?.id===hash){walk.finish();return;}
      const line=svg.children[3*i],len=line.getTotalLength();
      const frames=range(41).map(j=>{
        const pt=line.getPointAtLength(len*j/40);
        return {left:pt.x/10+'%',top:pt.y/4.2+'%'};
      });
      walk?.cancel();figure.classList.add('walking');
      walk=figure.animate(frames,{duration:1150,easing:'ease-in-out',fill:'forwards'});
      walk.id=hash;
      walk.onfinish=()=>{if(field.isConnected)location.hash=hash;};
    }
    [main,...signs].forEach((a,i)=>a.onclick=e=>travel(e,i));
    const strip=panel(row(h(L.worlds[w][0]),nav('Til hovudstien','verd-'+(w+1),'arrowLeft')),
      bold(level),p('A og B er frivillige avstikkarar. Du kan byte veg når du vil.'),field);
    host.append(strip,box('path-pair',...routes.map(r=>info(r))));
  }
  function lesson(host,{route:r,num,teacher}){
    const id=idFor(r,num),url=(teacher?'vis-':'tur-')+r.key+'-'+num;
    const slot=(teacher?'board:':'')+id;
    const newState=()=>({stage:r.practice?2:teacher?1:0,seed:L.randomInt(1024),secret:1+L.randomInt(9),help:0});
    const s=records.get(slot)??newState();
    records.set(slot,s);
    const live=el('div','path-live');live.setAttribute('role','status');
    const outer=panel();
    outer.classList.add('path-lab');host.append(outer,live);
    const back=(r.practice?'verd-':'veg-')+(r.w+1);
    function reset(){
      records.delete(slot);host.replaceChildren();lesson(host,{route:r,num,teacher});
    }
    function render(move=false){
      if(!outer.isConnected)return;
      const position=[...outer.querySelectorAll('button')].indexOf(document.activeElement);
      const update=patch=>{
        Object.assign(s,patch,{wrong:false});
        render();
      };
      const task=r.practice?P.practice(r.w,num,s,update):P[r.key](num===2,s,P.controls(s,update));
      const guess=s.stage===0,tryIt=s.stage===1;
      const phase=guess?'Gjett':tryIt?'Prøv':s.solved?'Forklaring':'Forstå';
      outer.dataset.textId=id+'-'+['gjett','prov',s.solved?'forklaring':'forsta'][s.stage];
      const title=el('h3','',task.title);
      title.tabIndex=-1;
      const heading=box('path-caption',bold((r.practice?'Valfri øving ':level+' · ')+num+' av '+r.count+' · '+phase),title);
      const start=nav(r.practice?'Til stien':'Til stivalet',back,'arrowLeft');
      const share=button('Del oppdraget',()=>L.copyRoute(url),'quiet');
      const controls=row(start,share,
        nav(teacher?'Elevvising':'Vis på tavla',(teacher?'tur-':'vis-')+r.key+'-'+num,'presentation'));
      const visual=box('path-model',guess?art(r.art):task.view);
      const work=box('path-work');
      const label=el('h4','path-question',guess?task.guess:tryIt?task.experiment:task.ask);
      label.id='path-question';
      const go=patch=>{Object.assign(s,patch);render(true);};
      function advance(){
        go({stage:2,help:0,wrong:false});
      }
      const answer=Array.isArray(task.answer)?task.answer.join('/'):typeof task.answer==='number'?L.fmt(task.answer):task.answer;
      function submit(value){
        const valid=task.built??P.accepts(value,task.answer);
        if(valid){
          if(!teacher)mark(id);
          go({solved:true,submitted:value,wrong:false});
        }else{
          s.written=value;s.wrong=true;s.help=Math.min(4,s.help+1);render();
        }
      }
      function help(){
        const hints=[task.first,task.second,task.guide??task.why,'Slik kan du svare · '+answer+(task.unit?' '+task.unit:'')];
        const feedback=box('path-hint',bold((s.wrong?'Prøv igjen · ':'')+'Hint '+s.help+' av 4'),p(hints[s.help-1]));
        feedback.dataset.textId=id+'-hint-'+s.help;
        if(s.help>=2){
          const [a,b]=Array.isArray(task.answer)?task.answer:[null,null];
          if(b&&a<=b&&b<=48)feedback.append(P.tiles(range(b).map(i=>P.chip(i<a?'✓':'·',i<a)),Math.min(b,8)));
          else if(task.built!=null)feedback.append(row(bold('Ditt val'),el('span','',task.current)));
          else if(task.guide&&s.help>3)feedback.append(bold(task.guide));
          else if(s.help>=3&&typeof task.answer==='number'&&task.answer>=1&&task.answer<=100)
            feedback.append(P.bars('Sjå storleiken',[task.answer],[task.unit??'Tal'],task.unit==='%'?100:task.answer));
        }
        return feedback;
      }
      if(guess){
        work.append(p(r.about+' Det er nyttig å kunne '+r.before+'.'),label,
          row(...['Ja','Nei','Usikker'].map(x=>button(x,()=>go({stage:1,guess:x}),'tool'))),
          button('Hopp over gissinga',()=>go({stage:1}),'quiet'));
      }else if(tryIt){
        if(s.guess)work.append(bold('Du valde «'+s.guess+'».'));
        heading.append(label);
        work.append(...task.actions.filter(Boolean));
        if(task.ready)work.append(button('Neste steg',advance,'primary'));
        if(!teacher)work.append(button('Endre gissinga',()=>go({stage:0,guess:null}),'quiet'));
      }else if(s.solved){
        work.append(label,bold('Rett! Du svarte «'+s.submitted+'».'),p(task.why));
        if(r.key==='galton'&&num===2)work.append(nav('Utforsk eit større Galtonbrett','galton','compass'));
        if(num<r.count)work.append(nav(r.practice?'Neste øving':'Neste oppdrag',
          (teacher?'vis-':'tur-')+r.key+'-'+(num+1),'arrowRight','primary'));
        work.append(nav('Til hovudstien','verd-'+(r.w+1),'arrowLeft'),button('Prøv på nytt',reset,'quiet'));
        if(task.built!=null)visual.querySelectorAll('button').forEach(b=>b.disabled=true);
      }else{
        (task.built!=null?heading:work).append(label);
        if(task.built!=null)work.append(button('Sjekk valet',()=>submit(task.current),'primary'));
        else if(task.choices)work.append(row(...task.choices.map(x=>button(x,()=>submit(x),'tool'))));
        else{
          const form=el('form','path-form'),input=el('input','vp-input');
          input.setAttribute('aria-labelledby',label.id);input.autocomplete='off';input.maxLength=22;
          input.value=s.written??'';
          input.placeholder=Array.isArray(task.answer)?'Skriv ein brøk med /':'Skriv eit tal';
          if(!Array.isArray(task.answer))input.inputMode='decimal';
          input.oninput=()=>{s.written=input.value;};
          const check=button('Sjekk svaret',null,'primary');check.type='submit';
          form.append(row(input,task.unit?bold(task.unit):null),check);
          form.onsubmit=e=>{e.preventDefault();submit(input.value);};
          work.append(form);
        }
        if(s.help)work.append(help());
        if(s.help<4)work.append(button(s.help?'Neste hint':'Hint',()=>update({help:s.help+1}),'quiet'));
        if(!r.practice)work.append(button('Til forsøket',()=>go({stage:1,help:0,written:'',wrong:false}),'quiet'));
      }
      const footer=row(s.solved?null:nav('Hovudstien','verd-'+(r.w+1),'arrowLeft'),s.solved?null:button('Start på nytt',reset,'quiet'));
      if(num>1)footer.append(nav(r.practice?'Førre øving':'Førre oppdrag',(teacher?'vis-':'tur-')+r.key+'-'+(num-1),'arrowLeft'));
      outer.replaceChildren(controls,h(r.name),heading,box('path-layout',visual,work),footer);
      if(r.practice)outer.append(picker(r,teacher));
      if(move){
        title.focus({preventScroll:true});
        if(heading.getBoundingClientRect().top<0)heading.scrollIntoView({block:'start'});
      }else{
        live.textContent=s.help?work.querySelector('.path-hint')?.innerText??'':task.ready?'Du kan gå vidare.':'Oppdatert';
        const input=work.querySelector('input');
        const target=s.wrong&&input?input:outer.querySelectorAll('button')[position];
        if(target&&!target.disabled)target.focus({preventScroll:true});
        if(s.wrong&&input)input.select();
        if(s.help&&work.querySelector('.path-hint')?.getBoundingClientRect().top>innerHeight-40)
          work.querySelector('.path-hint').scrollIntoView({block:'nearest'});
      }
    }
    render(true);
  }
  Object.assign(P,{lesson,fork,completed,detours,clear:()=>records.clear()});
})(Lab);
