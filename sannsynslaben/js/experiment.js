(function(L){
  'use strict';
  function experiment(id,v,render){
    const s={id,render,show:false,exponent:5,estimate:5,secret:1+L.randomInt(9)};
    function reset(values=s.v){
      s.v=values.slice();
      s.params=id==='bag'?[s.secret]:s.v;
      s.model=L.theory(id,s.params);
      s.data=L.series();
      s.pending=null;
      s.animate=false;
      if(id==='bowl')s.order=Vy.shuffle(L.range(values[0]+values[1]));
    }
    reset(v);
    s.reset=reset;
    s.change=values=>{
      if(!L.valid(id,values)||values.join()===s.v.join())return;
      reset(values);
      render();
    };
    s.swap=index=>{
      const [a,b,c,d]=s.v,delta=index<a?-1:1;
      const order=s.order, i=order.indexOf(index),j=order.indexOf(delta>0?a:a-1);
      [order[i],order[j]]=[order[j],order[i]];
      reset([a+delta,b-delta,c,d]);
      s.order=order;
      render();
    };
    s.newBag=()=>{s.secret=1+L.randomInt(9);s.show=false;reset();render();};
    s.pick=i=>{
      if(s.pending)return;
      s.pending=L.doors(s.v[0],i);
      render();
      s.root?.querySelector('.scene .lab-row button')?.focus();
    };
    s.finish=swap=>{
      if(!s.pending)return;
      s.won=swap===s.pending.hit;
      L.record(s.data,s.pending);
      s.pending=null;
      render();
    };
    s.run=count=>{
      s.animate=count===1;
      for(let i=0;i<count;i++)L.record(s.data,L.trial(id,s.params));
    };
    return s;
  }
  function navButton(text,route,icon,style='quiet'){
    const a=L.el('a','vp-button vp-button--'+style,text);
    a.href='#'+route;
    if(icon){
      const mark=L.el('span','lab-icon');
      mark.innerHTML=ICON(icon,20);
      a.prepend(mark);
    }
    return a;
  }
  async function copyRoute(route){
    const url=location.origin+location.pathname+'#'+route;
    try{
      await navigator.clipboard.writeText(url);
      Vy.toast('Lenkja er kopiert.');
    }catch{
      const input=L.el('input','vp-input');
      input.readOnly=true;
      input.value=url;
      input.setAttribute('aria-label','Kopier lenkja');
      document.querySelector('#notice').replaceChildren(input);
      input.select();
    }
  }
  Object.assign(L,{experiment,navButton,copyRoute});
})(Lab);
