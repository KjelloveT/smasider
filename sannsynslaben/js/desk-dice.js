(function(L,D){
  'use strict';
  const {el,box,range,bold,p,fmt,art}=L;
  const {line,pair,area,subtitle,action,choice,prompt,equivalent,chances}=D;
  function face(n,blue=false,sides=6){
    const f=L.dieFace(n,sides);
    f.classList.add(blue?'desk-blue':'desk-red');
    f.setAttribute('aria-hidden','true');return f;
  }
  function toss(m,s,manual=true){
    const two=s.id==='dice',sides=two?s.v[0]:6;
    const cards=s.built||s.data.last?.cards;
    const start=two?[2,5]:[3];
    const pick=i=>{
      const next=[...(cards||start)];next[i]=next[i]%(i?sides:6)+1;s.built=next;m.refresh();
    };
    const faces=box('desk-faces');
    if(cards){
      for(const [i,n] of cards.entries()){
        const f=L.solids.die(n,i?'blue':'red',i?sides:6);
        if(i)faces.append(bold('+'));
        if(manual&&!m.job){
          const b=action('',()=>pick(i),'quiet',null,'die-'+i);
          b.className='desk-face-button';
          b.setAttribute('aria-label',(i?'Blå':'Raud')+' terning viser '+n+'. Byt tal utan å kaste');
          b.append(f);faces.append(b);
        }else faces.append(f);
      }
    }else if(sides===8)faces.append(L.solids.die(2),bold('+'),L.solids.die(5,'blue',8));
    else faces.append(art(s.id));
    const result=cards?cards.join(' + ')+(two?' = '+(cards[0]+cards[1]):''):'';
    const surface=area('wood',cards?bold(s.built?'Laga av dykk · tel ikkje i serien':'Siste kast · les av toppen'):null,faces,
      cards?L.solids.result(subtitle(result)):bold(two?'Raud har 6 sider · Blå har '+sides:'Seks like sannsynlege sider'),
      manual&&!m.job?s.built?line(action('Tilbake til kasta',()=>{s.built=null;m.refresh();},'quiet','undo'),
        two?action('Finn paret',()=>{s.explore(cards[0]+cards[1]);},'tool'):null):
        action(two?'Lag eit terningpar':'Vel ei side',()=>{s.built=[...(cards||start)];m.refresh();},'quiet','grid3x3'):null,
      s.built?p('Trykk på ein terning for å endre talet.'):null);
    surface.classList.add('desk-vessel');return surface;
  }
  function distribution(m,s,allow=true){
    const two=s.id==='dice',[a,b]=s.v,{n,bins}=s.data,goal=two?b:a;
    if(!n)return prompt('Giss før de kastar.',two?'Kor mange ulike terningpar kan gi '+goal+'?':'Må vi få alle seks tala på seks kast?');
    const tally=range(two?a+5:6).map(i=>bins[i+(two?2:1)]||0);
    const bars=box('desk-columns');
    const high=Math.max(...tally);
    for(const [i,count] of tally.entries()){
      const name=i+(two?2:1);
      const fill=el('i');fill.style.height=100*count/high+'%';
      const column=box('desk-bin'+(name===goal?' is-target':''),bold(fmt(count)),box('desk-height',fill),bold(name));
      if(high>=100||n>=100&&tally.length>6)column.classList.add('long');
      bars.append(column);
    }
    bars.setAttribute('role','img');
    bars.setAttribute('aria-label',tally.map((t,i)=>(two?'Sum ':'Talet ')+(i+(two?2:1))+', '+fmt(t)+' kast').join('. '));
    return area('sky',subtitle((two?'Summane i ':'Tala i ')+fmt(n)+' kast'),bars,
      bold((two?'Sum ':'Talet ')+goal+' kom i '+fmt(s.data.hits)+' av '+fmt(n)+' kast.'),
      allow&&s.show?chances(s,'Treffdel'):null);
  }
  function sumSelect(s){
    const select=el('select','vp-input');
    select.setAttribute('aria-label','Vel sum');
    for(let i=2;i<=s.v[0]+6;i++){
      const opt=el('option','', 'Sum '+i);opt.value=i;opt.selected=s.goal===i;select.append(opt);
    }
    select.onchange=()=>s.explore(Number(select.value));return select;
  }
  function mark(m,s,key){
    if(s.marks.includes(key))s.marks=s.marks.filter(x=>x!==key);
    else s.marks.push(key);
    m.refresh();
  }
  function matrix(m,s,reveal=false,tiny=false){
    const sides=s.v[0],grid=box('desk-matrix');
    grid.style.setProperty('--cols',sides+1);
    grid.append(bold('+'),...range(sides).map(i=>face(i+1,true,sides)));
    for(let i=1;i<=6;i++){
      grid.append(face(i));
      for(let j=1;j<=sides;j++){
        const key=i+'-'+j,hit=i+j===s.goal;
        const tile=reveal?el('span','desk-square',tiny?'':i+j):choice(i+j,()=>mark(m,s,key),s.marks.includes(key));
        if(!reveal){
          tile.dataset.key='pair-'+key;
          tile.setAttribute('aria-label','Raud '+i+' og blå '+j+' gir '+(i+j));
        }
        if(reveal){
          tile.classList.add('sum');tile.dataset.sum=i+j;
          if(hit)tile.classList.add('is-hit');
        }
        if(!reveal&&s.hint>1&&hit&&i===D.markedPairs([sides,s.goal])[0][0])tile.classList.add('is-hint');
        grid.append(tile);
      }
    }
    if(reveal){
      grid.classList.add('matrix');
      grid.setAttribute('role','img');
      grid.setAttribute('aria-label','Para som gir '+s.goal+' er '+D.markedPairs([sides,s.goal]).map(x=>x.join(' og ')).join(', '));
    }
    return grid;
  }
  function pairs(m,s){
    const v=[s.v[0],s.goal],model=L.theory('dice',v);
    const targets=D.markedPairs(v),keys=targets.map(x=>x.join('-')),correct=s.marks.filter(x=>keys.includes(x)).length;
    const first=targets[0],observed=s.data.bins[s.goal]||0,chosen=s.marks.length;
    const choose=m.screen==='class'?bold('Finn para for sum '+s.goal):line(bold('Finn para for'),sumSelect(s));
    const status=chosen?'De har merkt '+chosen+(chosen===1?' rute.':' ruter.'):'Peik på rutene der tala gir '+s.goal+' til saman.';
    const hints=['Sjå på éi rad om gongen. Kva må den blå terningen vise?',
      'Finn rada for raud '+first[0]+'. '+s.goal+' − '+first[0]+' = '+first[1]+'. Sjå etter den merkte ruta.',
      'Byrj med '+first.join(' + ')+'. Gå éi rad ned og éi rute mot venstre så lenge det går.'];
    const result=s.peek?area('mint',choose,subtitle(targets.length+' av '+6*v[0]+' par gir '+s.goal),equivalent(model),
      chosen?p(correct===chosen&&correct===keys.length?'De fann alle para!':
        'De fann '+correct+' av '+keys.length+' par.'+(chosen>correct?' Sjekk også dei '+(chosen-correct)+' andre merka.':'')):null,
      s.data.n?area('sky',bold('Kasta våre · sum '+s.goal),p(fmt(observed)+' av '+fmt(s.data.n)+' kast · '+D.percent(observed,s.data.n))):null,
      action('Finn para sjølve',()=>{s.peek=false;m.refresh();},'quiet','grid3x3')):
      area('sky',choose,subtitle(status),
        s.hint?p(hints[s.hint-1]):null,
        line(s.hint<3?action(s.hint?'Meir hjelp':'Hint',()=>{s.hint++;m.refresh();},'quiet','lightbulb','hint'):null,
          chosen?action('Fjern merka',()=>{s.marks=[];m.refresh();},'quiet','undo'):null),
        D.primary('Vis alle para',()=>{s.peek=true;m.refresh();}));
    return pair(area('wood',matrix(m,s,s.peek),p('Raud til venstre · Blå øvst')),result);
  }
  // Fritt val av gunstige sider er ei undersøking av kasta vi alt har.
  function sides(m,s){
    const faces=box('desk-sides');
    let hits=0;
    for(let i=1;i<=6;i++){
      const chosen=s.marks.includes(i);
      const b=choice('',()=>{s.peek=false;mark(m,s,i);},chosen);
      b.dataset.key='side-'+i;b.setAttribute('aria-label','Side '+i);
      b.append(face(i),bold(i));faces.append(b);
      if(chosen)hits+=s.data.bins[i]||0;
    }
    const n=s.marks.length;
    return pair(area('wood',faces,p('Vel éi eller fleire sider. Trykk igjen for å fjerne eit val.')),
      area(s.peek?'mint':'sky',subtitle(n+' av seks sider er merkte'),
        line(action('Partal',()=>{s.marks=[2,4,6];s.peek=false;m.refresh();},'tool'),
          action('Fjern merka',()=>{s.marks=[];s.peek=false;m.refresh();})),
        s.peek?equivalent(L.ratio(n,6)):D.primary('Vis sjansen',()=>{s.peek=true;m.refresh();}),
        s.data.n?bold('Merkt side i '+fmt(hits)+' av '+fmt(s.data.n)+' kast.'):p('Kva sider kan vi velje for å få ein halv?')));
  }
  function grid(m,s){
    return s.id==='dice'?pairs(m,s):sides(m,s);
  }
  function model(s){
    const two=s.id==='dice';
    return area('mint',bold(two?'Sjansen for sum '+s.v[1]:'Sjansen for '+s.v[0]),
      two?matrix(null,{v:s.v,goal:s.v[1]},true):line(...range(6).map(i=>{
        const f=face(i+1);if(i+1===s.v[0])f.classList.add('is-hit');return f;
      })),equivalent(s.model));
  }
  D.dice={toss,distribution,matrix,grid,model,face};
})(Lab,Lab.desk);
