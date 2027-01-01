/* Fri tavle. Val, førehandsvising og seriar er knytte til rett oppsett. */
(function(L,D){
  'use strict';
  const {el,box,p,bold,art,fmt,names}=L;
  const {line,spread,pair,stack,area,panel,title,subtitle,label,action,primary,choice}=D;
  const letter=i=>i?'B':'A';
  const individual=(m,i)=>m.dual?letter(i)+' · ':'';
  const dice=s=>s.id==='die'||s.id==='dice';
  const preset=s=>s.id==='numbers'?L.numberPreset(s.v):null;
  const name=s=>preset(s)?.name||names[s.id][0];
  const ids=Object.keys(names);
  function picker(m){
    const i=m.pick,current=m.slots[i].id;
    function select(id){
      const b=choice('',()=>m.choose(id,i),id===current);
      b.dataset.key='pick-'+id;
      b.prepend(id==='walk'?L.walkIcon():art(id),bold(D.titles[ids.indexOf(id)]));
      return b;
    }
    return panel(spread(title('Vel forsøk'+(m.dual?' '+letter(i):'')),action('Tilbake',()=>m.go('free'),'quiet','arrowLeft')),
      box('desk-picker',...D.focusIds.map(select)),subtitle('Fleire forsøk'),
      box('desk-picker desk-other',...ids.filter(id=>!D.focusIds.includes(id)).map(select)));
  }
  function edit(m){
    const {draft:s,index:i}=m.edit;
    const current=m.slots[i],changed=!D.same(s,current);
    function set(idx,u){
      const v=s.v.slice();v[idx]=u;
      if(idx===0&&s.id==='dice')v[1]=Math.min(6+u,v[1]);
      s.change(v);
    }
    function options(idx,n,first){
      return line(...L.range(n).map(k=>choice(first+k,()=>set(idx,first+k),s.v[idx]===first+k)));
    }
    const two=s.id==='dice';
    const editor=D.stations[s.id]?D.editPreview(m,s):s.id==='bowl'?D.bowl.editor(m,s):pair(
      area('wood',two&&s.v[0]===8?box('desk-faces',L.solids.die(2),L.solids.die(5,'blue',8)):art(s.id),subtitle(two?'Sum '+s.v[1]:'Talet '+s.v[0])),
      area('sky',two?stack(bold('Sider på den blå terningen'),line(...[6,8].map(k=>choice(k+' sider',()=>set(0,k),s.v[0]===k)))):null,
        subtitle(two?'Kva sum skal vi telje?':'Kva tal skal vi telje?'),
        two?options(1,s.v[0]+5,2):options(0,6,1)));
    return panel(title(individual(m,i)+(D.stations[s.id]?.edit||(s.id==='bowl'?'Endre skåla':'Vel kva som gir treff'))),editor,
      changed&&current.data.n?p('Ei endring startar ein ny serie'+(m.dual?' for '+letter(i):'')+'. Du kan angre fram til neste forsøk.'):null,
      spread(action('Avbryt',()=>m.go('free'),'quiet','arrowLeft'),primary(changed?'Bruk oppsettet':'Ferdig',m.apply)));
  }
  function question(s){
    const [a,b,c]=s.v;
    if(s.id==='bowl')return c===2?'Kor ofte får vi to raude på rad?':'Kva farge trur de kjem oftast?';
    if(s.id==='die')return 'Kor ofte får vi '+a+'?';
    if(s.id==='dice')return 'Kor ofte får vi summen '+b+'?';
    return D.introduction(s);
  }
  function description(s){
    const [a,b,c,d]=s.v;
    if(s.id==='bowl')return c===1?'Vi legg kula tilbake etter kvart trekk.':
      (d?'Vi legg den første kula tilbake før vi trekkjer den andre.':'Vi held den første kula utanfor til begge er trekte.')+' Kvart par er eitt forsøk.';
    if(dice(s))return s.id==='die'?'Vi tel kor mange kast som gir '+a+'.':'Vi legg saman auga på dei to terningane.';
    if(preset(s)){
      const {extraPool,extraLabel,extraCount}=preset(s);
      return b+' av '+a+' hovudtal · '+(extraPool?extraCount+' av '+extraPool+' '+extraLabel.toLowerCase():
        '1 tilleggstal frå dei '+(a-b)+' tala som står att')+'. Simulering utan pengar.';
    }
    return {walk:a+' steg · like stor sjanse til begge sider ved kvart steg.',
      cards:a===1?'Vi trekkjer eitt kort og legg det tilbake før neste forsøk.':'To kort '+(b?'med':'utan')+' tilbakelegging i kvart forsøk.',
      bag:'Ti kuler i posen. Vi legg kula tilbake etter kvart trekk.',wheel:'Vi tel kor ofte pila stoppar på raudt.',coin:'Vi tel kor ofte vi får kron.',
      monty:a+' dører · Verten opnar alltid '+(a-2)+(a===3?' tom dør.':' tomme dører.'),
      numbers:'Vi trekkjer '+b+' av '+a+' tal utan tilbakelegging. Rekkefølgja tel ikkje.',shuffle:a+' ulike kort. Vi ser etter den same rekkja som før.'}[s.id];
  }
  function extra(m,targets,index){
    const input=el('input','vp-input custom-size');
    Object.assign(input,{type:'number',value:m.count,min:1,max:100000,step:1,required:true});
    input.setAttribute('aria-label','Tal på forsøk frå 1 til 100 000');
    const launch=k=>{m.count=k;m.run(targets,k);};
    const form=el('form','desk-line');
    const submit=action('Køyr serien',null,'primary');
    submit.type='submit';
    form.append(input,submit);
    form.onsubmit=e=>{e.preventDefault();if(input.validity.valid)launch(Number(input.value));};
    return area('sky',spread(bold(index===2?'Like mange nye forsøk i begge':individual(m,index)+'Kor mange nye forsøk?'),
      action('Lukk',()=>{m.more=null;m.refresh();},'quiet','x')),line(
        ...[100,1000].map(k=>action('Køyr '+fmt(k),()=>launch(k),'quiet')),form),p('Vel frå 1 til 100 000 forsøk.'));
  }
  function runRow(m,targets,index){
    if(m.job||targets.some(s=>s.out!==null||s.pending))return null;
    const [s]=targets,both=index===2,draw=s.id==='bowl'&&s.v[2]===1;
    const terms=D.commands(s);
    const what=both?'Køyr':draw?'Trekk':dice(s)?'Kast':terms?.[1]||'Prøv';
    const first=both?'Køyr begge éin gong':draw?(m.dual?'Trekk éi frå '+letter(index):'Trekk éi kule'):s.id==='bowl'?'Trekk to kuler':
      dice(s)?'Kast '+(s.id==='die'?'terningen':'terningane'):terms[0];
    const more=both?'Fleire i begge':draw?'Fleire trekk':dice(s)?'Fleire kast':'Fleire '+(terms?.[2]||'forsøk');
    const repeat=k=>what+' '+fmt(k)+(both?' i begge':s.id==='numbers'?' gonger':s.id==='monty'?' rundar':s.id==='cards'&&s.v[0]===2?' par':'');
    const open=m.more===index;
    const expand=action(more,()=>{m.more=open?null:index;m.refresh();},'quiet','chevronDown','more-'+index);
    expand.setAttribute('aria-expanded',open);
    const custom=!open&&m.count!==1&&m.count!==10?action(repeat(m.count),()=>m.run(targets,m.count),'tool'):null;
    return stack(line(primary(first,()=>m.run(targets,1),'run-'+index),
      action(repeat(10)+(!both&&s.data.n?' til':''),()=>m.run(targets,10),'tool',null,'ten-'+index),
      custom,expand),open?extra(m,targets,index):null);
  }
  function alternatives(m,s,i){
    const selected=preset(s);
    return line(...L.lotteryPresets.map(o=>choice(o.name,()=>m.preset(i,o.values),o===selected)),
      selected?action('Fri taltrekking',()=>m.preset(i,L.defaults.numbers)):null);
  }
  function slot(m,s,i){
    const bowl=s.id==='bowl',station=D.stations[s.id],id=letter(i),both=m.dual;
    const swap=action('Byt forsøk'+(both?' '+id:''),()=>{m.pick=i;m.more=null;m.refresh();},'quiet','layoutGrid','swap-'+i);
    const compare=action('Samanlikn',m.compare,'tool','arrowLeftRight');

    const reveal=action(s.show?'Skjul sjansen':s.id==='bag'?'Opne posen':'Vis sjansen',
      ()=>{s.show=!s.show;m.refresh();},'positive',s.show?'eyeOff':'eye','theory-'+i);
    const config=s.id==='bag'?action('Ny pose',()=>m.preset(i,[]),'quiet','rotateCcw','edit-'+i):
      preset(s)?null:action(both?'Endre '+id:station?station.edit:bowl?'Endre skåla':'Endre terning'+(s.id==='die'?'en':'ane'),()=>m.editSlot(i),'quiet','sliders','edit-'+i);
    const exploreTitle=station?station.explore:s.id==='dice'?'Finn terningpar':'Vel fleire sider';
    const explore=bowl||s.pending||s.id==='bag'&&s.show?null:action(exploreTitle,()=>{
      s.grid=true;s.peek=false;m.refresh();
    },'tool','grid3x3','find-'+i);
    const single=runRow(m,[s],i);
    const left=bowl?D.bowl.dish(m,s):dice(s)?D.dice.toss(m,s):D.picture(m,s);
    const result=bowl?D.bowl.results(m,s):dice(s)?D.dice.distribution(m,s):D.studioResults(m,s);
    const model=s.show&&s.out===null?(station?station.math(s):bowl?D.bowl.model(s):D.dice.model(s)):null;
    const more=D.dataPanel(s);
    if(s.id==='dice'&&model){
      model.append(action('Bygg søylene',e=>{
        more.open=true;
        L.buildBars({root:e.currentTarget.closest('.board-slot')});
      },'quiet','grid3x3'));
    }
    const reset=s.data.n||s.pending?action('Nullstill'+(both?' '+id:''),()=>m.reset([i]),'quiet','rotateCcw'):null;
    let card;
    if(both){
      const summary=station?description(s):bowl?s.v[2]===1?'Eitt trekk · med tilbakelegging':'To trekk · '+(s.v[3]?'med':'utan')+' tilbakelegging':
        (s.id==='die'?'Seks sider · talet '+s.v[0]:'6 og '+s.v[0]+' sider · sum '+s.v[1]);
      const info=model?L.fold('Slik finn vi sjansen',model):null;
      const tools=!m.job&&s.out===null?line(reveal,explore,reset):null;
      card=panel(spread(subtitle((preset(s)?.name||D.titles[ids.indexOf(s.id)])+' '+id),m.job?null:line(config,swap)),bold(summary),
        s.id==='numbers'?alternatives(m,s,i):null,
        left,result,s.show&&s.data.n<2&&s.out===null?bold('Sjansen · '+L.percent(s.model.p)):null,
        single,tools,info,more);
      card.classList.add('desk-compact');
    }else{
      const head=spread(label(name(s),'compass'),m.job?null:line(swap,compare));
      const tools=!m.job&&s.out===null?line(reveal,config,explore):null;
      card=panel(head,title(question(s)),p(description(s)),
        s.id==='numbers'?alternatives(m,s,i):null,pair(left,model?stack(result,model):result),box('desk-controls',single,tools),
        more,reset?line(reset):null);
    }
    card.classList.add('board-slot',both?'double-slot':'single-slot');
    card.dataset.desk=id;
    card.setAttribute('aria-label','Forsøk '+id+' · '+name(s));
    card.setAttribute('role','region');
    if(m.job)for(const b of card.querySelectorAll('input,button,select'))b.disabled=true;
    s.root=card;return card;
  }
  function duo(m){
    const active=m.active();
    const hide=active.some(s=>s.show);
    const alike=D.same(...active)&&D.focusIds.includes(active[0].id);
    const heading=alike?(active[0].id==='bowl'?'Må like skåler gi like resultat?':'Må seriane gi like resultat?'):'Samanlikn A og B';
    const both=panel(spread(subtitle(heading),m.job?null:action('Vis berre A',()=>{m.dual=false;m.go('free');},'quiet','arrowLeft')),
      !m.job?box('desk-controls',runRow(m,active,2),line(
        active.every(s=>s.out===null)?action(hide?'Skjul begge sjansane':'Vis begge sjansane',()=>{
          active.forEach(s=>s.show=!hide);m.refresh();
        },'positive',hide?'eyeOff':'eye'):null,action('Nullstill begge',()=>m.reset([0,1]),'quiet','rotateCcw'))):null);
    both.classList.add('desk-compare');
    return both;
  }
  function free(m){
    if(m.pick!==null)return picker(m);
    if(m.edit)return edit(m);
    const investigation=m.active().find(s=>s.grid);
    if(investigation){
      const s=investigation;
      const station=D.stations[s.id];
      const heading=station?station.explore:s.id==='dice'?'Kva par gir same sum?':'Kva sider gir treff?';
      return panel(spread(title(heading),
        action(station?'Tilbake til forsøket':'Tilbake til kasta',()=>{s.grid=false;m.refresh();},'quiet','arrowLeft')),
        station&&s.id!=='bag'?p('Her kan de prøve sjølve. Serien de har køyrt, blir ståande.'):null,
        station?D.investigate(m,s):D.dice.grid(m,s));
    }
    const undo=m.undo?area('warm',spread(bold('Ny serie · '+m.undo.map(({index})=>name(m.slots[index])).join(' og ')),action('Angre',m.restore,'quiet','undo'))):null;
    const cards=m.active().map((s,i)=>slot(m,s,i));
    return stack(undo,m.dual?duo(m):null,m.job?D.progress(m):null,m.dual?pair(...cards):cards[0]);
  }
  D.free=free;
})(Lab,Lab.desk);
