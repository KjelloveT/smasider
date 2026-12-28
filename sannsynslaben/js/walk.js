(function(L){
  'use strict';
  const {box,row,button,el,bold,p,range,fold,fmt,choose}=L;
  const position=(n,k)=>2*k-n;
  const goal=([n,k])=>'Land på plass '+position(n,k);
  const ways=(n,k)=>Number(choose(n,k));
  const sequence=turns=>turns.map(x=>x?'H':'V').join(' ');
  function coordinates(turns){
    let x=0;
    return [0,...turns.map(t=>x+=t?1:-1)];
  }
  function svg(tag,attrs){
    const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);
    return node;
  }
  // Rotate the axes for the pin board. The path always uses the recorded choices.
  function diagram([n,k,pegs],turns,counts=false,hideGoal=false){
    const unit=34,span=unit*n,margin=30;
    const w=span*2+2*margin+(pegs?0:86),h=pegs?span+100:span*2+64;
    const pic=svg('svg',{viewBox:'0 0 '+w+' '+h,'aria-hidden':true,class:'walk-map'});
    const point=(i,x)=>pegs?[w/2+unit*x,28+i*unit]:[margin+2*i*unit,span+28-x*unit];
    const dot=(i,x,r,cls)=>{
      const [cx,cy]=point(i,x);
      pic.append(svg('circle',{cx,cy,r,class:cls}));
    };
    const line=(a,b,cls)=>{
      const [x1,y1]=a,[x2,y2]=b;
      pic.append(svg('line',{x1,y1,x2,y2,class:cls}));
    };
    const text=(x,y,label,size)=>{
      const t=svg('text',{x,y,'font-size':size,'text-anchor':'middle','dominant-baseline':'central'});
      t.textContent=label;pic.append(t);
    };
    if(!pegs)line(point(0,0),point(n,0),'axis');
    for(let i=0;i<n;i++)for(let j=0;j<=i;j++){
      const x=position(i,j);
      for(const d of [-1,1])line(point(i,x),point(i+1,x+d),'edge-step');
    }
    const route=coordinates(turns);
    for(let i=1;i<route.length;i++)line(point(i-1,route[i-1]),point(i,route[i]),'trace');
    for(let i=0;i<=n;i++)for(let j=0;j<=i;j++){
      const x=position(i,j),[cx,cy]=point(i,x);
      if(i===n&&j===k)dot(i,x,22,'target');
      dot(i,x,counts?16:route[i]===x?10:5,route[i]===x?'passed':'peg');
      if(counts)text(cx,cy,hideGoal&&i===n&&j===k?'?':ways(i,j),ways(i,j)>99?15:18);
      if(i===n)text(cx+(pegs?0:56),cy+(pegs?46:0),x,Math.max(20,Math.min(36,n*4)));
    }
    if(!counts)dot(turns.length,route.at(-1),13,'ball');
    return pic;
  }
  function tree(n,k,turns,hide=false){
    const chart=diagram([n,k,1],turns,true,hide);
    const group=box('walk-tree',chart);
    const a=ways(n-1,k-1),b=ways(n-1,k);
    const hint=p('Inn til målet · '+a+' vegar frå venstre og '+b+' frå høgre.');
    if(n<5)return box('walk-view',group,hint);
    const zoom=button('Forstørr tala',()=>{
      const large=group.classList.toggle('zoomed');
      zoom.textContent=large?'Vis heile brettet':'Forstørr tala';
      if(large){
        group.tabIndex=0;
        group.scrollLeft=group.scrollWidth*(30+68*k)/(60+68*n)-group.clientWidth/2;
        group.focus({preventScroll:true});
      }else group.removeAttribute('tabindex');
    },'compact');
    group.setAttribute('role','region');
    group.setAttribute('aria-label','Vegar til kvar pinne. Bruk piltastane for å flytte utsnittet.');
    return box('walk-view',group,zoom,hint);
  }
  function walkIcon(){
    const img=diagram([4,3,1],[1,0,1,1]);
    img.classList.add('lab-art');
    return img;
  }
  function walkSettings(s,change){
    const [n,k,m]=s.v;
    const settings=box('lab-panel',bold('Vel turen'));
    for(const [label,value,lo,hi,patch] of [
      ['steg',n,2,10,d=>[n+d,Math.min(n+d,k),m]],
      ['mål',position(n,k),-n,n,d=>[n,k+d,m]]
    ]){
      const adjust=d=>{
        const b=button(d<0?'−':'+',()=>change(patch(d)),'compact',(d<0?'Mink ':'Auk ')+label);
        b.disabled=d<0?value===lo:value===hi;
        return b;
      };
      settings.append(row(adjust(-1),bold((label==='mål'?'Mål · ':'Steg · ')+value),adjust(1)));
    }
    settings.append(p('Vel ei endeplassering du kan nå. Endrar du målet eller talet på steg, startar ein ny serie.'));
    return settings;
  }
  function walkScene(s){
    const [n,k,m]=s.v,last=s.data.last,turns=last?.turns??[];
    const view=box('walk-view'),display=box('walk-view');
    const toggle=row(...['Vandring','Galtonbrett'].map((label,i)=>{
      const b=button(label,()=>{
        if(m===i)return;
        s.v=[n,k,i];s.render();
      },'compact');
      b.setAttribute('aria-pressed',m===i);
      b.setAttribute('aria-label',label);
      return b;
    }));
    const status=p('');status.setAttribute('aria-live','polite');
    function draw(i){
      const path=turns.slice(0,i),x=coordinates(path).at(-1);
      display.replaceChildren(diagram(s.v,path));
      status.textContent=i?'Steg '+i+' av '+n+' · '+sequence(path)+' · plass '+x+
        (i===n?(last.hit?' · Treff':' · Bom'):''):'Start på 0. Målet er ringen på '+position(n,k)+'.';
    }
    view.append(toggle,p(m?'Start på 0 øvst. Følg kula nedover til ein av plassane nedst.':
      'Start på 0 til venstre. Opp er eitt steg mot høgre (+1). Ned er eitt mot venstre (−1).'),display,status);
    if(last){
      const replay=L.slider('Sjå siste tur steg for steg',n,n,()=>{},' steg');
      const slider=replay.querySelector('input');
      slider.addEventListener('input',()=>draw(+slider.value));
      view.append(replay);
    }
    draw(turns.length);
    view.append(p('V = venstre · H = høgre. Kvart val er uavhengig og har 50 % sjanse kvar veg.'));
    return view;
  }
  function share(a,b){
    const t=L.ratio(a,b);
    return L.fraction(t)+(a*10000%b?' ≈ ':' = ')+fmt(t.p)+(a*1000000%b?' ≈ ':' = ')+fmt(100*t.p)+' %';
  }
  function walkChart({v:[n,k],data,show}){
    const wrap=box('walk-chart',bold('Kvar enda turane?'));
    if(!data.n&&!show){wrap.append(p('Prøv ein tur eller vis teorien for å sjå fordelinga.'));return wrap;}
    wrap.append(p('Heile breidda er 100 %. Fylte felt viser turane dine.'+(show?' Streken og brøken viser teorien.':'')));
    for(let i=0;i<=n;i++){
      const hits=data.bins[i]||0;
      const track=box('walk-track'),fill=el('i');
      fill.style.width=(data.n?100*hits/data.n:0)+'%';
      track.append(fill);
      if(show){
        const mark=el('b');
        mark.style.left=100*ways(n,i)/2**n+'%';track.append(mark);
      }
      const label=i===k?'Mål '+position(n,i):String(position(n,i));
      wrap.append(box('walk-bar'+(i===k?' chosen':''),bold(label),track,
        el('span','',(data.n?fmt(hits)+(hits===1?' tur':' turar'):'–')+(show?' · '+ways(n,i)+'/'+fmt(2**n):''))));
    }
    if(data.n)wrap.append(bold('Observert i mål · '+share(data.hits,data.n)));
    if(show){
      wrap.append(bold('Teori for målet · '+share(ways(n,k),2**n)),
        fold('Kvifor akkurat denne sjansen?',p('For å ende på '+position(n,k)+' treng du '+k+' steg mot høgre og '+(n-k)+' mot venstre.'),
          p('Kvart steg doblar talet på vegar. Etter '+n+' steg er det '+fmt(2**n)+' like sannsynlege vegar.'),
          p('Start med éin veg øvst. Legg saman tala frå dei to pinnane over kvart punkt. Ved kanten kjem berre éin veg inn.'),
          tree(n,k,[]),p('Nedste rad frå venstre · '+range(n+1).map(i=>ways(n,i)).join(', ')+'. Ringen viser målet.')));
    }
    return wrap;
  }
  // A constructed route is never recorded as a random trial.
  function walkPractice(s){
    const [n,k]=s.v,target=position(n,k),count=ways(n,k),total=2**n;
    const q=s.data.practice??={moves:[],level:0,hint:0};
    const practice=fold('Øv sjølv · bygg, tel og rekn');
    const body=practice.lastChild;
    const left=n-k;
    function render(focus){
      const i=q.level,at=coordinates(q.moves).at(-1);
      const questions=['Lag ein veg med '+n+' steg som endar på '+target+'.',
        'Kor mange ulike vegar endar på '+target+' etter '+n+' steg?',
        'Skriv sjansen som brøk for å ende på '+target+' etter '+n+' steg.'];
      const help=[
        ['To steg i kvar si retning opphevar kvarandre.','Kvar H legg til 1. Kvar V trekkjer frå 1.',
          'Bruk '+k+' H og '+left+' V. Du vel rekkjefølgja.'],
        ['Legg saman vegane inn frå kvar side. Start med éin veg øvst.',
          'Følg linjene inn til ringen. Ei manglande grein tel som null.',
          (ways(n-1,k-1))+' + '+ways(n-1,k)+' = '+count+' vegar.'],
        ['Teljar er talet på vegar til ringen. Nemnar er talet på alle vegar.',
          'To val per steg gir 2 opphøgd i '+n+' like sannsynlege vegar.',
          count+' av '+fmt(total)+' gir '+count+'/'+total+'.']
      ];
      const ask=bold(questions[i]),status=p(q.message??'');
      status.setAttribute('role','status');
      body.replaceChildren(bold('Øving '+(i+1)+' av 3 · eigen konstruksjon'),ask,
        i===1&&q.hint>=2?tree(n,k,q.moves,q.hint===2&&!q.done):diagram([n,k,1],q.moves));
      function next(){
        q.message='';q.hint=0;q.answer='';q.level++;render(true);
      }
      function report(ok){
        if(ok)q.done=true;
        else q.hint=Math.min(3,q.hint+1);
        q.message=ok?['Du fann ein veg. '+k+' H og '+left+' V gir '+target+'.',
          'Ja! '+count+' vegar har akkurat '+k+' steg til høgre.',
          'Rett! '+share(count,total)+'. Det er sjansen på ein ny tur, uansett tidlegare resultat.'][i]:'Prøv igjen.';
        render(true);
      }
      if(!i){
        body.append(bold((sequence(q.moves)||'Start')+' · plass '+at));
        if(!q.done){
          const moves=row();
          for(const [j,label] of ['Venstre','Høgre'].entries()){
            const b=button(label,()=>{
              q.moves.push(j);
              if(q.moves.length===n)report(coordinates(q.moves).at(-1)===target);
              else render(label);
            },'tool');
            b.disabled=q.moves.length===n;moves.append(b);
          }
          const undo=button('Angre steg',()=>{q.moves.pop();q.message='';render('Angre steg');},'quiet');
          undo.disabled=!q.moves.length;
          moves.append(undo);body.append(moves);
        }
      }else if(!q.done){
        const input=el('input','vp-input'),form=el('form','lab-row');
        input.setAttribute('aria-label',questions[i]);
        if(i===1)input.inputMode='numeric';
        input.placeholder=i===1?'Tal på vegar':'Brøk med /';input.maxLength=18;
        input.value=q.answer??'';
        input.oninput=()=>{q.answer=input.value;};
        const check=button('Sjekk svaret',null,'primary');check.type='submit';
        form.append(input,check);
        form.onsubmit=e=>{e.preventDefault();report(L.paths.accepts(input.value,i===1?count:[count,total]));};
        body.append(form);
      }
      body.append(status);
      if(q.done){
        if(i<2)body.append(button('Neste øving',()=>{q.done=false;next();},'primary'));
        else body.append(button('Ny tur å løyse',()=>{
          const size=n===10?3:n+1;
          s.change([size,L.randomInt(size+1),s.v[2]]);
        },'primary'),p('Ny tur endrar oppsettet og startar ein ny serie.'));
      }else{
        if(q.hint)body.append(p('Hint '+q.hint+' av 3 · '+help[i][q.hint-1]));
        if(q.hint<3)body.append(button(q.hint?'Neste hint':'Hint',()=>{q.hint++;render(true);},'quiet'));
      }
      if(focus){
        const buttons=[...body.querySelectorAll('button:not(:disabled)')];
        const dest=buttons.find(b=>b.textContent===focus)||body.querySelector('input')||buttons[0];
        dest?.focus({preventScroll:true});
        if(dest?.tagName==='INPUT')dest.select();
      }
    }
    render();
    return practice;
  }
  Object.assign(L,{walkGoal:goal,walkSettings,walkIcon,walkScene,walkChart,walkPractice,walkCoordinates:coordinates,walkDiagram:diagram,walkTree:tree});
})(Lab);
