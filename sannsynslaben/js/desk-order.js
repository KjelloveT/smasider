/* Dører, vegar og rekkjer. Vi tel ulike utfall og viser kva som tel som det same. */
(function(L,D){
  'use strict';
  const {el,box,p,bold,art,range,fmt,ratio}=L;
  const {choice,action,pair,area,line,stack,subtitle,spread,equivalent,select,helpers}=D;
  function doorExample(m,s){
    const {first=0,prize,checked}=s.study;
    const marker=key=>{
      const group=line(...range(3).map(i=>{
        const b=choice('Dør '+(i+1),select(m,s,key,i),(key==='first'?first:prize)===i);
        b.dataset.key=key+'-'+i;
        return b;
      }));
      group.setAttribute('role','group');
      group.setAttribute('aria-label',key==='first'?'Førsteval':'Premie');
      return group;
    };
    const who=i=>first===i?'Bli':'Byt';
    const example=area('wood',bold('Du valde dør '+(first+1)),box('studio-doors',...range(3).map(i=>
      stack(art('monty'),bold('Dør '+(i+1)),bold(i===prize?'Premie':i===first?'Vald':'–')))),
      prize==null?p('Flytt premien og sjå kva som løner seg.'):area('mint',subtitle(who(prize)+' vinn'),p(first===prize?
        'Du trefte med ein gong. Verten kan opne ei av dei to tomme dørene.':
        'Du valde feil. Verten må halde premiedøra stengd. Ho er den einaste du kan byte til.')));
    return pair(example,area('sky',bold('Vel di eiga dør'),marker('first'),subtitle('Kvar legg de premien?'),marker('prize'),
      checked?stack(...range(3).map(i=>spread(bold('Premie bak '+(i+1)),bold(who(i)+' vinn'))),
        p('Ved tilfeldig plassering er dei tre radene like sannsynlege.')):
        action('Vis alle tre tilfella',select(m,s,'checked',true),'positive','eye')));
  }
  function doorMath(s){
    const n=s.v[0];
    return area('mint',subtitle('Kva må til for at byte vinn?'),
      L.paths.bars('Moglege plasseringar av premien',[1,n-1],['Bli','Byt'],n),
      bold('Sjansen for å vinne ved å byte'),equivalent(s.model),
      p('Byte vinn når førstevalet var feil. Verten veit kvar premien er og opnar alltid '+(n-2)+(n===3?' tom dør.':' tomme dører.')));
  }
  D.stations.monty={
    question:()=> 'Vil de byte dør eller bli ståande?',ask:'Vel ei dør først.',tip:'Etterpå får de velje på nytt. De kan òg spele mange rundar automatisk.',
    edit:'Endre dørene',explore:'Flytt premien',count:()=> 'Byte vinn',
    record:(s,last)=>stack(s.played?.round===last?subtitle('De '+(s.played.swap?'bytte':'blei ståande')+(s.won?' og vann!':' og tapte.')):null,
      L.paths.bars('Begge strategiane i dei same rundane',[s.data.hits,s.data.n-s.data.hits],['Byt','Bli'],s.data.n),
      p('Vi tel kva som ville ha vunne, same kva de valde.')),
    math:doorMath,work:doorExample
  };

  function traceCode(turns){return turns.map(bit=>bit?'H':'V').join('');}
  function walkWork(m,s){
    const [n,k]=s.v,goal=2*k-n,q=s.study,turns=q.turns??=[],found=q.found??=[];
    const x=L.walkCoordinates(turns).at(-1),done=turns.length===n,hit=done&&x===goal;
    function move(bit){
      turns.push(bit);
      if(turns.length===n&&L.paths.sum(turns)===k&&!found.includes(traceCode(turns)))found.push(traceCode(turns));
      m.refresh();
    }
    const board=L.walkDiagram([n,k,1],turns);
    return pair(area('wood',board,bold('Plass '+x+' · '+turns.length+' av '+n+' steg'),
      bold(turns.length?traceCode(turns).split('').join(' · '):'Start på 0')),
      area(hit?'mint':'sky',subtitle(done?(hit?'Framme!':'De enda på '+x+'.'):'Finn ein veg til '+goal+'.'),
        !done?line(action('Venstre',()=>move(0),'tool','arrowLeft'),action('Høgre',()=>move(1),'tool','arrowRight')):null,
        turns.length?line(action('Eitt steg attende',()=>{turns.pop();m.refresh();},'quiet','undo'),
          action('Ny veg',select(m,s,'turns',[]),'quiet','rotateCcw')):null,
        bold('Ulike vegar i mål · '+found.length+' av '+L.choose(n,k)),
        found.length?line(...found.slice(-6).map(t=>el('span','path-chip marked',t))):null,
        helpers(m,s,['Eitt steg kvar veg tek dykk tilbake til same plass.',
          'De treng '+k+' steg mot høgre og '+(n-k)+' mot venstre. Prøv å byte rekkjefølgje.'])));
  }
  D.stations.walk={
    question:s=>'Kor ofte endar turen på plass '+(2*s.v[1]-s.v[0])+'?',ask:'Er alle endepunkta like sannsynlege?',tip:'Følg éin veg først. Kan fleire vegar ende på same stad?',
    edit:'Endre turen',explore:'Lag eigne vegar',count:()=> 'I mål',
    picture:(m,s)=>{
      const [n,k,mode]=s.v;
      const turns=s.data.last?.turns||[],step=s.replay??turns.length,path=turns.slice(0,step);
      const set=i=>{s.v=[n,k,i];m.refresh();};
      return stack(line(choice('Vandring',()=>set(0),!mode),choice('Galtonbrett',()=>set(1),!!mode)),
        L.walkDiagram(s.v,path),bold('Plass '+L.walkCoordinates(path).at(-1)+' · Mål '+(2*k-n)),
        turns.length?stack(bold(traceCode(path).split('').join(' · ')||'Start på 0'),
          L.slider('Sjå turen stegvis',step,n,value=>{s.replay=value;m.refresh();},' steg')):null,
        p(mode?'V er venstre og H er høgre. Start øvst.':'Start til venstre. Opp er høgre (+1) og ned er venstre (−1).'));
    },
    record:s=>L.paths.bars('Kvar enda turane?',range(s.v[0]+1).map(i=>s.data.bins[i]||0),
      range(s.v[0]+1).map(i=>(i===s.v[1]?'Mål ':'')+(2*i-s.v[0])),s.data.n),
    math:s=>{
      const [n,k]=s.v;
      return area('mint',subtitle('Tel vegar til ringen'),L.walkTree(n,k,[]),equivalent(s.model),
        p('Kvart steg doblar talet på vegar. Av '+fmt(2**n)+' like sannsynlege vegar endar '+L.choose(n,k)+' i mål.'));
    },work:walkWork
  };

  // Den vesle teljeøvinga brukar berre tre kort eller to av fem tal.
  // Store forsøk går direkte til fakultet og binomialkoeffisientar.
  function outcomeKey(id,items){
    return (id==='shuffle'?items:[...items].sort((a,b)=>a-b)).join('-');
  }
  function options(id){
    const rows=[];
    for(const a of range(id==='shuffle'?3:5)){
      if(id==='shuffle'){
        for(const b of range(3))if(a!==b)rows.push([a,b,3-a-b]);
      }else for(let b=a+1;b<5;b++)rows.push([a,b]);
    }
    return rows;
  }
  const chip=n=>el('b','token',n+1);
  function item(id,i){return id==='shuffle'?L.card(i):chip(i);}
  function orderedWork(m,s){
    const id=s.id,ordered=id==='shuffle',q=s.study,rows=options(id);
    const count=ordered?3:2,n=ordered?3:5,picks=q.picks??=[],found=q.found??=[];
    const complete=picks.length===count;
    const slots=box('studio-slots',...range(count).map(i=>picks[i]==null?el('span','studio-empty','?'):item(id,picks[i])));
    function choose(i){
      if(picks.includes(i)||picks.length===count)return;
      picks.push(i);
      if(picks.length===count){
        const key=outcomeKey(id,picks);
        q.duplicate=found.includes(key);
        if(!q.duplicate)found.push(key);
      }
      m.refresh();
    }
    const available=line(...range(n).map(i=>{
      const b=action('',()=>choose(i),'tool',null,'item-'+i);
      b.append(item(id,i));b.disabled=picks.includes(i)||complete;
      b.setAttribute('aria-label',ordered?['Ess','Toar','Trear'][i]:'Talet '+(i+1));
      return b;
    }));
    const table=box('studio-sets',...rows.map(r=>{
      const seen=found.includes(outcomeKey(id,r));
      const name=r.map(x=>ordered?['A','2','3'][x]:x+1).join(ordered?' · ':' og ');
      return el('span','path-chip'+(seen?' marked':''),seen||q.all?name:'?');
    }));
    const instruction=ordered?'Vel alle tre korta i ei ny rekkjefølgje.':'Vel to ulike tal mellom 1 og 5.';
    return pair(area('wood',subtitle(ordered?'Tre kort':'To av fem tal'),slots,available,
      complete?bold(!q.duplicate?'Nytt funn!':ordered?'De har denne rekkja frå før.':'Same par, sjølv om tala byter plass.'):p(instruction),
      picks.length?line(action(complete?'Prøv ein til':'Tøm',select(m,s,'picks',[]),'primary','rotateCcw')):null),
      area('sky',subtitle('De fann '+found.length+' av '+rows.length),table,
        helpers(m,s,ordered?['Legg esset først. Kva kan kome etterpå?','Det finst to rekkjer for kvart av dei tre startkorta.']:
          ['Kva tal kan stå saman med 1?','Prøv 2 saman med tala som er større enn 2. Hald fram med 3.']),
        action(q.all?'Vis berre eigne funn':'Vis alle',select(m,s,'all',!q.all),'quiet',q.all?'eyeOff':'eye','all')));
  }
  function possibilities(id){
    return box('studio-sets',...options(id).map((r,i)=>el('span','path-chip'+(!i?' marked':''),
      r.map(x=>id==='shuffle'?['A','2','3'][x]:x+1).join(id==='shuffle'?' · ':' og '))));
  }
  function exact(s){
    if(s.model.p>=.001)return equivalent(s.model);
    return stack(bold('Éin sjanse av'),el('strong','studio-large',L.fraction(s.model).slice(2)),bold(L.percent(s.model.p)));
  }
  function shuffleMath(s){
    const n=s.v[0];
    return area('mint',subtitle('Éi bestemt rekkje'),n===3?possibilities('shuffle'):null,
      p((n<=6?range(n).map(i=>n-i).join(' × '):n+' × '+(n-1)+' × … × 1')+' = '+n+'!'),
      exact(s),p('For kvar plass har vi eitt kort mindre å velje mellom. Alle rekkjene er like sannsynlege.'));
  }
  function rowOfCards(cards,compare){
    const view=box('desk-line studio-dealt');
    cards.forEach((c,i)=>{
      const node=L.card(c);
      if(compare&&i===c)node.classList.add('picked');
      view.append(node);
    });
    return view;
  }
  D.stations.shuffle={
    question:()=> 'Kan korta kome i akkurat same rekkjefølgje?',ask:'Kor mange rekkjer kan vi få?',tip:'Vel eit kort som skal liggje først. Kva kan liggje etter det?',
    edit:'Endre kortstokken',explore:'Ordne tre kort',count:()=> 'Same rekkje',
    picture:(m,s)=>stack(bold('Før stokking'),rowOfCards(range(s.v[0]),false),
      s.data.last?stack(bold('Etter stokking'),rowOfCards(s.data.last.cards,true),p('Ramme tyder same plass.')):art('shuffle')),
    record:(s,last)=>bold('I siste stokking låg '+last.bin+' av '+s.v[0]+' kort på same plass.'),
    math:shuffleMath,work:orderedWork
  };
  function numbersMath(s){
    const [a,b]=s.v,lottery=L.numberPreset(s.v);
    const pool=lottery?.extraPool;
    const count=L.choose(a,b);
    return area('mint',subtitle('Sjansen for alle rette'),
      a===5&&b===2?possibilities('numbers'):null,
      bold(fmt(Number(count))+(count===1n?' mogleg utval':' ulike utval')+' av '+b+(lottery?' hovudtal':' tal')),
      pool?p('For kvart utval finst det '+L.choose(pool,lottery.extraCount)+' moglege val av '+lottery.extraLabel.toLowerCase()+'.'):null,
      exact(s),p('Rekkjefølgja tel ikkje. Kvart utval har like stor sjanse.'),
      lottery&&!pool?stack(bold('Seks rette og tilleggstalet'),p(L.fraction(ratio(b,count))+' · tilleggstalet kjem frå dei '+(a-b)+' tala som er att.')):null);
  }
  D.stations.numbers={
    question:s=>L.numberPreset(s.v)?'Kor sjeldan er alle rette?':'Kor mange ulike utval kan vi få?',
    ask:'Tel rekkjefølgja?',tip:'Vi samanliknar tala med den faste rekkja. Kva skjer om to tal byter plass?',
    edit:'Endre tala',explore:'Finn para i 2 av 5',count:()=> 'Alle rette',
    picture:(m,s)=>{
      const result=L.scene(s);
      if(s.data.last)result.lastChild.classList.add('studio-draw');
      return result;
    },
    record:s=>L.paths.bars('Rette hovudtal',range(s.v[1]+1).map(i=>s.data.bins[i]||0),range(s.v[1]+1),s.data.n),
    math:numbersMath,work:orderedWork
  };
  Object.assign(D,{options,outcomeKey,traceCode});
})(Lab,Lab.desk);
