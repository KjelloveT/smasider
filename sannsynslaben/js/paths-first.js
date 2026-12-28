(function(L){
  'use strict';
  const {art,el,box,bold,row,p,range,fmt,percent,randomInt}=L;
  const P=L.paths;
  const {tiles,chip,group,faces,wheel,bars,question:q,describe}=P;
  const V=L.forestView;
  function bag(second,s,{action,counter}){
    const size=second?[10,100,1000][Math.min(s.batches?.length??0,2)]:10;
    const batches=s.batches??[],estimate=s.estimate??5;
    function draw(n){
      const balls=range(n).map(()=>randomInt(10)<s.secret);
      return {batches:[...batches,{balls,hits:V.count(balls),n}],sorted:false};
    }
    const last=batches.at(-1);
    const view=box('path-picture',s.solved?V.contents('I posen',V.total(s.secret,10)):art('bag'),
      bold('Ditt overslag · '+estimate+' raude av ti'));
    if(last){
      const grid=box('path-dots');
      const values=s.sorted?V.total(last.hits,last.n):last.balls;
      values.forEach(hit=>grid.append(el('i',hit?'red':'')));
      grid.style.setProperty('--cols',last.n===1000?40:10);
      grid.setAttribute('aria-hidden','true');
      view.append(bold('Siste serie · fylte prikkar er raude'),grid,
        ...batches.map(({hits,n},i)=>bars('Serie '+(i+1)+' · '+hits+' av '+fmt(n),[100*hits/n],['Raud %'],100)));
    }
    const ready=batches.length>=(second?3:2);
    const observed=last?last.hits*100/last.n:0;
    return q(second?'Kor presist er overslaget?':'Finn spor i posen',view,
      second?'Kva gir vanlegvis det mest presise overslaget?':'Kor mange prosent raude fekk du i den siste serien?',
      second?'1 000 trekk':observed,
      second?'Eitt ekstra treff utgjer 10 prosentpoeng i ein serie på ti, men berre 0,1 i ein serie på tusen. Store seriar varierer vanlegvis mindre, utan garanti.':
        'Du observerte '+(last?.hits??0)+' raude av ti. I posen var det '+s.secret+' raude. Vi la tilbake kula kvar gong.',
      second?'Sjå kor mykje éin prikk tel i kvar serie.':'Tel dei fylte prikkane i siste serie.',
      second?'Samanlikn 1/10 med 1/1 000. Eitt utslag veg mindre i ein lang serie.':'Gong talet på raude treff med 10.',
      {guess:second?'Vil to lange seriar alltid gi lik treffdel?':'Trur du det er flest raude i posen?',
        experiment:second?'Ny pose. Trekk 10, 100 og 1 000 med tilbakelegging. Samanlikn prosentane.':'Trekk ti to gonger med tilbakelegging. Juster overslaget ditt undervegs.',
        actions:[counter('raude i posen','estimate',estimate,0,10),
          batches.length>=5?null:action('Trekk '+fmt(size),()=>draw(size)),
          last?action(s.sorted?'Vis rekkjefølgja':'Sorter prikkane',()=>({sorted:!s.sorted})):null],
        ready,choices:second?['10 trekk','100 trekk','1 000 trekk']:null,unit:second?'':'%',
        guide:second?'1/10 = 10 % · 1/1 000 = 0,1 %':(last?.hits??0)+' / 10 × 100'});
  }
  function triple(replace,s,{action}){
    const path=s.path??'',n=path.length;
    const chance=i=>replace?'3/10':(3-i)+'/'+(10-i);
    const target=P.draws(3,10,replace).find(x=>x.labels==='RRR');
    const view=box('path-picture');
    for(let i=0;i<=n;i++){
      view.append(V.contents(i===0?'Før første trekk':'Etter '+i+' trekk',
      V.total(replace?3:3-i,replace?10:10-i),true));
      if(i<n)view.append(tiles([chip('Raud '+chance(i),true),chip('Blå 7/'+(replace?10:10-i),false)],2));
    }
    if(s.solved)view.append(bold('Utan · 1/120'),bold('Med · 27/1 000'));
    const expression=range(3).map(chance).join(' × ');
    return q(replace?'Legg tilbake kvar gong':'Tre raude utan tilbakelegging',view,
      'Kva er sjansen frå start for tre raude på rad?',[target.a,target.b],
      expression+' = '+L.ratio(target.a,target.b).simple+'. '+(replace?'Skåla er like full kvar gong.':'Både talet på raude og talet i skåla minkar.'),
      'Les den raude greina før kvart trekk.','Gong teljarane med kvarandre. Gjer det same med nemnarane.',
      {guess:replace?'Aukar sjansen for tre raude når vi legg tilbake?':'Er sjansen for raud lik ved kvart trekk?',
        experiment:'Følg vegen R → R → R. '+(replace?'Legg den raude tilbake før neste trekk.':'La dei raude liggje ute.'),
        actions:n<3?[action('Følg raud grein · '+chance(n),()=>({path:path+'R'}))]:[],ready:n===3,guide:expression});
  }
  function galton(large,s,{action}){
    const levels=large?4:3,paths=P.galtonPaths(levels),moves=s.moves??[];
    const bins=s.bins??Array(levels+1).fill(0);
    const pyramid=box('path-pegs');
    let place=0;
    for(let i=0;i<=levels;i++){
      if(i&&moves[i-1])place++;
      const line=box('path-pegrow',...range(i+1).map(j=>
        el('span',i<=moves.length&&j===place?'visited':'',i===levels?j:i===moves.length&&j===place?'●':'·')));
      pyramid.append(line);
    }
    const target=large?2:1,ways=paths.filter(x=>x.bin===target).length;
    const view=box('path-picture',pyramid,bold('V = venstre · H = høgre'),
      moves.length?bold('Siste kule · '+moves.map(m=>m?'H':'V').join(' → ')):null,
      bars('Kuler per endeplass',bins,range(levels+1).map(i=>'Plass '+i)));
    const ready=moves.length===levels;
    if(ready)view.append(bold('Alle like sannsynlege vegar'),tiles(paths.map(x=>
      chip(x.turns.map(t=>t?'H':'V').join(''),s.help>=2&&x.bin===target)),4));
    function drop(n){
      const counts=bins.slice();
      let path;
      for(let i=0;i<n;i++){path=paths[randomInt(paths.length)];counts[path.bin]++;}
      return {moves:path.turns,bins:counts};
    }
    function follow(){
      const next=[...moves,randomInt(2)],counts=bins.slice();
      if(next.length===levels)counts[P.sum(next)]++;
      return {moves:next,bins:counts};
    }
    return q(large?'Fleire kuler, fleire vegar':'Ei kule mellom pinnane',view,
      large?'Kva er sjansen for å ende på plass 2?':'Kor mange vegar endar på plass 1?',large?[ways,paths.length]:ways,
      'Kvart val har to like sannsynlege retningar. '+ways+' av '+paths.length+' vegar har akkurat '+target+' H. Søylene viser kva som hende.',
      'Endeplassen er talet på H.','Tel vegar med akkurat '+target+' H. Dei er markerte.',
      {guess:'Er alle endeplassane like sannsynlege?',ready,
        experiment:large?'Slepp kulene. Samanlikn søylene med dei 16 vegane.':'Følg kula eitt hakk om gongen. Kvar pinne gir like stor sjanse til kvar side.',
        actions:large?[action('Slepp 100 kuler',()=>drop(100))]:moves.length<levels?[action('Neste pinne',follow)]:
          [action('Ny kule',()=>({moves:[]}))],guide:ways+' vegar av '+paths.length});
  }
  function weight(die,s,{counter,action}){
    const value=s.weight??1,weights=die?[1,1,1,1,1,value]:[value,1],total=P.sum(weights);
    const hits=s.hits,name=die?'seksar':'kron';
    const view=box('path-picture',die?faces():art('coin'),
      bars('Vekt per utfall',weights,die?['1','2','3','4','5','6']:['Kron','Mynt']),
      tiles(weights.flatMap((x,i)=>range(x).map(()=>chip(die?i+1:i?'M':'K',i===(die?5:0)))),5),
      hits!=null?bars('Treff i 100 forsøk',[hits,100-hits],[name,'anna'],100):null);
    return q(die?'Gjer seksaren tyngre':'Ein skeiv mynt',view,
      'Kva er sjansen for '+name+' med desse vektene?',[value,total],
      describe(value,total)+'. Kvart merke har same sjanse. Utfalla har ulikt tal merke.',
      'Tel merka for '+name+'.','Del vekta '+value+' på summen av alle vektene.',
      {guess:'Gir dobbel vekt alltid 50 % sjanse?',experiment:'Auk vekta til minst 2. Køyr så ein serie. Berre vekta endrar seg, ikkje talet på utfall.',
        actions:[counter('vekt for '+name,'weight',value,1,5,{hits:null}),
          value>1?action('Prøv 100 kast',()=>({hits:range(100).filter(()=>P.sample(weights)===(die?5:0)).length})):null],
        ready:hits!=null,guide:weights.join(' + ')+' = '+total});
  }
  function split(build,s,{action,counter}){
    const red=build?s.red??1:1,parts=[1,2,red,2],total=P.sum(parts),hits=s.hits;
    const view=box('path-picture',wheel(parts,['R','B','R','G']),
      build?box('path-picture',bold('Målhjul'),wheel([1,1])):null,
      hits!=null?bars('60 snurr',[hits,60-hits],['Raud','Anna'],60):null);
    return q(build?'To hjul, same sjanse':'To raude felt',view,
      build?'Kor mange gradar er raudt til saman?':'Kva er sjansen for raudt?',build?180:[2,6],
      'Raud har '+(1+red)+' av '+total+' delar. Vinklane tel, sjølv om raudt er delt i to.',
      'Legg saman dei to felta merkte R.',build?'Ein halv sirkel er halvparten av 360°.':'Del på alle dei seks delane.',
      {guess:'Gir to raude felt av fire alltid 50 % sjanse?',
        experiment:build?'Juster det andre raude feltet til raudt dekkjer like mykje som på målhjulet.':'Snurr 60 gonger. Samanlikn talet på raude treff med storleiken på dei to raude felta.',
        actions:build?[counter('andre raude felt','red',red,1,5),bold('Raudt · '+(1+red)+' av '+total)]:
          [action('Snurr 60 gonger',()=>({hits:range(60).filter(()=>P.sample(parts)%2===0).length}))],
        ready:build?red===3:hits!=null,guide:build?'1 + 3 = 4 av 8 · 360° / 2':'1 + 1 av 6',unit:build?'°':''});
  }
  function fair(hard,s,{counter,action}){
    const [a,b]=hard?[2,5]:[1,2],total=a+b,red=s.red??1,blue=s.blue??1,valid=a*red===b*blue;
    const view=box('path-picture',wheel([a,b]),bold('Raud · '+describe(a,total)+' · '+(hard?'≈ ':'')+fmt(a/total*360,2)+'°'),
      bars('Poeng om kvar del får eitt treff',[a*red,b*blue],['Raud','Blå']),
      s.hits!=null?bold('Treff · '+s.hits+' raude og '+(total*20-s.hits)+' blå. Venta · '+(a*20)+' raude og '+(b*20)+' blå.'):null,
      s.hits!=null?bars('Poeng i '+(total*20)+' snurr',[s.hits*red,(total*20-s.hits)*blue],['Raud','Blå']):null);
    return q(hard?'To av sju':'Ulike sjansar, jamne poeng',view,
      'Kva er venta poeng for raud per snurr? Skriv brøk.',[a*red,total],
      'Begge lag får '+(a*red)+' poeng i snitt per '+total+' snurr. Ein kort serie kan gi ulik poengsum.',
      'Bruk modellen, ikkje serien.','Gong sjansen for raud med poenga per raudt treff.',
      {guess:'Må begge lag få like mange poeng per treff for at spelet skal vere rettferdig?',
        experiment:'Juster poeng per treff til dei øvste søylene er like lange. Prøv så spelet.',
        actions:[counter('raud','red',red,1,10,{hits:null}),counter('blå','blue',blue,1,10,{hits:null}),
          valid?action('Prøv spelet',()=>({hits:range(total*20).filter(()=>randomInt(total)<a).length})):bold('Prøv å få '+a+' × raud = '+b+' × blå.')],
        ready:s.hits!=null,guide:a+'/'+total+' × '+red});
  }
  Object.assign(P,{pose:bag,trekk:triple,galton,skeiv:weight,sektor:split,verkstad:fair});
})(Lab);
