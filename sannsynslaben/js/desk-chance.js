/* Brøkar, uavhengige kast og utval som endrar seg. */
(function(L,D){
  'use strict';
  const {el,box,p,bold,art,range,fmt,ratio}=L;
  const {choice,action,pair,area,line,stack,subtitle,equivalent,select,helpers,sequence,colourTile,colour,changeCount}=D;
  const F=L.forestView;
  function coin(hit){
    const face=box('studio-coin'+(hit?'':' studio-reverse'),art('coin'),bold(hit?'Kron':'Mynt'));
    return face;
  }
  function coinPairs(weight){
    return [true,false].flatMap(a=>[true,false].map(b=>({
      name:(a?'Kron':'Mynt')+' + '+(b?'kron':'mynt'),hit:a||b,
      weight:(a?weight:100-weight)*(b?weight:100-weight)
    })));
  }
  function investigateCoin(m,s){
    const {marked=[],checked}=s.study,v=s.v[0],pairs=coinPairs(v);
    const correct=pairs.every((o,i)=>o.hit===marked.includes(i));
    const cells=pairs.map(({name,hit,weight},i)=>{
      if(checked)return area(hit?'mint':'wood',bold(name),p((hit?'Treff':'Bom')+' · '+L.percent(weight/10000)));
      return choice(name,()=>{
        s.study.marked=marked.includes(i)?marked.filter(k=>k!==i):[...marked,i];m.refresh();
      },marked.includes(i));
    });
    const total=pairs.filter(o=>o.hit).reduce((n,o)=>n+o.weight,0);
    return pair(area('wood',subtitle('Første kast + andre kast'),box('studio-combos',...cells),
      p(v===50?'Dei fire para er like sannsynlege.':'Kron har sjansen '+v+' % på kvart kast. Para har ulik vekt.')),
      checked?area('mint',subtitle(correct?'De fann alle tre!':'Desse tre gir treff.'),
        p('Kron begge gongene tel òg. Berre mynt begge gongene gir bom.'),
        equivalent(v===50?ratio(3,4):ratio(total,10000)),action('Prøv på nytt',select(m,s,'checked',false),'quiet','undo')):
        area('sky',subtitle('Merk alle para som gir minst éin kron.'),bold(marked.length+' par merkte'),
          helpers(m,s,['Sjå etter ordet «kron» i kvart par.','Kva for eitt par har ingen kron?']),
          action('Vis løysinga',select(m,s,'checked',true),'positive','eye')));
  }
  D.stations.coin={
    question:()=> 'Kor ofte får vi kron?',ask:'Må det bli mynt etter tre kron?',tip:'Tenk dykk tre kron på rad. Kva trur de skjer på neste kast?',
    edit:'Endre mynten',explore:'Undersøk to kast',count:()=> 'Kron',
    picture:(m,s)=>box('studio-object',coin(s.data.last?.hit??true),s.data.last?bold('Siste kast'):coin(false)),
    record:s=>stack(bold(s.data.n>20?'Dei siste 20 kasta':'Kasta våre'),sequence(s.data.recent,hit=>el('span','studio-flip '+(hit?'gold':'silver'),hit?'K':'M')),
      p('K = kron · M = mynt')),
    math:s=>area('mint',subtitle('Sjansen for kron'),L.paths.bars('Av 100 like store delar',[s.v[0],100-s.v[0]],['Kron','Mynt'],100),
      equivalent(s.v[0]===50?ratio(1,2):s.model),p('Det neste kastet har same sjanse, uansett kva vi fekk sist.')),
    editor:(m,s)=>pair(area('wood',box('studio-object',coin(true),coin(false)),
      L.paths.bars('Fordeling i prosent',[s.v[0],100-s.v[0]],['Kron','Mynt'],100)),
      area('sky',subtitle('Kor lett skal det vere å få kron?'),L.settings(s,s.change),
        line(...[25,50,75].map(n=>choice(n===50?'Rettferdig · 50 %':n+' %',()=>s.change([n]),s.v[0]===n))),
        p('Ein vanleg mynt har like stor sjanse for kvar side. Her kan vi lage ein skeiv mynt.'))),
    work:investigateCoin
  };

  function parts(v){
    return v.flatMap((n,i)=>range(n).map(()=>i));
  }
  function wheelStrip(v){
    const strip=sequence(parts(v),colourTile);
    strip.style.setProperty('--columns',Math.min(10,L.paths.sum(v)));
    return strip;
  }
  function divide(disc,n){
    const ticks=box('studio-ticks');
    ticks.style.setProperty('--angle',360/n+'deg');
    disc.prepend(ticks);
    return disc;
  }
  function wheel(m,s){
    const scene=L.scene({...s,animate:false});
    const disc=scene.querySelector('.disc');
    const n=L.paths.sum(s.v);
    divide(disc,n);
    // Små nabofelt får ikkje plass til to bokstavar. Fargenamna står òg under hjulet.
    if(n>15&&s.v.filter(v=>v>0&&v/n<.09).length>1){
      for(const tag of disc.querySelectorAll('.sector'))tag.remove();
    }
    return scene;
  }
  function equalWheel(fields){
    const names=fields.map(i=>colour[i][0]);
    const disc=L.paths.wheel(fields.map(()=>1),names).firstChild;
    return divide(disc,fields.length);
  }
  function compareWheels(s){
    const own=s.study.paint&&D.tally(s.study.paint)[0]===4;
    const second=own?s.study.paint:[0,1,0,2,0,1,0,2];
    return box('studio-halves',stack(equalWheel(parts(s.v)),bold('Første hjul · 2 av 4')),
      stack(equalWheel(second),bold((own?'Dykkar hjul':'Døme')+' · 4 av 8')));
  }
  function wheelLab(m,s){
    const q=s.study;
    const v=q.paint??=[0,0,1,1,1,1,2,2];
    const paint=k=>{v[k]=(v[k]+1)%3;q.landing=null;m.refresh();};
    const buttons=v.map((i,k)=>{
      const b=action(colour[i][0],()=>paint(k),'tool',null,'paint-'+k);
      b.classList.add('wheel-part-'+i);
      b.setAttribute('aria-label','Del '+(k+1)+' er '+colour[i].toLowerCase()+'. Byt til '+colour[(i+1)%3].toLowerCase());
      return b;
    });
    const chart=equalWheel(v);
    // Knappar for tastatur og skjermlesar. På tavla kan ein òg trykkje rett i sektoren.
    chart.onclick=e=>{
      const rect=chart.getBoundingClientRect();
      const x=e.clientX-rect.left-rect.width/2,y=e.clientY-rect.top-rect.height/2;
      if(Math.hypot(x,y)<chart.clientWidth*.08)return;
      const rotation=getComputedStyle(chart).transform;
      const matrix=rotation==='none'?null:new DOMMatrixReadOnly(rotation);
      const angle=Math.atan2(x,-y)-(matrix?Math.atan2(matrix.b,matrix.a):0);
      paint(Math.floor((angle/(2*Math.PI)+1)*v.length)%v.length);
    };
    const r=D.tally(v)[0];
    function tryWheel(){
      // Eitt felles utfall for begge vindauga. Øvingshjulet tel ikkje med i hovudserien.
      q.landing=L.randomInt(v.length);
      q.spinning=true;m.refresh();q.spinning=false;
    }
    if(q.landing!=null)D.spin(chart,q.landing,v.length,q.spinning&&!L.reduced.matches?680:0);
    const result=bold(q.landing==null?'R = raud · B = blå · G = gul':'Siste snurr · '+colour[v[q.landing]]);
    result.setAttribute('role','status');
    return pair(area('wood',box('scene studio-wheel',box('pointer'),chart),box('studio-paint',...buttons),result),
      area(r===4?'mint':'sky',subtitle('Få raudt på halve hjulet.'),
        p('Trykk på hjulet eller på ein knapp for å byte farge. Hjulet går då tilbake til start.'),
        equivalent(ratio(r,8)),r===4?bold('Slik ja! Kan de spreie dei fire raude delane?'):
          helpers(m,s,['Del dei åtte felta i to like store grupper.','Fire raude av åtte gir ein halv, også når dei er spreidde.']),
        line(action('Snurr dette hjulet',tryWheel,'primary','rotateCcw','spin-demo'),
          action('Start på nytt',()=>{q.paint=null;q.landing=null;m.refresh();},'quiet','undo'))));
  }
  D.stations.wheel={
    question:s=>s.v.every(n=>n>0)?'Er tre fargar det same som tre like sjansar?':'Kor stor del av hjulet er raud?',ask:'Kvar vil pila stanse oftast?',tip:'Følg ytterkanten. Kor mykje av han er raud?',
    edit:'Endre hjulet',explore:'Fargelegg eit hjul',count:()=> 'Raudt',picture:wheel,
    record:s=>stack(bold(s.data.n>10?'Dei siste ti snurra':'Snurra våre'),sequence(s.data.traces,colourTile),
      L.paths.bars('Tal på snurr',range(3).map(i=>s.data.bins[i]||0),colour,s.data.n)),
    math:s=>{
      const [r]=s.v,n=L.paths.sum(s.v);
      return area('mint',subtitle('Kor stor del er raud?'),
        s.v.join()==='2,1,1'?compareWheels(s):wheelStrip(s.v),equivalent(s.model),
        p(r+' av '+n+' like store delar. Raudt dekkjer '+(360*r%n?'om lag ':'')+fmt(360*r/n,2)+'° av heile sirkelen på 360°.'));
    },
    editor:(m,s)=>pair(area('wood',wheel(m,s),wheelStrip(s.v)),area('sky',subtitle('Vel talet på like store delar'),
      L.settings(s,s.change),line(choice('Tre like delar',()=>s.change([1,1,1]),s.v.join()==='1,1,1'),
        choice('Ein halv raud',()=>s.change([4,2,2]),s.v.join()==='4,2,2')))),
    work:wheelLab
  };

  function bagPicture(m,s){
    const last=s.data.last;
    const picture=box('studio-bag',art(last||s.show?'bag-open':'bag'));
    if(last){
      const ball=art(last.hit?'red':'blue');ball.classList.add('studio-out');picture.append(ball);
    }
    return stack(picture,last?bold('Sist · '+(last.hit?'Raud':'Blå')+' kule, lagd tilbake'):bold('Ti kuler i posen'),
      s.show?F.contents('I posen',F.total(s.secret,10)):F.strip(Array(10).fill(null)));
  }
  function prediction(m,s,initial=false){
    const {first}=s.study;
    if(initial&&s.data.n)return area('sky',subtitle('Gisset før første trekk'),
      F.contents('De valde',F.total(first,10)),p('Dette gisset står fast. Etter ti trekk kan de gjere eit nytt overslag.'));
    const key=initial||!s.data.n?'first':'second';
    const save=()=>{s.study[key]=s.estimate;m.refresh();};
    return area('sky',subtitle(key==='second'?'Vil de endre gisset?':'Kor mange av dei ti er raude?'),
      p('Det er minst éi kule av kvar farge.'),
      F.contents('Gisset vårt',F.total(s.estimate,10)),
      changeCount('Raude',s.estimate,1,9,v=>{s.estimate=v;save();}),
      s.study[key]===s.estimate?bold('Valt · '+s.estimate+' av 10'):action('Vel dette gisset',save,'tool','check','save-guess'),
      key==='second'&&first!=null?bold('Før første trekk · '+first+' av 10'):null);
  }
  D.stations.bag={
    question:()=> 'Kva ligg i den hemmelege posen?',ask:'Kor mange trur de er raude?',tip:'Vel eit giss før første trekk. Vi legg kula tilbake kvar gong.',
    explore:'Giss innhaldet',count:()=> 'Raudt',picture:bagPicture,
    record:s=>stack(bold(s.data.n>10?'Dei siste ti trekka':'Trekka våre'),F.strip(s.data.recent.slice(-10)),
      s.study.first!=null?bold('Første giss · '+s.study.first+' av 10'):null),
    math:s=>area('mint',subtitle('Dette ligg i posen'),F.contents('Alle ti',F.total(s.secret,10)),equivalent(s.model),
      s.study.second!=null?bold('Siste giss · '+s.study.second+' av 10'):null,
      p('Vi kan trekkje den same kula fleire gonger. Fleire trekk kan gi eit betre overslag.')),
    work:(m,s)=>pair(s.data.n?D.studioResults(m,s):area('wood',bagPicture(m,s)),
      stack(prediction(m,s),line(action('Trekk ti frå posen',()=>{
        s.study[s.data.n?'second':'first']=s.estimate;
        s.grid=false;m.run([s],10);
      },'primary',null,'test-guess'))))
  };

  function suits(hearts,other,removed){
    const names=['Hjarter','Spar','Ruter','Kløver'];
    const grid=box('studio-suits');
    for(const [i,name] of names.entries()){
      const suit=box('studio-suit',L.card(i*13));
      const n=13-Number(i===removed);
      const bar=box('studio-ranks',...range(n).map(()=>el('i')));
      suit.append(bar,bold(n));suit.setAttribute('aria-label',name+' · '+n);
      grid.append(suit);
    }
    grid.append(bold(hearts+' hjarter av '+(hearts+other)+' kort'));return grid;
  }
  function inspectCards(m,s){
    const {suit,back=false}=s.study;
    const removed=back?null:suit,red=13-Number(removed===0),total=removed==null?52:51;
    const pick=line(...['Hjarter','Spar'].map((name,i)=>choice(name,select(m,s,'suit',i),suit===i)));
    return pair(area('wood',suits(red,total-red,removed),suit==null?null:line(bold(back?'Lagt tilbake':'På bordet'),L.card(suit*13))),
      area('sky',subtitle('Vel det første kortet sjølve.'),pick,
        suit!=null?stack(line(choice('Hald utanfor',select(m,s,'back',false),!back),choice('Legg tilbake',select(m,s,'back',true),back)),
          bold('Sjansen for hjarter på neste trekk'),equivalent(ratio(red,total)),
          p(back?'Heile stokken er med igjen.':suit?'Alle hjarter er att. No er det eitt kort mindre i stokken.':'Eitt hjarter er ute. Det er òg eitt kort mindre i stokken.')):
          p('Kva kort kan de ta ut for at sjansen for hjarter skal auke?')));
  }
  D.stations.cards={
    question:s=>s.v[0]===1?'Kor ofte får vi hjarter?':'Kor ofte får vi to hjarter?',ask:'Kva endrar seg etter første trekk?',tip:'Tel hjarter og alle korta kvar for seg.',
    edit:'Endre korttrekket',explore:'Ta ut eit kort',count:s=>s.v[0]===1?'Hjarter':'To hjarter',
    picture:(m,s)=>{
      const t=s.data.last;
      return stack(t?line(bold('Siste forsøk'),box('desk-line studio-dealt',...t.cards.map(L.card))):art('cards'),
        suits(13,39),p('Kvart forsøk startar med alle 52 korta.'));
    },
    record:s=>{
      const first=s.data.last.cards[0],held=s.v[0]===2&&!s.v[1];
      return stack(bold('Siste forsøk · '+(s.data.last.hit?'treff':'bom')),held?bold('Etter første kort · '+(13-Number(first<13))+' hjarter av 51'):null);
    },
    math:s=>{
      const [n,back]=s.v;
      return area('mint',subtitle(n===1?'Éin av fire sortar':'Begge korta må vere hjarter'),
        n===1?suits(13,39):line(F.fraction(13,52),bold('×'),F.fraction(back?13:12,back?52:51)),
        equivalent(s.model),p(n===1?'Kvar sort har 13 kort.':back?'Vi legg det første tilbake. Begge trekka har same sjanse.':'Når første kort er hjarter, er det 12 hjarter att av 51 kort.'));
    },
    editor:(m,s)=>{
      const [count,back]=s.v;
      const two=count===2;
      return pair(area('wood',suits(13,39)),area('sky',subtitle('Kva skal vi telje?'),
        line(choice('Eitt hjarter',()=>s.change([1,0]),!two),choice('To hjarter på rad',()=>s.change([2,back]),two)),
        two?stack(bold('Etter det første kortet'),line(choice('Legg det tilbake',()=>s.change([2,1]),!!back),
          choice('Hald det utanfor',()=>s.change([2,0]),!back)),p(back?'Vi trekkjer frå alle 52 på nytt.':'Vi trekkjer det andre kortet frå dei 51 som er att.')):
          p('Trekk eitt kort. Legg det tilbake før neste forsøk.')));
    },work:inspectCards
  };
  Object.assign(D,{coinPairs,equalWheel,prediction});
})(Lab,Lab.desk);
