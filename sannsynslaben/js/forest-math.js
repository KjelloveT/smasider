(function(L){
  'use strict';
  const {box,el,bold,button,fmt,percent,forestView:V,forestPractice:P}=L;
  function equivalent(a,b,parts=3){
    const p=L.ratio(a,b).p;
    const item=(label,value)=>box('forest-value',el('span','',label),value);
    const views=[item('Brøk',V.fraction(a,b)),item('Desimaltal',bold(fmt(p))),item('Prosent',bold(percent(p)))];
    return box('forest-readout',...views.slice(0,parts).flatMap((view,i)=>i?[bold('='),view]:[view]));
  }
  // Her er nemnaren alltid 4, 5 eller 10. Alle delane gir heile hundredelar.
  function places(a,b){
    const [whole,decimals]=(a/b).toFixed(2).split('.');
    const [tenths,hundredths]=decimals;
    const table=el('table','forest-places');
    const header=table.createTHead().insertRow(),digits=table.createTBody().insertRow();
    const values=['',whole,',',tenths,hundredths];
    ['Tiarar','Einarar','','Tidelar','Hundredelar'].forEach((name,i)=>{
      const label=el('th','',name);
      label.scope='col';
      if(!name)label.setAttribute('aria-label','Komma');
      header.append(label);
      const digit=digits.insertCell();
      if(values[i])digit.append(bold(values[i]));
      if(values[i]>'0'&&values[i]<='9')digit.className='used';
    });
    const parts=[];
    if(whole==='1')parts.push('1 heil');
    if(tenths!=='0')parts.push(tenths+(tenths==='1'?' tidel':' tidelar'));
    if(hundredths!=='0')parts.push(hundredths+' hundredelar');
    table.createCaption().textContent=whole+','+decimals+' = '+(parts.join(' + ')||'0');
    return table;
  }
  L.forestMathMotion=(oldCard,newCard)=>{
    if(!oldCard||L.reduced.matches)return;
    const selector='.forest-readout .forest-value strong, .forest-places td strong';
    const previous=oldCard.querySelectorAll(selector);
    newCard.querySelectorAll(selector).forEach((digit,i)=>{
      if(!previous[i]||previous[i].textContent===digit.textContent)return;
      digit.animate([
        {transform:'translateY(.35em) rotateX(-78deg)'},
        {transform:'translateY(-.06em) rotateX(10deg)',offset:.72},
        {transform:'none'}
      ],{duration:320,easing:'ease-out'});
    });
  };
  function grid(a,b,caption){
    return box('forest-grid',L.hundred(a/b),bold(caption));
  }
  function rows(a){
    const markers=box('forest-row-key',...V.total(a,10).map(hit=>L.art(hit?'red':'blue')));
    markers.setAttribute('aria-hidden','true');
    return box('forest-grid',box('forest-aligned',markers,L.hundred(a/10)),
      bold(a+' av 10 rader · '+a*10+' av 100 ruter'));
  }
  function chance(a,b){
    return {balls:V.total(a,b),out:null};
  }
  function explanation({step,next,choices,update}){
    return [
      s=>step('Brøk','Tre av ti er raude',
        'Kvar kule har like stor sjanse til å bli trekt. Vi vil ha raud. Då er det tre kuler som gir treff, av ti vi kan trekkje.',
        [V.bowl(s),V.contents('I skåla',s.balls),
          box('forest-parts',V.fraction(3,10),box('forest-meaning',bold('Teljar · raude kuler'),bold('Nemnar · alle kuler')))],
        next('Sjå desimaltalet')),
      s=>step('Desimaltal','Tre tidelar er 0,3',
        'Brøkstreken tyder delt på. 3 delt på 10 er 0,3. Sjå på 3-talet rett etter komma. Det står på tidelsplassen. Vi kan òg skrive 0,30.',
        [V.contents('Kvar kule er ein tidel',s.balls),places(3,10),equivalent(3,10,2)],
        next('Sjå prosenten')),
      s=>step('Prosent','Éin tidel fyller ei heil rad',
        'Prosent tyder «av hundre». Tenk deg ti ruter for kvar kule. Tre raude kuler gir då 30 raude ruter av 100. Det er 30 %. Sjansen er den same.',
        [rows(V.count(s.balls)),equivalent(V.count(s.balls),10)],
        next('Prøv med fire kuler',chance(1,4))),
      s=>step('Ein firedel','Kor mange prosent er éin firedel?',
        'No er det fire kuler. Kvar kule får like mange av dei hundre rutene. Éi av kulene er raud. 1 delt på 4 er 0,25.',
        [V.contents('I skåla',s.balls),grid(1,4,'Ein firedel av hundre ruter'),places(1,4),equivalent(1,4,2)],
        choices([['4 %','Fire er talet på kuler. Kor mange ruter får kvar kule?'],
          ['25 %',{}],['40 %','Fire tidelar er meir enn ein firedel. Tel heile rader og rutene i den neste rada.']])),
      s=>{
        const a=V.count(s.balls),b=s.balls.length;
        const change=delta=>{
          const control=button(delta>0?'+':'−',()=>update(chance(a+delta,b)),'compact',delta>0?'Éi raud til':'Éi raud mindre');
          control.disabled=a+delta<0||a+delta>b;
          return control;
        };
        const options=[4,5,10].map(n=>{
          const choice=button(n+' kuler',()=>update(chance(1,n)),'tool');
          choice.setAttribute('aria-pressed',n===b);
          return choice;
        });
        return step('Utforsk','Same sjanse, tre skrivemåtar',
          'Éin firedel er 25 hundredelar. Det er 0,25 eller 25 %. Prøv gjerne å lage ein halv med både fire og ti kuler. Bruk − og + for å byte farge.',
          [V.contents('I skåla',s.balls),b===10?rows(a):grid(a,b,(100*a/b)+' av 100 ruter er raude'),places(a,b),equivalent(a,b)],
          box('forest-counter',change(-1),bold(V.redCount(a)+' av '+b),change(1)),box('forest-choices',...options),
          a*2===b?box('forest-reply',bold('Ein halv! '+a+' av '+b+' er 50 %.')):null);
      }
    ];
  }

  function buildState(q,s){
    return s.built??V.total(2,q.b);
  }
  function picture(q,s,update){
    const {a,b,balls}=q;
    switch(q.scene){
      case 'grid':return [grid(a,b,'10 rader med 10 ruter i kvar')];
      case 'share':return [box('forest-share',bold('Sjansen for raud'),V.fraction(a,b))];
      case 'out':return [V.bowl({balls:V.total(3,5),out:0}),V.contents('Att i skåla',V.total(a,b))];
      case 'trial':return [V.bowl({balls,out:null}),V.contents('I skåla',balls),
        V.history([true,false,false,true,true,false,true,false,true,false],'Ti trekk')];
      case 'compare':return [box('forest-compare',
        box('forest-example',bold('Skål A'),V.bowl(chance(2,4))),
        box('forest-example',bold('Skål B'),V.bowl(chance(4,10)))),
        V.contents('Skål A',V.total(2,4)),V.contents('Skål B',V.total(4,10))];
      case 'draws':return [V.history(balls.slice(0,10),'Trekk 1–10'),V.history(balls.slice(10),'Trekk 11–20')];
      case 'build':{
        const current=buildState(q,s);
        const pick=i=>update({built:current.map((x,j)=>i===j?!x:x)});
        return [V.bowl({balls:current,out:null},{pick:s.solution?null:pick}),V.contents('Skåla di',current)];
      }
      default:return [V.bowl({balls,out:null})];
    }
  }

  function entry(q,s,submit){
    const form=el('form','forest-entry');
    const input=el('input','vp-input');
    input.type='text';
    input.autocomplete='off';
    input.maxLength=22;
    input.setAttribute('aria-labelledby','forest-question');
    input.setAttribute('aria-describedby','forest-feedback');
    input.value=s.written??'';
    if(q.kind!=='fraction')input.inputMode='decimal';
    input.placeholder=q.kind==='fraction'?'Bruk / som brøkstrek':q.kind==='decimal'?'Skriv eit desimaltal':'Skriv talet';
    const check=button('Sjekk svaret',null,'primary');
    check.type='submit';
    form.onsubmit=e=>{
      e.preventDefault();
      const value=input.value.trim();
      submit(value,value+(q.kind==='percent'&&!value.endsWith('%')?' %':''));
    };
    form.append(box('forest-field',input,q.kind==='percent'?bold('%'):null),check);
    return form;
  }

  function exercise(q,s,last,{step,update,next}){
    const visual=picture(q,s,update);
    const show=(...actions)=>{
      const screen=step(q.tag,q.question,q.help,visual,...actions);
      if(s.hintLevel&&!s.solution){
        const current=q.kind==='build'?V.count(buildState(q,s)):null;
        screen.hint=L.forestHints.render(q,s,current);
      }
      return screen;
    };
    if(s.solution){
      const solved=box('forest-solution forest-reply',bold('Rett! '+s.solution),el('span','',q.why));
      const proceed=next(last?'Oppsummer øvinga':'Neste oppgåve',
        {built:null,written:null,selected:null,solution:null,hintLevel:0});
      return show(solved,proceed);
    }
    function submit(value,description){
      if(P.accepts(q,value))return update({solution:description,hintLevel:0});
      const empty=value===''||Array.isArray(value)&&!value.length;
      if(empty)return update({written:null},q.kind==='match'?'Vel minst eitt svar.':'Skriv eit svar først.');
      const hintLevel=Math.min((s.hintLevel||0)+1,4);
      const msg=q.kind==='match'||q.kind==='build'?'Ikkje heilt.':'Ikkje heilt. Du svarte «'+description+'».';
      update({written:typeof value==='string'?value:null,hintLevel},msg);
    }
    if(q.kind==='build'){
      const n=V.count(buildState(q,s));
      return show(button('Sjekk skåla',()=>submit(n,V.redCount(n)+' og '+(q.b-n)+' blå'),'primary'));
    }
    if(q.kind==='pick'){
      return show(box('forest-choices',...q.options.map(label=>button(label,()=>submit(label,label),'tool'))));
    }
    if(q.kind==='match'){
      const selected=s.selected??[];
      const toggle=label=>update({selected:selected.includes(label)?selected.filter(v=>v!==label):[...selected,label]});
      const buttons=q.options.map(label=>{
        const choice=button(label,()=>toggle(label),'tool');
        choice.setAttribute('aria-pressed',selected.includes(label));
        return choice;
      });
      return show(box('forest-choices forest-multiple',...buttons),
        button('Sjekk vala',()=>submit(selected,selected.join(' · ')),'primary'));
    }
    return show(entry(q,s,submit));
  }
  function forestMath(index,api){
    if(index===30)return explanation(api);
    const tasks=P.practiceSet();
    const lessons=tasks.map((q,i)=>s=>exercise(q,s,i===tasks.length-1,api));
    lessons.push(()=>api.step('Ferdig','Du har løyst alle '+tasks.length+' oppgåvene!',
      'Brøken viser delen av alle moglege utfall når kvart utfall er like sannsynleg. Del teljaren på nemnaren for å få desimaltalet. Gong desimaltalet med 100 for å finne prosenten.',
      [V.contents('To av fem',V.total(2,5)),grid(2,5,'40 av 100 ruter'),equivalent(2,5)]));
    return lessons;
  }
  L.forestMath=forestMath;
})(Lab);
