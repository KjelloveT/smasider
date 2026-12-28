(function(L){
  'use strict';
  const {box,el,bold,button,row,range,fmt,percent}=L;
  const P=L.paths;
  const sum=xs=>xs.reduce((a,b)=>a+b,0);
  function tiles(items,columns=5){
    const grid=box('path-tiles',...items.map(x=>typeof x==='object'?x:el('span','path-chip',x)));
    grid.style.setProperty('--cols',columns);
    return grid;
  }
  const chip=(name,hit)=>el('span','path-chip'+(hit?' marked':''),name);
  function bars(title,counts,labels,total=Math.max(1,...counts)){
    return box('path-bars',bold(title),...counts.map((count,i)=>{
      const fill=el('i');
      fill.style.width=100*count/total+'%';
      return box('path-bar',el('span','',labels[i]),box('path-track',fill),bold(fmt(count)));
    }));
  }
  function wheel(parts,labels=parts.map((_,i)=>['R','B','G'][i])){
    const colors={R:'#dd553a',B:'#13768c',G:'#ffc54b'};
    const disc=box('disc',bold('')),legend=box('path-key');
    let start=0;
    const stops=parts.map((n,i)=>{
      const angle=n*360/sum(parts),mid=(start+angle/2)*Math.PI/180;
      const tag=el('span','sector',labels[i]);
      tag.style.left=(50+36*Math.sin(mid))+'%';
      tag.style.top=(50-36*Math.cos(mid))+'%';
      disc.append(tag);
      legend.append(el('span','',({R:'Raud',B:'Blå',G:'Gul'})[labels[i]]+' · '+n+' av '+sum(parts)));
      start+=angle;
      return colors[labels[i]]+' '+(start-angle)+'deg '+start+'deg';
    });
    disc.style.background='conic-gradient('+stops.join(',')+')';
    disc.setAttribute('aria-hidden','true');
    return box('path-wheel',disc,legend);
  }
  function faces(n=6){
    return tiles(range(n).map(i=>{
      const die=box('path-die');
      const dots=[[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]][i];
      die.setAttribute('role','img');die.setAttribute('aria-label','Terning '+(i+1));
      range(9).forEach(j=>die.append(el('i',dots.includes(j)?'pip':'')));
      return die;
    }),n);
  }
  function matrix(n,m,fn){
    return tiles([bold('A/B'),...range(m).map(i=>bold(i+1)),...range(n).flatMap(i=>
      [bold(i+1),...range(m).map(j=>fn(i+1,j+1))])],m+1);
  }
  function group(n,k){
    return tiles(range(n).map(i=>chip(i+1,i<k)),Math.min(n,6));
  }
  function controls(s,update){
    const action=(text,fn)=>button(text,()=>update(fn()),'tool');
    function options(vals,key,labels=vals.map(String),reset={}){
      return row(...vals.map((v,i)=>{
        const b=action(labels[i],()=>({[key]:v,...reset}));
        b.setAttribute('aria-pressed',s[key]===v);
        return b;
      }));
    }
    function pick(name,i){
      const selected=s.picks??[],on=selected.includes(i);
      const b=action(name,()=>({picks:on?selected.filter(j=>j!==i):[...selected,i]}));
      b.setAttribute('aria-pressed',on);
      return b;
    }
    function counter(name,key,n,min,max,reset={}){
      const change=d=>{
        const b=button(d<0?'−':'+',()=>update({[key]:n+d,...reset}),'compact',(d<0?'Mink ':'Auk ')+name);
        b.disabled=n+d<min||n+d>max;
        return b;
      };
      return row(change(-1),bold(name+' · '+n),change(1));
    }
    return {action,options,pick,counter};
  }
  function question(title,view,ask,answer,why,first,second,extra={}){
    return {title,view,ask,answer,why,first,second,...extra};
  }
  function setTask(title,view,ask,selected,goal,why,first,second){
    return question(title,view,ask,goal.join(' · '),why,first,second,{
      built:selected.length===goal.length&&goal.every(i=>selected.includes(i)),
      current:selected.join(' · ')||'Ingen valde',unit:'Vel i figuren'
    });
  }
  Object.assign(P,{sum,tiles,chip,bars,wheel,faces,matrix,group,controls,question,setTask});
})(Lab);
