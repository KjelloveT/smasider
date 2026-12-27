(function(L){
  'use strict';
  const {el,box,navButton:nav,button,bold,worlds,missions,worldSteps}=L;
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
    [[103,282],[245,520],[310,259],[488,343],[765,292],[923,501],[1081,401],[1075,145]],
    [[139,469],[323,303],[557,428],[754,242],[957,333],[1092,140]],
    [[155,405],[326,257],[502,449],[703,346],[878,472],[1077,310]],
    [[136,371],[333,474],[474,277],[698,433],[910,318],[1050,167]],
    [[147,450],[350,299],[502,456],[716,344],[922,472],[1021,245]],
    [[162,323],[337,464],[540,343],[731,468],[915,319],[1060,197]]
  ];
  const portrait=[[119,112],[245,199],[184,295],[104,398],[210,480],[301,558]];
  const forestPortrait=[[111,135],[303,202],[194,304],[194,410],[94,476],[316,551],[100,666],[296,733]];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const mobile=matchMedia('(max-width: 760px)');
  function pathBetween([x,y],[u,v],vertical,bridge){
    const mid=(x+u)/2,up=(y+v)/2;
    if(bridge)return 'M488 343 Q624 284 765 292';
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
    const [width,height]=atlas?[1000,562.5]:vertical?[390,world===0?776:612]:[1200,675];
    const pts=atlas?fjord:!vertical?points[world]:world===0?forestPortrait:portrait;
    const field=landscape(world,atlas?'atlas':vertical?'vertical':'');
    if(world===0){
      field.classList.add('forest-map');
      if(vertical)field.style.backgroundImage='url(art/vertical.jpg)';
    }
    const outer=box('viewport',field);
    const svg=tag=>document.createElementNS('http://www.w3.org/2000/svg',tag);
    const canvas=svg('svg');
    canvas.setAttribute('viewBox',`0 0 ${width} ${height}`);
    canvas.setAttribute('preserveAspectRatio','none');
    canvas.setAttribute('aria-hidden','true');
    const paths=atlas?crossings:pts.slice(1).map((to,i)=>pathBetween(pts[i],to,vertical,!vertical&&world===0&&i===3));
    const track=svg('path');
    track.setAttribute('d',paths.join(' '));
    for(const cls of ['edge','sand','dashes']){
      const line=track.cloneNode();
      line.setAttribute('class',cls);canvas.append(line);
    }
    field.append(canvas);
    function place(node,[x,y]){
      node.style.left=(100*x/width)+'%';
      node.style.top=(100*y/height)+'%';
    }
    pts.forEach((pt,i)=>{
      const exit=!atlas&&i===worldSteps[world].length;
      const id=atlas?null:worldSteps[world][i];
      const passed=!exit&&(atlas?worldSteps[i].every(step=>done.has(step)):done.has(id));
      const name=atlas?worlds[i][0]:exit?world===5?'Verdskart':'Til '+worlds[world+1][0]:missions[id].name;
      const url=atlas?'verd-'+(i+1):exit?world===5?'kart':'overgang-'+(world+1):'verd-'+(world+1)+'-'+(i+1);
      const a=el('a','waypoint');
      a.href='#'+url;
      a.setAttribute('aria-label',name+(passed?' · ferdig':''));
      const stone=el('span','stone',i+1);
      if(exit||(!atlas&&passed))stone.innerHTML=ICON(exit?'flag':'check',23);
      if(atlas&&passed)a.classList.add('visited');
      if(!exit&&passed)stone.classList.add('past');
      if(i===selected)a.setAttribute('aria-current','step');
      a.append(stone,el('b','',name));place(a,pt);
      if(atlas&&i===5){
        const flag=el('span','lab-icon');flag.innerHTML=ICON('flag',18);a.append(flag);
      }
      field.append(a);
    });
    const figure=mascot();
    field.append(figure);
    const target=pts[selected];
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
    if(from!==null&&from!==selected)requestAnimationFrame(animate);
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
