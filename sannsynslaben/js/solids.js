/* Same terning i illustrasjonane og i kasta. Resultatet kjem alltid frå forsøket.
   Høgre er +x, opp er −y. Vi ser langs −z etter at vi har tilta speleflata. */
(function(L){
  'use strict';
  const pi=Math.PI,tau=pi*2;
  const six=[[0,-1,0],[0,0,1],[1,0,0],[-1,0,0],[0,0,-1],[0,1,0]];
  const eight=[[1,1,1],[-1,1,1],[-1,-1,1],[1,-1,1],[-1,1,-1],[1,1,-1],[1,-1,-1],[-1,-1,-1]];
  const pips=[[],[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]];
  const palettes={
    red:['#ff8462','#cc361b','#7d170b','#451409'],
    blue:['#52b4dd','#076eab','#063963','#032443'],
    ivory:['#fff9df','#edc98b','#aa6d35','#754520']
  };
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
  const unit=a=>a.map(x=>x/Math.hypot(...a));
  const times=(v,k)=>v.map(x=>x*k);
  const points=sides=>sides===8?eight:six;
  function rotation(x,y,z){
    const a=Math.cos(x),b=Math.sin(x),c=Math.cos(y),d=Math.sin(y),e=Math.cos(z),f=Math.sin(z);
    return ([i,j,k])=>{
      const u=c*i+d*(j*b+k*a),v=j*a-k*b;
      return [u*e-v*f,u*f+v*e,c*(j*b+k*a)-d*i];
    };
  }
  function basis(normal,back){
    const right=unit(cross(normal,back)),front=cross(normal,right);
    return v=>[dot(v,right),-dot(v,normal),dot(v,front)];
  }
  // Orienter den rette flata opp. Dei andre sidene følgjer med som éin fast lekam.
  function pose(value,sides,progress=1,blue=false){
    const normal=unit(points(sides)[value-1]);
    const base=basis(normal,sides===8?[0,normal[1],0]:normal[2]?[0,1,0]:[0,0,-1]);
    const rest=(1-progress)**1.55;
    const spin=rotation(-tau*rest,(blue?-1:1)*pi*rest,(blue?1:-1)*pi*rest);
    const yaw=rotation(0,(sides===8?0:blue?-.88:-.62),0);
    return v=>yaw(spin(base(v)));
  }
  const camera=rotation(-1.04,0,0),octaCamera=rotation(-1.15,.24,0);
  function gradient(ctx,x,y,u,v,colours){
    const g=ctx.createLinearGradient(x,y,u,v);
    colours.forEach((colour,i)=>g.addColorStop(i/(colours.length-1),colour));
    return g;
  }
  function circle(ctx,x,y,r,fill){
    ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fillStyle=fill;ctx.fill();
  }
  function square(ctx,v,r){
    ctx.beginPath();ctx.roundRect(-v,-v,2*v,2*v,r);
  }
  function polygon(ctx,list){
    ctx.beginPath();ctx.moveTo(...list[0].slice(0,2));
    for(const v of list.slice(1))ctx.lineTo(v[0],v[1]);
    ctx.closePath();
  }
  function cube(ctx,project,colour){
    const [light,mid,dark,edge]=palettes[colour];
    const faces=[];
    for(const [i,n] of six.entries()){
      const centre=project(n);
      if(centre[2]<=.001)continue;
      const u=n[0]?[0,0,1]:[1,0,0],v=n[1]?[0,0,1]:[0,1,0];
      faces.push({centre,u:project(u),v:project(v),value:i+1});
    }
    const bevel=gradient(ctx,-.5,-1.5,.55,1.4,[light,mid,dark,edge]);
    for(const {centre:c,u,v} of faces){
      const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>c.map((x,i)=>.82*(x+a*u[i]+b*v[i])));
      polygon(ctx,corners);
      ctx.lineWidth=.36;ctx.lineJoin='round';ctx.fillStyle=bevel;ctx.strokeStyle=bevel;
      ctx.stroke();ctx.fill();
    }
    for(const {centre:[x,y],u,v,value} of faces){
      ctx.save();
      ctx.transform(u[0],u[1],v[0],v[1],x,y);
      const top=y<-.25;
      square(ctx,.929,.17);
      const tones=top?[light,mid,mid]:x<0?[mid,mid,dark]:[mid,dark,edge];
      ctx.fillStyle=gradient(ctx,-u[1]-u[0]*.38,-v[1]-v[0]*.38,u[1]+u[0]*.38,v[1]+v[0]*.38,tones);
      ctx.fill();
      ctx.lineWidth=.024;ctx.strokeStyle=top?'#ffffff69':'#ffffff20';ctx.stroke();
      for(const k of pips[value]){
        const a=(k%3-1)*.535,b=(Math.floor(k/3)-1)*.535,r=value===1 ? .225 : .161;
        circle(ctx,a,b,r+.023,edge);
        circle(ctx,a,b,r,gradient(ctx,a,b-r,a,b+r,colour==='ivory'?['#100c09','#372619','#634733']:
          top?['#b29571','#fff8df','#fffefa']:['#a5957f','#fff0d0','#fffefa']));
      }
      ctx.restore();
    }
  }
  function octahedron(ctx,project){
    for(const [i,[a,b,c]] of eight.entries()){
      const n=project(unit([a,b,c]));
      if(n[2]<=.001)continue;
      const triangle=[[0,b,0],[a,0,0],[0,0,c]].map(v=>times(project(v),1.6));
      polygon(ctx,triangle);
      ctx.lineWidth=.035;ctx.lineJoin='round';ctx.strokeStyle='#073451';ctx.stroke();
      ctx.fillStyle=gradient(ctx,-1,-1,1,1,n[1]<-.35?['#44b6e0','#076295']:n[0]<0?['#208db1','#00446f']:['#125989','#082643']);
      ctx.fill();ctx.strokeStyle='#9fe5ff92';ctx.lineWidth=.018;ctx.stroke();
      const [tip,s,t]=triangle;
      const u=unit(s.map((x,k)=>x-t[k])),v=unit(s.map((x,k)=>x+t[k]-2*tip[k]));
      const d=u[0]*v[1]-u[1]*v[0]<0?-1:1;
      ctx.save();ctx.transform(d*u[0],d*u[1],v[0],v[1],n[0]*.924,n[1]*.924);
      ctx.fillStyle='#fff7d5';ctx.font='bold 76px sans-serif';ctx.textAlign='center';ctx.scale(.01,.01);
      ctx.fillText(String(i+1),0,25);ctx.restore();
    }
  }
  function drawDie(ctx,value,colour,sides,t){
    const view=pose(value,sides,t,colour==='blue');
    const project=v=>(sides===8?octaCamera:camera)(view(v));
    ctx.translate(160,160);ctx.scale(90,90);
    (sides===8?octahedron:cube)(ctx,project,colour);
  }
  function coinFace(ctx,heads){
    const tones=heads?['#a86209','#fff4a8','#e79d1d','#915305']:['#566565','#fffdf0','#c1cece','#5e7378'];
    const alloy=gradient(ctx,-97,-106,98,106,tones);
    const rim=gradient(ctx,-70,-100,95,115,[...tones].reverse());
    circle(ctx,0,0,131,tones[3]);circle(ctx,0,0,128,alloy);circle(ctx,0,0,119,rim);circle(ctx,0,0,115,alloy);
    for(let i=0;i<48;i++)circle(ctx,105*Math.sin(i*pi/24),105*Math.cos(i*pi/24),3.1,rim);
    ctx.lineWidth=7;ctx.lineCap='round';ctx.lineJoin='round';
    ctx.shadowColor=tones[3];ctx.shadowBlur=4;ctx.shadowOffsetY=4;
    if(heads){
      const tips=[[-76,-32],[-38,-52],[0,-66],[38,-52],[76,-32]];
      polygon(ctx,[tips[0],[-48,-1],tips[1],[-19,-9],tips[2],[19,-9],tips[3],[48,-1],tips[4],[55,33],[-55,33]]);
      ctx.fillStyle=rim;ctx.fill();ctx.strokeStyle=tones[3];ctx.stroke();
      for(const [x,y] of tips){circle(ctx,x,y,10,tones[3]);circle(ctx,x,y,7,alloy);}
      ctx.beginPath();ctx.moveTo(-52,50);ctx.lineTo(52,50);ctx.stroke();
    }else{
      ctx.font='bold 158px Georgia,serif';ctx.textAlign='center';
      ctx.strokeStyle=tones[3];ctx.strokeText('1',0,54);
      ctx.fillStyle=rim;ctx.fillText('1',0,54);
    }
  }
  function drawCoin(ctx,heads,t){
    const angle=(heads?0:pi)+5*pi*(1-t);
    const height=Math.cos(angle),edge=Math.abs(Math.sin(angle))*15;
    ctx.translate(160,160);ctx.rotate(.26*Math.sin(t*pi));
    const front=height>0;
    ctx.fillStyle=gradient(ctx,-130,0,130,0,['#814606','#f7ce66','#b77709','#fff2a1','#693907']);
    ctx.beginPath();ctx.roundRect(-131,-edge/2,262,edge,3);ctx.fill();
    for(let x=-126;x<130;x+=5){ctx.fillStyle='#63360085';ctx.fillRect(x,-edge/2,1.4,edge);}
    if(Math.abs(height)<.006)return;
    ctx.translate(0,(Math.sin(angle)>0?1:-1)*(front?-1:1)*edge/2);
    ctx.scale(1,Math.abs(height));coinFace(ctx,front);
  }
  function draw(canvas,t,shown){
    const ctx=canvas.getContext('2d');
    ctx.save();ctx.clearRect(0,0,320,320);
    const {coin,die,colour,sides}=canvas.dataset;
    if(coin)drawCoin(ctx,shown??(coin==='kron'),t);
    else drawDie(ctx,shown??(+die),colour,+sides,t);
    ctx.restore();
  }
  function solid(data){
    const canvas=L.el('canvas','lab-solid');
    canvas.width=canvas.height=320;
    canvas.setAttribute('aria-hidden','true');
    Object.assign(canvas.dataset,data);draw(canvas,1);
    return canvas;
  }
  const die=(n,colour='red',sides=6)=>solid({die:n,colour,sides});
  const coin=heads=>solid({coin:heads?'kron':'mynt'});
  function result(node){
    node.classList.add('cast-result');
    return node;
  }
  function animate(root,ms=760,batch=null){
    if(L.reduced.matches||!ms)return;
    const pieces=[...root.querySelectorAll('.lab-solid')];
    if(!pieces.length)return;
    // Dei to terningane skal lande samstundes. Vent med svaret under dei.
    const win=pieces[0].ownerDocument.defaultView,labels=root.querySelectorAll('.cast-result');
    const count=batch?.length??1;
    for(const label of labels)label.style.visibility='hidden';
    for(const canvas of pieces)draw(canvas,0,batch?.[0]);
    let start;
    function frame(now){
      if(win.closed||!pieces[0].isConnected)return;
      start??=now;
      const progress=L.reduced.matches?count:Math.min(count,(now-start)/ms);
      const i=Math.min(count-1,Math.floor(progress)),t=progress-i;
      const bounce=t<.76?Math.sin(t*pi/.76):.19*Math.sin((t-.76)*pi/.24);
      for(const canvas of pieces){
        const flip=!!canvas.dataset.coin,dir=canvas.dataset.colour==='blue'?-1:1;
        const x=flip?0:dir*13*(t-1),y=(flip?23:12)*bounce;
        canvas.style.transform=t<1?'translate('+x+'%,'+-y+'%)':'';
        draw(canvas,t,batch?.[i]);
      }
      if(t<1)win.requestAnimationFrame(frame);
      else for(const label of labels)label.style.removeProperty('visibility');
    }
    win.requestAnimationFrame(frame);
  }
  L.solids={six,eight,pose,pips,die,coin,result,animate};
})(Lab);
