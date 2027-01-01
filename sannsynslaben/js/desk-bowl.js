(function(L,D){
  'use strict';
  const {box,art,range,bold,p,fmt}=L;
  const {line,spread,stack,area,subtitle,action,choice,prompt,equivalent,chances}=D;
  const F=L.forestView;
  const ball=hit=>art(hit?'red':'blue');
  function legend(r,b){
    return box('desk-legend',line(ball(true),bold(F.redCount(r))),line(ball(false),bold(b+' blå')));
  }
  // Flytting er ei undersøking av utvalet. Ho får aldri telje som eit tilfeldig trekk.
  function drag(target,zone,move){
    target.onpointerdown=e=>{
      if(e.button!==0||!e.isPrimary)return;
      const startX=e.clientX,startY=e.clientY;
      let moved=false;
      target.setPointerCapture(e.pointerId);
      target.onpointermove=ev=>{
        const x=ev.clientX-startX,y=ev.clientY-startY;
        if(!moved&&Math.hypot(x,y)<7)return;
        moved=true;target.classList.add('travelling');
        target.style.translate=x+'px '+y+'px';
      };
      target.onlostpointercapture=target.onpointercancel=()=>{
        target.classList.remove('travelling');target.style.translate='';
        target.onpointermove=target.onpointerup=target.onlostpointercapture=null;
      };
      target.onpointerup=ev=>{
        if(!moved)return;
        const b=zone.getBoundingClientRect();
        // Ein slepp utanfor målområdet skal heller ikkje bli eit vanleg trykk.
        const ignore=click=>click.stopImmediatePropagation();
        target.addEventListener('click',ignore,{capture:true,once:true});
        setTimeout(()=>target.removeEventListener('click',ignore,true),0);
        if(ev.clientX>=b.left&&ev.clientX<=b.right&&ev.clientY>=b.top&&ev.clientY<=b.bottom)move();
      };
    };
  }
  function dish(m,s,manual=true){
    const [r]=s.v,balls=s.order.map(id=>id<r),out=s.out===null?null:s.order.indexOf(s.out);
    const move=i=>{if(m.job)return;s.out=i===null?null:s.order[i];s.peek=false;m.refresh();};
    const enabled=manual&&!m.job;
    const stage=F.bowl({balls,out},{table:true,pick:enabled&&out===null?move:null,returnBall:enabled?()=>move(null):null});
    stage.classList.add('desk-glass');
    for(const node of stage.querySelectorAll('button[data-ball]')){
      const i=+node.dataset.ball;
      node.dataset.key='ball-'+i;
      if(out===null)node.setAttribute('aria-label','Flytt kule '+(i+1)+' til bordet · '+(balls[i]?'raud':'blå'));
      drag(node,stage.querySelector(out===null?'.forest-tray':'.glass'),()=>move(out===null?i:null));
    }
    const {left,n}=D.inspect(s);
    const card=area('wood',stage,legend(left,n-left),
      manual&&!m.job?p(out===null?'Dra ei kule til bordet eller trykk på henne.':'Trykk på kula på bordet for å leggje henne tilbake.'):null);
    card.classList.add('desk-vessel');return card;
  }
  function offTable(m,s){
    const {left,n,model}=D.inspect(s),[r,b]=s.v;
    const now=n?F.contents('No',F.total(left,n)):null;
    now?.querySelector('.forest-strip').style.setProperty('--length',n+1);
    return area('sky',bold('Vi har valt ei kule sjølve. Trekket tel ikkje.'),subtitle(n?'Kor stor er sjansen for raudt no?':'Skåla er tom.'),
      F.contents('Før',F.total(r,r+b)),now,
      model?s.peek?line(bold('No'),equivalent(model)):action('Vis sjansen no',()=>{s.peek=true;m.refresh();},'positive','eye')
        :p('Legg kula tilbake før vi trekkjer igjen.'),
      action('Legg kula tilbake',()=>{s.out=null;m.refresh();},'primary','undo'));
  }
  function groups(r,n){
    const simple=L.ratio(r,n).simple.split('/').map(Number);
    const size=n/simple[1];
    const holder=box('desk-groups');
    // Del i like store grupper. Kvar gruppe er éin del i den forkorta brøken.
    const perRow=simple[1]>10?Math.ceil(simple[1]/2):simple[1];
    holder.style.setProperty('--groups',perRow);
    for(const j of range(simple[1])){
      const g=box('desk-unit',...range(size).map(i=>ball(j*size+i<r)));
      holder.append(g);
    }
    holder.setAttribute('role','img');
    holder.setAttribute('aria-label',r+' av '+n+' kuler er raude. '+size+' i kvar gruppe.');
    return holder;
  }
  function model(s){
    const [r,b,k,putBack]=s.v,n=r+b;
    const show=area('mint',bold(k===1?'Sjansen for raudt på kvart trekk':'Sjansen for to raude i eitt forsøk'));
    if(k===1){
      show.append(groups(r,n),equivalent(s.model));
      const [a,d]=s.model.simple.split('/').map(Number);
      show.append(p(!r?'Ingen av kulene er raude.':!b?'Alle kulene er raude.':n===d?
        'Alle '+n+' kulene har like stor sjanse til å bli trekte.':a+' av '+d+' like store grupper er '+(a===1?'raud.':'raude.')));
    }else{
      const next=r-Number(!putBack),left=n-Number(!putBack);
      show.append(F.contents('Før første trekk',F.total(r,n)));
      if(r)show.append(F.contents('Etter ei raud kule',F.total(next,left)),
        line(F.fraction(r,n),bold('×'),F.fraction(next,left),bold('='),equivalent(s.model)));
      if(r&&!putBack)show.querySelectorAll('.forest-strip')[1].style.setProperty('--length',n);
      if(!r)show.append(p('Vi kan ikkje få to raude når skåla ikkje har raude kuler.'),equivalent(s.model));
    }
    return show;
  }
  function tracks(s){
    const {recent,n,traces}=s.data;
    if(s.v[2]===2){
      const holder=box('desk-traces');
      for(const ids of traces||[]){
        const couple=line(...ids.map(id=>ball(id<s.v[0])));
        couple.setAttribute('role','img');
        couple.setAttribute('aria-label',ids.map(id=>id<s.v[0]?'raud':'blå').join(', '));
        holder.append(couple);
      }
      return stack(bold(n>10?'Dei siste ti para':'Kvart par er eitt forsøk'),holder);
    }
    const strip=stack();
    for(let i=0;i<recent.length;i+=10){
      const trace=F.strip(recent.slice(i,i+10));
      trace.style.setProperty('--length',10);
      strip.append(trace);
    }
    if(n>20)strip.prepend(bold('Dei siste 20 trekka'));
    return strip;
  }
  function results(m,s){
    const {n,hits,last}=s.data,both=s.v[2]===2;
    if(s.out!==null)return offTable(m,s);
    if(!n)return s.show?prompt('Kva ventar de å sjå?',both?'Kor ofte trur de begge kulene blir raude?':'Vil vi alltid få akkurat den delen raude?'):
      prompt('Giss før de trekkjer.',both?'Kva må skje med den første kula for at vi skal få to raude?':'Peik på kulene og forklar kva de trur.');
    const after=both&&!s.v[3]?F.redCount(s.v[0]-Number(last.cards[0]<s.v[0]))+' av '+(s.v[0]+s.v[1]-1):'';
    return area('sky',tracks(s),subtitle(n===1&&!both?(hits?'Raud kule':'Blå kule'):(both?'To raude i ':'Raudt i ')+fmt(hits)+' av '+fmt(n)+(both?' forsøk':' trekk')),
      after?p('Etter første trekk i siste par var det '+after+' kuler att i skåla.'):null,
      n===1&&!both?p('Kula er lagd tilbake. Kva kan vi få neste gong?'):chances(s,both?'Del med to raude':'Delen raude'));
  }
  function editor(m,s){
    const [r,b,k,back]=s.v;
    const change=(i,delta)=>{
      const v=s.v.slice();v[i]+=delta;
      const key=(delta>0?'Fleire ':'Færre ')+(i?'blå':'raude');
      const btn=action(delta>0?'+':'−',()=>s.change(v),'quiet',null,key);
      btn.setAttribute('aria-label',key);btn.disabled=!L.valid('bowl',v);return btn;
    };
    function toggle(n,t,v){
      const a=s.v.slice();a[n]=v;
      const option=choice(t,()=>s.change(a),s.v[n]===v);
      option.disabled=!L.valid('bowl',a);return option;
    }
    return D.pair(area('wood',L.bowl(s),legend(r,b),p('Trykk på ei kule for å byte farge.')),
      area('sky',subtitle('Kva skal liggje i skåla?'),
        ...[r,b].map((v,i)=>spread(line(ball(!i),bold(i?'Blå':'Raude')),line(change(i,-1),bold(v),change(i,1)))),
        bold('Trekk i kvart forsøk'),line(toggle(2,'Eitt trekk',1),toggle(2,'To trekk',2)),
        k===2?line(toggle(3,'Legg tilbake',1),toggle(3,'Hald utanfor',0)):null,
        p(k===1?'Kula blir lagd tilbake før neste forsøk.':back?'Legg den første kula tilbake før neste trekk.':'Hald den første kula utanfor til begge er trekte.')));
  }
  function animate(node,s,duration){
    const cards=s.data.last.cards;
    if(cards.length===1)return F.drawAndReturn(node,s.order.indexOf(cards[0]),duration-30);
    // Når den første kula blir liggjande ute, ventar ho på den andre.
    const tray=node.querySelector('.empty-place');
    if(!tray)return;
    const target=tray.getBoundingClientRect();
    cards.forEach((card,i)=>{
      const obj=node.querySelector('[data-ball="'+s.order.indexOf(card)+'"]');
      if(!obj)return;
      const held=!s.v[3]&&!i,rect=obj.getBoundingClientRect();
      const home={translate:'0 0'},end={translate:(target.x+target.width/2-rect.x-rect.width/2)+'px '+(target.y+target.height/2-rect.y-rect.height/2-(held?rect.height:0))+'px'};
      obj.classList.add('travelling');
      const anim=obj.animate([home,{...end,offset:held?.16:.32},{...end,offset:held?.86:.68},home],
        {duration:duration*(held?.97:.47),delay:i*duration*.49,easing:'ease-in-out'});
      anim.onfinish=()=>obj.classList.remove('travelling');
    });
  }
  D.bowl={dish,offTable,model,results,tracks,editor,groups,legend,animate};
})(Lab,Lab.desk);
