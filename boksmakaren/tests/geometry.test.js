'use strict';
const test=require('node:test'), assert=require('node:assert/strict'), G=require('../js/geometry.js');
const options=(mods={})=>({...G.defaults,...mods});
function section(poly,y) {
  const xs=[];
  poly.forEach(([x,a],i)=>{const [bx,b]=poly[(i+1)%poly.length]; if (x===bx && y>Math.min(a,b) && y<Math.max(a,b)) xs.push(x);});
  return xs.sort((a,b)=>a-b);
}
test('the size controls leave a guaranteed clear rectangular space',()=>{
  const a=G.make(options()), b=G.make(options({lid:false}));
  assert.deepEqual(a.inside,[120,80,55]);
  assert.deepEqual(b.outside,[126,86,58]);
  assert.deepEqual(a.outside,[126,86,69.4]);
  assert.equal(a.parts.length,10); assert.equal(b.parts.length,5);
  assert.equal(a.gap,3.4); assert.equal(a.front,59);
  assert.equal(a.parts.find(p=>p.id==='lid').w,122.6);
  assert.equal(a.parts.find(p=>p.id==='lid').h,79.6);
});
test('a lid for separate hinges sits over four equal-height walls at full outside size',()=>{
  const box=G.make(options({mode:'hinge',kerf:0}));
  assert.equal(box.hinged,true);
  assert.deepEqual(box.outside,[126,86,61]);
  assert.equal(box.parts.length,6);
  const lid=box.parts.find(part=>part.id==='lid');
  assert.deepEqual([lid.w,lid.h],[126,86]);
  assert.equal(box.parts.filter(part=>part.id.startsWith('rail-')).length,0);
});
test('all four corner joins alternate complementary occupancy, for both lid modes',()=>{
  for(const lid of [true,false]) for(const thickness of [2,3,5.5,8]) for(const height of [20,42.5,55,88,110]){
    const m=G.make(options({lid,thickness,height}));
    const nominal=id=>m.parts.find(p=>p.id===id).nominal;
    for(const [end, shared, right] of [['front',m.front,false],['back',m.top,true]]){
      for(let z=.161;z<shared;z+=.313){
        const s=section(nominal('side-a'),z), e=section(nominal(end),z);
        const sInset=right? m.outside[0]-s.at(-1):s[0];
        const eInset=e[0];
        assert(Math.abs(sInset+eInset-thickness)<1e-8);
      }
    }
  }
});
test('rectangular bounding boxes do not overlap or touch plate margin',()=>{
  for(const dims of [[120,80,55],[260,240,130],[330,120,60],[220,190,275],[30,30,20]]){
    const model=G.make(options({length:dims[0],width:dims[1],height:dims[2],kerf:.15}));
    const sheets=G.pack(model.parts);
    assert.equal(sheets.flat().length,model.parts.length);
    sheets.forEach(s=>s.forEach((p,i)=>{
      assert(p.x>=G.M && p.y>=G.M && p.x+p.w<=G.W-G.M+1e-7 && p.y+p.h<=G.D-G.M+1e-7);
      for(const q of s.slice(i+1)) assert(p.x+p.w<=q.x || q.x+q.w<=p.x || p.y+p.h<=q.y || q.y+q.h<=p.y);
    }));
  }
});
test('guards invalid stock and refuses a panel too big to fit',()=>{
  assert.throws(()=>G.make(options({thickness:NaN})),/Fyll/);
  assert.throws(()=>G.make(options({thickness:9})),/2–8/);
  assert.throws(()=>G.pack(G.make(options({length:389,width:389})).parts),/ikkje plass/);
});
test('coupon is compact; cut PDF contains only closed thin red vector paths',()=>{
  for(const lid of [true,false]){
    const fit=G.pack(G.coupon(options({lid})));
    assert.equal(fit.length,1); assert.equal(fit[0].length,lid?8:4);
    const pdf=G.pdf(fit);
    assert.equal(pdf.match(/^h S$/gm).length,fit[0].length);
    assert.match(pdf,/0\.0708661 w/); assert.match(pdf,/1 0 0 RG/);
    assert.doesNotMatch(pdf,/\/Image|BT/);
  }
});
function contains(poly,x,y){
  let inside=false;
  for(let i=0;i<poly.length;i++){
    const [a,b]=poly[i], [c,d]=poly[(i+1)%poly.length];
    if((b>y)!==(d>y) && x<(c-a)*(y-b)/(d-b)+a) inside=!inside;
  }
  return inside;
}
test('bottom slots complement all wall fingers through the full floor thickness and preserve solid corners',()=>{
  for(const lid of [true,false]) for(const [length,width] of [[30,30],[120,80],[315,123]]) for(const t of [2,3,5.5,8]){
    const m=G.make(options({lid,length,width,thickness:t,kerf:.18}));
    const [x,y]=m.outside, nominal=id=>m.parts.find(p=>p.id===id).nominal;
    const base=nominal('base');
    for(const [id,span,point] of [
      ['side-a',x,(s,d)=>[s,d]], ['side-b',x,(s,d)=>[s,y-d]],
      ['front',y,(s,d)=>[d,s]], ['back',y,(s,d)=>[x-d,s]]
    ]){
      const wall=nominal(id);
      let slots=0, lands=0;
      for(let u=.271;u<span;u+=.411) for(const depth of [t*.19,t*.5,t*.83]){
        const tab=contains(wall,u,-depth);
        const occupies=contains(base,...point(u,depth));
        assert.notEqual(occupies,tab,`${id} ${length}/${width}/${t} @ ${u}:${depth}`);
        tab ? slots++ : lands++;
      }
      assert(slots>0 && lands>0);
      assert(!contains(wall,t/2,-t/2) && !contains(wall,span-t/2,-t/2));
    }
  }
});
test('the sample has a physically mating floor coupon and keeps original corner samples',()=>{
  for(const lid of [true,false]) for(const t of [2,3,5.5,8]){
    const parts=G.coupon(options({lid,thickness:t}));
    const [base,wall]=['floor-test','floor-wall-test'].map(id=>parts.find(p=>p.id===id).nominal);
    for(let u=.231;u<58;u+=.317){
      assert.notEqual(contains(base,u,t/2),contains(wall,u,-t/2));
    }
    assert(parts.filter(p=>p.id.startsWith('coupon-')).length===2);
  }
});

test('cap comprises a top and four finger-jointed walls with independent fit clearance',()=>{
  for(const thickness of [2,3,8])for(const capClearance of [.3,.8,1.5]){
    const cfg=options({mode:'cap',thickness,capClearance,capHeight:12});
    const m=G.make(cfg), o=G.make({...cfg,mode:'open'});
    assert.deepEqual(m.bodyOutside,o.outside);
    assert.deepEqual(m.capInside,o.outside.slice(0,2).map(x=>x+capClearance));
    assert.equal(m.parts.length,10);
    assert.equal(m.parts.filter(p=>/^cap-/.test(p.id)).length,4);
    assert(!m.parts.some(p=>/^rail-/.test(p.id)));
    const [w,d,h]=m.outside, lid=m.parts.find(p=>p.id==='lid');
    assert.equal(lid.w,w); assert.equal(lid.h,d); assert.equal(h,o.outside[2]+thickness);
    const end=m.parts.find(p=>p.id==='cap-4'), side=m.parts.find(p=>p.id==='cap-1');
    assert.equal(side.h,12+thickness);
    for(let y=.161;y<12;y+=.31)
      assert(Math.abs(w-section(side.nominal,y).at(-1)+section(end.nominal,y)[0]-thickness)<1e-8);
  }
});

test('small joint fit changes shoulders and sockets, not box dimensions or cap clearance',()=>{
  const loose=G.make(options({mode:'cap'})), tight=G.make(options({mode:'cap',jointFit:.1}));
  assert.deepEqual(loose.outside,tight.outside);
  assert.deepEqual(loose.inside,tight.inside);
  assert.deepEqual(loose.capInside,tight.capInside);
  const nominal=(m,id)=>m.parts.find(p=>p.id===id).nominal;
  const socket=(m)=>section(nominal(m,'base'),1);
  const [left0,right0]=socket(loose).slice(1,3),[left1,right1]=socket(tight).slice(1,3);
  assert(Math.abs((right0-left0)-(right1-left1)-.1)<1e-8);
  assert.notDeepEqual(nominal(loose,'side-a'),nominal(tight,'side-a'));
  assert.notDeepEqual(G.coupon(options())[2].nominal,G.coupon(options({jointFit:.1}))[2].nominal);
});
