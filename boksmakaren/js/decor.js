(function(root){
  'use strict';
  const ring=Array.from({length:64},(_,i)=>[.5+.5*Math.cos(i*Math.PI/32),.5+.5*Math.sin(i*Math.PI/32)]);
  const builtins=[
    {key:'circle',name:'Sirkel',w:1,h:1,points:ring},
    {key:'diamond',name:'Rombe',w:1,h:1,points:[[.5,0],[1,.5],[.5,1],[0,.5]]}
  ];
  const wall=p=>['side-a','side-b','front','back'].includes(p.id);
  const cutsThrough=o=>o.motif ? o.mode!=='engrave' : o.font==='Stencil' && o.mode==='cut';
  const label=o=>o.motif ? o.motif.name : o.text.trim() || 'Tom tekst';
  const textAllowed=s=>/^[\x20-\x7e\xa0-\xff]+$/.test(s);
  function zone(p,m){
    const edge=Math.max(4,m.thickness*1.5);
    const t=m.thickness;
    if(wall(p)){
      const topReserve=m.lid ? (p.id==='front' ? 5 : m.top-m.inside[2]) : 0;
      return [edge+t,edge+topReserve,p.w-edge-t,p.h-edge-t];
    }
    const inset=(p.id==='base'||(p.id==='lid'&&m.cap)) ? edge+t : edge;
    return [inset,inset,p.w-inset,p.h-inset];
  }
  function unrotatedBounds(o){
    if(o.motif) return [o.x-o.motif.w*o.size/2,o.y-o.motif.h*o.size/2,o.x+o.motif.w*o.size/2,o.y+o.motif.h*o.size/2];
    if(root.BoxFonts){
      const geo=root.BoxFonts.commands(o);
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
  function bounds(o) {
    const raw=unrotatedBounds(o);
    if (!o.angle) return raw;
    const [x,y,right,bottom]=raw;
    const corners=[[x,y],[right,y],[right,bottom],[x,bottom]].map(p=>rotatePoint(o,...p));
    const xs=corners.map(p=>p[0]), ys=corners.map(p=>p[1]);
    return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
  }
  const textPaths=o=>root.BoxFonts.map(root.BoxFonts.onPanel(o),(x,y)=>rotatePoint(o,x,y));
  const touches=(a,b,g)=>a[0]<b[2]+g && a[2]>b[0]-g && a[1]<b[3]+g && a[3]>b[1]-g;
  function issues(o,p,m){
    if(!p) return 'Delen finst ikkje med desse boksmåla eller denne bokstypen.';
    if(!o.motif && (!o.text.trim() || !textAllowed(o.text))) return 'Bruk vanlege bokstavar, tal og teikn. Æ, ø og å er med.';
    if(!o.motif&&root.BoxFonts&&!root.BoxFonts.commands(o)) return 'Skrifta manglar eit teikn. Prøv ei anna skrift eller endre teksten.';
    if(o.font==='Stencil' && o.mode==='cut' && o.size*.04<=m.kerf)
      return 'Gjer sjablongteksten større. Materialbruene er smalare enn skjerebreidda.';
    const a=bounds(o), z=zone(p,m);
    if(![...a,o.size].every(Number.isFinite) || o.size<=0 || a[0]<z[0]-1e-6 || a[1]<z[1]-1e-6 || a[2]>z[2]+1e-6 || a[3]>z[3]+1e-6)
      return 'Flytt eller gjer mindre: for nær kanten, fugene eller loklistene.';
    return '';
  }
  function overlaps(item, items) {
    const area=bounds(item);
    return items.some(other=>other!==item && other.part===item.part && touches(area,bounds(other),0));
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
      const cuts=here.filter(cutsThrough).flatMap(o=>(o.motif ? motifCuts(o) :
        textPaths(o).map(path=>path.filter(([op])=>op!=='Z').map(([,x,y])=>[x,y]))).map(mapPath));
      const fills=here.filter(o=>o.motif&&!cutsThrough(o)).map(o=>motifPaths(o).map(mapPath));
      const textItems=here.filter(o=>!o.motif&&!cutsThrough(o));
      const letters=root.BoxFonts?textItems.map(o=>({mode:o.mode,paths:root.BoxFonts.map(textPaths(o),mapped)})):[];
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
  const api={builtins,wall,label,cutsThrough,textAllowed,zone,bounds,unrotatedBounds,rotatePoint,textPaths,issues,overlaps,motifPaths,motifCuts,pointOnSheet,layout};
  if(typeof module==='object') module.exports=api;
  else root.BoxDecor=api;
})(globalThis);
