const test=require('node:test'), assert=require('node:assert/strict');
const G=require('../js/geometry.js'), D=require('../js/decor.js');
const box=G.make(G.defaults), p=box.parts.find(p=>p.id==='side-a');
const circle={part:p.id,motif:D.builtins[0],mode:'cut',size:20,x:30,y:36};
const text={part:p.id,text:'ÆØÅ æøå',size:6,x:90,y:37};
test('motifs and text stay clear of joints, marks and missing panels',()=>{
  const all=[circle,text];
  assert.deepEqual(all.map(x=>D.issues(x,p,box,all)),['','']);
  assert.match(D.issues({...circle,y:6},p,box,all),/kanten/);
  assert.equal(D.issues({...text,x:30},p,box,all),'');
  assert(D.overlaps({...text,x:30},all));
  assert.match(D.issues(circle,undefined,box,all),/finst ikkje/);
  assert.match(D.issues({...text,text:'字'},p,box,all),/bokstavar/);
});
test('rotating a cut motif updates its footprint and the exported paths',()=>{
  const motif={key:'rectangle',name:'Rektangel',w:1,h:.5,points:[[0,0],[1,0],[1,.5],[0,.5]]};
  const item={...circle,motif,angle:90};
  const [left,top,right,bottom]=D.bounds(item);
  assert.ok(Math.abs(right-left-10)<1e-6);
  assert.ok(Math.abs(bottom-top-20)<1e-6);
  const laid=D.layout([[{...p,x:0,y:0,rotate:false}]],[item])[0][0].cuts[0];
  assert.deepEqual(laid,D.motifCuts(item)[0].map(point=>D.pointOnSheet({...p,x:0,y:0},...point)));
});
test('PDF uses filled raster-source contours and true hairline cut contours',()=>{
  const onLid={...circle,part:'lid',mode:'engrave',x:60};
  const layout=D.layout(G.pack(box.parts),[circle,onLid,text]);
  const parts=layout.flat(), pdf=G.pdf(layout);
  assert.equal(parts.flatMap(p=>p.cuts).length,1);
  assert.equal(parts.flatMap(p=>p.fills).length,1);
  assert.match(pdf,/0 g\n/);
  assert.match(pdf,/<c6d8c520e6f8e5> Tj/);
  assert.equal((pdf.match(/f\*\n/g)||[]).length,1);
  assert.equal((pdf.match(/h S\n/g)||[]).length,11);
  assert(pdf.indexOf('f*\n')<pdf.lastIndexOf('1 0 0 RG'));
});
test('wall text has positive orientation and tracks rotation on the packed sheet',()=>{
  const placed={...p,x:10,y:15};
  for(const rotate of [false,true]){
    const packed={...placed,rotate,w:rotate?p.h:p.w,h:rotate?p.w:p.h};
    const mark=D.layout([[packed]],[text])[0][0].marks[0];
    const det=mark.east[0]*mark.north[1]-mark.east[1]*mark.north[0];
    assert.equal(det,-1); // PDF's upward Y reverses it again.
    const [x,y]=mark.origin;
    assert(x>10 && x<10+packed.w && y>15 && y<15+packed.h);
  }
});


test('snowflake patterns retain material at the outer edge and preserve engraving holes',()=>{
  const motif={...D.builtins[1],holes:[[[.42,.42],[.58,.42],[.58,.58],[.42,.58]],[[.25,.43],[.35,.43],[.35,.52],[.25,.52]]]};
  const pattern={...circle,motif};
  const cut=D.layout(G.pack(box.parts),[pattern]).flat().find(q=>q.id===pattern.part);
  assert.equal(cut.cuts.length,2);
  assert.equal(cut.fills.length,0);
  const engraved=D.layout(G.pack(box.parts),[{...pattern,mode:'engrave'}]).flat().find(q=>q.id===pattern.part);
  assert.equal(engraved.cuts.length,0);
  assert.equal(engraved.fills[0].length,3);
});

test('PDF writes blue hairline text outlines and black fill before red cuts',()=>{
  const contour=[['M',10,10],['Q',11,5,12,10],['L',10,10],['Z']];
  const p={points:[[1,1],[30,1],[30,30],[1,30]],letters:[
    {mode:'vector',paths:[contour]},{mode:'engrave',paths:[contour]}]};
  const pdf=G.pdf([[p]]);
  assert.match(pdf,/0 0 1 RG\n0.0708661 w/);
  assert.match(pdf,/ c\n/);
  assert(pdf.indexOf('0 g\n')<pdf.indexOf('0 0 1 RG\n'));
  assert(pdf.indexOf('0 0 1 RG\n')<pdf.indexOf('1 0 0 RG\n'));
});
