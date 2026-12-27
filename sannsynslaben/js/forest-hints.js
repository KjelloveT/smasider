/* Eitt bilete om gongen. Kvart nivå tek utgangspunkt i tala i same øving. */
(function(L){
  'use strict';
  const {box,el,bold,fmt,percent,range,hundred,forestView:V}=L;
  const {fraction,strip,total,count}=V;
  const note=text=>el('span','',text);
  const equation=(...items)=>box('hint-equation',...items.map(x=>typeof x==='string'?bold(x):x));
  const pair=(left,right)=>box('hint-pair',left,right);
  const panel=(...items)=>box('hint-panel',...items);
  const part=(a,b)=>strip(total(a,b));
  const pct=(a,b)=>percent(a/b);

  // Like lange felt viser delar av den same heile, òg når nemnarane er ulike.
  function bar(red,n,blue=false){
    const track=box(blue?'hint-bar hint-bar--blue':'hint-bar',...range(n).map(i=>box(i<red?'part':'other')));
    const hits=blue?n-red:red;
    track.setAttribute('role','img');
    track.setAttribute('aria-label',hits+' av '+n+' delar er '+(blue?'blå':hits===1?'raud':'raude'));
    return track;
  }
  function digits(tenths,hundredths){
    const place=(digit,name)=>box('hint-place',bold(digit),note(name));
    return box('hint-digits',place(0,'Heile'),bold(','),place(tenths,'Tidelar'),place(hundredths,'Hundredelar'));
  }
  function rowExample(n){
    return panel(bold(n===1?'1 rad':'2 rader'),hundred(n/10),
      equation(fraction(n,10),'=',pct(n,10)),bold('= '+fmt(n/10)));
  }
  function readGrid(q,s){
    const {a,hint}=q,whole=Math.floor(a/10),rest=a%10;
    const aboveOne=Number(s.written?.replace(',','.'))>=1;
    switch(s.hintLevel){
      case 1:return [aboveOne?'Delen er mindre enn 1. Skriv 0 før komma.':hint,
        equation(hundred(1/10),fraction(1,10),'=','0,1')];
      case 2:return ['Samanlikn éi og to heile rader.',pair(rowExample(1),rowExample(2))];
      case 3:return ['Legg til dei ekstra rutene.',pair(
        panel(bold(whole===1?'1 heil rad':whole+' heile rader'),hundred(whole/10),bold(fmt(whole/10))),
        panel(bold(rest+' ruter til'),hundred(rest/100),bold(fmt(rest/100))))];
      default:return ['Les frå venstre mot høgre.',digits(whole,rest),
        equation(fmt(whole/10),'+',fmt(rest/100),'=',fmt(a/100))];
    }
  }

  function build(q,s,current){
    const {a,b,hint,guide}=q;
    const blue=guide==='certain',asDecimal=guide==='buildTenths';
    const value=n=>asDecimal?fmt(n/b):pct(blue?b-n:n,b);
    const caption=blue?'blå':'raud';
    if(s.hintLevel===1){
      if(blue)return [hint,part(current,b),bold(V.redCount(current)+' i skåla')];
      return [hint,part(1,b),equation(fraction(1,b),'=',value(1))];
    }
    if(s.hintLevel===2){
      if(blue)return ['Éi raud kule gir berre fire blå.',part(1,b),equation('Blå',fraction(b-1,b),'=',pct(b-1,b))];
      return ['Tel dei raude delane.',bar(a,b),equation(fraction('?',b),'=',value(a))];
    }
    if(s.hintLevel===3)return ['Samanlikn sjansen for '+caption+'.',
      note('Skåla di · '+value(current)),bar(current,b,blue),note('Målet · '+value(a)),bar(a,b,blue)];
    const delta=a-current,n=Math.abs(delta);
    const instruction=!n?'No passar skåla. Sjekk svaret.':delta>0?
      (n===1?'Byt éi blå kule til raud.':'Byt '+n+' blå kuler til raude.'):
      (n===1?'Byt éi raud kule til blå.':'Byt '+n+' raude kuler til blå.');
    return [instruction,part(a,b),bold('Mål · '+V.redCount(a)+' og '+(b-a)+' blå')];
  }

  function match(q,s){
    const {matches,hint,guide,balls}=q;
    if(s.hintLevel===4){
      const selected=s.selected??[];
      const extra=selected.find(x=>!matches.includes(x)),missing=matches.find(x=>!selected.includes(x));
      const cue=extra?'Ta bort «'+extra+'».':missing?'Legg til «'+missing+'».':'No passar vala. Sjekk svaret.';
      return [cue,equation(...matches.map(x=>box('hint-choice',bold(x))))];
    }
    if(guide==='matchHalf'){
      const half=count(balls);
      if(s.hintLevel===1)return [hint,strip(balls.map((_,i)=>i%2===0))];
      if(s.hintLevel===2)return ['Kvar gong er éi av to raud.',equation(fraction(half,balls.length),'=',fraction(1,2)),bar(1,2)];
      return ['Vel alle tre skrivemåtane.',bar(5,10),equation(fraction(1,2),'=','0,5','=','50 %')];
    }
    if(s.hintLevel===1)return [hint,bar(1,4),equation('100 % ÷ 4','=','25 %')];
    if(s.hintLevel===2)return ['25 % er like mykje. Du treng meir.',
      pair(panel(bold('0,05'),bar(1,20),bold('5 %')),panel(bold('2/10'),bar(2,10),bold('20 %')))];
    return ['Sjå kva som går forbi 25 %.',note('1/4 = 25 %'),bar(5,20),
      note('0,3 = 30 %'),bar(6,20),note('1/2 = 50 %'),bar(10,20)];
  }

  function redFraction({a,b,hint},{hintLevel}){
    switch(hintLevel){
      case 1:return [hint,part(a,b),equation(fraction('Raude','Alle'))];
      case 2:return ['Døme med fem kuler',part(2,5),equation(fraction(2,5),'=','2/5')];
      case 3:return ['Kor mange raude skal stå over streken?',part(a,b),equation(fraction('?',b))];
      default:return ['Bruk skråstrek når du skriv brøken.',part(a,b),equation(fraction(a,b),'=',a+'/'+b)];
    }
  }
  function fifths({a,b,hint},{hintLevel}){
    switch(hintLevel){
      case 1:return [hint,bar(1,b),equation('100 ÷ 5 = ?')];
      case 2:return ['Éi kule fyller to rader.',equation(hundred(1/b),fraction(1,b),'=','20 %')];
      case 3:return ['Legg saman dei raude delane.',bar(a,b),equation(a+' × 20 % = ?')];
      default:return ['Gong begge tala med 20.',bar(a,b),equation(fraction(a,b),'=',fraction(20*a,100),'=',pct(a,b))];
    }
  }
  function compare({a,b,hint},{hintLevel}){
    const halves=hintLevel===2;
    const label=(name,n,d)=>note(name+' · '+(hintLevel>2?pct(n,d):n+' av '+d));
    if(hintLevel===4)return ['Vel skåla med størst raud del.',pair(
      panel(bold('Skål A'),hundred(a/b),bold(pct(a,b))),panel(bold('Skål B'),hundred(4/10),bold('40 %'))),
      equation('50 % > 40 %')];
    return [hintLevel===1?hint:halves?'Skriv begge som tidelar.':'Éin tidel er 10 %.',
      label('A',halves?5:a,halves?10:b),halves?bar(5,10):bar(a,b),label('B',4,10),bar(4,10)];
  }
  function blue({a,b,hint},{hintLevel}){
    switch(hintLevel){
      case 1:return [hint,part(b-a,b),bold('Raud + blå = 100 %')];
      case 2:return ['Trekk frå den raude delen.',bar(b-a,b,true),equation('100 % − '+pct(b-a,b)+' = ?')];
      case 3:return ['Kvar blå kule tel 10 %.',part(b-a,b),equation(a+' × 10 % = ?')];
      default:return ['Det som er att, er blått.',bar(b-a,b,true),equation('100 % − '+pct(b-a,b)+' = '+pct(a,b))];
    }
  }
  function findMistake({a,b,hint},{hintLevel}){
    switch(hintLevel){
      case 1:return [hint,equation(hundred(1/b),fraction(1,b),'=','0,01')];
      case 2:return ['Fem ruter eller fem rader?',pair(
        panel(bold('5 ruter'),hundred(a/b)),panel(bold('5 rader'),hundred(a/10)))];
      case 3:return ['Det er ingen heile raude rader.',digits(0,a)];
      default:return ['Kven viser fem hundredelar?',pair(
        panel(bold('Iben'),hundred(a/10),bold('0,5')),panel(bold('Amir'),hundred(a/b),bold('0,05')))];
    }
  }
  function percentFraction({a,b,hint},{hintLevel}){
    const n=a*100/b;
    switch(hintLevel){
      case 1:return [hint,equation(hundred(a/b),fraction('?',100))];
      case 2:return ['Byt ut prosentteiknet med /100.',equation(n+' %','=',fraction(n,100))];
      case 3:return ['Kvar del er 25 ruter. Tel dei raude delane.',bar(a,b),equation(fraction('?',b))];
      default:return ['Begge brøkane passar.',bar(a,b),equation(n+'/100','=',a+'/'+b)];
    }
  }
  function removed({a,b,hint},{hintLevel}){
    switch(hintLevel){
      case 1:return [hint,part(a,b),bold('Att i skåla')];
      case 2:return ['Éi raud kule mindre. Éi kule mindre i alt.',equation(fraction('3 − 1','5 − 1'),'=',fraction(a,b))];
      case 3:return ['Ei raud og ei blå i kvart par.',strip([true,false,true,false]),equation(fraction(a,b),'=',fraction(1,2))];
      default:return ['Ein halv er fem tidelar.',bar(5,10),equation(fraction(a,b),'=',fraction(5,10),'=','0,5')];
    }
  }
  function observed({a,b,hint,balls},{hintLevel}){
    const first=count(balls.slice(0,10));
    switch(hintLevel){
      case 1:return [hint,part(first,10),part(a-first,10),equation(first+' + '+(a-first)+' = ?')];
      case 2:return ['Kvart trekk står for fem ruter.',bar(1,b),equation('100 ÷ 20 = 5')];
      case 3:return ['Gong både oppe og nede med 5.',bar(a,b),equation(fraction(a+' × 5','20 × 5'),'=',fraction('?',100))];
      default:return ['Så stor del av trekka gav raudt.',equation(hundred(a/b),fraction(a,b),'=',pct(a,b))];
    }
  }
  function round({a,b,hint},{hintLevel}){
    switch(hintLevel){
      case 1:return [hint,bar(1,10),equation('0,1 = 10 %')];
      case 2:return ['Sjansen er litt større enn to tidelar.',bar(2,10),equation('0,222… > 0,2')];
      case 3:return ['Gong med hundre for å få prosent.',equation(fraction(a,b),'=','0,222…'),equation('0,222… × 100 = 22,222…')];
      default:return ['Vel den næraste heile prosenten.',equation(hundred(a/b),fraction(a,b),'≈','22 %')];
    }
  }
  function next({a,b,hint},{hintLevel}){
    switch(hintLevel){
      case 1:return [hint,part(a,b),bold('I skåla no')];
      case 2:return ['Det er skåla som avgjer sjansen.',note('Førre ti trekk'),bar(5,10),note('I skåla no'),bar(a,b)];
      case 3:return ['Kvar raud kule står for 10 %.',part(a,b),equation(a+' × 10 % = ?')];
      default:return ['Bruk dei tre raude i skåla.',part(a,b),equation(fraction(a,b),'=','0,3','=','30 %')];
    }
  }
  const guides={redFraction,buildQuarter:build,readGrid,fifths,compare,buildTenths:build,matchHalf:match,
    blue,findMistake,percentFraction,removed,observed,certain:build,round,greater:match,next};

  function render(q,s,current){
    const [instruction,...figure]=guides[q.guide](q,s,current);
    const hint=box('forest-hint',note(instruction),panel(...figure));
    hint.dataset.level=s.hintLevel;
    hint.setAttribute('role','group');
    hint.setAttribute('aria-label','Hjelp '+s.hintLevel+' av 4');
    return hint;
  }
  L.forestHints={render};
})(Lab);
