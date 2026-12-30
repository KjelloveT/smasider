/* Elevane sine konstruksjonar lever i study. Berre tilfeldige forsøk går til data. */
(function(L,D){
  'use strict';
  const {el,box,bold,p,fmt}=L;
  const {area,stack,line,spread,action,subtitle}=D;
  const stations={};
  const colour=['Raud','Blå','Gul'];
  const verbs={
    coin:['Kast mynten','Kast','kast'],wheel:['Snurr hjulet','Snurr','snurr'],bag:['Trekk éi kule','Trekk','trekk'],
    cards:['Trekk eitt kort','Trekk','trekk'],monty:['Spel automatisk','Spel','rundar'],
    walk:['Prøv ein tur','Prøv','turar'],shuffle:['Stokk korta','Stokk','stokkingar'],numbers:['Trekk tala','Trekk','trekningar']
  };
  function commands(s){
    if(s.id==='cards'&&s.v[0]===2)return ['Trekk to kort','Prøv','kortpar'];
    return verbs[s.id];
  }
  function select(m,s,prop,value){
    return ()=>{s.study[prop]=value;m.refresh();};
  }
  function helpers(m,s,hints){
    const level=s.study.help||0;
    return stack(level?p(hints[level-1]):null,level<hints.length?line(
      action(level?'Meir hjelp':'Hint',select(m,s,'help',level+1),'quiet','lightbulb','hint')):null);
  }
  function sequence(symbols,render){
    const row=box('studio-trail',...symbols.map(render));
    row.setAttribute('role','list');
    for(const item of row.children)item.setAttribute('role','listitem');
    return row;
  }
  function colourTile(i){
    const tile=el('span','wheel-part wheel-part-'+i,colour[i][0]);
    tile.setAttribute('aria-label',colour[i]);return tile;
  }
  function tally(values){
    return [0,1,2].map(k=>values.filter(i=>i===k).length);
  }
  function changeCount(label,n,min,max,set){
    const button=step=>{
      const name=(step>0?'Auk ':'Mink ')+label;
      const b=action(step<0?'−':'+',()=>set(n+step),'quiet',null,name);
      b.setAttribute('aria-label',name);
      b.disabled=n+step<min||n+step>max;
      return b;
    };
    return spread(bold(label),line(button(-1),bold(n),button(1)));
  }
  function picture(m,s){
    const scene=stations[s.id].picture;
    const view=scene?scene(m,s):L.scene(s);
    const stage=area('wood',view);
    stage.classList.add('studio-stage');
    const finished=s.id==='monty'&&m.screen==='class'&&s.data.n>=D.lessons.monty.count;
    if(m.job||finished)for(const b of stage.querySelectorAll('button,input,select'))b.disabled=true;
    return stage;
  }
  function results(m,s){
    const {id,data:{n,hits,last}}=s,topic=stations[id];
    if(s.pending)return area('sky',subtitle('Vil du byte eller bli?'),
      p('Verten veit kvar premien er. Han opnar berre tomme dører du ikkje valde.'),
      p('Vel «Bli» eller «Byt» ved dørene.'));
    if(!n)return D.prompt(topic.ask,topic.tip);
    const detail=topic.record?.(s,last);
    const count=topic.count(s);
    return area('sky',detail,subtitle(count+' · '+fmt(hits)+' av '+fmt(n)),D.chances(s,'Delen treff'),
      s.show&&!hits&&s.model.p>0?p('Ingen treff enno. Det er framleis mogleg å få treff.'):null);
  }
  function introduction(s){
    return stations[s.id].question(s);
  }
  function investigate(m,s){
    return stations[s.id].work(m,s);
  }
  function editPreview(m,s){
    const entry=stations[s.id];
    if(entry.editor)return entry.editor(m,s);
    const preview=picture(m,s);
    if(s.id==='monty')for(const door of preview.querySelectorAll('.doors button'))door.disabled=true;
    return D.pair(preview,area('sky',subtitle(entry.edit),L.settings(s,s.change)));
  }
  function spin(disc,index,n,ms){
    const angle=360*(index+.5)/n;
    const upright=degrees=>'translate(-50%,-50%) rotate('+degrees+'deg)';
    disc.style.transform='rotate(-'+angle+'deg)';
    const timing={duration:ms,easing:'ease-out'};
    if(ms)disc.animate([{transform:'rotate(-720deg)'},{transform:disc.style.transform}],timing);
    for(const label of disc.querySelectorAll('.sector')){
      label.style.transform=upright(angle);
      if(ms)label.animate([{transform:upright(720)},{transform:label.style.transform}],timing);
    }
  }
  function animateTrial(root,s,ms){
    const stage=root.querySelector('.studio-stage');
    if(!stage)return;
    const animate=(n,frames,delay=0)=>n?.animate(frames,{duration:ms*.82-delay,delay,easing:'ease-in-out'});
    if(s.id==='bag'){
      const ball=stage.querySelector('.studio-out');
      animate(ball,[{transform:'translate(-110%,25%) scale(.35)',opacity:0},
        {transform:'translate(-55%,-65%)',opacity:1},{transform:'none',offset:.47},
        {transform:'none',offset:.63},{transform:'translate(-55%,-65%)',opacity:1},
        {transform:'translate(-110%,25%) scale(.35)',opacity:0}]);
    }
    if(s.id==='wheel'){
      const wheel=stage.querySelector('.disc');
      if(wheel)spin(wheel,s.data.last.x,L.paths.sum(s.v),ms*.82);
    }
    if(s.id==='coin')animate(stage.querySelector('.studio-coin'),[
      {transform:'rotateX(0)'},{transform:'translateY(-20px) rotateX(370deg)'},{transform:'rotateX(720deg)'}]);
    if(s.id==='cards'||s.id==='shuffle'||s.id==='numbers'){
      for(const [i,item] of [...stage.querySelectorAll('.studio-dealt .playing,.studio-draw .token')].entries())
        animate(item,[{transform:'translateY(-12px) rotate(-7deg)',opacity:.35},{transform:'none',opacity:1}],Math.min(i,6)*18);
    }
    if(s.id==='walk'){
      const steps=stage.querySelectorAll('.walk-map .trace');
      steps.forEach((line,i)=>line.animate([{opacity:0},{opacity:1}],{fill:'backwards',duration:ms/steps.length,delay:i*ms/steps.length}));
    }
  }
  Object.assign(D,{stations,commands,select,helpers,sequence,colourTile,tally,changeCount,colour,picture,
    studioResults:results,introduction,investigate,editPreview,animateTrial,spin});
})(Lab,Lab.desk);
