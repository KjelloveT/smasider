const {test}=require('node:test');
const assert=require('node:assert/strict');
const G=require('../js/geometry');
const D=require('../js/decor');
const P=require('../js/pattern');

function generate(dimensions,id,options={},reserved=[]) {
  const m=G.make(dimensions);
  const p=m.parts.find(p=>p.id===id);
  const settings={...P.defaults,...options};
  return P.generate(p,m,settings,D.zone(p,m),reserved,D.wall(p));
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

test('all presets make whole polygons on small, square, long and large panels',()=>{
  for(const shape of ['round','diamond','hex','slot'])
    for(const [length,width,height] of [[32,31,20],[100,100,45],[240,37,30],[275,240,130]]) {
      const result=generate({length,width,height,kerf:.2},'lid',{shape,rows:'staggered',angle:28});
      assert.ok(result.paths.length,result.error);
      assert.ok(result.percent>0 && result.percent<100);
      for(const path of result.paths) assert.equal(new Set(path.map(String)).size,path.length);
    }
});
test('compensated toolpaths leave stock between neighbours, including staggered single columns',()=>{
  for(const shape of ['round','diamond','hex','slot'])
    for(const width of [30,65]) {
      const kerf=.35, gap=3, angle=-47;
      const result=generate({length:108,width,kerf},'lid',{shape,rows:'staggered',size:12,angle,gap});
      assert.ok(result.paths.length>1,result.error);
      for(let i=0;i<result.paths.length;i++)
        for(let j=0;j<i;j++)
          assert.ok(polygonGap(result.paths[i],result.paths[j])>=gap+kerf-1e-6);
    }
});
test('pattern respects existing cut keepouts and explains invalid bridges, frames and openings',()=>{
  const dims={mode:'slide',kerf:.4};
  const untouched=generate(dims,'front');
  const reserved=[45,40,55,45];
  const clear=generate(dims,'front',{},[reserved]);
  assert.ok(clear.paths.length<untouched.paths.length);
  assert.equal(P.hasCutConflict(clear,[reserved],P.defaults,dims.kerf),false);
  assert.equal(P.hasCutConflict(untouched,[reserved],P.defaults,dims.kerf),true);
  assert.match(generate(dims,'front',{gap:1}).error,/materialbru/);
  assert.match(generate(dims,'front',{frame:1}).error,/materialbru/);
  assert.match(generate(dims,'front',{shape:'slot',size:5,opening:2}).error,/skjerebreidd/);
  assert.ok(generate({...dims,mode:'cap'},'lid').paths.length);
  assert.equal(P.supported('base') || P.supported('rail-1') || P.supported('cap-1'),false);
});
test('saved parameters and seed regenerate patterns after reopening and resizing',()=>{
  const options={rows:'staggered',shape:'hex',seed:278671};
  const result=generate({},'lid',options);
  assert.deepEqual(generate({},'lid',JSON.parse(JSON.stringify(options))),result);
  assert.notDeepEqual(generate({},'lid',{...options,seed:2}).paths,result.paths);
  assert.notDeepEqual(generate({length:56},'lid',options).paths,result.paths);
});
