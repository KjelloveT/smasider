(function(L){
  'use strict';
  const {box,el,art,bold,button,range}=L;

  function build(index,api){
    const m=L.missions[index],n=m.v[0], {screen,question,note}=L.worldLessonTools(api);
    function doors(s,pick=false){
      const round=s.round;
      return box('door-lesson',...range(3).map(i=>{
        const open=round&&(s.strategy||i!==round.first&&i!==round.other);
        const tag=open?(round.prize===i?'Premie':'Tom'):i===round?.first?'Førsteval':'Stengd';
        const label='Dør '+(i+1);
        if(pick)return button(label,()=>api.update({round:L.doors(3,i)}),'tool');
        return box('door-face',open?null:art('monty'),bold(label),el('span','',tag));
      }));
    }
    function hundredDoors(){
      const grid=box('hundred-doors',...range(100).map(i=>{
        const type=i===0?'first':i===99?'other':'open';
        return el('span',type,i===0?'1':i===99?'B':'·');
      }));
      grid.setAttribute('aria-hidden','true');
      return box('stars-group',grid,note('Etter at verten har opna 98 tomme dører',
        '1 = førsteval · B = døra du kan byte til. Plasseringa er eit døme.'));
    }
    const compare=s=>[
      ...(n===100?[hundredDoors()]:[doors({})]),
      note('I modellen · Byte',(n-1)+' av '+n),
      note('I modellen · Bli','1 av '+n),
      ...(s.batch?[note('I dei same '+L.fmt(s.batch.total)+' rundane',
        'Byte vann '+L.fmt(s.batch.wins)+' · Bli vann '+L.fmt(s.batch.total-s.batch.wins))]:[])
    ];
    const cases=(s,interactive=false)=>box('door-cases',...range(3).map(i=>{
      const label='Premie bak dør '+(i+1);
      const selected=s.selected??[];
      if(!interactive)return note(label,i===0?'Bli vinn':'Byte vinn');
      const control=button(label,()=>api.update({selected:selected.includes(i)?selected.filter(x=>x!==i):[...selected,i]}),'tool');
      control.setAttribute('aria-pressed',selected.includes(i));
      return control;
    }));
    const visuals=s=>index<=21?[doors(s)]:index===23?[cases(s)]:compare(s);
    function practice(s){
      if(index<=21){
        if(!s.round)return screen('vel','Prøv','Vel første dør',
          'Det ligg ein premie bak éi dør. Vel ei dør før verten opnar ei.',[doors(s,true)]);
        if(!s.strategy)return screen('verten','Prøv','Sjå kva verten opna',
          'Verten veit kvar premien er. Han opnar ei tom dør som du ikkje valde. Vil du byte til den andre stengde døra?',
          visuals(s),box('forest-choices',api.action('Byt dør',()=>api.update({strategy:'byt'})),
            button('Bli ved førstevalet',()=>api.update({strategy:'bli'}),'tool')));
        const chosen=s.strategy==='byt'?s.round.other:s.round.first;
        return screen('vis','Prøv',chosen===s.round.prize?'Du fann premien':'Du fekk ei tom dør',
          'Du enda på dør '+(chosen+1)+'. No kan du sjå alle dei tre dørene.',visuals(s),
          api.next('Neste steg'),button('Prøv tre nye dører',()=>api.update({round:null,strategy:null}),'quiet'));
      }
      if(index===23){
        const selected=s.selected??[];
        return screen('merk','Prøv','Når vinn du ved å byte?',
          'Du vel alltid dør 1 først. Merk dei plasseringane der byte vinn. Verten opnar berre ei tom dør som du ikkje valde.',
          [cases(s,true)],selected.length===2&&selected.includes(1)&&selected.includes(2)?api.next('Neste steg'):
            button('Hint',()=>api.hint(s,(s.hintLevel??0)?'Med premie bak dør 2 må verten opne dør 3. Kva skjer om premien ligg bak dør 3?':
              'Om premien ligg bak dør 1, forlèt du premien når du byter.'),'quiet'));
      }
      const total=n===100?1000:100;
      return screen('serie','Prøv','Prøv to strategiar på same serie',
        'Vi bruker same førsteval, same premieplassering og same opna dører for begge strategiane i kvar runde.',
        compare(s),api.action('Prøv '+L.fmt(total)+' rundar',()=>{
          const wins=range(total).filter(()=>L.trial('monty',[n]).hit).length;
          api.update({batch:{wins,total}});
        }),s.batch?api.next('Neste steg'):null);
    }
    const hints=[
      ['Tenk på førstevalet før verten opnar noko.','Premien kan liggje bak kvar av dei tre dørene. Berre éi er førstevalet ditt.'],
      ['Sjå kva dør verten opna. Var premien der?', 'Verten kjenner plasseringa og har lov til å opne ei anna dør berre når ho er tom.'],
      ['Tenk på kva som skjer om du trefte premien med førstevalet.', 'Byt vinn berre når premien ligg bak ei anna dør enn førstevalet.'],
      ['Du startar alltid med dør 1. Tel dei to andre plasseringane.', 'Av tre like sannsynlege plasseringar gir to treff ved byte.'],
      ['Kor ofte valde du rett då alle hundre dørene var stengde?', '99 av 100 moglege premieplasseringar er utanfor førstevalet. Då er premiedøra bytevalet.']
    ][index-20];
    const intro=index<=21?[doors({})]:index===23?[
      note('Førsteval','Du vel dør 1 i alle tre radene.'),
      ...range(3).map(prize=>box('door-lesson door-example',...range(3).map(i=>
        box('door-face'+(i===prize?' has-prize':''),bold('Dør '+(i+1)),el('span','',i===prize?'Premie':'Tom')))))
    ]:[
      note('Regelen til verten','Verten opnar '+(n===3?'éi tom dør':'98 tomme dører')+'. Du kan bli ved førstevalet eller byte til den andre stengde døra.')];
    return [
      s=>question(s,'gjett','Gjett',m.guess,'Premien er like sannsynleg bak kvar dør før du vel.',intro,m.choices),
      practice,
      s=>question(s,'grunn','Forstå',m.question,'Bruk regelen til verten og det du såg i førre steg.',visuals(s),m.answers,hints),
      s=>screen('forklaring','Forklaring',[
        'Éi rett dør av tre','Verten veit kvar premien ligg','Byte vinn når førstevalet bommar',
        'To av tre plasseringar','99 av 100 ved byte'
      ][index-20],m.why,visuals(s))
    ];
  }

  L.registerWorldLessons([20,21,22,23,24],build);
})(Lab);
