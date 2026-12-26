(function(L){
  'use strict';
  const {range,box,row,panel,p,h,bold,el,art,button,fold,slider,fmt,percent,fraction,line,hundred}=L;
  function graph(s){
    const {data,show,model}=s;
    const canvas=el('canvas');
    canvas.width=1050; canvas.height=240;
    canvas.setAttribute('role','img');
    canvas.setAttribute('aria-label','Treffdel etter '+data.n+' forsøk er '+percent(data.hits/data.n));
    const ctx=canvas.getContext('2d');
    ctx.lineWidth=3;
    for(const f of [0,.25,.5,.75,1]){
      ctx.strokeStyle='#d6ceba';
      ctx.beginPath();ctx.moveTo(0,230-220*f);ctx.lineTo(1050,230-220*f);ctx.stroke();
    }
    if(show){
      ctx.setLineDash([13,7]);ctx.strokeStyle='#94380e';
      ctx.beginPath();ctx.moveTo(0,230-220*model.p);ctx.lineTo(1050,230-220*model.p);ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.strokeStyle='#005650';ctx.lineWidth=5;ctx.beginPath();
    for(const [n,f] of data.points)ctx.lineTo((n-1)/Math.max(1,data.n-1)*1050,230-220*f);
    ctx.lineTo(1050,230-220*data.hits/data.n);ctx.stroke();
    return box('chart',bold('Treffdel'+(show?' · stipla linje viser modellen':'')),p('100 %'),canvas,
      box('ends','0 %',bold(data.n+' forsøk')));
  }
  function bars(s){
    const {id,v,data,show}=s,[a,b]=v;
    let labels;
    if(id==='dice')labels=range(a+5).map(i=>i+2);
    else if(id==='numbers')labels=range(b+1);
    else if(id==='die')labels=range(6).map(i=>i+1);
    else return null;
    const chart=box('bars');
    for(const n of labels){
      const weight=id==='dice'?Math.min(6,n-1,7+a-n):1;
      const column=box('bar');
      column.dataset.sum=n;
      if(show&&id==='dice')column.append(box('stack',...range(weight).map(()=>box('block'))));
      if(data.n){
        const fill=box('fill');
        fill.style.height=(data.bins[n]||0)/data.n*100+'%';
        column.append(bold(data.bins[n]||0),box('shaft',fill));
      }
      const label=id==='dice'?button(n,()=>s.change([a,n]),'compact','Vel sum '+n):bold(n);
      if(id==='dice')label.setAttribute('aria-pressed',n===b);
      column.append(label);
      chart.append(column);
    }
    return box('lab-panel',bold(id==='numbers'?'Tal forsøk etter kor mange rette du fekk':id==='die'?'Kast per tal':'Kast per sum'),
      show&&id==='dice'?p('Kvar kloss er eitt terningpar frå tabellen. Vel ei søyle for å finne para.'):null,
      chart);
  }
  function buildBars(s){
    const root=s.root||document;
    const bars=root.querySelector('.bars');
    if(!bars)return;
    bars.scrollIntoView({block:'center'});
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const next={};
    for(const cell of root.querySelectorAll('.matrix .sum')){
      const n=cell.dataset.sum;
      const tiles=bars.querySelectorAll('[data-sum="'+n+'"] .block');
      const index=next[n]||0;
      next[n]=index+1;
      const tile=tiles[index],from=cell.getBoundingClientRect(),to=tile.getBoundingClientRect();
      tile.animate([{transform:'translate('+(from.x-to.x)+'px,'+(from.y-to.y)+'px)',opacity:.2},
        {transform:'none',opacity:1}],{duration:750,delay:index*110,fill:'backwards',easing:'ease-out'});
    }
  }
  function tree(s){
    const [r,n,k,replace]=L.population(s.id,s.v);
    if(k!==2)return null;
    const label=s.id==='cards'?'hjarter':'raud';
    const children=[true,false].map(hit=>{
      const first=hit?r:n-r, left=r-(!replace&&hit?1:0), total=n-(replace?0:1);
      return panel(bold((hit?'':'Ikkje ')+label+' · '+first+'/'+n),
        first?box('branch',p('↳ '+label+'  '+left+'/'+total),p('↳ Anna  '+(total-left)+'/'+total)):p('Umogleg grein'));
    });
    return box('lab-panel',bold('Første trekk → andre trekk'),box('twins',...children),
      p(r===0?'Ingen treff er moglege.':r+'/'+n+' × '+(r-(replace?0:1))+'/'+(n-(replace?0:1))+' = '+s.model.simple));
  }
  function guide(s){
    const [r,n,k]=L.population(s.id,s.v);
    const steps=['Tel kulene','Sorter','Brøk','Prosent'];
    const content=box('lab-panel');
    let mark=s.step;
    if(mark===0||mark===1){
      const order=mark?range(n):s.order;
      content.append(row(...order.map(i=>art(i<r?'red':'blue'))),
        p(mark?'Tel dei raude først. Tel så alle kulene.':'Alle '+n+' kulene har like stor sjanse til å bli trekte.'));
    }else if(mark===2){
      const strip=box('strip',...range(n).map(i=>box(i<r?'fav':'other')));
      content.append(strip,bold(r+' raude av '+n+' kuler'),p('Teljaren er '+r+'. Nemnaren er '+n+'.'));
    }else{
      const t=L.ratio(r,n);
      const decimalExact=(r*10000)%n===0;
      const pct=percent(t.p);
      const decimal=fmt(t.p);
      const equivalent=decimalExact
        ? fraction(t)+' = '+decimal+' = '+pct
        : fraction(t)+' ≈ '+decimal+' = '+fmt(Math.round(t.p*10000)/100)+' %';
      content.append(bold(equivalent),
        hundred(t.p),line(t.p),p('Éi heil rute svarar til eitt prosentpoeng. Ei rute kan òg vere delvis fylt.'));
    }
    const prev=button('Førre',()=>{s.step--;s.render();});
    prev.disabled=!mark;
    return panel(h('Vis meg samanhengen'),k===2?p('Her ser vi på første trekk. Sjå treet nedanfor for begge trekka.'):null,
      bold((mark+1)+' av 4 · '+steps[mark]),content,
      row(prev,button(mark===3?'Ferdig':'Neste',()=>{s.step=mark===3?-1:mark+1;s.render();},'positive')));
  }
  function scaling(s){
    const chance=s.model.p, n=10**s.exponent;
    const probability=-Math.expm1(n*Math.log1p(-chance));
    const scale=line(1+Math.log10(chance)/70);
    scale.firstChild.classList.add('log-scale');
    scale.lastChild.replaceChildren('10⁻⁷⁰',bold('1'));
    return fold('Kor sjeldan er det?',
      p('Sannsyn i eitt forsøk på ein logaritmisk skala. Mellom to strekar blir sannsynet ti gonger så stort.'),
      scale,slider('Tenkt tal forsøk · 10 opphøgd i',s.exponent,70,x=>{s.exponent=x;s.render();},''),
      bold('Reknedøme med 10^'+s.exponent+' uavhengige forsøk'),
      p('Minst eitt treff · 1 − (1 − p)ᴺ. Sannsynet er '+(probability===1&&chance<1?'≈ 100 %':percent(probability))),
      p('Venta tal treff · N × p ≈ '+(n*chance).toExponential(3).replace('.',',')+'. Dette er ei utrekning. Ingen ekstra forsøk er køyrde.'));
  }
  function metric(label,main,extra,value){
    return panel(bold(label),el('strong','metric',main),p(extra),value==null?null:line(value));
  }
  function results(s){
    const {id,v,data,model,show,guess}=s;
    const group=box('lab-panel');
    const f=data.n?data.hits/data.n:null;
    group.append(box('metrics',metric('Det du trudde',guess===null?'Uvisst':guess+' %','',guess===null?null:guess/100),
      metric('I modellen',show?percent(model.p):'Skjult',show?fraction(model):'',show?model.p:null),
      metric('I serien',f===null?'Ikkje køyrt':percent(f),data.n?data.hits+' treff av '+data.n+' forsøk':'',f)));
    if(data.n){
      group.append(bold('Siste '+data.recent.length+' forsøk · hake tyder treff'),
        row(...data.recent.map(x=>el('span',x?'yes':'no',x?'✓':'–'))));
      if(show){
        const diff=(f-model.p)*100;
        group.append(p('Venta tal treff ≈ '+(data.n*model.p<0.0001&&model.p>0?(data.n*model.p).toExponential(3).replace('.',','):fmt(data.n*model.p))+
          '. '+(Math.abs(diff)<0.0001?'Treffdelen ligg svært nær modellen.':fmt(Math.abs(diff))+' prosentpoeng '+(diff>0?'over':'under')+' modellen.')+
          (!data.hits&&model.p>0?' Ingen treff enno. Hendinga er framleis mogleg.':'')));
      }
      if(data.n>=2)group.append(graph(s));
    }
    if(show && id==='shuffle'&&v[0]===3){
      const orders=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];
      group.append(bold('Alle seks rekkjefølgjene'),box('tasks',...orders.map(order=>{
        const r=row(...order.map(L.card));
        if(order.join()===data.last?.cards.join())r.classList.add('picked');
        return r;
      })));
    }
    if(show && id==='numbers'&&v[0]===5&&v[1]===2){
      group.append(bold('Alle ti para'),row(...range(5).flatMap(i=>range(4-i).map(j=>el('span','token'+(!i&&!j?' picked':''),(i+1)+' og '+(i+j+2))))));
    }
    if(data.n||show){
      const chart=bars(s);if(chart)group.append(chart);
    }
    if(id==='monty'){
      group.append(box('twins',panel(bold('Bli'),p((data.n-data.hits)+' av '+data.n),show?bold('1/'+v[0]):null),
        panel(bold('Byt'),p(data.hits+' av '+data.n),show?bold(model.raw):null)),
        p('Begge strategiane bruker dei same rundane. Vi tel byte som treff når førstevalet var feil.'));
      if(show)group.append(p('Førstevalet treff i éi av '+v[0]+' like sannsynlege plasseringar. I alle dei andre må verten la premiedøra stå att.'));
    }
    if(show){
      if(['bowl','cards'].includes(id)){
        const t=tree(s);if(t)group.append(t);
      }
      if(id==='shuffle'&&s.seed!==null)group.append(p('Fast frø gir ei øvingsrekkje. Dei 32 bitane i frøet kan ikkje dekkje alle rekkjefølgjene av 52 kort. Vel tilfeldig serie for fri stokking.'));
      if(id==='shuffle')group.append(p(v[0]+'! rekkjefølgjer. Vi samanliknar med éi bestemt rekkje. Modellen føreset like sannsynlege stokkingar. Nettlesaren etterliknar dette med tilfeldige tal og Fisher–Yates.'));
      if(id==='numbers')group.append(p('C('+v.join(', ')+') = '+L.choose(...v)+' ulike utval. Berre eitt gir alle rette.'));
      if(['shuffle','numbers'].includes(id))group.append(scaling(s));
      else group.append(fold('Vis hundrerutenett',box('twins',panel(bold('Modell'),hundred(model.p)),f===null?null:panel(bold('Serie'),hundred(f)))));
    }
    return group;
  }
  Object.assign(L,{guide,results,metric,buildBars,graph,bars,tree,scaling});
})(Lab);
