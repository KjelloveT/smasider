(function (root) {
  'use strict';

  const defaults = {shape:'round', rows:'straight', size:8, gap:4, frame:7, angle:0, opening:2, bridge:3, seed:0};
  const shapes = ['round','diamond','hex','slot'];
  const limits = {size:[2,40,.1], gap:[.5,30,.1], frame:[1,50,.1], angle:[-90,90,1], opening:[.5,12,.1], bridge:[.5,12,.1]};
  const supported = id => ['lid','front','back','side-a','side-b'].includes(id);
  const shift = (points,x,y) => points.map(([a,b]) => [a+x,b+y]);
  const bounds = points => [
    Math.min(...points.map(p=>p[0])), Math.min(...points.map(p=>p[1])),
    Math.max(...points.map(p=>p[0])), Math.max(...points.map(p=>p[1]))
  ];
  const area = points => Math.abs(points.reduce((sum,[x,y],i) => {
    const [u,v] = points.at(i-1);
    return sum+u*y-v*x;
  },0))/2;
  const expand = ([a,b,c,d],g) => [a-g,b-g,c+g,d+g];
  const disjoint = (a,b) => a[2]<b[0] || b[2]<a[0] || a[3]<b[1] || b[3]<a[1];
  const normal = ([a,b],[c,d]) => {
    const length = Math.hypot(c-a,d-b);
    return [(d-b)/length,(a-c)/length];
  };
  const normals = points => points.map((p,i)=>normal(p,points[(i+1)%points.length]));
  const random = seed => () => {
    seed = (Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };

  function figure({shape,size,angle}) {
    const r = size/2;
    const arc = (n,r,start,length,x=0) =>
      Array.from({length:n},(_,i) => {
        const a=start+length*i/(n-1);
        return [x+r*Math.cos(a),r*Math.sin(a)];
      });
    let points;
    if(shape==='round') points=arc(32,r,0,2*Math.PI*31/32);
    if(shape==='diamond') points=[[r,0],[0,r],[-r,0],[0,-r]];
    if(shape==='hex') points=arc(6,r,Math.PI/6,5*Math.PI/3);
    if(shape==='slot') {
      const radius=size/5, offset=r-radius;
      points=[...arc(13,radius,-Math.PI/2,Math.PI,offset),...arc(13,radius,Math.PI/2,Math.PI,-offset)];
    }
    const a=(shape==='round'?0:angle)*Math.PI/180;
    const c=Math.cos(a),s=Math.sin(a);
    return points.map(([x,y])=>[c*x-s*y,s*x+c*y]);
  }

  function inset(points,axes,radius) {
    if(!radius) return points;
    return points.map(([x,y],i) => {
      const [a,b]=axes.at(i-1),[c,d]=axes[i];
      const scale=radius/(1+a*c+b*d);
      return [x-(a+c)*scale,y-(b+d)*scale];
    });
  }

  function minimumWidth(points,axes) {
    return Math.min(...axes.map(([x,y])=>{
      const values=points.map(([a,b])=>a*x+b*y);
      return Math.max(...values)-Math.min(...values);
    }));
  }

  // For translated copies a separating projection at least as wide as the requested bridge
  // is enough to prove clearance in millimetres.
  function rowPitch(polygon,axes,step,widthY,gap) {
    const directions=[...axes,[1,0],[0,1]];
    const spans=directions.map(([x,y])=>{
      const p=polygon.map(([a,b])=>a*x+b*y);
      return Math.max(...p)-Math.min(...p);
    });
    const clears=dy=>[-step/2,step/2].every(dx=>directions.some(([x,y],i)=>
      Math.abs(dx*x+dy*y)>=spans[i]+gap));
    let low=(widthY+gap)/2, high=widthY+gap;
    if(clears(low)) return low;
    for(let i=0;i<18;i++) {
      const middle=(low+high)/2;
      if(clears(middle)) high=middle;
      else low=middle;
    }
    return high;
  }

  function onPlate(outline,edges,x,y,rect) {
    // If no edge enters the expanded bounds, all of it shares the centre's inside/outside status.
    if(edges.some(edge=>!disjoint(edge,rect))) return false;
    let inside=false;
    for(let i=0;i<outline.length;i++){
      const [a,b]=outline.at(i-1),[c,d]=outline[i];
      if((b>y)!==(d>y) && x<(c-a)*(y-b)/(d-b)+a) inside=!inside;
    }
    return inside;
  }

  function generateLegacy(part,model,settings,zone,keepouts=[],mirror=false) {
    const fail = error => ({error, paths:[], percent:0});
    if(!shapes.includes(settings.shape) || !['straight','staggered'].includes(settings.rows))
      return fail('Vel ein figur og ei plassering.');
    if(Object.entries(limits).some(([key,[min,max]])=>{
      const value=settings[key];
      return (key!=='angle'||settings.shape!=='round') && (!Number.isFinite(value)||value<min||value>max);
    })) return fail('Fyll ut talfelta innanfor grensene.');
    if(settings.gap<settings.bridge)
      return fail('Mellomrommet er mindre enn den valde minste materialbrua.');
    if(settings.frame<settings.bridge)
      return fail('Ramma er smalare enn den valde minste materialbrua.');

    const kerf=model.kerf||0;
    const nominal=figure(settings), axes=normals(nominal);
    // All presets are convex and centred. The centred disk protects the inset against collapse.
    const radius=Math.min(...axes.map(([a,b],i)=>a*nominal[i][0]+b*nominal[i][1]));
    if(kerf/2>=radius || minimumWidth(nominal,axes)-kerf+1e-8<settings.opening)
      return fail('Opninga blir mindre enn verkstadgrensa etter kompensasjon for skjerebreidd.');
    const cut=inset(nominal,axes,kerf/2);
    if(minimumWidth(cut,axes)+1e-8<settings.opening)
      return fail('Opninga blir mindre enn verkstadgrensa etter kompensasjon for skjerebreidd.');

    const [a,b,c,d]=bounds(nominal), width=c-a, height=d-b;
    const insetFrame=settings.frame+kerf/2;
    const [x0,y0,x1,y1]=[
      Math.max(zone[0],insetFrame),Math.max(zone[1],insetFrame),
      Math.min(zone[2],part.w-insetFrame),Math.min(zone[3],part.h-insetFrame)
    ];
    if(x1-x0+1e-8<width || y1-y0+1e-8<height)
      return fail('Ingen heile hol får plass innanfor ramma og området som er sett av til fuger, lister og grep.');

    const wStep=width+settings.gap;
    const nx=Math.floor((x1-x0-width+1e-8)/wStep)+1;
    const staggered=settings.rows==='staggered' && nx>1;
    const hStep=staggered?rowPitch(nominal,axes,wStep,height,settings.gap):height+settings.gap;
    const ny=Math.floor((y1-y0-height+1e-8)/hStep)+1;
    if(nx*ny>2400) return fail('Mønsteret får over 2 400 hol. Auk storleiken eller mellomrommet.');
    const outline=part.points.map(([x,y])=>mirror?[part.w-x,part.h-y]:[x,y]);
    const edges=outline.map((p,i)=>bounds([outline.at(i-1),p]));
    const avoid=keepouts.map(rect=>expand(rect,settings.gap+kerf));
    const paths=[], openings=[];
    const mx=(x0+x1)/2-(a+c)/2, my=(y0+y1)/2-(b+d)/2;
    const parity=settings.seed%2===1 ? 1:0;
    for(let row=0;row<ny;row++) {
      const reduced=staggered && ny>1 && (row+parity)%2===1;
      const columns=nx-Number(reduced);
      const y=my+(row-(ny-1)/2)*hStep;
      for(let col=0;col<columns;col++) {
        const x=mx+(col-(columns-1)/2)*wStep;
        const range=[x+a,y+b,x+c,y+d];
        if(!onPlate(outline,edges,x,y,expand(range,insetFrame-1e-7))) continue;
        if(avoid.some(rect=>!disjoint(range,rect))) continue;
        paths.push(shift(cut,x,y));
        openings.push(range);
      }
    }
    if(!paths.length) return fail('Ingen heile hol har nok klaring til kanten eller eksisterande utskjeringar.');
    return {paths, openings, percent:100*paths.length*area(nominal)/area(part.nominal||part.points)};
  }

  function hasCutConflict(result,items,settings,kerf) {
    return items.some(rect=>{
      const reserved=expand(rect,(settings.family?settings.bridge:settings.gap)+kerf);
      return result.openings.some(opening=>!disjoint(opening,reserved));
    });
  }

  function surprise(current,valid,seed) {
    const next=random(seed);
    for(let i=0;i<40;i++){
      const shape=shapes[Math.floor(next()*shapes.length)];
      const values={...current,shape,seed, rows:next()<.5?'straight':'staggered',
        size:Math.round((Math.max(current.opening+1,4)+next()*8)*10)/10,
        gap:Math.round((current.bridge+.5+next()*3)*10)/10,
        frame:Math.round((Math.max(current.bridge,4)+next()*5)*10)/10,
        angle:shape==='round'?0:Math.round(next()*120-60)};
      if(valid(values)) return values;
    }
    const fallback={...current,seed};
    return valid(fallback)?fallback:null;
  }


  const familyLimits = {size:[14,44,.5], detail:[25,85,1], frame:limits.frame, opening:limits.opening, bridge:limits.bridge};
  const families = {
    fish:{name:'Fiskebein', detailLabel:'Spaltelengd (%)', sizeLabel:'Breidd på V-forma (mm)', size:25, detail:85,
      variants:[
        {name:'Jamne V-ar', scale:1, rise:.57, rhythm:1, phase:0},
        {name:'Tette V-ar', scale:.94, rise:.54, rhythm:.95, phase:0},
        {name:'Breie V-ar', scale:1.18, rise:.48, rhythm:1.06, phase:0},
        {name:'Bratte V-ar', scale:1.05, rise:.76, rhythm:1.04, phase:0},
        {name:'Oppvende V-ar', scale:1, rise:.61, rhythm:1.05, phase:1},
        {name:'Lange drag', scale:1.13, rise:.68, rhythm:1.14, phase:1}
      ]},
    weave:{name:'Fletteverk', detailLabel:'Bandbreidd (%)', sizeLabel:'Avstand mellom kryssa (mm)', size:22, detail:41,
      variants:[
        {name:'Jamne band', scale:1, phase:0, band:1},
        {name:'Tett flett', scale:.90, phase:1, band:.94},
        {name:'Breie band', scale:1.12, phase:1, band:1.12},
        {name:'Smale band', scale:1.05, phase:2, band:.90},
        {name:'Spegla flett', scale:1, phase:1, band:1, flip:true},
        {name:'Lange spenn', scale:1.15, phase:0, band:1.02, flip:true}
      ]},
    rosette:{name:'Rosettgitter', detailLabel:'Bladbreidd (%)', sizeLabel:'Rosettstorleik (mm)', size:22, detail:61,
      variants:[
        {name:'Jamne rosettar', scale:1, breadth:1, hub:1, rhythm:0},
        {name:'Små blomar', scale:.91, breadth:.94, hub:.97, rhythm:0},
        {name:'Breie blad', scale:1.12, breadth:1.14, hub:1.03, rhythm:0},
        {name:'Spisse blad', scale:1.06, breadth:.83, hub:1, rhythm:0},
        {name:'Stjernerytme', scale:1.08, breadth:1, hub:1.05, rhythm:.16},
        {name:'Opne rosettar', scale:1.16, breadth:1.04, hub:1.035, rhythm:.12}
      ]}
  };

  function familyDefault(family='fish') {
    const spec=families[family];
    return {family,variant:0,seed:0,size:spec.size,detail:spec.detail,frame:7,opening:2,bridge:3};
  }

  const dot = ([a,b],[x,y]) => a*x+b*y;
  const sub = ([a,b],[x,y]) => [a-x,b-y];
  const cross = ([a,b],[x,y]) => a*y-b*x;
  const lerp = ([a,b],[x,y],t) => [a+(x-a)*t,b+(y-b)*t];

  function place(points,a,b) {
    const [x,y]=sub(b,a), length=Math.hypot(x,y);
    const center=lerp(a,b,.5);
    return points.map(([u,v])=>[center[0]+(x*u-y*v)/length,center[1]+(y*u+x*v)/length]);
  }

  function capsule(a,b,width) {
    const length=Math.hypot(...sub(a,b)), radius=width/2;
    const half=length/2-radius;
    const points=[half,-half].flatMap((x,side)=>Array.from({length:9},(_,i)=>{
      const angle=(side-.5+i/8)*Math.PI;
      return [x+radius*Math.cos(angle),radius*Math.sin(angle)];
    }));
    return place(points,a,b);
  }

  function slat(a,b,width) {
    const height=width*Math.hypot(...sub(b,a))/(b[0]-a[0]);
    const corners=[[a[0],a[1]-height/2],[b[0],b[1]-height/2],
      [b[0],b[1]+height/2],[a[0],a[1]+height/2]];
    return corners.flatMap((p,i)=>{
      const from=corners.at(i-1), to=corners[(i+1)%corners.length];
      return [lerp(p,from,.42/Math.hypot(...sub(from,p))),lerp(p,to,.42/Math.hypot(...sub(to,p)))];
    });
  }

  // Two circular arcs share their tips. Each is sampled to the same fixed set of points
  // in the editor and in the hairline PDF. There are no full or intersecting circles.
  function lens(a,b,width) {
    const half=Math.hypot(...sub(a,b))/2, depth=width/2;
    const radius=(half*half+depth*depth)/(2*depth);
    const angle=Math.asin(half/radius);
    const top=Array.from({length:13},(_,i)=>{
      const t=angle*(2*i/12-1);
      return [radius*Math.sin(t),radius-depth-radius*Math.cos(t)];
    });
    const bottom=top.slice(1,-1).reverse().map(([x,y])=>[x,-y]);
    return place([...top,...bottom],a,b);
  }

  function fishbone(w,h,s,v) {
    // Every pair of lanes draws one complete chevron, including at both side edges.
    const pitch=s.size*v.scale;
    const pairs=Math.max(1,Math.round(w/pitch));
    if(w<Math.max(16,s.size*.61)) return [];
    const lane=w/(2*pairs), rise=lane*v.rise;
    const gap=s.bridge+.24, length=(lane-gap)*s.detail/85;
    const width=Math.max(2.85,Math.min(4.15,pitch*.143),s.opening+s.kerf+.16);
    const slope=rise/lane;
    const verticalWidth=width*Math.hypot(1,slope);
    const bestSpacing=Math.max((width+s.bridge+.32)*Math.hypot(1,slope),pitch*.314*v.rhythm);
    const rows=Math.floor((h-rise-verticalWidth)/bestSpacing+1+1e-9);
    if(length<width*1.2 || rows<3) return [];
    const spacing=(h-rise-verticalWidth)/(rows-1);
    const holes=[];
    for(let row=0;row<rows;row++){
      const y=(row-(rows-1)/2)*spacing;
      for(let col=0;col<pairs*2;col++){
        const x=(col+.5)*lane-w/2;
        const sign=(col+v.phase)%2===0?1:-1;
        holes.push(slat([x-length/2,y-sign*length/2*slope],[x+length/2,y+sign*length/2*slope],width));
      }
    }
    return holes;
  }

  function woven(w,h,s,v) {
    const pitch=s.size*v.scale;
    if(Math.min(w,h)<Math.max(pitch*1.35,29)) return [];
    const cols=Math.max(2,Math.round(w/pitch)), rows=Math.max(2,Math.round(h/pitch));
    const px=w/cols, py=h/rows, step=Math.min(px,py);
    const width=Math.max(2.9,Math.min(4,pitch*.153),s.opening+s.kerf+.13);
    const band=Math.max((width+s.bridge+.26)/2,step*s.detail*v.band/200);
    if(step-2*band-width<s.bridge+.15) return [];
    const stop=band+width/2+s.bridge+.24;
    const x=Array.from({length:cols},(_,i)=>(i+.5)*px-w/2);
    const y=Array.from({length:rows},(_,i)=>(i+.5)*py-h/2);
    // The warp passes over twice before dipping under. The offset at each crossing
    // makes a diagonal twill line. On a tall panel the warp follows the long side.
    const across=(w>=h)!==!!v.flip;
    const over=(i,j)=>((i+j+v.phase)%3!==2)===across;
    const terminal=width*2.2;
    const holes=[];
    function runs(span,crossings,make) {
      let start=-span/2;
      for(const crossAt of crossings){
        const end=crossAt-stop;
        if(end-start>=terminal) make(start,end);
        start=crossAt+stop;
      }
      if(span/2-start>=terminal) make(start,span/2);
    }
    for(const [j,y0] of y.entries()){
      runs(w,x.filter((_,i)=>!over(i,j)),(a,b)=>{
        for(const dy of [-band,band]) holes.push(capsule([a,y0+dy],[b,y0+dy],width));
      });
    }
    for(const [i,x0] of x.entries()){
      runs(h,y.filter((_,j)=>over(i,j)),(a,b)=>{
        for(const dx of [-band,band]) holes.push(capsule([x0+dx,a],[x0+dx,b],width));
      });
    }
    return holes;
  }

  function flowers(w,h,s,v) {
    const pitch=s.size*v.scale;
    if(Math.min(w,h)<Math.max(pitch*.68,16)) return [];
    const cols=Math.max(1,Math.round(w/pitch)), rows=Math.max(1,Math.round(h/pitch));
    if(cols*rows<2) return [];
    const px=w/cols, py=h/rows;
    const reach=Math.min(px,py)/Math.SQRT2;
    const hub=(s.bridge*.79+.58)*v.hub;
    const length=reach-2*hub;
    const width=length*s.detail*v.breadth/100;
    if(length<5 || width>=length*.86 || width*(1-v.rhythm)+1e-8<s.opening+s.kerf) return [];
    const holes=[];
    for(let i=0;i<cols;i++) {
      for(let j=0;j<rows;j++){
        const center=[(i+.5)*px-w/2,(j+.5)*py-h/2];
        for(const dx of [-1,1]) {
          for(const dy of [-1,1]){
            const corner=[center[0]+dx*px/2,center[1]+dy*py/2];
            const across=Math.hypot(px,py)/2;
            const ratio=length/across;
            const thick=width*(dx===dy?1+v.rhythm:1-v.rhythm);
            holes.push(lens(lerp(center,corner,(1-ratio)/2),lerp(center,corner,(1+ratio)/2),thick));
          }
        }
      }
    }
    return holes;
  }

  const composers={fish:fishbone,weave:woven,rosette:flowers};
  const cells = [
    ['dots','Prikkar',12,1,0],
    ['diamond','Ruter',4,1,0],
    ['honeycomb','Bikake',6,1,Math.PI/6],
    ['triangles','Trekantar',3,1,-Math.PI/2],
    ['slots','Avlange hol',12,.50,0],
    ['squares','Kvadratar',4,1,Math.PI/4],
    ['eyes','Auge',8,.68,0]
  ];
  for (const [key,name,sides,aspect,angle] of cells) {
    families[key]={
      name,detailLabel:'Holstorleik (%)',sizeLabel:'Avstand mellom hola (mm)',size:18,detail:78,
      variants:['Jamt','Tett','Forskuve','Brei','Smal','Vekslande'].map((name,index)=>({name,index}))
    };
    composers[key]=(w,h,s,v)=>{
      const pitch=s.size*(v.index===1?.90:1);
      const rows=Math.floor(h/pitch), cols=Math.floor(w/pitch);
      if (rows*cols<6) return [];
      const holes=[];
      const clearance=s.bridge+s.kerf;
      const radius=Math.min(pitch*s.detail/200,(pitch-clearance)/2-.05);
      for(let row=0;row<rows;row++) for(let col=0;col<cols;col++) {
        const offset=v.index===2 && row%2 ? pitch/2 : 0;
        if (offset && col===cols-1) continue;
        const skew=v.index===3?.83:v.index===4?.68:1;
        const size=radius*(v.index===5 && (row+col)%2?.78:1);
        const turn=angle+(key==='triangles'&&(row+col)%2?Math.PI:0);
        holes.push(Array.from({length:sides},(_,i)=>{
          const theta=turn+2*Math.PI*i/sides;
          return [col*pitch+offset+size*Math.cos(theta),row*pitch+size*aspect*skew*Math.sin(theta)];
        }));
      }
      return holes;
    };
  }

  function denseDefault(family) {
    const defaults=familyDefault(family);
    return { ...defaults, size: Math.max(14, Math.round(defaults.size*.92)), bridge: 2, opening: 1.6 };
  }

  function anySurprise(current, valid, seed) {
    const next = random(seed);
    const choices = Object.entries(families).flatMap(([family,spec]) =>
      spec.variants.map((_,variant)=>({ ...denseDefault(family), variant, seed })));
    for (let i=choices.length-1;i>0;i--) {
      const j=Math.floor(next()*(i+1));
      [choices[i],choices[j]]=[choices[j],choices[i]];
    }
    return choices.find(choice => (choice.family!==current?.family || choice.variant!==current?.variant) && valid(choice));
  }

  function clearDistance(a,b,required) {
    let apart=false;
    const directions=[...normals(a),...normals(b)];
    for(const axis of directions) {
      const ap=a.map(p=>dot(p,axis)),bp=b.map(p=>dot(p,axis));
      const gap=Math.max(Math.min(...bp)-Math.max(...ap),Math.min(...ap)-Math.max(...bp));
      if(gap>=required-1e-7) return true;
      apart ||=gap>1e-8;
    }
    if(!apart) return false;
    function vertexToEdge(p,q) {
      return p.every(point=>q.every((end,i)=>{
        const start=q.at(i-1),edge=sub(end,start),d=sub(point,start);
        const t=Math.max(0,Math.min(1,dot(d,edge)/dot(edge,edge)));
        return Math.hypot(...sub(point,lerp(start,end,t)))>=required-1e-7;
      }));
    }
    return vertexToEdge(a,b)&&vertexToEdge(b,a);
  }

  function remainingBridges(holes,minimum) {
    const ordered=[...holes].sort((a,b)=>a.cutBounds[0]-b.cutBounds[0]);
    return ordered.every(({path,cutBounds},i)=>{
      const near=expand(cutBounds,minimum);
      for(let j=i+1;j<ordered.length && ordered[j].cutBounds[0]<=near[2];j++){
        if(!disjoint(near,ordered[j].cutBounds) && !clearDistance(path,ordered[j].path,minimum)) return false;
      }
      return true;
    });
  }

  function generatePanel(part,model,settings,zone,keepouts,mirror) {
    const fail=error=>({error,paths:[],openings:[],percent:0});
    const family=families[settings.family], variant=family?.variants[settings.variant];
    if(!variant) return fail('Vel ein familie og ein variant.');
    if(Object.entries(familyLimits).some(([key,[min,max]])=>!Number.isFinite(settings[key])||settings[key]<min||settings[key]>max))
      return fail('Fyll ut talfelta innanfor grensene.');
    if(settings.frame<settings.bridge) return fail('Ramma er smalare enn den valde minste materialbrua.');

    const k=model.kerf||0, frame=settings.frame+k/2;
    const joint=mirror||model.cap?model.thickness:0;
    const top=part.id==='front'&&model.lid?5:
      ['side-a','side-b'].includes(part.id)&&model.lid?model.top-model.front:joint;
    const x0=Math.max(zone[0],frame+joint), y0=Math.max(zone[1],frame+top);
    const x1=Math.min(zone[2],part.w-frame-joint), y1=Math.min(zone[3],part.h-frame-joint);
    const w=x1-x0,h=y1-y0;
    if(w<12||h<12) return fail('Plata har for lite fri flate innanfor ramma og fugene.');

    const shapes=composers[settings.family](w,h,{...settings,kerf:k},variant);
    if(!shapes.length) return fail('Det er ikkje plass til ein heil, tydeleg rytme med denne storleiken og dei valde verkstadgrensene.');
    if(shapes.length>2400) return fail('Mønsteret får over 2 400 hol. Auk storleiken.');
    const outline=part.points.map(([x,y])=>mirror?[part.w-x,part.h-y]:[x,y]);
    const edges=outline.map((p,i)=>bounds([outline.at(i-1),p]));
    const avoid=keepouts.map(rect=>expand(rect,settings.bridge+k));
    // Centre the actual opening field, including the chosen terminal ends.
    const field=bounds(shapes.flat());
    const tx=(x0+x1-field[0]-field[2])/2, ty=(y0+y1-field[1]-field[3])/2;
    const holes=[];
    for(const shape of shapes) {
      const nominal=shift(shape,tx,ty), opening=bounds(nominal);
      if(avoid.some(rect=>!disjoint(opening,rect))) continue;
      const [a,b,c,d]=opening;
      if(!onPlate(outline,edges,(a+c)/2,(b+d)/2,expand(opening,frame-1e-7)))
        return fail('Mønsteret kjem for nær ytterkanten, fugene eller fingergrepet. Auk ramma.');
      const axes=normals(nominal), path=inset(nominal,axes,k/2);
      const convex=path.every((p,i)=>{
        const before=path.at(i-1), next=path[(i+1)%path.length];
        return cross(sub(p,before),sub(next,p))>1e-8;
      });
      const insideInset=path.every(p=>axes.every((axis,i)=>dot(sub(p,nominal[i]),axis)<=-k/2+1e-7));
      if(!convex || !insideInset || minimumWidth(path,axes)<settings.opening-1e-7)
        return fail('Opninga blir for lita etter kompensasjon for skjerebreidd.');
      holes.push({path,opening,cutBounds:bounds(path),area:area(nominal)});
    }
    if(holes.length<Math.max(6,shapes.length*.48))
      return fail('Eksisterande utskjeringar tek for mykje av flata til at mønsteret blir tydeleg.');
    if(!remainingBridges(holes,settings.bridge+k))
      return fail('Materialbrua blir for smal etter kompensasjon for skjerebreidd. Prøv større mønstereining eller eit smalare band.');
    const panelArea=area(part.nominal||part.points);
    const coverage=holes.map(h=>100*h.area/panelArea);
    return {paths:holes.map(h=>h.path),openings:holes.map(h=>h.opening),omitted:shapes.length-holes.length,
      coverage,percent:coverage.reduce((sum,value)=>sum+value,0)};
  }

  function generate(part,model,settings,zone,keepouts=[],mirror=false) {
    return settings.family?generatePanel(part,model,settings,zone,keepouts,mirror):
      generateLegacy(part,model,settings,zone,keepouts,mirror);
  }

  function leaveRoomForDecor(pattern, rectangles, clearance) {
    if (pattern.error || !rectangles.length) return pattern;
    const keepouts = rectangles.map(rect => expand(rect, clearance));
    const visible = pattern.openings.flatMap((opening,index) =>
      keepouts.every(rect => disjoint(rect, opening)) ? [index] : []);
    return {
      paths: visible.map(index => pattern.paths[index]),
      omitted: pattern.paths.length - visible.length,
      percent: visible.reduce((sum,index) => sum + pattern.coverage[index], 0)
    };
  }

  function familySurprise(current,valid,seed) {
    const next=random(seed);
    const variants=families[current.family].variants.slice(1);
    const first=Math.floor(next()*variants.length);
    for(let i=0;i<variants.length;i++){
      const variant=1+(first+i)%variants.length;
      if(variant===current.variant) continue;
      const choice={...current,variant,seed};
      if(valid(choice)) return choice;
    }
    return null;
  }

  const api={familyDefault,denseDefault,anySurprise,familyLimits,families,familySurprise,defaults,limits,supported,generate,leaveRoomForDecor,hasCutConflict,surprise,disjoint};
  if(typeof module==='object') module.exports=api;
  else root.BoxPattern=api;
})(globalThis);
