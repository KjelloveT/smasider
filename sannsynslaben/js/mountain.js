(function(L){
  'use strict';
  const {el,box,bold,button,art,range,trial}=L;

  function pairGrid(sides,{selected=[],show=[],pick}={}){
    const table=el('table','mountain-grid');
    table.setAttribute('aria-label','Terning A i radene. Terning B i kolonnane.');
    const head=el('tr');
    head.append(el('td','','A / B'));
    for(let b=1;b<=sides;b++){
      const col=el('th','',b);
      col.scope='col';
      head.append(col);
    }
    const thead=el('thead'),body=el('tbody');
    thead.append(head);
    table.append(thead,body);
    for(let a=1;a<=6;a++){
      const row=el('tr'),label=el('th','',a);
      label.scope='row';
      row.append(label);
      for(let b=1;b<=sides;b++){
        const id=(a-1)*sides+b-1,cell=el('td',show.includes(id)?'match':'');
        const name='A '+a+', B '+b+', sum '+(a+b);
        if(pick){
          const control=button(String(a+b),()=>pick(id),'compact',name);
          control.setAttribute('aria-pressed',selected.includes(id));
          cell.append(control);
        }else{
          cell.textContent=String(a+b);
          cell.setAttribute('aria-label',name+(show.includes(id)?', markert':''));
        }
        row.append(cell);
      }
      body.append(row);
    }
    if(pick)L.gridKeys(table,sides);
    return table;
  }

  const pairs=(sides,sum)=>range(6*sides).filter(id=>Math.floor(id/sides)+id%sides+2===sum);

  function pairLesson(index,api){
    const {screen,question,note}=L.worldLessonTools(api);
    const sides=index===9?8:6,target=index===9?8:7;
    const mission=L.missions[index];
    const goal=index===7?[10]:pairs(sides,target);
    const table=(options)=>box('mountain-table',bold('A nedover · B bortover'),pairGrid(sides,options));
    const reflect=s=>question(s,'grunn', 'Forstå',mission.question,
      index===7?'Kvar rute er eitt ordna par. A og B har kvar sin plass.':
        'Kvar rute er eitt like sannsynleg par. Tel dei markerte rutene og alle rutene i tabellen.',
      [table({show:goal})],mission.answers,index===7?
        ['Tel rutene i éi rad.','Det er seks rader med seks ruter i kvar.']:
        index===8?['Tel dei markerte rutene.','Seks par gir sju. Det er 6 × 6 par i alt.']:
          ['Finn summane som har ei rute i alle seks radene.','Prøv 7, 8 og 9 i rad A = 1 og deretter i rad A = 6.']);
    return [
      s=>question(s,'gjett','Gjett',mission.guess,index===7?
        'A viser 2 og B viser 5. Då skriv vi (2, 5). Byter vi om tala, får vi eit anna par, (5, 2).':
        index===8?'To terningar har seks sider kvar. Tenk på kor mange par som gir kvar sum.':
          'Terning A har framleis seks sider. Sjå etter summar som finst i alle radene.',
        [L.row(box('lab-panel',L.solids.die(2),bold('A · 2')),
          box('lab-panel',L.solids.die(5,'blue',sides),bold('B · 5')))],mission.choices),
      s=>{
        const selected=s.pairs??[];
        const goalSet=new Set(goal);
        const ready=goal.length===selected.length&&selected.every(id=>goalSet.has(id));
        const pick=id=>api.update({pairs:selected.includes(id)?selected.filter(x=>x!==id):[...selected,id]});
        const wrong=selected.some(id=>!goalSet.has(id));
        const remaining=goal.filter(id=>!selected.includes(id));
        const hint=s.hintLevel??0;
        const view=[table({selected,pick,show:hint>=2?remaining.slice(0,1):[]})];
        const text=index===7?'Finn rad 2 og kolonne 5. Trykk i ruta der dei møtest.':
          'Trykk på kvar rute der A og B til saman gir '+target+'. Trykk igjen for å fjerne valet.';
        return screen('merk','Prøv',index===7?'Finn paret (2, 5)':'Merk dei rette para',text,view,
          note('Valde ruter',selected.length+' · Bruk piltastane for å flytte deg i tabellen.'),
          ready?api.next('Neste steg'):button('Hint',()=>api.hint(s,
            wrong?'Minst éi vald rute passar ikkje. Les rad og kolonne på nytt.':
              hint?'Den neste ruta er markert. Finn talet på A og B.':
                index===7?'Følg rada A = 2 bortover.':'Byrj i øvste rad. Kva må B vise der?'),'quiet'));
      },
      ...(index===9?[s=>screen('samanlikn','Samanlikn','Finn summane med flest par',
        'Trykk på ein sum. Tel kor mange rader som har ei markert rute. Prøv gjerne 6, 7, 8, 9 og 10.',
        [table({show:pairs(sides,s.sum??8)}),note('Sum '+(s.sum??8),pairs(sides,s.sum??8).length+' av 48 par')],
        box('forest-choices',...[6,7,8,9,10].map(sum=>{
          const control=button(String(sum),()=>api.update({sum}),'tool');
          control.setAttribute('aria-pressed',(s.sum??8)===sum);
          return control;
        })),api.next('Neste steg'))]:[]),
      reflect,
      ()=>screen('forklaring','Forklaring',index===7?'Seks rader med seks par':'Tel para som gir summen',
        mission.why,[table({show:goal}),note(index===7?'Ordna par':'Sjanse for '+target,
          index===7?'6 × 6 = 36':goal.length+' av '+(sides*6))])
    ];
  }

  function castLesson(index,api){
    const {screen,question,note}=L.worldLessonTools(api);
    const coin=index===5;
    const mission=L.missions[index],limit=coin?20:6;
    const label=coin?'kron':'seksar';
    const face=n=>coin?n?'K':'M':String(n);
    const result=(values=[])=>box('mountain-casts',...range(limit).map(i=>{
      const value=values[i];
      const token=el('span','mountain-token'+(value==null?' blank':value===(coin?true:6)?' hit':''),value==null?'·':face(value));
      token.setAttribute('aria-label',value==null?'Ikkje kasta':coin?value?'Kron':'Mynt':'Terningen viser '+value);
      return token;
    }));
    const hits=values=>values.filter(value=>value===(coin?true:6)).length;
    let stage;
    const scene=(values=[])=>stage=box('mountain-scene',
      values.length?(coin?L.solids.coin(values.at(-1)):L.solids.die(values.at(-1),'ivory')):art(coin?'coin':'die'),result(values),
      L.solids.result(note('Kasta dine',values.length+' av '+limit+' kast · '+hits(values)+' '+(coin?'kron':hits(values)===1?'seksar':'seksarar'))));
    return [
      s=>question(s,'gjett','Gjett',mission.guess,
        coin?'Mynten er rettferdig. K er kron, og M er mynt.':'Ein vanleg terning har seks sider. Vi tel kor ofte vi får seks.',
        [scene()],mission.choices),
      s=>{
        const values=s.values??[];
        const cast=n=>{
          const batch=range(n).map(()=>{
            const t=trial(mission.id,mission.v);
            return coin?t.hit:t.bin;
          });
          api.update({values:values.concat(batch)});
          if(L.reduced.matches)return;
          const ms=n===1?760:270;
          L.solids.animate(stage,ms,batch);
          const tokens=stage.querySelectorAll('.mountain-token');
          batch.forEach((_,i)=>tokens[values.length+i].animate([{opacity:0},{opacity:1}],
            {delay:ms*(i+.76),duration:ms*.2,fill:'backwards'}));
        };
        const single=api.action('Kast '+(values.length+1)+' av '+limit,()=>cast(1));
        single.dataset.control='cast';
        const count=hits(values);
        const outcome=coin?(count===10?'like mange av kvar':count>10?'flest kron':'flest mynt'):
          count+' '+(count===1?'seksar':'seksarar');
        return screen('kast','Prøv',coin?'Kast mynten':'Sjå etter seksarar',
          values.length===limit?'I denne serien fekk du '+outcome+'. Kva kan endre seg i ein ny serie?':
            'Trykk for å kaste. Les frå venstre mot høgre.',
          [scene(values)],values.length===limit?api.next('Neste steg'):
            single,
          values.length>=3&&limit-values.length>1?button('Kast resten',()=>cast(limit-values.length),'tool'):null);
      },
      s=>question(s,'vurder','Forstå',mission.question,coin?
        'Tenk deg at dei fem førre kasta vart kron. Vi kastar den same rettferdige mynten igjen.':
        'Vi startar ein ny serie med den same terningen. Kvart kast har seks moglege utfall.',
      [coin?box('mountain-casts mountain-example',...[true,true,true,true,true,null].map(v=>el('span','mountain-token',v?'K':'?'))):scene(s.values)],
      mission.answers,coin?['Sjå berre på det neste kastet. Kva for to sider kan lande opp?',
        'Begge sidene er framleis like sannsynlege. Éi av dei to er kron.']:
        ['Tenk deg ein serie med berre einarar. Kan terningen vise ein på kvart kast?',
          'Éin seksar i snitt over mange seriar er mogleg sjølv om somme seriar har null og andre fleire.']),
      s=>screen('forklaring','Forklaring',coin?'Eit nytt kast har same sjanse':'Ein sjanse er ingen lovnad',
        coin?'Kvart kast har sjansen 1 av 2 for kron. Rekkja du fekk, endrar ikkje mynten.':
          'Kvart kast har sjansen 1 av 6 for ein seksar. I mange seriar på seks kast blir det omtrent éin seksar per serie i snitt.',
        [scene(s.values),note('I modellen',coin?'1 av 2 = 50 %':'1 av 6 ≈ 16,7 %')])
    ];
  }

  L.registerWorldLessons([5,6,7,8,9],(index,api)=>index<7?castLesson(index,api):pairLesson(index,api));
})(Lab);
