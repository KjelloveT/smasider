/* Klasseøktene brukar dei same forsøka, modellane og elevhandlingane som fri tavle. */
(function(L,D){
  'use strict';
  const {el,art,p,bold,range}=L;
  const {area,line,stack,pair,spread,subtitle,action,primary,choice,stations,picture,studioResults}=D;

  function initial(m,t,s){
    if(s.id==='bag')return pair(picture(m,{...s,data:{}}),D.prediction(m,s,true));
    const artNode=s.id==='walk'?L.walkDiagram(s.v,[]):s.id==='wheel'?stations.wheel.picture(m,{...s,data:{}}):art(s.id);
    const left=s.id==='shuffle'?line(...range(3).map(L.card)):s.id==='numbers'?line(...range(5).map(i=>el('b','token',i+1))):artNode;
    return pair(area('wood',left),area('sky',subtitle(t.steps[0][2]),
      line(...t.guess.map(v=>choice(v,()=>{m.guess=v;m.refresh();},m.guess===v))),p('Vel eit giss eller snakk saman først.')));
  }
  function runStep(m,s,t){
    // Når posen har nådd hundre, skal steg to framleis vise dei første ti.
    const sample=s.id==='bag'&&s.study.ten?{...s,data:s.study.ten}:s;
    const showGuess=s.id==='bag'&&!sample.data.n?'Første giss · '+s.study.first+' av 10':m.guess!==null?'De gissa «'+m.guess+'».':null;
    const start=s.id==='monty'?'Vel ei av dei tre dørene. Vent med å bestemme om de vil byte.':
      'Prøv éin gong først. Kva legg de merke til?';
    const observed=sample.data.n||s.pending?studioResults(m,sample):area('sky',bold(start));
    const view=pair(picture(m,sample),stack(showGuess?bold(showGuess):null,observed));
    const n=sample.data.n,left=t.count-n;
    if(left<=0)return [view,true];
    if(s.pending||s.id==='monty'&&n===0)return [view,null];
    const [single,verb,unit]=D.commands(s);
    const units={cards:unit,walk:unit,monty:left===1?'runde':unit};
    const more=verb+' '+left+' '+(units[s.id]||'gonger')+(n?' til':'');
    return [view,line(s.id==='monty'?null:primary(single,()=>m.run([s],1),'once'),
      left>1||s.id==='monty'?action(more,()=>m.run([s],left),'tool',null,'perform'):null)];
  }
  function revise(m,s){
    const n=s.data.n;
    const ten=L.forestView.history(s.study.ten.recent,'Første ti');
    const data=n===10?area('wood',ten,p('Kva fortel ti trekk? Kva kan vi framleis vere usikre på?')):
      area('wood',ten,bold('Alle '+n+' trekka · '+s.data.hits+' raude'),L.hundred(s.data.hits/n));
    return [pair(data,D.prediction(m,s)),n>=100?true:primary('Trekk 90 til',()=>m.run([s],90),'perform')];
  }
  function discuss(m,s){
    const sample=studioResults(m,{...s,show:true});
    const t=D.lessons[s.id];
    const response=t.conclusion?area('wood',bold(t.steps[0][2]),
      m.guess!==null?p('De gissa «'+m.guess+'».'):null,bold(t.conclusion)):null;
    return pair(stack(response,sample),stations[s.id].math(s));
  }
  function finalPicture(s,answer){
    const id=s.id;
    if(id==='coin')return L.paths.tiles(['KK','KM','MK','MM'].map((v,i)=>L.paths.chip(v,answer&&i!==0)),2);
    if(id==='wheel')return stack(D.equalWheel(range(12).map(i=>answer&&i<3?1:2)),
      bold(answer?'Tre blå delar av tolv':'Tolv like store delar'));
    if(id==='bag')return stack(L.hundred(.62),bold('62 av 100 trekk'));
    if(id==='cards')return stack(line(L.card(26),bold('Ruter på bordet')),p('Resten av stokken ligg klar.'));
    if(id==='monty')return stack(L.paths.tiles(range(10).map(i=>L.paths.chip(i+1,i===0)),5),p('Den merkte døra er førstevalet.'));
    if(id==='walk')return L.walkDiagram([2,1,1],[],answer);
    if(id==='shuffle')return line(...range(4).map(L.card));
    return line(...range(6).map(i=>el('b','token',i+1)));
  }
  function exit(m,s,t){
    const [labels,index,reason]=t.exit;
    const verdict=m.exit===null?'Slik kan de tenkje':m.exit===index?'Rett!':'Sjå ein gong til.';
    return pair(area('wood',finalPicture(s,m.answer)),
      area(m.answer?'mint':'sky',subtitle(t.steps[4][2]),
        line(...labels.map((text,i)=>choice(text,()=>{m.exit=i;m.answer=false;m.refresh();},m.exit===i))),
        m.answer?stack(subtitle(verdict),bold('Svar · '+labels[index]),p(reason)):
          action('Vis forklaringa',()=>{m.answer=true;m.refresh();},'positive','eye')));
  }
  function seminar(m){
    const i=m.step,t=D.lessons[m.lesson],s=m.rounds[0];
    const [stage,,q,desc]=t.steps[i];
    let content,go=true;
    if(i===0)content=initial(m,t,s);
    if(i===1)[content,go]=runStep(m,s,t);
    if(i===2){
      if(s.id==='bag')[content,go]=revise(m,s);
      else content=D.investigate(m,s);
    }
    if(i===3)content=discuss(m,s);
    if(i===4){
      content=exit(m,s,t);
      go=action('Avslutt økta',()=>m.go('home'),'positive','check');
    }
    const move=delta=>{
      if(s.pending||m.job)return;
      if(delta===1&&s.id==='bag'){
        if(i===0&&!s.data.n)s.study.first=s.estimate;
        if(i===1&&!s.study.ten)s.study.ten={...s.data,recent:s.data.recent.slice()};
        if(i===2)s.study.second=s.estimate;
      }
      m.step+=delta;m.refresh();
    };
    const back=i&&!s.pending?action('Førre steg',()=>move(-1),'quiet','arrowLeft','prev'):null;
    const next=go===true?D.next(m,()=>move(1)):go;
    const heading=i===0?t.topic:i===4?'Eitt siste spørsmål':q;
    const text=i===2&&s.id==='bag'&&s.data.n===100?'Vi har trekt hundre gonger frå den same posen. Kva trur de no?':desc;
    return D.panel(D.stepBar(i,5,stage,t.topic),D.title(heading),p(text),content,
      m.job?D.progress(m,false):spread(line(back),next));
  }
  function prepFigure(m,t,id){
    const s=m.make([id,t.values,true]);
    if(id==='bag'){
      s.secret=4;s.reset();
      return stack(bold('Døme med fire raude. Klassen får ein ny pose.'),stations.bag.math(s));
    }
    return stations[id].math(s);
  }
  Object.assign(D,{seminar,prepFigure});
})(Lab,Lab.desk);
