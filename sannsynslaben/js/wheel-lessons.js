(function(L){
  'use strict';
  const {box,bold,button,el,fmt,range}=L;
  const names=['Raud','Blå','Gul'];

  function build(index,api){
    const m=L.missions[index];
    const {screen,question,note}=L.worldLessonTools(api);
    const edit=index>=12;
    const target=v=>index===12?4*v[0]===v.reduce((a,b)=>a+b):index===13?
      v[0]===v[1]+v[2]&&v[1]===v[2]:v.every(x=>x===v[0]);
    const roundSize=({10:30,11:100,14:9})[index];
    function view(s,observe=false,compare=false){
      const v=s.weights??m.v, total=v.reduce((a,b)=>a+b);
      const disc=L.scene({id:'wheel',v,data:{last:observe?s.last:null}});
      const track=box('wheel-parts',...v.flatMap((weight,i)=>range(weight).map(()=>el('span','wheel-part wheel-part-'+i,names[i][0]))));
      track.setAttribute('aria-label',names.map((name,i)=>name+': '+v[i]).join(', '));
      track.style.setProperty('--parts',total);
      const values=v.map((n,i)=>note(names[i],n+' av '+total+' delar'+(compare?' · '+fmt(360*n/total)+'°':'')));
      if(observe&&s.counts)values.push(note('I serien · '+s.counts.reduce((a,b)=>a+b)+' snurr',
        s.counts.map((n,i)=>n+' '+names[i].toLowerCase()).join(' · ')));
      return [disc,track,box('wheel-values',...values)];
    }
    function spin(s,n){
      const v=s.weights??m.v,counts=[0,0,0];
      let last;
      for(let i=0;i<n;i++){
        last=L.trial('wheel',v);
        counts[last.bin]++;
      }
      api.update({counts,last});
    }
    function controls(v){
      return box('wheel-edit',...v.map((n,i)=>{
        const change=delta=>{
          const b=button(delta>0?'+':'−',()=>{
            const weights=v.map((value,j)=>i===j?value+delta:value);
            api.update({weights,counts:null,last:null,hintLevel:0});
          },'compact',(delta>0?'Auk ':'Mink ')+names[i].toLowerCase());
          b.disabled=n+delta<1||n+delta>8;
          return b;
        };
        return box('forest-counter',change(-1),bold(names[i]+' · '+n),change(1));
      }));
    }
    const hints=[
      ['Tel dei like store delane i stripa.','Raud eig éin av dei tre delane.'],
      ['Samanlikn raud med blå og gul til saman.','Raud eig fem av ti delar. Del begge tala på fem.'],
      ['Tenk på fire like delar av ein heil sirkel.','360° delt på fire er 90°. Éin av fire er 25 av 100.'],
      ['Raud fyller den eine halvdelen. Kva deler den andre halvdelen?', 'Del den andre halvdelen i to like delar.'],
      ['Sjå på teljinga frå snurra. Hjulet hadde like store sektorar før kvart snurr.',
        'Du kan få den same fargen fleire gonger på rad. Eit snurr endrar ikkje storleiken på sektorane.']
    ][index-10];
    return [
      s=>question(s,'gjett','Gjett',m.guess,index===12?'Heile hjulet er 360°. Tenk deg fire like store delar.':'Samanlikn hjulet med stripa. Alle rutene i stripa er like store.',view(s),m.choices),
      ...(edit?[s=>{
        const v=s.weights??m.v;
        const done=target(v);
        return screen('bygg','Prøv',index===12?'Lag ein firedel':index===13?'Lag ein halv':'Lag tre like store sektorar',
          index===12?'Bruk − og + til å gi raud éin del for kvar tre delar i dei andre fargane til saman.':
          index===13?'Gje raud like mange delar som blå og gul til saman. Blå og gul skal vere like store.':
            'Bruk − og + slik at alle tre får like mange delar.',
          view(s,false,true),controls(v),
          done?api.next('Neste steg'):button('Hint',()=>api.hint(s,(s.hintLevel??0)?
            'Prøv raud, blå og gul med '+({12:'1, 2 og 1',13:'2, 1 og 1',14:'2, 2 og 2'})[index]+' delar.':
            'Tel delane i stripa og samanlikn med målet.'),'quiet'));
      }]:[]),
      ...(roundSize?[s=>screen('snurr','Prøv',edit?'Sjå om ein serie blir lik':'Samanlikn hjulet og serien',
        'Sjansane står ved hjulet. Etter at du snurrar, får du ei eiga teljing for denne serien.',
        view(s,true),api.action('Snurr '+roundSize+' gonger',()=>spin(s,roundSize)),
        s.counts?api.next('Neste steg'):null)]:[]),
      s=>question(s,'grunn','Forstå',m.question,
        index===14?'Hjulet har tre like store sektorar. Samanlikn med teljinga frå serien.':
          'Bruk dei like store delane i stripa til å forklare svaret ditt.',view(s,!!roundSize,true),m.answers,hints),
      s=>screen('forklaring','Forklaring',index===14?'Like sjansar kan gi ulike resultat':'Sektoren avgjer sjansen',
        m.why,view(s,!!roundSize,true))
    ];
  }
  L.registerWorldLessons([10,11,12,13,14],build);
})(Lab);
