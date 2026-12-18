const test=require('node:test');
const assert=require('node:assert/strict');
const T=require('../js/trophy');
const G=require('../js/geometry');
const D=require('../js/decor');
const ids=Object.keys(T.templates).sort();
const width=(p,i)=>Math.max(...p.map(v=>v[i]))-Math.min(...p.map(v=>v[i]));
const prepare=m=>T.stockGroups(m.parts).flatMap(group=>D.layout(G.pack(group),[]));
const cutCounts=pdf=>[...pdf.matchAll(/h S\n/g)].length;

test('all catalogue entries have a valid standard and full option at 120 and 240 mm in 3 and 4 mm MDF',()=>{
  assert.deepEqual(ids,Array.from({length:21},(_,i)=>String(i+1).padStart(2,'0')));
  for(const template of ids)
    for(const height of [120,240])
      for(const thickness of [3,4])
        for(const layerMode of ['standard','all']){
          const m=T.make({template,height,thickness,kerf:.16,layerMode});
          const [face,base,lower]=m.parts;
          assert.equal(lower.mount,'base-lower');
          assert.equal(lower.fixedCuts.length,0);
          assert.equal(lower.stock,base.stock);
          for(const axis of [0,1]) assert.ok(Math.abs(width(lower.nominal,axis)-width(base.nominal,axis)-6)<1e-7);
          assert.equal(face.mount,'slots');
          assert.equal(base.fixedCuts.length,2);
          assert.equal(m.joint.slotWidth,thickness);
          assert.ok(base.fixedCuts.every(path=>Math.abs(width(path,1)-(thickness-.16))<1e-6));
          const layers=m.parts.filter(p=>p.mount==='glue');
          assert.equal(layers.length,(T.templates[template].layers??[]).filter(p=>layerMode==='all'||!p.optional).length);
          assert.ok(layers.every((p,i)=>p.fixedCuts.length===0&&p.order>=i+1&&p.stock===3));
          const pdf=G.pdf(prepare(m));
          assert.match(pdf,/\/MediaBox \[0 0 1133\.8582677 850\.3937008\]/);
          assert.equal(cutCounts(pdf),m.parts.length+m.parts.reduce((n,p)=>n+p.fixedCuts.length,0));
        }
});
test('small models either satisfy their nominal socket width or give a concrete refusal',()=>{
  let refused=0;
  for(const template of ids) for(const thickness of [3,4]){
    try{
      const m=T.make({template,thickness,height:85,kerf:.16,layerMode:'all'});
      assert.ok(m.parts[1].fixedCuts.every(p=>Math.abs(width(p,1)-(thickness-.16))<1e-6));
    }catch(e){
      assert.match(e.message,/for smal|for lite|for nær|for små/);
      refused++;
    }
  }
  assert.ok(refused>0);
  assert.throws(()=>T.make({template:'06',height:350}),/innanfor dei viste grensene/);
});
test('laid-up laurel preserves relative positions and uses separate stock pages',()=>{
  const a=T.make({template:'06',layerThickness:4}), b=T.make({template:'06',layerThickness:4,height:240});
  const pieces=m=>m.parts.filter(p=>p.mount==='glue');
  for(const [i,p] of pieces(a).entries()){
    const q=pieces(b)[i];
    assert.equal(p.name,q.name);
    assert.deepEqual(q.origin,p.origin.map(x=>x*2));
    assert.equal(q.w,2*p.w);
  }
  assert.deepEqual(T.stockGroups(a.parts).map(g=>g.map(p=>p.stock)),[[3,3,3],[4,4]]);
  const layer=a.parts.find(p=>p.id==='pokal-layer-2');
  const only=G.pdf(D.layout(G.pack([layer]),[]));
  assert.equal(cutCounts(only),1);
  assert.equal(a.textPart,layer.id);
});
