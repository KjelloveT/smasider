(function(root){
  'use strict';
  const ring=Array.from({length:64},(_,i)=>[.5+.5*Math.cos(i*Math.PI/32),.5+.5*Math.sin(i*Math.PI/32)]);
  const builtins=[
    {key:'circle',name:'Sirkel',w:1,h:1,points:ring},
    {key:'diamond',name:'Rombe',w:1,h:1,points:[[.5,0],[1,.5],[.5,1],[0,.5]]}
  ];
  const trophy=()=>typeof module==='object'?require('./trophy'):root.BoxTrophy;
  const wall=p=>['side-a','side-b','front','back'].includes(p.id);
  const cutsThrough=o=>o.motif ? o.mode==='cut' : o.font==='Stencil' && o.mode==='cut';
  const textLimit=partId=>partId.startsWith('pokal-')?120:42;
  const label=o=>o.motif ? o.motif.name : o.text.trim() || 'Tom tekst';
  const textAllowed=s=>/^[\x20-\x7e\xa0-\xff]+$/.test(s);
  function zone(p,m){
    if(p.id.startsWith('pokal-')) return p.decorZone ?? [0,0,0,0];
    const edge=Math.max(4,m.thickness*1.5);
    const t=m.thickness;
    if(wall(p)){
      const topReserve=m.lid ? (p.id==='front' ? 5 : m.top-m.inside[2]) : 0;
      return [edge+t,edge+topReserve,p.w-edge-t,p.h-edge-t];
    }
    const inset=(p.id==='base'||(p.id==='lid'&&m.cap)) ? edge+t : edge;
    return [inset,inset,p.w-inset,p.h-inset];
  }
  function textShape(item,part){
    const fonts=root.BoxFonts;
    const whole=fonts?.commands(item);
    if(!whole || whole.multiline || !part?.decorZone) return whole;
    if(item.wideText===false && part.legacyDecorZone){
      const old=wrapText(item,whole,part.legacyDecorZone);
      const oldBounds=bounds(item,part,old);
      if(within(oldBounds,part.legacyDecorZone)&&trophy().textClear(oldBounds,part)) return old;
    }
    const [left,top,right,bottom]=part.decorZone;
    if((item.angle||item.x<left||item.x>right||item.y<top||item.y>bottom)&&trophy().textClear(bounds(item,part,whole),part))
      return whole;
    return wrapText(item,whole,part.decorZone);
  }

  function wrapText(item,whole,zone){
    const fonts=root.BoxFonts;
    const [left,,right]=zone;
    const available=2*Math.min(item.x-left,right-item.x);
    if(!Number.isFinite(available)||available<=0||whole.w<=available+1e-7) return whole;

    const lineShape=text=>fonts.commands({...item,text,outline:undefined});
    const fits=text=>{
      const shape=lineShape(text);
      return shape && shape.w<=available+1e-7;
    };
    const lines=[];
    let line='';
    for(const word of item.text.trim().split(/ +/)){
      const next=line?line+' '+word:word;
      if(fits(next)){line=next;continue;}
      if(line) lines.push(line);
      line='';
      if(fits(word)){line=word;continue;}
      const letters=Array.from(word);
      const prefix=(start,end,hyphen)=>{
        const text=letters.slice(start,end).join('');
        return hyphen&&!text.endsWith('-')?text+'-':text;
      };
      let start=0;
      while(start<letters.length){
        const rest=prefix(start,letters.length,false);
        if(fits(rest)){line=rest;break;}
        const hyphen=fits(prefix(start,start+1,true));
        let end=start+1;
        if(!fits(prefix(start,end,hyphen))) return whole;
        while(end<letters.length-1&&fits(prefix(start,end+1,hyphen))) end++;
        // Move a little of the prefix down when the last line would be a single letter.
        if(letters.length-end===1 && end-start>2 && fits(prefix(end-1,letters.length,false))) end--;
        lines.push(prefix(start,end,hyphen));
        start=end;
      }
    }
    if(line) lines.push(line);
    if(lines.length<2) return whole;
    const shapes=lines.map(lineShape);
    const step=Math.max(item.size*1.2,...shapes.map(shape=>shape.h))+item.size*.08;
    const top=-shapes[0].h/2, bottom=(shapes.length-1)*step+shapes.at(-1).h/2;
    const center=(top+bottom)/2;
    return {
      w:Math.max(...shapes.map(shape=>shape.w)), h:bottom-top, multiline:true,
      paths:shapes.flatMap((shape,index)=>fonts.map(shape.paths,(x,y)=>[x,y+index*step-center]))
    };
  }

  function unrotatedBounds(o,part,shape){
    if(o.motif) return [o.x-o.motif.w*o.size/2,o.y-o.motif.h*o.size/2,o.x+o.motif.w*o.size/2,o.y+o.motif.h*o.size/2];
    if(root.BoxFonts){
      const geo=shape??textShape(o,part);
      const w=(geo?.w||0)/2, h=(geo?.h||0)/2;
      return [o.x-w,o.y-h,o.x+w,o.y+h];
    }
    // Courier has a 0.6em advance; use a little extra clearance around its ink.
    const w=o.text.length*o.size*.6+.2*o.size;
    return [o.x-w/2,o.y-.65*o.size,o.x+w/2,o.y+.65*o.size];
  }
  function rotatePoint(o,x,y) {
    if (!o.angle) return [x,y];
    const radians=o.angle*Math.PI/180, cos=Math.cos(radians), sin=Math.sin(radians);
    const dx=x-o.x, dy=y-o.y;
    return [o.x+dx*cos-dy*sin,o.y+dx*sin+dy*cos];
  }
  function bounds(o,part,shape) {
    const raw=unrotatedBounds(o,part,shape);
    if (!o.angle) return raw;
    const [x,y,right,bottom]=raw;
    const corners=[[x,y],[right,y],[right,bottom],[x,bottom]].map(p=>rotatePoint(o,...p));
    const xs=corners.map(p=>p[0]), ys=corners.map(p=>p[1]);
    return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
  }
  const textPaths=(o,part,shape=textShape(o,part))=>root.BoxFonts.map(root.BoxFonts.onPanel(o,shape),(x,y)=>rotatePoint(o,x,y));
  const touches=(a,b,g)=>a[0]<b[2]+g && a[2]>b[0]-g && a[1]<b[3]+g && a[3]>b[1]-g;
  const within=(a,z)=>a[0]>=z[0]-1e-6&&a[1]>=z[1]-1e-6&&a[2]<=z[2]+1e-6&&a[3]<=z[3]+1e-6;
  function issues(o,p,m,items=[]){
    if(!p) return 'Delen finst ikkje med desse boksmåla eller denne bokstypen.';
    if(o.motif?.modes && (!o.motif.modes.includes(o.mode)||o.mode==='cut'&&o.size<8))
      return 'Vel gravering eller gjer det utskorne motivet minst 8 mm.';
    if(!o.motif && (!o.text.trim() || !textAllowed(o.text))) return 'Bruk vanlege bokstavar, tal og teikn. Æ, ø og å er med.';
    const shape=o.motif?null:textShape(o,p);
    if(!o.motif&&root.BoxFonts&&!shape) return 'Skrifta manglar eit teikn. Prøv ei anna skrift eller endre teksten.';
    if(o.font==='Stencil' && o.mode==='cut' && o.size*.04<=m.kerf)
      return 'Gjer sjablongteksten større. Materialbruene er smalare enn skjerebreidda.';
    const a=bounds(o,p,shape), z=zone(p,m);
    const isTrophy=p.id.startsWith('pokal-');
    if(![...a,o.size].every(Number.isFinite)||o.size<=0)
      return 'Flytt eller gjer mindre: for nær kanten, fugene eller loklistene.';
    if(isTrophy){
      if(!p.decorZone||!trophy().textClear(a,p))
        return 'Flytt dekoren vekk frå kanten, hola, tappane eller annan dekor på malen.';
    } else if(!within(a,z)) {
      return 'Flytt eller gjer mindre: for nær kanten, fugene eller loklistene.';
    }
    if(p.decorZone && items.some(q=>q!==o && q.part===o.part && (cutsThrough(o)||cutsThrough(q)) && touches(a,bounds(q,p),Math.max(3,m.thickness))))
      return 'Flytt elementa frå kvarandre så motivet har materiale rundt seg.';
    if(!o.motif && p.decorZone && items.some(q=>{
      if(q===o||q.part!==o.part||q.motif) return false;
      const other=textShape(q,p);
      return (shape?.multiline||other?.multiline) && touches(a,bounds(q,p,other),0);
    })) return 'Tekstlinjene overlappar ein annan tekst. Flytt tekstfelta frå kvarandre.';
    return '';
  }
  function overlaps(item, items, part) {
    const area=bounds(item,part);
    return items.some(other=>other!==item && other.part===item.part && touches(area,bounds(other,part),0));
  }
  function scaledPath(o,path){
    return path.map(([x,y])=>rotatePoint(o,o.x+(x-o.motif.w/2)*o.size,o.y+(y-o.motif.h/2)*o.size));
  }
  const motifPaths=o=>[o.motif.points,...(o.motif.holes||[])].map(p=>scaledPath(o,p));
  const motifCuts=o=>(o.motif.holes?.length?o.motif.holes:[o.motif.points]).map(p=>scaledPath(o,p));
  function pointOnSheet(p,x,y){
    const naturalH=p.rotate?p.w:p.h;
    const v=wall(p)?naturalH-y:y;
    if(wall(p)) x=(p.rotate?p.h:p.w)-x;
    return p.rotate?[p.x+naturalH-v,p.y+x]:[p.x+x,p.y+v];
  }
  function layout(sheets, items){
    return sheets.map(sheet=>sheet.map(p=>{
      const mapped=(x,y)=>pointOnSheet(p,x,y);
      const here=items.filter(o=>o.part===p.id);
      const mapPath=q=>q.map(a=>mapped(...a));
      const cuts=[...(p.fixedCuts||[]).map(mapPath),...here.filter(cutsThrough).flatMap(o=>(o.motif ? motifCuts(o) :
        textPaths(o,p).map(path=>path.filter(([op])=>op!=='Z').map(([,x,y])=>[x,y]))).map(mapPath))];
      const fills=here.filter(o=>o.motif&&o.mode==='engrave').map(o=>motifPaths(o).map(mapPath));
      const textItems=here.filter(o=>!o.motif&&!cutsThrough(o));
      const letters=root.BoxFonts?textItems.map(o=>({mode:o.mode,paths:root.BoxFonts.map(textPaths(o,p),mapped)})):[];
      for(const item of here.filter(o=>o.motif&&o.mode==='vector')){
        letters.push({mode:'vector',paths:motifPaths(item).map(path=>[
          ...path.map((point,i)=>[i?'L':'M',...mapped(...point)]),['Z']
        ])});
      }
      if(p.vectorMarks?.length) letters.unshift({mode:'vector',paths:p.vectorMarks.map(path=>[
        ...path.map((point,i)=>[i?'L':'M',...mapped(...point)]),['Z']
      ])});
      const marks=(root.BoxFonts?[]:textItems).map(o=>{
        const x=o.x-o.text.length*o.size*.3, y=o.y+o.size*.24;
        const locate=(u,v)=>mapped(...rotatePoint(o,u,v));
        const origin=locate(x,y), east=locate(x+1,y), north=locate(x,y-1);
        return {text:o.text,size:o.size,origin,east:[east[0]-origin[0],east[1]-origin[1]],
          north:[north[0]-origin[0],north[1]-origin[1]]};
      });
      return {...p,cuts,fills,marks,letters};
    }));
  }
  const api={builtins,wall,label,cutsThrough,textAllowed,textLimit,zone,textShape,bounds,unrotatedBounds,rotatePoint,textPaths,issues,overlaps,motifPaths,motifCuts,pointOnSheet,layout};
  if(typeof module==='object') module.exports=api;
  else root.BoxDecor=api;
})(globalThis);
