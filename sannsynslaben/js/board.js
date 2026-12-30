(function(L){
  'use strict';
  const {el,row,box,panel,button,fold,art,bold,p,h,navButton:nav,names,defaults,range,valid}=L;
  const titles=['Skål','Mynt','Éin terning','To terningar','Lukkehjul','Pose','Korttrekk','Dører','Stokking','Taltrekking','Vandring'];
  const initial=[['bowl',[3,7,1,1],false],['dice',[6,7],false]];
  const sizes=[1,10,100,1000];
  function decode(route){
    if(route==='tavle')return [1,initial,100];
    if(!route.startsWith('tavle-')||route.length>512)return null;
    try{
      const data=JSON.parse(decodeURIComponent(route.slice(6)));
      if(!Array.isArray(data)||data.length!==3)return null;
      const [version,slots,count]=data;
      if(version!==1||!Number.isInteger(count)||count<1||count>100000||
        !Array.isArray(slots)||![1,2].includes(slots.length))return null;
      return slots.every(item=>Array.isArray(item)&&item.length===3&&typeof item[0]==='string'&&
        valid(item[0],item[1])&&typeof item[2]==='boolean'&&!(item[0]==='bag'&&item[2]))?data:null;
    }catch{return null;}
  }
  function event(s){
    const [a,b,c]=s.v;
    if(s.id==='walk')return L.walkGoal(s.v);
    const preset=s.id==='numbers'?L.numberPreset(s.v):null;
    if(preset)return b+' rette hovudtal'+(preset.extraPool?' + '+preset.extraCount+(preset.extraCount===1?' rett ':' rette ')+preset.extraLabel.toLowerCase():'');
    return {bowl:c===1?'raud kule':'to raude',bag:'raud kule',die:'få '+a,dice:'sum '+b,coin:'kron',
      wheel:'raud',monty:'byte vinn',cards:a===1?'hjarter':'to hjarter',shuffle:'same rekkje',numbers:'alle rette'}[s.id];
  }
  function openBoard(host,route){
    const payload=decode(route);
    if(!payload)document.querySelector('#notice').textContent='Ugyldig tavlelenkje. Vi viser startoppsettet.';
    const [,configs,n]=payload||[1,initial,100];
    let count=n,dual=configs.length===2,selected=dual?2:0,editing=0;
    let timer=null,remaining=0,custom=!sizes.includes(count),slots=[];
    const label=i=>['A','B','Begge'][i];
    const active=()=>slots.filter((_,i)=>i===selected||selected===2);
    function stop(){clearTimeout(timer);timer=null;}
    function cancel(){stop();remaining=0;}
    function make([id,v,show]){
      const s=L.experiment(id,v,()=>{cancel();render();});
      s.show=show;
      return s;
    }
    slots=configs.map(make);
    if(!dual)slots.push(make(initial[1]));
    function change(i,id){
      if(slots[i].id===id)return;
      cancel();slots[i]=make([id,defaults[id],false]);editing=i;render();
    }
    function tick(){
      const until=performance.now()+10,models=active();
      do{
        const batch=Math.min(remaining,count<=1000?100:500);
        for(const s of models)s.run(batch);
        remaining-=batch;
      }while(remaining&&count>1000&&performance.now()<until);
      timer=remaining?setTimeout(tick,65):null;
      if(remaining)refresh();
      else render();
    }
    function run(){
      if(!remaining)remaining=count;
      if(remaining>100){timer=setTimeout(tick,50);render();}
      else tick();
    }
    function share(){
      const current=slots.slice(0,dual?2:1).map(s=>[s.id,s.v,s.show&&s.id!=='bag']);
      L.copyRoute('tavle-'+encodeURIComponent(JSON.stringify([1,current,count])));
    }
    function refresh(){
      for(const s of active()){
        const status=s.root.querySelector('.observed');
        status.closest('.board-metrics').setAttribute('aria-live','off');
        status.textContent=L.fmt(s.data.hits)+' / '+L.fmt(s.data.n)+' · '+L.percent(s.data.hits/s.data.n);
        s.root.querySelector('.bar-track i').style.width=(100*s.data.hits/s.data.n)+'%';
      }
      host.querySelector('.pending').textContent=L.fmt(remaining)+' att';
    }
    function select(text,fn,on,disabled=false){
      const b=button(text,fn,'compact');
      b.setAttribute('aria-pressed',on);
      b.disabled=disabled;
      return b;
    }
    function dataPanel(s){
      const {n,hits,bins,extraBins}=s.data;
      const preset=s.id==='numbers'?L.numberPreset(s.v):null;
      const t=el('table','vp-data-table'),head=el('tr');
      head.append(el('th','','Utfall'),el('th','','Tal'),el('th','','Del'));
      t.append(head);
      function add(name,num){
        const r=el('tr');
        r.append(el('td','',name),el('td','',L.fmt(num)),el('td','',n?L.percent(num/n):'–'));t.append(r);
      }
      add(event(s),hits);add(s.id==='monty'?'Bli vinn':'Ikkje treff',n-hits);
      if(preset){
        t.prepend(el('caption','','Fordeling etter rette hovudtal og '+preset.extraLabel.toLowerCase()));
        for(const main of range(s.v[1]+1))for(const extra of range(preset.extraCount+1)){
          const key=main+'+'+extra;
          if(preset.extraPool||main<s.v[1]||extra===0)
            add(main+' + '+extra+' rette',extraBins[key]||0);
        }
      }else if(['die','dice','wheel','numbers','shuffle'].includes(s.id)){
        const [a,b]=s.v;
        t.append(Object.assign(el('caption'),{textContent:'Treff og fordeling av utfall'}));
        const outcomes={die:6,dice:a+5,wheel:3,numbers:b+1,shuffle:a+1}[s.id];
        for(const i of range(outcomes)){
          const key=s.id==='die'?i+1:s.id==='dice'?i+2:i;
          add(s.id==='wheel'?['Raud','Blå','Gul'][i]:s.id==='shuffle'?i+' på same plass':s.id==='numbers'?i+(i===1?' rett':' rette'):key,bins[key]||0);
        }
      }
      const content=box('lab-panel',n>1?L.graph(s):p('Grafen kjem etter to forsøk.'),t);
      if(s.id==='walk')content.prepend(L.walkChart(s));
      const bars=L.bars(s);if(bars)content.append(bars);
      if(s.show){
        if(['bowl','cards'].includes(s.id)){
          const tree=L.tree(s);if(tree)content.append(tree);
        }
        if(['shuffle','numbers'].includes(s.id))content.append(L.scaling(s));
        else content.append(L.hundred(s.model.p));
      }
      return fold('Graf og tabell',content);
    }
    function card(s,i){
      const {id,v,data,show}=s;
      const preset=id==='numbers'?L.numberPreset(v):null;
      const title=button('Byt forsøk '+label(i),()=>{editing=i;render();host.querySelector('.rack').scrollIntoView({block:'nearest'});},'compact');
      const name=h(label(i)+' · '+(preset?.name??names[id][0])+' · '+event(s));
      const presets=id==='numbers'?row(...L.lotteryPresets.map(option=>
        select(option.name,()=>s.change(option.values),preset===option)),
        preset?button('Fri taltrekking',()=>s.change(defaults.numbers),'compact'):null):null;
      const details=preset?null:fold('Innstillingar for '+label(i),L.settings(s,s.change));
      const [a,b,c,d]=v;
      const summary={walk:a+' steg · like stor sjanse til begge sider',bowl:a+' raude · '+b+' blå · '+c+' trekk '+(d?'med':'utan')+' tilbakelegging',
        cards:a+' trekk '+(b?'med':'utan')+' tilbakelegging',bag:'10 kuler · med tilbakelegging',
        dice:'6 og '+a+' sider',die:'6 sider',wheel:'Raud '+a+' · Blå '+b+' · Gul '+c,coin:show?a+' % sjanse for kron':'To sider',
        monty:a+' dører · verten opnar berre tomme dører',numbers:b+' av '+a,shuffle:a+' ulike kort'}[id];
      const {n,hits}=data;
      const fill=el('i');fill.style.width=(n?100*hits/n:0)+'%';
      const mark=el('b');mark.style.left=s.model.p*100+'%';
      const track=box('bar-track',fill,show?mark:null);
      const metric=box('board-metrics',
        box('theory',bold('Teori'),p(show?L.fraction(s.model)+' · '+L.percent(s.model.p):'Skjult')),
        box('actual',bold('Observert'),el('p','observed',n?L.fmt(hits)+' / '+L.fmt(n)+' · '+L.percent(hits/n):'Ikkje køyrt')));
      const reveal=button(show?'Skjul teori':id==='bag'?'Opne posen':'Vis teori',()=>{s.show=!show;render();},'compact');
      // Keep the matrix in the expandable analysis area on a two-column board.
      const scene=L.scene(s);
      if(id==='walk'&&remaining)scene.querySelectorAll('button').forEach(b=>b.disabled=true);
      const chart=dataPanel(s);
      if(id==='dice'&&show){
        const matrix=scene.querySelector('.matrix');
        chart.lastChild.prepend(...[...scene.children].slice([...scene.children].indexOf(matrix)));
      }
      if(remaining&&active().includes(s)){
        for(const b of scene.querySelectorAll('button'))b.disabled=true;
      }
      const actions=row(title,reveal);
      const lotteryRule=preset?p(v[1]+' av '+v[0]+' hovudtal · '+(preset.extraPool?
        preset.extraCount+' av '+preset.extraPool+' '+preset.extraLabel.toLowerCase():
        '1 tilleggstal frå dei '+(v[0]-v[1])+' tala som står att')+'. Simulering utan pengar.'):null;
      const slot=panel(name,actions,presets,scene,lotteryRule??p(summary),metric,
        show&&preset&&!preset.extraPool?p('Sjanse for 6 rette og tilleggstalet · '+L.fraction(L.ratio(b,L.choose(a,b)))):null,track,box('ends','0 %',bold('50 %'),bold('100 %')),
        id==='monty'&&n?p('Byt · '+hits+'     Bli · '+(n-hits)):null,
        id==='monty'&&s.pending?p('Vel om du vil byte før du køyrer fleire rundar.'):null,
        details,chart);
      slot.classList.add('board-slot');
      slot.dataset.slot=label(i);
      metric.setAttribute('aria-live','polite');
      slot.setAttribute('aria-label','Forsøk '+label(i));
      s.root=slot;
      s.animate=false;
      return slot;
    }
    function controls(){
      const disabled=remaining>0;
      const targets=dual?row(...[0,1,2].map(i=>select(label(i),()=>{selected=i;render();},selected===i,disabled))):null;
      const options=row(...sizes.map(n=>select(L.fmt(n),()=>{count=n;custom=false;render();},!custom&&count===n,disabled)));
      options.append(select('Vel tal',()=>{custom=true;render();host.querySelector('.custom-size').focus();},custom,disabled));
      const runButton=button(timer?'Pause':remaining?'Hald fram':'Køyr '+L.fmt(count),()=>{
        if(timer){stop();render();}else run();
      },'primary');
      runButton.disabled=active().some(s=>s.pending);
      if(custom){
        const input=el('input','vp-input custom-size');
        Object.assign(input,{type:'number',min:1,max:100000,step:1,value:count,required:true,disabled});
        input.setAttribute('aria-label','Tal forsøk frå 1 til 100 000');
        input.oninput=()=>{
          runButton.disabled=!input.validity.valid||active().some(s=>s.pending);
          if(input.validity.valid){
            count=Number(input.value);
            runButton.textContent='Køyr '+L.fmt(count);
          }
        };
        options.append(input);
      }
      const hidden=active().some(s=>s.show);
      return panel(row(targets,options,runButton,el('strong','pending',remaining?L.fmt(remaining)+' att':'')),
        row(button(hidden?'Skjul teori for valde':'Vis teori for valde',()=>{
          for(const s of active())s.show=!hidden;render();
        },'quiet'),button('Nullstill '+(selected===2?'begge':label(selected)),()=>{
          cancel();for(const s of active())s.reset();render();
        },'quiet'),remaining?button('Stopp',()=>{cancel();render();},'quiet'):null));
    }
    function render(){
      const prev=document.activeElement;
      const key=b=>b.getAttribute('aria-label')||b.textContent;
      const focus=host.contains(prev)?key(prev):null;
      const wasRun=prev?.closest('.commands')&&prev.classList.contains('vp-button--primary');
      const slot=prev?.closest('.board-slot')?.dataset.slot;
      const opened=[...host.querySelectorAll('.board-slot')].map(c=>[...c.querySelectorAll('details[open]')].map(d=>d.firstChild.textContent));
      const rack=box('rack');
      for(const [i,id] of Object.keys(names).entries()){
        const pick=select(titles[i],()=>change(editing,id),slots[editing].id===id);
        pick.prepend(id==='walk'?L.walkIcon():art(id));rack.append(pick);
      }
      const top=panel(row(bold('Vel forsøk '+label(editing)),button(dual?'Vis berre A':'Vis A og B',()=>{
        cancel();dual=!dual;editing=0;selected=dual?2:0;render();
      }),button('Del oppsett',share,'tool'),nav('Undervisning','undervisning','graduationCap'),
        button(document.fullscreenElement?'Avslutt fullskjerm':'Fullskjerm',async()=>{
          try{
            if(document.fullscreenElement)await document.exitFullscreen();
            else await document.documentElement.requestFullscreen();
            render();
          }catch{Vy.toast('Nettlesaren støttar ikkje fullskjerm her.');}
        },'quiet')),rack);
      const pair=box(dual?'board-pair':'single-slot',...slots.slice(0,dual?2:1).map(card));
      const commands=controls();
      commands.classList.add('commands');
      host.replaceChildren(top,commands,pair);
      pair.querySelectorAll('.board-slot').forEach((c,i)=>{
        for(const d of c.querySelectorAll('details'))d.open=opened[i]?.includes(d.firstChild.textContent)||false;
      });
      if(wasRun)commands.querySelector('.vp-button--primary').focus({preventScroll:true});
      else if(focus){
        const scope=slot?host.querySelector('[data-slot="'+slot+'"]'):host;
        [...scope?.querySelectorAll('button,input,summary')||[]].find(b=>key(b)===focus)?.focus({preventScroll:true});
      }
    }
    render();
    return cancel;
  }
  Object.assign(L,{openBoard,decodeBoard:decode});
})(Lab);
