const {test}=require('node:test');
const assert=require('node:assert/strict');
const T=require('../js/trophy');
const G=require('../js/geometry');
const D=require('../js/decor');

const width=(points,axis)=>Math.max(...points.map(p=>p[axis]))-Math.min(...points.map(p=>p[axis]));
const opts={template:'21',footWidth:144,footDepth:66};
test('an intact queen, plinth and detached rook register at all supported sample sizes',()=>{
  for(const height of [120,188,240]) for(const thickness of [3,4]){
    const s={...opts,height,thickness,footThickness:thickness,layerThickness:thickness,kerf:.16};
    const m=T.make(s), plain=T.make({...s,layerMode:'none'});
    assert.equal(m.parts.length,4);
    const [queen,foot,lower,rook]=m.parts;
    assert.equal(queen.name,'Dronning');
    assert.equal(rook.name,'Tårn');
    assert.equal(rook.mount,'glue');
    assert.equal(rook.order,1);
    assert.equal(m.textPart,rook.id);
    assert.deepEqual(m.textLabels,['Namn','Turnering','Årstal']);
    assert.deepEqual(plain.parts[0].points,queen.points);
    assert.equal(queen.fixedCuts.length+rook.fixedCuts.length,0);
    assert.equal(rook.vectorMarks.length,2);
    assert.equal(foot.fixedCuts.length,2);
    assert.equal(m.joint.slotWidth,thickness);
    assert.equal(m.joint.tabDepth,thickness);
    // The shorter version keeps 5 mm outside each tab under the narrow plinth.
    const expectedTabLength=height===120?14.02:24;
    assert.ok(Math.abs(m.joint.slotLength-expectedTabLength)<.01);
    assert.ok(Math.abs(m.joint.centres-(expectedTabLength+6))<.01);
    assert.ok(foot.fixedCuts.every(hole=>Math.abs(width(hole,1)-thickness+.16)<1e-6));
    assert.ok(Math.abs(m.bodyWidth/height-76/188)<1e-6);
    assert.ok(Math.abs(width(rook.nominal,0)/height-74/188)<1e-6);
    assert.ok(Math.abs(width(rook.nominal,1)/height-132/188)<1e-6);
    assert.ok(Math.abs(Math.max(...rook.nominal.map(p=>p[1]))-height)<1e-5);
    assert.ok(Math.abs((Math.min(...rook.nominal.map(p=>p[0]))+Math.max(...rook.nominal.map(p=>p[0])))/2
      -m.shoulderCenter+9*height/188)<1e-5);
    assert.equal(rook.restsOnBase,true);
    assert.equal(queen.decorZone,undefined);
    assert.equal(plain.textPart,null);
    assert.equal(lower.fixedCuts.length,0);
    assert.ok(rook.decorZone[3]-rook.decorZone[1]>height*.3);
    const shoulder=queen.nominal.filter(p=>Math.abs(p[1]-height)<1e-6);
    const leftTab=Math.min(...queen.nominal.filter(p=>p[1]>height).map(p=>p[0]));
    assert.ok(Math.abs(leftTab-Math.min(...shoulder.map(p=>p[0]))+0.00001)>=5);
    const rookTop=rook.nominal[0][1];
    const widestAtCrown=queen.nominal.filter(p=>p[1]<height*.2);
    assert.ok(width(widestAtCrown,0)<m.bodyWidth*.83);
    // The overhanging battlements still pass the standard glue-contact check.
    const stemEdges=queen.nominal.flatMap(([x,y],i,path)=>{
      const [nextX,nextY]=path[(i+1)%path.length];
      return (y>rookTop)!==(nextY>rookTop)?[x+(nextX-x)*(rookTop-y)/(nextY-y)]:[];
    });
    assert.ok(rook.nominal.filter(p=>p[1]===rookTop).some(p=>p[0]<Math.min(...stemEdges)));
    assert.ok(rook.decorZone);
    assert.ok(T.decorClear(rook.decorZone,rook));
  }
});
test('chess cut files isolate each solid piece and put the two foot holes before its outer contour',()=>{
  const m=T.make({...opts,height:188});
  const pdf=parts=>G.pdf(D.layout(G.pack(parts),[]));
  const [queen,foot,lower,rook]=m.parts;
  const cuts=s=>(s.split('1 0 0 RG\n')[1].match(/h S\n/g)||[]).length;
  assert.equal(cuts(pdf([queen])),1);
  assert.equal(cuts(pdf([rook])),1);
  assert.equal(cuts(pdf([foot])),3);
  assert.equal(cuts(pdf([lower])),1);
  assert.equal(cuts(pdf(m.parts)),6);
  assert.match(pdf(m.parts),/\/MediaBox \[0 0 1133\.8582677 850\.3937008\]/);
  assert.match(pdf([rook]),/0 0 1 RG/);
  assert.doesNotMatch(pdf([queen]),/0 0 1 RG/);
});
