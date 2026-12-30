(function(L,D){
  'use strict';
  const {el,box,p,bold,button,fmt}=L;
  const line=(...items)=>box('desk-line',...items);
  const spread=(...items)=>box('desk-line desk-spread',...items);
  const stack=(...items)=>box('desk-stack',...items);
  const pair=(...items)=>box('desk-pair',...items);
  const panel=(...items)=>box('vp-panel vp-panel--plain desk-panel',...items);
  const area=(kind,...items)=>box('desk-area desk-'+kind,...items);
  const title=text=>el('h2','desk-question',text);
  const subtitle=text=>el('h3','desk-topic',text);
  const prompt=(q,body)=>area('sky',label('Snakk saman','messageSquare'),subtitle(q),p(body));
  function symbol(name){
    const node=el('span','lab-icon');
    node.innerHTML=ICON(name,20);
    return node;
  }
  const label=(t,i)=>line(i?symbol(i):null,bold(t));
  function action(text,fn,kind='quiet',icon,key=text){
    const b=button(text,fn,kind);
    if(icon)b.prepend(symbol(icon));
    b.dataset.key=key;
    return b;
  }
  function primary(text,fn,key){
    const b=action(text,fn,'primary',null,key);b.classList.add('vp-button--large');return b;
  }
  function choice(text,fn,on){
    const b=action(text,fn,'tool');
    b.setAttribute('aria-pressed',on);
    return b;
  }
  function progress(m,canStop=true){
    const j=m.job;
    if(!j.left)return area('warm',bold('Vi legg den siste kula tilbake.'));
    return area('warm',spread(bold(fmt(j.total-j.left)+' av '+fmt(j.total)+' forsøk'+(j.targets.length===2?' i kvar serie':'')),
      line(action(j.paused?'Hald fram':'Pause',m.pause,'primary',j.paused?'play':'pause','pause'),
        j.interval>100?action('Vis resten no',m.skip,'tool'):null,
        canStop?action('Stopp',m.stop,'quiet','stop'):null)));
  }
  function percent(r,n){
    const scaled=1000*r/n;
    if(scaled>0&&scaled<1||scaled<1000&&scaled>999)return L.percent(r/n);
    return (Number.isInteger(scaled)?'':'≈ ')+fmt(100*r/n,1)+' %';
  }
  function equivalent(model){
    const [r,n]=model.raw.split('/').map(Number),[a,b]=model.simple.split('/').map(Number);
    const frac=L.forestView.fraction;
    const items=[frac(r,n)];
    if(r!==a&&b!==1)items.push('=',frac(a,b));
    if(Number.isInteger(10000*a/b))items.push('=',fmt(a/b));
    const pct=percent(a,b);
    items.push(pct.startsWith('≈')?pct:'= '+pct);
    return box('desk-line desk-equation',...items.map(item=>typeof item==='string'?el('span','',item):item));
  }
  function chances(s,heading){
    const {n,hits}=s.data;
    if(!n)return null;
    const fill=el('i'),mark=el('b');
    fill.style.width=100*hits/n+'%';mark.style.left=s.model.p*100+'%';
    const scale=box('bar-track',fill,s.show?mark:null);
    scale.setAttribute('aria-hidden','true');
    return stack(spread(bold(heading),bold(percent(hits,n))),scale,
      s.show?box('theory',bold('Sjansen kvar gong · '+L.percent(s.model.p))):null);
  }
  function next(m,fn){
    return action('Neste steg',fn,'primary','arrowRight','next');
  }
  Object.assign(D,{line,spread,stack,pair,panel,area,title,subtitle,prompt,label,action,primary,choice,
    progress,percent,equivalent,chances,next,symbol});
})(Lab,Lab.desk);
