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

test('every primary text rectangle grows at both heights and avoids cuts, marks and glued plates',()=>{
  const area=([l,t,r,b])=>(r-l)*(b-t);
  for(const template of ids) for(const height of [120,240]){
    const model=T.make({template,height});
    const part=model.parts.find(part=>part.id===model.textPart);
    const previous=model.parts.findLast(part=>part.legacyDecorZone);
    assert.ok(area(part.decorZone)>area(previous.legacyDecorZone),template+' at '+height+' mm');
    for(const surface of model.parts.filter(part=>part.decorZone)){
      assert.ok(T.textClear(surface.decorZone,surface),template+' '+surface.name);
    }
  }

  for(const template of ['06','12','14','16','19']){
    const model=T.make({template,height:240,layerMode:'all'});
    const face=model.parts[0], front=model.parts.find(part=>part.id===model.textPart);
    assert.notEqual(face,front);
    const [left,top,right,bottom]=front.decorZone;
    const x=(left+right)/2+front.origin[0]-face.origin[0];
    const y=(top+bottom)/2+front.origin[1]-face.origin[1];
    assert.equal(T.textClear([x-1,y-1,x+1,y+1],face),false,template);
  }
});

test('wrapping uses glyph contours for editing and packed output, and retains valid old wrapping',()=>{
  global.window=global;
  global.opentype=require('../../_libs/boksmakaren/opentype-1.3.4.min.js');
  require('../../_libs/boksmakaren/fonts-data');
  require('../js/font-shapes');
  const model=T.make({template:'03',height:240});
  const part=model.parts[0];
  const [left,top,right,bottom]=part.legacyDecorZone;
  const item={part:part.id,font:'DejaVuSans',mode:'engrave',text:'Vestlandskrinsmeisterskapet',size:6,
    x:(left+right)/2,y:(top+bottom)/2};
  const legacy=D.textShape(item,{...part,decorZone:part.legacyDecorZone,legacyDecorZone:undefined});
  const saved={...item,wideText:false};
  assert.equal(legacy.multiline,true);
  assert.deepEqual(D.textShape(saved,part),legacy);
  assert.equal(D.issues(saved,part,model),'');
  const fresh={...item,wideText:true};
  const shape=D.textShape(fresh,part);
  assert.equal(shape.multiline,true);
  assert.ok(shape.w>legacy.w);
  assert.equal(D.issues(fresh,part,model),'');
  const sheet={...part,x:10,y:23,rotate:false};
  const baked=D.layout([[sheet]],[fresh])[0][0];
  const svg=global.BoxFonts.svg;
  assert.equal(svg(baked.letters[0].paths),svg(global.BoxFonts.map(D.textPaths(fresh,part),(x,y)=>[x+10,y+23])));
});

test('refined trophy crowns retain design vertices and the oval bases retain exact dimensions',()=>{
  for(const template of ['01','05','08']){
    const spec=T.templates[template];
    const height=240;
    const model=T.make({template,height});
    const face=model.parts[0];
    assert.ok(spec.cutOutline.length>spec.outline.length);
    assert.ok(spec.outline.filter(([,y])=>y<1).every(([x,y])=>
      face.nominal.some(([u,v])=>u===x*height&&v===y*height)));
    assert.equal(model.bodyWidth,Math.max(...spec.outline.map(([x])=>x))*height);
    assert.ok(T.textClear(face.decorZone,face));
  }
  const {parts:[,base,lower]}=T.make({template:'01',footWidth:370,footDepth:220,kerf:0});
  assert.deepEqual([base.w,base.h,lower.w,lower.h],[370,220,376,226]);
  const chordError=lower.w/2*(1-Math.cos(Math.PI/lower.nominal.length));
  assert.ok(chordError<.026);
  assert.equal(base.fixedCuts.length,2);
  assert.equal(lower.fixedCuts.length,0);
  const {parts:[,flatBase]}=T.make({template:'01',footWidth:370,footDepth:22,kerf:1});
  assert.equal(flatBase.nominal.length,96);
});
