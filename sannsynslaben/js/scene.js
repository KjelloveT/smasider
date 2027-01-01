(function(L){
  'use strict';
  const {range,box,row,p,bold,el,art,button,slider,valid,fmt}=L;
  const color=i=>i?'blue':'red';
  const suit=['♥','♠','♦','♣'];
  function card(i){
    const s=Math.floor(i/13),rank=['A',2,3,4,5,6,7,8,9,10,'J','D','K'][i%13];
    const face=el('span','playing '+(s%2?'':'heart'),rank+suit[s]);
    face.setAttribute('aria-label',rank+' '+['hjarter','spar','ruter','kløver'][s]);
    return face;
  }
  function settings(s,change){
    const {id,v}=s,[a,b,c,d]=v;
    if(id==='walk')return L.walkSettings(s,change);
    const form=box('lab-panel');
    function step(i,title){
      const control=delta=>{
        const values=v.slice();
        values[i]+=delta;
        if(id==='dice'&&i===0){
          values[0]+=delta;
          values[1]=Math.min(values[1],6+values[0]);
        }
        const btn=button(delta>0?'+':'−',()=>change(values),'compact',(delta>0?'Auk ':'Mink ')+title);
        btn.disabled=!valid(id,values);
        return btn;
      };
      form.append(box('stepper',bold(title),control(-1),bold(v[i]),control(1)));
    }
    function choice(i,opts){
      const group=row();
      for(const [val,text] of opts){
        const values=v.slice();
        values[i]=val;
        const btn=button(text,()=>change(values),'compact');
        btn.disabled=!valid(id,values);
        btn.setAttribute('aria-pressed',val===v[i]);
        group.append(btn);
      }
      form.append(group);
    }
    if(id==='bowl'){
      step(0,'Raude');step(1,'Blå');
      form.append(p('Trykk på ei kule for å byte farge. Plass til 20 kuler.'));
    }
    if(id==='cards'||id==='bowl'){
      const i=id==='cards'?0:2;
      choice(i,[[1,'Eitt trekk'],[2,'To trekk']]);
      choice(i+1,[[1,'Med tilbakelegging'],[0,'Utan tilbakelegging']]);
      form.append(p('Vi startar kvart forsøk med '+(i?'alle kulene.':'alle dei 52 korta.')));
    }
    if(id==='coin')form.append(slider('Sjanse for kron',a,100,n=>change([n])));
    if(id==='die')step(0,'Få talet');
    if(id==='dice'){step(0,'Sider på B');step(1,'Få summen');}
    if(id==='wheel'){
      step(0,'Raud');step(1,'Blå');step(2,'Gul');
      form.append(p('Del 360° i '+(a+b+c)+' like delar. Raud får '+fmt(360*a/(a+b+c))+'° etter avrunding.'));
    }
    if(id==='bag')form.append(p('Ti kuler. Trekk éi og legg henne tilbake. Kor mange trur du er raude?'),button('Ny pose',s.newBag));
    if(id==='monty'){
      choice(0,[[3,'3 dører'],[10,'10 dører'],[100,'100 dører']]);
      form.append(p('Vel ei dør. Verten veit kvar premien er og opnar berre tomme dører. Ved fleire val trekkjer verten lodd.'));
    }
    if(id==='shuffle')form.append(slider('Ulike kort',a,52,n=>change([n]),'',3),p('Vi samanliknar med den faste rekkja øvst.'));
    if(id==='numbers'&&!L.numberPreset(v)){
      step(0,'Tal i alt');step(1,'Trekk');
      form.append(button('7 av 34',()=>change([34,7])),button('2 av 5',()=>change([5,2])),p('Vi vel tala 1 til '+b+'. Rekkefølgja tel ikkje.'));
    }
    return form;
  }
  function bowl(s){
    const [r,b]=s.v,total=r+b,stage=box('glass');
    stage.append(art('glass'));
    const rows=total<=3?1:total<=7?2:total<=14?3:4;
    const size=Math.min(22,41/rows,76/Math.ceil(total/rows));
    let k=0;
    for(let j=0;j<rows;j++){
      const n=Math.ceil((total-k)/(rows-j));
      for(let i=0;i<n;i++,k++){
        const idx=s.order[k],red=idx<r;
        const ball=button('',()=>s.swap(idx),'', 'Kule '+(k+1)+(red?' er raud. Byt til blå':' er blå. Byt til raud'));
        ball.className='marble';
        ball.append(art(color(!red)));
        Object.assign(ball.style,{left:50+(i-(n-1)/2)*size*(1.14+(rows-j-1)*.12)+(j%2?2:-1)+'%',top:74-(rows-1-j)*size*1.65+(i%2?1.6:-1.6)+'%',width:size+'%'});
        ball.dataset.slot=k;
        if(s.data.last?.cards.includes(idx)){
          ball.classList.add('picked');
          if(s.animate)ball.classList.add('lifting');
        }
        stage.append(ball);
      }
    }
    const front=art('glass');
    front.classList.add('front');
    stage.append(front);
    return stage;
  }
  function dieFace(n,sides=6){
    const face=box('die-face');
    if(sides===8)face.append(bold(n));
    else {
      for(const pos of L.solids.pips[n]){
        const pip=el('i');
        pip.style.gridArea=(1+Math.floor(pos/3))+' / '+(1+pos%3);
        face.append(pip);
      }
    }
    return face;
  }
  function die(n,i,sides){
    return box('lab-panel',L.solids.die(n,i?'blue':'red',sides),L.solids.result(bold((i?'B':'A')+' · '+n)));
  }
  function matrix(s){
    const [a,b]=s.v;
    const grid=box('matrix');
    grid.style.gridTemplateColumns='repeat('+(a+1)+',1fr)';
    grid.append(bold('A/B'),...range(a).map(i=>bold(i+1)));
    for(let i=1;i<=6;i++){
      grid.append(bold(i));
      for(let j=1;j<=a;j++){
        const cell=button(i+j,()=>s.change([a,i+j]),'',i+' + '+j+' = '+(i+j));
        cell.className='sum';cell.dataset.sum=i+j;
        cell.setAttribute('aria-pressed',i+j===b);
        if(s.data.last?.cards.join()===i+','+j)cell.classList.add('picked');
        grid.append(cell);
      }
    }
    return grid;
  }
  function deal(stage,id,ms){
    if(L.reduced.matches)return;
    const results=stage.querySelectorAll(id==='shuffle'?'.after-shuffle .playing':'.studio-dealt .playing,.studio-draw .token');
    results.forEach((node,i)=>{
      const start=id==='numbers'?'translateY(-65%) rotate(-160deg) scale(.5)':
        id==='cards'?'perspective(420px) translate(-45%,-20%) rotateY(-100deg)':
          'translate('+(i%2?-75:75)+'%,-18%) rotate('+(i%2?-18:18)+'deg)';
      node.animate([{transform:start,opacity:0},{opacity:1,offset:.48},{transform:'none',opacity:1}],
        {duration:ms*.57,delay:ms*.33*i/results.length,easing:'ease-out',fill:'backwards'});
    });
  }
  function scene(s){
    const {id,v,data,show}=s,[a,b,c]=v,t=data.last;
    const stage=box('scene');
    if(id==='walk')stage.append(L.walkScene(s));
    if(id==='bowl')stage.append(bowl(s));
    if(id==='bag'){
      stage.append(art('bag'),row(...range(10).map(i=>art(color(i>=(show?s.secret:s.estimate))))));
      stage.append(show?bold(s.secret+' raude i posen. Du gjetta '+s.estimate+'.'):
        slider('Mitt forslag',s.estimate,10,x=>{s.estimate=x;s.render();},' raude'));
    }
    if(id==='cards'){
      stage.append(art('cards'),t?row(...t.cards.map(card)):bold('13 hjarter i ein stokk med 52 kort'));
      if(t)stage.lastChild.classList.add('studio-dealt');
      if(t&&a===2)stage.append(p('Etter første trekk · '+(13-(!b&&t.cards[0]<13?1:0))+' hjarter av '+(b?52:51)+' kort.'));
    }
    if(id==='coin'){
      const coin=L.solids.coin(t?.hit??true);
      stage.append(coin,L.solids.result(bold(t?(t.hit?'Kron':'Mynt'):'Kron eller mynt?')));
    }
    if(id==='die'||id==='dice'){
      if(t)stage.append(row(...t.cards.map((n,i)=>die(n,i,i?a:6))));
      else if(id==='dice'&&a===8)stage.append(row(die(2,0,6),die(5,1,8)));
      else stage.append(art(id));
      if(id==='dice'&&show)stage.append(matrix(s),p('Vel ein sum i tabellen for å starte ein ny serie.'),button('Bygg søylene',()=>L.buildBars(s)));
    }
    if(id==='wheel'){
      const end=a/(a+b+c)*360,blue=(a+b)/(a+b+c)*360;
      const disc=box('disc',bold(''));
      let start=0;
      [a,b,c].forEach((weight,i)=>{
        if(weight){
          const tag=el('span','sector',['R','B','G'][i]);
          const angle=(start+weight/2)/(a+b+c)*2*Math.PI;
          tag.style.left=(50+37*Math.sin(angle))+'%';
          tag.style.top=(50-37*Math.cos(angle))+'%';
          disc.append(tag);
        }
        start+=weight;
      });
      disc.style.background='conic-gradient(#dd553a '+end+'deg,#13768c 0 '+blue+'deg,#ffc54b 0)';
      if(t){
        const angle=-360*(t.x+.5)/(a+b+c);
        disc.style.transform='rotate('+angle+'deg)';
        const motion=s.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
        const timing={duration:900,easing:'ease-out'};
        if(motion)disc.animate([{transform:'rotate(-720deg)'},{transform:disc.style.transform}],timing);
        for(const label of disc.querySelectorAll('.sector')){
          const upright=degrees=>'translate(-50%,-50%) rotate('+degrees+'deg)';
          label.style.transform=upright(-angle);
          if(motion)label.animate([{transform:upright(720)},{transform:label.style.transform}],timing);
        }
      }
      stage.append(box('pointer'),disc,bold(t?['Raud','Blå','Gul'][t.bin]:'Snurr hjulet'));
      stage.append(p('Raud '+a+' · Blå '+b+' · Gul '+c));
    }
    if(id==='monty'){
      const d=s.pending||t,doors=box('doors'+(a>3?' many':''));
      for(let i=0;i<a;i++){
        const closed=!d||d.first===i||d.other===i;
        const door=button('',()=>s.pick(i),'compact','Dør '+(i+1));
        door.disabled=!!s.pending;
        if(closed&&a===3)door.append(art('monty'));
        door.append(bold(i+1),!closed?'Tom':!s.pending&&t?.prize===i?'Premie':d?.first===i?'Vald':'');
        if(a===3&&!L.reduced.matches&&(s.pending&&!closed||s.animate&&t?.prize===i)){
          const leaf=art('monty');
          leaf.className='door-leaf';door.append(leaf);
          leaf.animate([{transform:'rotateY(0)'},{transform:'perspective(340px) rotateY(-95deg)'}],
            {duration:510,easing:'ease-out',fill:'forwards'});
        }
        doors.append(door);
      }
      stage.append(doors);
      if(s.pending)stage.append(p('Du valde dør '+(d.first+1)+'. Dør '+(d.other+1)+' står òg att.'),
        row(button('Bli',()=>s.finish(false)),button('Byt',()=>s.finish(true),'positive')));
      else if(t)stage.append(bold('Premien låg bak dør '+(t.prize+1)+'. '+(t.hit?'Byte gav treff.':'Førstevalet gav treff.')));
    }
    if(id==='shuffle'){
      stage.append(bold('Før'),row(...range(a).map(card)));
      if(t)stage.append(bold('Etter · '+t.bin+' på same plass'),row(...t.cards.map((n,i)=>{
        const face=card(n);if(n===i)face.classList.add('picked');return face;
      })));
      else stage.append(art('shuffle'));
      if(t)stage.lastChild.classList.add('after-shuffle');
    }
    if(id==='numbers'){
      const preset=L.numberPreset(v);
      const chips=(values,limit)=>box('lab-row'+(limit==null?'':' studio-draw'),...values.map(i=>{
        const matched=i<limit;
        const chip=el('b','token'+(matched?' picked':''),i+1);
        if(matched)chip.setAttribute('aria-label',(i+1)+', rett');
        return chip;
      }));
      stage.append(art(id),bold(preset?'Fast rekkje · hovudtal':'Valde tal'),chips(range(b)));
      if(preset?.extraPool)stage.append(bold('Fast rekkje · '+preset.extraLabel.toLowerCase()),chips(range(preset.extraCount)));
      if(t){
        stage.append(bold((preset?'Siste trekk · ':'')+t.bin+(t.bin===1?' rett':' rette')+(preset?' hovudtal':'')),chips(t.cards,b));
        if(preset)stage.append(bold(preset.extraLabel+' · '+t.extraMatches+(t.extraMatches===1?' rett':' rette')),
          chips(t.extra,preset.extraPool?preset.extraCount:b));
      }
    }
    if(t&&['bowl','bag'].includes(id)){
      const red=id==='bag'?s.secret:a;
      if(id==='bowl'&&c===2)stage.append(p('Etter første trekk · '+(a-(!v[3]&&t.cards[0]<a?1:0))+' raude av '+(a+b-(v[3]?0:1))+'.'));
      stage.append(row('Siste trekk',...t.cards.map(n=>box('mini',art(color(n>=red)),n<red?'Raud':'Blå'))));
    }
    if(s.animate&&t){
      if(['die','dice','coin'].includes(id))L.solids.animate(stage);
      if(['cards','shuffle','numbers'].includes(id))deal(stage,id,680);
    }
    return stage;
  }
  Object.assign(L,{settings,scene,card,bowl,dieFace,deal});
})(Lab);
