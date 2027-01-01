(function(L){
  'use strict';
  const {el,box,navButton:nav,button,bold,worlds,missions,mainSteps}=L;
  // Coordinates in the painted landscape. The same SVG geometry drives the walk.
  const fjord=[[139,224],[482,192],[817,177],[731,372],[501,500],[144,467]];
  const crossings=[
    'M139 224 C238 219 242 235 316 207 S376 180 482 192',
    'M482 192 C540 212 573 208 600 197 S714 146 755 168 L817 177',
    'M817 177 Q810 214 860 220 Q906 228 961 252 C985 302 927 321 871 320 C817 319 808 371 731 372',
    'M731 372 C664 378 711 474 778 446 Q839 399 917 441 C941 475 883 527 792 520 Q704 510 633 504 L501 500',
    'M501 500 Q428 493 380 498 C320 500 327 449 270 455 L144 467'
  ];
  const points=[
    [[103,282],[245,520],[310,259],[488,343],[709,263],[923,501],[1075,145]],
    [[139,469],[323,303],[557,428],[754,242],[951,346],[1092,100]],
    [[155,405],[326,257],[502,449],[703,346],[878,472],[1077,310]],
    [[136,371],[333,474],[474,277],[698,433],[910,318],[1050,167]],
    [[147,450],[350,299],[502,456],[716,344],[922,472],[1044,202]],
    [[162,323],[337,464],[540,343],[731,468],[915,319],[1060,197]]
  ];
  // Avstikkarane endar i eigne skilt. Berre hovudstien er gangruta til Vyrde.
  // Dei siste koordinatane i kvar kurve er midtpunktet til skiltet.
  const branches=[
    {practice:'M1080 360 C957 353 1025 175 906 175',advanced:'M488 343 C536 219 489 76 647 76'},
    {practice:'M951 346 C1085 344 1115 540 1000 540',advanced:'M557 428 C621 372 474 148 550 148',walk:'M323 303 C398 345 469 598 380 598'},
    {practice:'M878 472 C966 352 803 197 941 197',advanced:'M502 449 C438 348 531 146 642 146'},
    {practice:'M910 318 C1069 358 1106 535 997 535',advanced:'M698 433 C805 281 791 152 656 152'},
    {practice:'M922 472 C844 398 769 143 839 143',advanced:'M502 456 C574 335 471 167 592 167'},
    {practice:'M915 319 C1097 370 1086 539 988 539',advanced:'M540 343 C596 295 541 137 685 137'}
  ];
  const portrait=[[105,136],[290,219],[158,317],[89,403],[299,479],[195,709]];
  const forestPortrait=[[104,142],[301,224],[174,319],[170,421],[89,488],[305,574],[195,804]];
  const mountainPortrait=[[104,138],[311,230],[105,368],[287,454],[96,538],[195,768]];
  function verticalFork(pts){
    const [x,y]=pts.at(-2),join=y+80,sign=y+142;
    return {
      exit:'M'+x+' '+y+' C'+x+' '+(y+56)+' 195 '+(y+22)+' 195 '+join+' V'+(y+230),
      practice:'M195 '+join+' C195 '+(join+48)+' 90 '+(join-25)+' 90 '+sign,
      advanced:'M195 '+join+' C195 '+(join+48)+' 300 '+(join-25)+' 300 '+sign,
      walk:'M311 230 C311 294 185 267 101 267'
    };
  }
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const mobile=matchMedia('(max-width: 760px)');
  function pathBetween([x,y],[u,v],vertical,bridge){
    const mid=(x+u)/2,up=(y+v)/2;
    if(bridge)return 'M488 343 Q624 284 709 263';
    return vertical?`M${x} ${y} C${x} ${up+16} ${u} ${up-16} ${u} ${v}`:
      `M${x} ${y} C${mid} ${y} ${mid} ${v} ${u} ${v}`;
  }
  function mascot(){
    const figure=box('vyrde-walk');
    for(const part of ['body','left','right']){
      const img=el('img','vyrde-'+part);
      img.src='../_resources/vyrdepil-design/vyrde.png';
      img.alt='';
      figure.append(img);
    }
    return figure;
  }
  function landscape(n,cls=''){
    const field=box('land '+cls);
    field.style.backgroundImage='url(art/'+(n<0?'fjordbrua':'map'+(n+1))+'.jpg)';
    return field;
  }
  function journey(world,selected,done,from=null,onArrival=null){
    const atlas=world<0,vertical=!atlas&&mobile.matches;
    const pts=atlas?fjord:!vertical?points[world]:world===0?forestPortrait:world===1?mountainPortrait:portrait;
    const [width,height]=atlas?[1000,562.5]:vertical?[390,pts.at(-1)[1]+54]:[1200,675];
    const fork=vertical?verticalFork(pts):branches[world];
    const optional=!atlas&&L.worldSteps[world][selected]===L.forestPracticeId;
    const field=landscape(world,atlas?'atlas':vertical?'vertical':'');
    if(world===0){
      field.classList.add('forest-map');
      if(vertical)field.style.backgroundImage='url(art/vertical.jpg)';
    }
    if(vertical){
      field.style.aspectRatio=width+' / '+height;
      if(world===1)field.classList.add('mountain-map');
    }
    const outer=box('viewport',field);
    const svg=tag=>document.createElementNS('http://www.w3.org/2000/svg',tag);
    const canvas=svg('svg');
    canvas.setAttribute('viewBox',`0 0 ${width} ${height}`);
    canvas.setAttribute('preserveAspectRatio','none');
    canvas.setAttribute('aria-hidden','true');
    const paths=atlas?crossings:pts.slice(1).map((to,i)=>pathBetween(pts[i],to,vertical,!vertical&&world===0&&i===3));
    if(vertical)paths[paths.length-1]=fork.exit;
    else if(world===0)paths[paths.length-1]='M923 501 C1010 501 1080 439 1080 360 C1080 298 1075 213 1075 145';
    const stops=atlas?[]:L.paths.detours(world,done);
    const offshoots=stops.map(s=>fork[s.key]).join(' ');
    // Teikn kantane først, slik at det blir opne vegskilje der stiane møtest.
    function stroke(d,cls){
      const line=svg('path');
      line.setAttribute('d',d);line.setAttribute('class',cls);canvas.append(line);
    }
    for(const cls of ['edge','sand','dashes']){
      stroke(paths.join(' '),cls);
      if(offshoots)stroke(offshoots,cls+' spur');
    }
    field.append(canvas);
    function place(node,[x,y]){
      node.style.left=(100*x/width)+'%';
      node.style.top=(100*y/height)+'%';
    }
    let branchPoint;
    function sign(stop){
      const pt=fork[stop.key].split(' ').slice(-2).map(Number);
      const a=el('a','trail-sign '+stop.key);
      a.href='#'+stop.url;
      a.setAttribute('aria-label',stop.name+' · '+stop.detail+' · valfri avstikkar'+(stop.passed?' · ferdig':''));
      const icon=el('span','stone');
      icon.innerHTML=ICON(stop.passed?'check':stop.icon,22);
      if(stop.passed)icon.classList.add('past');
      a.append(icon,box('sign-text',bold(stop.name),el('span','',stop.detail)));
      place(a,pt);field.append(a);
      if(optional&&stop.key==='practice'){
        branchPoint=pt;a.setAttribute('aria-current','step');
      }
    }
    pts.forEach((pt,i)=>{
      const exit=!atlas&&i===mainSteps[world].length;
      if(exit)stops.forEach(sign);
      const id=atlas?null:mainSteps[world][i];
      const passed=!exit&&(atlas?mainSteps[i].every(step=>done.has(step)):done.has(id));
      const name=atlas?worlds[i][0]:exit?world===5?'Verdskart':'Til '+worlds[world+1][0]:missions[id].name;
      const url=atlas?'verd-'+(i+1):exit?world===5?'kart':'overgang-'+(world+1):'verd-'+(world+1)+'-'+(i+1);
      const a=el('a','waypoint');
      a.href='#'+url;
      a.setAttribute('aria-label',name+(passed?' · ferdig':''));
      const stone=el('span','stone',i+1);
      if(exit||(!atlas&&passed))stone.innerHTML=ICON(exit?'flag':'check',23);
      if(atlas&&passed)a.classList.add('visited');
      if(!exit&&passed)stone.classList.add('past');
      if(exit)a.classList.add('exit');
      if(i===selected&&!optional)a.setAttribute('aria-current','step');
      a.append(stone,el('b','',name));place(a,pt);
      if(atlas&&i===5){
        const flag=el('span','lab-icon');flag.innerHTML=ICON('flag',18);a.append(flag);
      }
      field.append(a);
    });
    const figure=mascot();
    field.append(figure);
    const target=branchPoint||pts[selected];
    place(figure,target);
    let frame=0,zoom,stopped=false;
    function stop(){
      if(stopped)return;
      stopped=true;cancelAnimationFrame(frame);zoom?.cancel();
      place(figure,target);figure.classList.remove('walking');
      skip.remove();
      if(onArrival&&outer.isConnected)onArrival();
    }
    const skip=button('Hopp over',stop,'compact');
    function animate(){
      if(!outer.isConnected)return;
      if(reduced.matches){stop();return;}
      outer.append(skip);skip.classList.add('skip-walk');
      const segment=svg('path');
      segment.setAttribute('d',paths.slice(Math.min(from,selected),Math.max(from,selected)).join(' '));
      const length=segment.getTotalLength(),duration=Math.min(5200,Math.max(1350,length*(vertical?10:6)));
      const start=performance.now();
      figure.classList.add('walking');
      function tick(now){
        if(!outer.isConnected||stopped)return;
        if(reduced.matches){stop();return;}
        const t=Math.min(1,(now-start)/duration);
        const pos=length*(selected<from?1-t:t);
        const point=segment.getPointAtLength(pos);
        const next=segment.getPointAtLength(pos+(selected<from?-3:3));
        if(Math.abs(next.x-point.x)>.35)figure.style.setProperty('--dir',next.x<point.x?-1:1);
        place(figure,[point.x,point.y]);
        if(t<1)frame=requestAnimationFrame(tick);
        else if(onArrival){
          figure.classList.remove('walking');
          field.style.transformOrigin=target[0]*100/width+'% '+target[1]*100/height+'%';
          zoom=field.animate([{transform:'scale(1)'},{transform:'scale(1.9)'}],{duration:950,easing:'ease-in-out',fill:'forwards'});
          zoom.onfinish=stop;
        }else stop();
      }
      frame=requestAnimationFrame(tick);
    }
    if(!optional&&from!==null&&from!==selected&&(atlas||from<mainSteps[world].length))requestAnimationFrame(animate);
    if(!atlas){
      const top=box('map-head',nav('Verdskart','kart','arrowLeft'),box('map-name',bold('Verd '+(world+1)+' av 6'),L.h(worlds[world][0])));
      outer.append(top);
    }else if(mobile.matches){
      const list=box('atlas-list');
      worlds.forEach(([name],i)=>list.append(nav((i+1)+' · '+name,'verd-'+(i+1),null,i===selected?'positive':'quiet')));
      return box('atlas-combo',outer,list);
    }
    return outer;
  }
  Object.assign(L,{journey,landscape,mascot,mobile,reduced});
})(Lab);
