const test=require('node:test');
const assert=require('node:assert/strict');
const G=require('../js/geometry');
const D=require('../js/decor');
const P=require('../js/pattern');

const examples=[
  [{length:58,width:76,height:136,kerf:.16},'side-a'],
  [{length:175,width:78,height:55,kerf:.16},'side-a'],
  [{length:102,width:105,height:60,kerf:.16},'lid']
];
function panel(dimensions,id,settings,keepouts=[]){
  const model=G.make(dimensions);
  const part=model.parts.find(p=>p.id===id);
  return P.generate(part,model,settings,D.zone(part,model),keepouts,D.wall(part));
}

function polygonGap(a,b) {
  const pointSegment=([x,y],[ax,ay],[bx,by])=>{
    const dx=bx-ax,dy=by-ay;
    const t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy)));
    return Math.hypot(x-ax-t*dx,y-ay-t*dy);
  };
  const distances=(p,q)=>p.flatMap(point=>q.map((vertex,i)=>pointSegment(point,vertex,q.at(i-1))));
  return Math.min(...distances(a,b),...distances(b,a));
}
function insideConvex(p,path) {
  return path.every(([x,y],i)=>{
    const previous=path.at(i-1);
    return (x-previous[0])*(p[1]-previous[1])-(y-previous[1])*(p[0]-previous[0])>=-1e-7;
  });
}
function xHigh(p){return Math.max(...p.map(([x])=>x));}
function xLow(p){return Math.min(...p.map(([x])=>x));}

test('each family has a stable standard and five distinct variations in all three panel proportions',()=>{
  for(const [dimensions,id] of examples) {
    for(const [family,spec] of Object.entries(P.families)) {
      const outcomes=spec.variants.map((_,variant)=>{
        const settings={...P.familyDefault(family),variant,seed:41423922};
        const outcome=panel(dimensions,id,settings);
        assert.ok(outcome.paths.length>=6,family+'/'+variant+': '+outcome.error);
        assert.ok(outcome.percent>=(["fish","weave","rosette"].includes(family)?10:4) && outcome.percent<55, family+"/"+variant+": "+outcome.percent);
        assert.deepEqual(panel(dimensions,id,JSON.parse(JSON.stringify(settings))).paths,outcome.paths);
        return JSON.stringify(outcome.paths);
      });
      assert.equal(new Set(outcomes).size,6);
    }
  }
});
test('actual cut paths retain the independent material bridge check after kerf compensation',()=>{
  const [dims,id]=examples[2];
  for(const family of Object.keys(P.families)) {
    const settings=P.familyDefault(family), k=.32;
    const {paths}=panel({...dims,kerf:k},id,settings);
    assert.ok(paths.length);
    for(const [i,a] of paths.entries()) {
      assert.equal(new Set(a.map(String)).size,a.length);
      for(const b of paths.slice(i+1)) {
        const minimum=settings.bridge+k;
        if(xLow(b)-xHigh(a)>minimum || xLow(a)-xHigh(b)>minimum) continue;
        assert.equal(insideConvex(a[0],b)||insideConvex(b[0],a),false);
        assert.ok(polygonGap(a,b)>=minimum-1e-6);
      }
    }
  }
});
test('live decor masks remove only nearby holes and retain the unmasked paths',()=>{
  const [dims,id]=examples[2];
  const settings=P.familyDefault('fish');
  const pattern=panel(dims,id,settings);
  const clearance=settings.bridge+dims.kerf;
  const near=pattern.openings[0];
  const away=pattern.openings.at(-1);
  const first=P.leaveRoomForDecor(pattern,[near],clearance);
  const last=P.leaveRoomForDecor(pattern,[away],clearance);
  assert(!first.paths.includes(pattern.paths[0]));
  assert(first.paths.includes(pattern.paths.at(-1)));
  assert(last.paths.includes(pattern.paths[0]));
  assert(!last.paths.includes(pattern.paths.at(-1)));
  assert.equal(first.paths.length+first.omitted,pattern.paths.length);
  assert(first.percent<pattern.percent);
  const covered=P.leaveRoomForDecor(pattern,[[0,0,500,500]],clearance);
  assert.deepEqual(covered,{paths:[],omitted:pattern.paths.length,percent:0});
  assert.equal(P.leaveRoomForDecor(pattern,[],clearance),pattern);
});
test('patterns set aside clearance for earlier cutouts and reject cramped material settings',()=>{
  for(const family of Object.keys(P.families)){
    const settings=P.familyDefault(family);
    const [dims,id]=examples[2];
    const rect=[44,44,60,60];
    const before=panel(dims,id,settings);
    assert.ok(P.hasCutConflict(before,[rect],settings,dims.kerf));
    const after=panel(dims,id,settings,[rect]);
    assert.ok(after.omitted>0);
    assert.equal(P.hasCutConflict(after,[rect],settings,dims.kerf),false);
    assert.match(panel({length:30,width:30,height:20},'lid',settings).error,/lite fri flate|tydeleg rytme/);
    assert.match(panel(dims,id,{...settings,frame:2,bridge:4}).error,/ramma/i);
    const wideOnly=panel(dims,id,{...settings,opening:12});
    assert.ok(wideOnly.error || wideOnly.paths.every(path=>xHigh(path)-xLow(path)>=12-1e-7));
    const valid=option=>!panel(dims,id,option).error;
    const choice=P.familySurprise(settings,valid,65912);
    assert.equal(choice.family,family);
    assert.notEqual(choice.variant,0);
    assert.equal(choice.size,settings.size);
    assert.equal(choice.bridge,settings.bridge);
    assert.deepEqual(P.familySurprise(settings,valid,65912),choice);
  }
});
