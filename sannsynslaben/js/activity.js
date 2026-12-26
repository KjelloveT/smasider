(function(L){
  'use strict';
  const {box,row,panel,el,p,bold,button,range,art,navButton:nav}=L;
  function markTask(labels,correct,refresh,selection,columns){
    const grid=box('mission-grid');
    grid.style.setProperty('--cols',columns);
    labels.forEach((label,i)=>{
      const b=button(label,()=>{
        if(selection.has(i))selection.delete(i);
        else selection.add(i);
        refresh();
      },'compact');
      b.setAttribute('aria-pressed',selection.has(i));
      grid.append(b);
    });
    return {grid,ready:correct.length===selection.size&&correct.every(i=>selection.has(i))};
  }

  function activity(index,host,finish,mark){
    const m=L.missions[index],world=Math.floor(index/5)+1;
    let phase=0,guess='',message='',answered=false,opened=false,removed=index===2;
    const selection=new Set(),choices=Vy.shuffle(m.answers);
    const s=L.experiment(m.id,m.v,render);
    s.root=host;
    const board=()=>nav('Til stien','verd-'+world+'-'+(index%5+1),'arrowLeft');
    function diagram(){
      if(index===17)return row(...['KK','KM','MK','MM'].map(x=>el('b','token',x)));
      if(index===18)return row(...range(6).map(i=>el('b','token',i+1)));
      if(index===19&&phase===2)return L.tree(s);
      if(index===23)return row(...range(3).map(i=>box('lab-panel',art('monty'),bold('Dør '+(i+1)))));
      if(index===26)return row(...[0,1,2].map(L.card));
      if(index===27)return row(...range(5).map(i=>el('b','token',i+1)));
      if(index===2||index===3){
        const a=removed&&phase>0?2:3;
        const model=L.experiment('bowl',[a,7,1,1],()=>{});
        model.order=a===2?[2,3,0,4,5,1,6,7,8]:[3,4,0,5,6,1,7,8,9,2];
        return box('lab-panel',L.scene(model),bold(a+' raude og 7 blå i skåla'),
          a===2?row(art('red'),'På bordet'):null);
      }
      if(index===24||index===22)return row(art('monty'),bold(s.v[0]+' dører'));
      if(index===25&&phase===1&&s.data.n)return row(...s.data.last.cards.map(L.card));
      if(index===29){
        if(!s.data.n)return art('shuffle');
        const grid=box('card-positions');
        s.data.last.cards.forEach((id,i)=>{
          const position=el('span',id===i?'picked':'',i+1);
          grid.append(position);
        });
        return box('lab-panel',bold(s.data.last.bin+' på same plass av 52'),grid,p('Ramme viser kort som ligg på den opphavlege plassen.'));
      }
      if(index===4&&phase!==1&&!s.show)return art('bag');
      return L.scene(s);
    }
    function practice(left,right){
      right.append(p(m.action));
      let ready=s.data.n>0&&!s.pending;
      function set(labels,correct,cols){
        const marked=markTask(labels,correct,render,selection,cols);
        ready=marked.ready;
        left.append(marked.grid);
        if(!ready&&selection.size)right.append(p(selection.size+' valde. Sjå etter fleire eller fjern eit val.'));
      }
      if(index===1){
        ready=L.matchesTarget('bowl',s.v,[1,2]);
        right.append(bold(s.v[0]+' raude av 4'));
      }else if(index===2||index===3){
        ready=removed===(index===3);
        if(!ready)right.append(button(index===2?'Legg tilbake':'Ta ut ei raud kule',()=>{removed=!removed;render();},'primary'));
      }else if(index===4){
        ready=opened;
        if(!opened)right.append(row(button('Trekk 10',()=>{s.run(10);render();},'primary'),
          button('Trekk 100',()=>{s.run(100);render();})));
        if(s.data.n&&!opened)right.append(button('Opne posen',()=>{opened=s.show=true;render();}));
      }else if([7,8,9].includes(index)){
        const cols=s.v[0],pairs=range(6*cols);
        const sum=i=>Math.floor(i/cols)+i%cols+2;
        left.replaceChildren(bold('A nedover · B bortover'),p('Ruta viser summen.'),
          box('pair-grid'));
        const grid=left.lastChild;
        grid.style.setProperty('--cols',cols+1);
        grid.append(bold('A/B'),...range(cols).map(i=>bold(i+1)));
        const correct=index===7?[10]:pairs.filter(i=>sum(i)===s.v[1]);
        const marked=markTask(pairs.map(sum),correct,render,selection,cols);
        ready=marked.ready;
        for(const i of pairs){
          if(i%cols===0)grid.append(bold(1+i/cols));
          const cell=marked.grid.firstChild;
          cell.setAttribute('aria-label','A '+(Math.floor(i/cols)+1)+', B '+(i%cols+1));
          grid.append(cell);
        }
        right.append(p(selection.size+' valde par.'));
      }else if([12,13,14].includes(index)){
        right.append(L.settings(s,s.change));
        const [a,b,c]=s.v;
        ready=index===12?L.matchesTarget('wheel',s.v,[1,4]):index===13?a===b+c&&b===c:a===b&&b===c;
      }else if(index===17)set(['KK','KM','MK','MM'],[0,1,2],2);
      else if(index===18)set([1,2,3,4,5,6],[1,3,4,5],3);
      else if(index===19){
        left.replaceChildren();
        const branch=(a,b)=>row(button('Raud · '+a,()=>{selection.add(selection.size);message='';render();},'primary'),
          button('Blå · '+b,()=>{message='Denne greina gir ei blå kule. Følg den raude greina.';render();},'tool'));
        left.append(bold('Første trekk'),selection.size?bold('Raud · 3/10'):branch('3/10','7/10'));
        if(selection.size)left.append(bold('Andre trekk'),selection.size===2?bold('Raud · 2/9'):branch('2/9','7/9'));
        ready=selection.size===2;
      }else if([20,21].includes(index)){
        if(ready)right.append(bold(s.won?'Du fann premien.':'Du fekk ei tom dør.'));
      }else if(index===23)set(['Premie bak 1','Premie bak 2','Premie bak 3'],[1,2],1);
      else if(index===26)set(['4 1 2 3','1 4 2 3','1 2 4 3','1 2 3 4','1 3 4 2'],[0,1,2,3],2);
      else if(index===27){
        const numbers=range(5).map(i=>i+1);
        const pairs=numbers.flatMap(a=>numbers.map(b=>[a,b]));
        set(pairs.map(([a,b])=>a+' · '+b),pairs.flatMap(([a,b],i)=>a<b?[i]:[]),5);
        right.append(p('Vel det minste talet først i kvart par.'));
      }else{
        const count=({0:10,5:20,6:6,10:30,11:100,15:52,22:100,24:1000,28:1000})[index]||1;
        right.append(button(index===25||index===29?'Stokk korta':count===1?'Trekk to kort':'Prøv '+L.fmt(count)+' gonger',()=>{
          s.reset();s.run(count);selection.clear();render();
        },'primary'));
        if(index===25&&s.data.n){
          const permutations=['123','132','213','231','312','321'];
          const match=s.data.last.cards.map(i=>i+1).join('');
          set(permutations.map(x=>x.split('').map(i=>['A','2','3'][i-1]).join('  ')),[permutations.indexOf(match)],3);
        }
      }
      if(s.data.n){
        const {n,hits}=s.data;
        if([22,24].includes(index))right.append(bold('Byt · '+hits+' av '+n+'     Bli · '+(n-hits)+' av '+n));
        else if(![20,21,25,29].includes(index)){
          const target=index===16?'to hjarter':({bowl:'raud',bag:'raud',coin:'kron',cards:'hjarter',die:'seksar',wheel:'raud',numbers:'alle rette'})[m.id];
          right.append(bold('Treff ('+target+') · '+hits+' av '+n));
          if(index===5)right.append(p(s.data.recent.map(x=>x?'K':'M').join(' ')));
        }
      }
      if(ready)right.append(button('Gå til forklaringa',()=>{phase=2;message='';render();},'positive'));
      else if([1,7,8,9,12,13,14,17,18,23,25,26,27].includes(index))
        right.append(button('Hint',()=>{message=m.why;render();},'quiet'));
    }
    function render(){
      const prev=document.activeElement;
      const key=b=>b.getAttribute('aria-label')||b.textContent;
      const active=host.contains(prev)?key(prev):null;
      const back=button('Førre steg',()=>{phase--;message='';render();},'quiet');
      const head=row(board(),bold(L.worlds[world-1][0]+' · Oppdrag '+(index%5+1)+' av 5'),
        button('Del oppdraget',()=>L.copyRoute('steg-'+(index+1)),'quiet'));
      const phases=row(...['Gjett','Prøv','Forstå'].map((name,i)=>{
        const item=el('span','phase',i+1+'  '+name);
        if(i===phase)item.setAttribute('aria-current','step');
        return item;
      }));
      const left=box('lab-panel example',diagram()),right=box('lab-panel prompt',L.h(m.name));
      if(phase!==1||![1,20,21].includes(index)){
        for(const b of left.querySelectorAll("button"))b.disabled=true;
      }
      if(!phase){
        right.append(p(m.guess));
        for(const choice of [...m.choices,'Hopp over gissinga'])right.append(button(choice,()=>{
          phase=1;guess=m.choices.includes(choice)?choice:'';
          render();
        },m.choices.includes(choice)?'tool':'quiet'));
      }else if(phase===1){
        if(guess)right.append(p('Du gjetta «'+guess+'».'));
        practice(left,right);
        right.append(back);
      }else{
        if(index===29)left.append(p('Sannsyn i modellen · '+s.model.raw));
        if([2,3].includes(index))left.append(L.hundred(index===2?.3:2/9));
        right.append(p(m.question));
        if(!answered){
          for(const answer of choices)right.append(button(answer,()=>{
            answered=answer===m.answers[0];
            if(answered)mark(index);
            message=answered?'':'Prøv igjen. '+m.why;
            render();
          },'tool'));
          right.append(back);
        }else{
          right.append(bold('Det stemmer!'),p(m.why),
            button(index===29?'Fullfør stien':index%5===4?'Til neste verd':'Neste oppdrag',()=>finish(index),'positive'),
            button('Prøv igjen',()=>activity(index,host,finish,mark),'quiet'));
        }
      }
      if(message)right.append(el('p','feedback',message));
      right.setAttribute('aria-live','polite');
      const card=panel(head,phases,box('challenge',left,right));
      card.classList.add('mission');
      host.replaceChildren(card);
      s.animate=false;
      if(active){
        const same=[...card.querySelectorAll('button,input')].find(b=>key(b)===active);
        if(same)same.focus({preventScroll:true});
        else {right.tabIndex=-1;right.focus({preventScroll:true});right.scrollIntoView({block:'nearest'});}
      }
    }
    render();
  }
  L.activity=activity;
})(Lab);
