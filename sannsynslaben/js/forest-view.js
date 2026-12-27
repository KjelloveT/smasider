/* Trekkjeskogen. Kulene i skåla og merkja for gjennomførte trekk er ulike ting. */
(function(L){
  'use strict';
  const {box,el,art,bold,range,button}=L;
  const colour=hit=>hit?'raud':'blå';
  const redCount=n=>n===1?'1 raud':n+' raude';
  const count=values=>values.filter(Boolean).length;
  const total=(red,n)=>range(n).map(i=>i<red);

  function fraction(a,b){
    const node=box('forest-fraction',bold(a),bold(b));
    node.setAttribute('role','img');
    node.setAttribute('aria-label',a+' av '+b);
    return node;
  }
  function dot(hit){
    if(hit===null)return el('span','unseen','?');
    return art(hit?'red':'blue');
  }
  function strip(values){
    const line=box('forest-strip',...values.map(dot));
    // Ni att i skåla skal la den tiande plassen stå tom.
    line.style.setProperty('--length',values.length===9?10:values.length);
    line.setAttribute('role','img');
    line.setAttribute('aria-label',values.map(x=>x===null?'ukjend':colour(x)).join(', '));
    return line;
  }
  function line(title,values,description,ratio=false){
    const caption=box('forest-caption',bold(title),el('span','',description));
    return box('forest-line',box('forest-key',caption,strip(values)),ratio?box('forest-odds',bold('Raud'),fraction(count(values),values.length)):null);
  }
  function contents(title,values,ratio=false){
    const red=count(values);
    return line(title,total(red,values.length),redCount(red)+' og '+(values.length-red)+' blå',ratio);
  }
  function history(results,title='Trekka dine'){
    return line(title,results,redCount(count(results))+' av '+results.length+' trekk');
  }
  function pairs(values){
    const n=values.length,red=count(values),rows=range(n/2);
    const groups=box('forest-pairs',...rows.map(i=>box('forest-pair',dot(i<red),dot(n-1-i<red))));
    return box('forest-key',box('forest-caption',bold('Par av kuler'),el('span','',redCount(red)+' og '+(n-red)+' blå')),groups);
  }
  function halves(values){
    return box('forest-maths',pairs(values),
      box('forest-equality',fraction(count(values),values.length),bold('='),fraction(1,2),bold('='),bold('50 %')));
  }

  // Kvar kule har ein fast plass, òg medan ei anna ligg på bordet.
  function bowl(s,{pick,returnBall,table=false,mark=false}={}){
    const red=count(s.balls),n=s.balls.length;
    let a=0,b=red;
    const order=s.balls.map(x=>x?a++:b++);
    const glass=L.bowl({v:[red,n-red],order,data:{},swap:()=>{}});
    for(const ball of glass.querySelectorAll('.marble')){
      const i=Number(ball.dataset.slot),hit=s.balls[i];
      if(i===s.out){ball.remove();continue;}
      const label='Kule '+(i+1)+' er '+colour(hit);
      const marked=mark&&s.counted.includes(i);
      ball.dataset.ball=i;
      if(pick){
        ball.setAttribute('aria-label',label+(marked?', tald':''));
        ball.onclick=()=>pick(i);
        if(marked){
          ball.disabled=true;
          ball.classList.add('counted');
          ball.append(el('span','count-number',s.counted.indexOf(i)+1));
        }
      }else{
        const still=el('span','marble');
        still.style.cssText=ball.style.cssText;
        still.dataset.ball=i;
        still.append(ball.firstChild);
        ball.replaceWith(still);
      }
    }
    if(!pick){
      const inside=s.balls.filter((_,i)=>s.out!==i);
      glass.setAttribute('role','img');
      glass.setAttribute('aria-label','Kuler i skåla. '+inside.map(colour).join(', '));
    }
    const scene=box('forest-stage',glass);
    if(table||s.out!==null){
      const tray=box('forest-tray');
      if(s.out!==null){
        const hit=s.balls[s.out];
        const obj=returnBall?button('',returnBall,'quiet','Legg kula tilbake i skåla'):box('on-table');
        obj.dataset.ball=s.out;
        obj.append(dot(hit));
        tray.append(obj,bold('På bordet'),el('span','',hit?'Raud':'Blå'));
      }else tray.append(el('span','empty-place'),bold('På bordet'));
      scene.append(tray);
    }
    return scene;
  }
  function bag(open){
    const picture=art(open?'bag-open':'bag');
    picture.alt=open?'Posen er opna':'Lukka pose med ti kuler';
    return box('forest-stage forest-bag',picture,open?null:strip(Array(10).fill(null)));
  }
  function hundred(results,sorted=false){
    const grid=box('forest-hundred',...range(10).map(i=>strip(results.slice(10*i,10*i+10))));
    grid.setAttribute('role','img');
    grid.setAttribute('aria-label',count(results)+' av 100 trekk gav raudt');
    return box('forest-stage forest-sample',grid,box('forest-totals',bold(sorted?'Sortert etter farge':'Alle 100 trekka'),
      el('span','',redCount(count(results))),el('span','',100-count(results)+' blå')));
  }
  // Eit trekk er ferdig med ein gong. Rørsla er berre ei vising av det.
  function drawAndReturn(host,id,duration=1100){
    if(L.reduced.matches)return;
    const ball=host.querySelector('[data-ball="'+id+'"]');
    const tray=host.querySelector('.empty-place');
    if(!ball||!tray)return;
    ball.classList.add('travelling');
    const a=ball.getBoundingClientRect(),b=tray.getBoundingClientRect();
    const dx=b.x-a.x+(b.width-a.width)/2,dy=b.y-a.y+(b.height-a.height)/2;
    const home={translate:'0 0'},lift={translate:dx*.5+'px '+(dy*.5-32)+'px'};
    const table={translate:dx+'px '+dy+'px'};
    const motion=ball.animate([home,lift,{...table,offset:.32},{...table,offset:.68},lift,home],
      {duration,easing:'ease-in-out'});
    motion.onfinish=()=>ball.classList.remove('travelling');
    return motion;
  }
  function moveBall(host,old){
    if(!old||L.reduced.matches)return;
    const target=host.querySelector('[data-ball="'+old.id+'"]');
    if(!target)return;
    const img=target.querySelector('img');
    const rect=img.getBoundingClientRect();
    const dx=old.x-rect.x,dy=old.y-rect.y;
    // Flytt berre biletet slik at knappen held plassen sin.
    img.animate([{translate:dx+'px '+dy+'px'},{translate:dx*.5+'px '+(dy*.5-42)+'px'},
      {translate:'0 0'}],{duration:560,easing:'ease-in-out'});
  }
  // Flytt dei same hundre resultata i rekkjefølgje innanfor kvar farge.
  function sortDraws(host,old){
    if(!old||L.reduced.matches)return;
    for(const img of host.querySelectorAll('.forest-hundred img')){
      const from=old[img.src].shift();
      const to=img.getBoundingClientRect();
      img.animate([{translate:(from.x-to.x)+'px '+(from.y-to.y)+'px'},{translate:'0 0'}],
        {duration:650,easing:'ease-in-out'});
    }
  }
  L.forestView={redCount,fraction,strip,line,contents,history,pairs,halves,bowl,bag,hundred,drawAndReturn,moveBall,sortDraws,total,count};
})(Lab);
