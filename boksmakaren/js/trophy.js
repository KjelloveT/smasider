(function (root) {
  'use strict';
  const templates=typeof module==='object'?require('./trophy-templates'):root.BoxTrophyTemplates;
  const firstTemplate=Object.keys(templates).sort()[0];
  const defaults={template:firstTemplate,height:120,width:61,lock:'yes',thickness:3,footThickness:3,footWidth:110,
    footDepth:50,kerf:0,jointFit:0,detail:'yes',layerMode:'standard',layerThickness:3,
    ...templates[firstTemplate].suggested};

  const limits={height:[60,290],width:[20,275],thickness:[2,8],footThickness:[2,8],footWidth:[35,370],
    footDepth:[22,220],layerThickness:[2,8],kerf:[0,1],jointFit:[0,.3]};
  const baseStep=3;
  const rect=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
  const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const area=path=>path.reduce((a,p,i)=>a+p[0]*path[(i+1)%path.length][1]-p[1]*path[(i+1)%path.length][0],0);
  const extent=(path,axis)=>[Math.min(...path.map(p=>p[axis])),Math.max(...path.map(p=>p[axis]))];
  const edges=path=>path.map((p,i)=>[p,path[(i+1)%path.length]]);
  const close=(a,b)=>distance(a,b)<1e-6;
  const positive=path=>area(path)>0?path:[...path].reverse();
  function intersects(a,b,c,d){
    if([0,1].some(i=>Math.max(a[i],b[i])+1e-7<Math.min(c[i],d[i])||Math.max(c[i],d[i])+1e-7<Math.min(a[i],b[i]))) return false;
    return cross(a,b,c)*cross(a,b,d)<=1e-12 && cross(c,d,a)*cross(c,d,b)<=1e-12;
  }
  function simple(path){
    return path.length>=3 && Math.abs(area(path))>.02 && edges(path).every(([a,b],i,all)=>
      !close(a,b) && all.every(([c,d],j)=>j<=i+1 || i===0&&j===path.length-1 || !intersects(a,b,c,d)));
  }
  function inside([x,y],path){
    return edges(path).reduce((result,[[a,b],[c,d]])=>
      (b>y)!==(d>y) && x<(c-a)*(y-b)/(d-b)+a?!result:result,false);
  }
  function toEdge(p,a,b) {
    const x=b[0]-a[0], y=b[1]-a[1];
    const z=Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y)));
    return distance(p,[a[0]+z*x,a[1]+z*y]);
  }
  function clear(a,b,gap) {
    const bb=edges(b);
    for(const [p,q] of edges(a)) {
      for(const [r,s] of bb){
        if(intersects(p,q,r,s) || Math.min(toEdge(p,r,s),toEdge(q,r,s),toEdge(r,p,q),toEdge(s,p,q))<gap-1e-7) return false;
      }
    }
    return true;
  }
  function offset(path,d) {
    const p=positive(path);
    if(!d) return p;
    const normal=(a,b)=>{
      const l=distance(a,b);
      return [(b[1]-a[1])/l,(a[0]-b[0])/l];
    };
    return p.flatMap((b,i)=>{
      const a=p.at(i-1), c=p[(i+1)%p.length];
      const n=normal(a,b), m=normal(b,c), divisor=1+n[0]*m[0]+n[1]*m[1];
      const move=(x,y)=>[b[0]+d*x,b[1]+d*y];
      if(divisor<.22 && cross(a,b,c)*d>0) return [move(...n),move(...m)];
      return [move((n[0]+m[0])/divisor,(n[1]+m[1])/divisor)];
    });
  }
  function manufacture(id,name,nominal,holes,marks,stock,kerf,zone,fallback) {
    const outside=offset(nominal,kerf/2);
    const cuts=holes.map(path=>offset(path,-kerf/2));
    const bridge=Math.max(3,stock*.85);
    if(!simple(outside) || cuts.some(p=>!simple(p))){
      if(fallback) return fallback;
      throw Error(name+ ' får kryssande eller for små banar med denne skjerebreidda. Prøv større mål.');
    }
    for(const [i,p] of cuts.entries()){
      if(!p.every(v=>inside(v,outside)) || !clear(outside,p,bridge+kerf) ||
        cuts.slice(0,i).some(q=>inside(p[0],q)||inside(q[0],p)||!clear(p,q,bridge+kerf))){
        if(fallback) return fallback;
        throw Error(name+' har for lite materiale mellom hola eller mot kanten. Auk breidda eller opne ein større mal.');
      }
    }
    const [x0,x1]=extent(outside,0),[y0,y1]=extent(outside,1);
    const move=p=>p.map(([x,y])=>[x-x0,y-y0]);
    return {id,name,nominal,w:x1-x0,h:y1-y0,points:move(outside),fixedCuts:cuts.map(move),
      vectorMarks:marks.map(move),bridge,kerf,stock,origin:[x0,y0],decorZone:zone?.map((n,i)=>n-(i%2?y0:x0))};
  }
  function addTabs(outline,tabRanges,depth,height) {
    const i=outline.findIndex((p,j)=>Math.abs(p[1]-height)<.00005 && Math.abs(outline[(j+1)%outline.length][1]-height)<.00005);
    if(i<0) throw Error('Malen manglar ei heil festelinje.');
    const a=outline[i],b=outline[(i+1)%outline.length];
    let tabs=tabRanges.flatMap(([x,y])=>[[x,height],[x,height+depth],[y,height+depth],[y,height]]);
    if(a[0]>b[0]) tabs=tabs.reverse();
    return [...outline.slice(0,i+1),...tabs,...outline.slice(i+1)];
  }
  function contact(overlay,base,openings) {
    const [x0,x1]=extent(overlay,0),[y0,y1]=extent(overlay,1);
    let support=0,total=0;
    for(let i=0;i<17;i++) for(let j=0;j<17;j++){
      const p=[x0+(i+.5)*(x1-x0)/17,y0+(j+.5)*(y1-y0)/17];
      if(!inside(p,overlay)) continue;
      total++;
      if(inside(p,base)&&!openings.some(hole=>inside(p,hole))) support++;
    }
    return total?support/total:0;
  }

  function fitLegacyZone(part) {
    if(!part.decorZone) return;
    const [l,t,r,b]=part.decorZone;
    for(const scale of [1,.9,.8,.7,.6,.5]){
      const x=(r-l)*scale/2,y=(b-t)*scale/2, cx=(r+l)/2,cy=(b+t)/2;
      const area=[cx-x,cy-y,cx+x,cy+y];
      if(decorClear(area,part)){part.decorZone=area;return;}
    }
    delete part.decorZone;
  }

  // A strip is safe if it avoids every boundary and lies inside the face.
  // Projecting the whole strip (including clearance) also catches corners
  // of holes or glued plates that would be missed by checking its centreline.
  function stripSpans(top,bottom,part,gap,paths){
    const y=(top+bottom)/2;
    const reserved=[];
    for(const path of paths){
      for(const [[x1,y1],[x2,y2]] of path){
        const lo=Math.max(Math.min(y1,y2),top-gap);
        const hi=Math.min(Math.max(y1,y2),bottom+gap);
        if(lo>hi) continue;
        const xAt=value=>y1===y2?x1:x1+(x2-x1)*(value-y1)/(y2-y1);
        const a=xAt(lo), b=y1===y2?x2:xAt(hi);
        reserved.push([Math.min(a,b)-gap,Math.max(a,b)+gap]);
      }
    }
    const spans=[];
    let left=0;
    const add=right=>{
      if(right<=left) return;
      const point=[(left+right)/2,y];
      if(inside(point,part.points)&&!part.textObstacles.some(p=>inside(point,p)))
        spans.push([left,right]);
    };
    for(const [start,end] of reserved.sort((a,b)=>a[0]-b[0])){
      add(start);
      left=Math.max(left,end);
    }
    add(part.w);
    return spans;
  }

  function sharedSpans(a,b){
    return a.flatMap(([left,right])=>b.map(([l,r])=>[Math.max(left,l),Math.min(right,r)])
      .filter(([l,r])=>r-l>=6));
  }

  function labelScore([left,top,right,bottom]){
    const width=right-left;
    return width*(bottom-top)*Math.min(1,width/20);
  }

  function widestLabel(part){
    const gap=part.bridge+part.kerf+.05;
    const bottom=part.labelBottom??part.h;
    const paths=[part.points,...part.textObstacles,...part.vectorMarks].map(edges);
    const rows=Math.ceil(bottom/Math.max(.75,bottom/110));
    const bands=Array.from({length:rows},(_,i)=>stripSpans(i*bottom/rows,(i+1)*bottom/rows,part,gap,paths));
    let best;
    let score=0;
    for(let i=0;i<bands.length;i++){
      let spans=bands[i];
      for(let j=i;j<bands.length&&spans.length;j++){
        if(j>i) spans=sharedSpans(spans,bands[j]);
        const top=i*bottom/rows, base=(j+1)*bottom/rows, height=base-top;
        if(height<6) continue;
        for(const [left,right] of spans){
          const width=right-left;
          if(width<6) continue;
          // Prefer a readable line over a very tall, narrow sliver.
          const area=[left,top,right,base];
          const candidate=labelScore(area);
          if(candidate>score){best=area;score=candidate;}
        }
      }
    }
    const limits=[0,0,part.w,bottom];
    // The strip search uses square clearance. Refine its result against the
    // actual edge distance, and keep the former rectangle when it still fits.
    const seeds=[best,part.legacyDecorZone].filter(zone=>zone&&textClear(zone,part));
    return seeds.map(seed=>{
      const zone=[...seed];
      for(const side of [0,2,1,3]){
        let safe=zone[side], outside=limits[side];
        while(Math.abs(outside-safe)>.05){
          zone[side]=(safe+outside)/2;
          if(textClear(zone,part)) safe=zone[side];
          else outside=zone[side];
        }
        zone[side]=safe;
      }
      return zone;
    }).sort((a,b)=>labelScore(b)-labelScore(a))[0];
  }

  function setTextZones(face,layers,bodyBottom,template,referenceFace=face){
    for(const [index,part] of [face,...layers].entries()){
      const reference=index?part:referenceFace;
      for(const surface of new Set([part,reference])){
        if(!index) surface.labelBottom=bodyBottom-surface.origin[1]-surface.bridge-surface.kerf;
        surface.textObstacles=[...surface.fixedCuts,...layers.slice(index).map(layer=>
          layer.nominal.map(([x,y])=>[x-surface.origin[0],y-surface.origin[1]]))];
      }
      if(reference.decorZone&&(index||!['01','08','12'].includes(template))) fitLegacyZone(reference);
      reference.legacyDecorZone=reference.decorZone;
      if(index||template!=='21') reference.decorZone=widestLabel(reference);
      if(reference===part) continue;
      // Keep text positioned as in existing projects. Verify clearance against the refined cut.
      const translate=zone=>zone?.map((value,i)=>value+reference.origin[i%2]-part.origin[i%2]);
      const zone=translate(reference.decorZone);
      const legacy=translate(reference.legacyDecorZone);
      const changesSize=Math.max(Math.abs(part.w-reference.w),Math.abs(part.h-reference.h))>.01;
      const losesText=zone&&!textClear(zone,part) ||
        legacy&&textClear(reference.legacyDecorZone,reference)&&!textClear(legacy,part);
      if(changesSize||losesText){
        Object.assign(part,reference);
        continue;
      }
      part.legacyDecorZone=legacy;
      part.decorZone=zone;
    }
  }

  function oval(width,depth,kerf) {
    // At the two ends of the major axis, a polygon's kerf mitre adds this much to its diameter.
    // Retain the original sampling if a very flat ellipse would change the exported size.
    const ratio=Math.max(width/depth,depth/width);
    const growth=segments=>kerf*Math.hypot(1,ratio*Math.tan(Math.PI/segments));
    const segments=growth(96)-growth(192)>.01?96:192;
    return Array.from({length:segments},(_,i)=>{
      const angle=i*Math.PI*2/segments;
      return [width*(1+Math.cos(angle))/2,depth*(1+Math.sin(angle))/2];
    });
  }

  function make(values) {
    const s={...defaults,...values}, t=templates[s.template];
    if(!t || !['yes','no'].includes(s.lock) || !['yes','no'].includes(s.detail) || !['standard','all','none'].includes(s.layerMode)) throw Error('Vel ein gyldig pokalmal.');
    for(const [key,[min,max]] of Object.entries(limits)){
      if(key==='width' && s.lock==='yes') continue;
      if(!Number.isFinite(s[key])||s[key]<min||s[key]>max)
        throw Error('Fyll ut måla i Pokal-kortet innanfor dei viste grensene.');
    }
    const natural=extent(t.outline,0)[1];
    const sx=s.lock==='yes'?s.height:s.width/natural;
    const width=natural*sx;
    const scale=path=>path.map(([x,y])=>[x*sx,y*s.height]);
    const body=scale(t.outline);
    const shoulder=body.filter(p=>Math.abs(p[1]-s.height)<.00005);
    const [left,right]=extent(shoulder,0);
    const edge=Math.max(5,.85*s.thickness), gap=Math.max(6,1.35*s.thickness);
    const tab=Math.min(24,(right-left-2*edge-gap)/2);
    if(tab<8) throw Error('Festesona er for smal til to tappar på minst 8 mm. Auk breidda eller høgda med låste proporsjonar.');
    const center=(left+right)/2, space=gap+tab;
    const tabRanges=[center-space/2,center+space/2].map(x=>[x-tab/2,x+tab/2]);
    const slots=[-space/2,space/2].map(x=>rect((s.footWidth-tab+s.jointFit)/2+x,
      (s.footDepth-s.thickness+s.jointFit)/2,tab-s.jointFit,s.thickness-s.jointFit));
    const foot=oval(s.footWidth,s.footDepth,s.kerf);
    const lowerWidth=s.footWidth+2*baseStep, lowerDepth=s.footDepth+2*baseStep;
    const zone=t.zone?.map((v,i)=>v*(i%2?s.height:width));
    if(zone) zone[3]=Math.min(zone[3],s.height-edge-s.kerf);
    const makeFace=(outline,fallback)=>manufacture('pokal-face',t.faceName??'Ståande plate',
      addTabs(outline,tabRanges,s.footThickness,s.height),t.holes.map(scale),
      s.detail==='yes'?t.marks.map(scale):[],s.thickness,s.kerf,zone,fallback);
    const referenceFace=makeFace(body);
    const face=t.cutOutline?makeFace(scale(t.cutOutline),referenceFace):referenceFace;
    const base=manufacture('pokal-base','Øvre fotplate',foot,slots,[],s.footThickness,s.kerf);
    const lower=manufacture('pokal-base-lower','Nedre fotplate',oval(lowerWidth,lowerDepth,s.kerf),[],[],s.footThickness,s.kerf);
    face.mount='slots';
    base.mount='base';
    lower.mount='base-lower';
    const overlays=(s.layerMode==='none'?[]:t.layers??[]).flatMap((spec,index)=>{
      if(spec.optional&&s.layerMode!=='all') return [];
      const outline=scale(spec.outline);
      if(contact(outline,body,t.holes.map(scale))<.68)
        throw Error(spec.name+' har for lite limflate mot den berande plata.');
      const bottom=extent(outline,1)[1];
      if(spec.restsOnBase){
        const support=outline.filter(([,y])=>Math.abs(y-bottom)<1e-5);
        const depth=(s.thickness/2+s.layerThickness)/(s.footDepth/2);
        if(Math.abs(bottom-s.height)>1e-5 || support.length<2 || support.some(([x])=>
          ((x-center)/(s.footWidth/2))**2+depth**2>=1))
          throw Error(spec.name+' treng ei større øvre fotplate for å kvile plant på foten.');
      } else if(bottom>s.height-1) {
        throw Error(spec.name+' kjem for nær foten. Auk høgda eller vel plater utan pyntelaga.');
      }
      const zone=spec.label?.map((v,i)=>v*(i%2?s.height:sx));
      const layer=manufacture('pokal-layer-'+(index+1),spec.name,outline,[],s.detail==='yes'?(spec.marks??[]).map(scale):[],s.layerThickness,s.kerf,zone);
      layer.mount='glue';
      layer.order=index+1;
      if(spec.restsOnBase) layer.restsOnBase=true;
      return [layer];
    });
    setTextZones(face,overlays,s.height,s.template,referenceFace);
    const visible=[face,...overlays].filter(part=>part.decorZone);
    const primary=overlays.findLast(layer=>t.layers[layer.order-1].label&&layer.decorZone)
      ?? visible.sort((a,b)=>labelScore(b.decorZone)-labelScore(a.decorZone))[0];
    const textPart=primary?.id??null;
    return {type:'pokal',thickness:s.thickness,kerf:s.kerf,parts:[face,base,lower,...overlays],textPart,textLabels:t.labels,
      faceHeight:s.height,shoulderCenter:center,

      outside:[Math.max(lowerWidth,width,...overlays.map(p=>p.w)),lowerDepth,s.height+2*s.footThickness],bodyWidth:width,template:s.template,
      joint:{slotWidth:s.thickness,slotLength:tab,centres:space,tabDepth:s.footThickness,fit:s.jointFit}};
  }
  function decorClear(box,part) {
    const padded=rect(box[0],box[1],box[2]-box[0],box[3]-box[1]);
    return padded.every(p=>inside(p,part.points))&&clear(padded,part.points,part.bridge+part.kerf)&&
      part.fixedCuts.every(hole=>!inside(padded[0],hole)&&!inside(hole[0],padded)&&clear(padded,hole,part.bridge+part.kerf));
  }
  function textClear(box,part){
    if(box[3]>(part.labelBottom??Infinity) || !decorClear(box,part)) return false;
    const boundary=rect(box[0],box[1],box[2]-box[0],box[3]-box[1]);
    const gap=part.bridge+part.kerf;
    return (part.textObstacles??[]).every(path=>
      !inside(boundary[0],path)&&!inside(path[0],boundary)&&clear(boundary,path,gap))&&
      (part.vectorMarks??[]).every(path=>!path.some(point=>inside(point,boundary))&&clear(boundary,path,gap));
  }
  function stockGroups(parts){
    const groups=new Map();
    for(const part of parts){
      if(!groups.has(part.stock)) groups.set(part.stock,[]);
      groups.get(part.stock).push(part);
    }
    return [...groups.values()];
  }

  const api={templates,defaults,limits,make,manufacture,decorClear,textClear,stockGroups,rect};
  if(typeof module==='object') module.exports=api;
  else root.BoxTrophy=api;
})(globalThis);
