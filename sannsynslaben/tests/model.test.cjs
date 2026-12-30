const test=require('node:test'), assert=require('node:assert/strict');
global.window=global;
require('../../js/vyrdepil-util.js');
require('../js/model.js');
const {defaults,trial,valid,theory,range,doors,record,series}=Lab;
for(const [id,v] of Object.entries(defaults))test(id,()=>{
  assert.ok(valid(id,v));
  assert.ok(!valid(id,[...v,Infinity]));
  const values=id==='bag'?[4]:v;
  const rng=Vy.rng(458),s=series();
  for(let i=0;i<10000;i++) record(s,trial(id,values,n=>Math.floor(rng()*n)));
  assert.ok(Math.abs(s.hits/s.n-theory(id,values).p)<0.025);
  assert.equal(s.n,10000);
  assert.equal(s.recent.length,20);
});
test('Same skål, ulike reglar',()=>{
  assert.equal(theory('bowl',[3,7,2,0]).simple,'1/15');
  assert.equal(theory('bowl',[3,7,2,1]).simple,'9/100');
  assert.equal(theory('bowl',[0,2,2,0]).p,0);
  assert.equal(theory('bowl',[2,0,2,0]).p,1);
  assert.ok(!valid('bowl',[1,0,2,0]));
  const pairs=new Set();
  for(const x of range(10))for(const y of range(9)){
    const t=trial('bowl',[3,7,2,0],n=>n===10?x:y);
    assert.notEqual(...t.cards);
    pairs.add(t.cards.join());
  }
  assert.equal(pairs.size,90);
});
test('Alle terningpar',()=>{
  for(const a of [6,8])for(let b=2;b<=a+6;b++){
    const hits=range(6).flatMap(i=>range(a).filter(j=>i+j+2===b));
    assert.equal(theory('dice',[a,b]).p,hits.length/(6*a));
  }
});
test('Byte vinn akkurat når førstevalet var feil',()=>{
  for(const n of [3,10,100])for(const i of range(n)){
    const rounds=range(n).map(p=>doors(n,i,k=>k===n?p:0));
    assert.equal(rounds.filter(r=>r.hit).length,n-1);
    for(const r of rounds){
      assert.notEqual(r.first,r.other);
      assert.equal(r.other===r.prize,r.hit);
    }
  }
});
test('Kombinasjonar og ordna kort',()=>{
  assert.equal(theory('numbers',[34,7]).raw,'1/5379616');
  assert.equal(theory('shuffle',[52]).raw,'1/80658175170943878571660636856403766975289505440883277824000000000000');
  const outcomes=new Set();
  for(const i of range(3))for(const j of range(2))outcomes.add(trial('shuffle',[3],n=>n===3?i:j).cards.join());
  assert.equal(outcomes.size,6);
  for(const id of ['numbers','shuffle','cards']){
    const t=trial(id,id==='cards'?[2,0]:id==='numbers'?[34,7]:[52]);
    assert.equal(new Set(t.cards).size,t.cards.length);
  }
});
test('Ugyldige verdiar',()=>{
  for(const [id,v] of [['__proto__',[]],['numbers',[4,5]],['wheel',[0,0,0]],['bowl',[1,-1,1,1]],['monty',[4]],['bag',[3]],['coin',[NaN]]])assert.equal(valid(id,v),false);
});

test('Lotteritrekk held hovudtal og tillegg frå kvarandre',()=>{
  const exact=[[34,7,1,'1/5379616'],[48,6,2,'1/61357560'],[50,5,3,'1/139838160']];
  for(const [a,b,key,fraction] of exact){
    const v=[a,b,key];
    assert.ok(valid('numbers',v));
    assert.equal(theory('numbers',v).raw,fraction);
    const t=trial('numbers',v,()=>0);
    assert.deepEqual(t.cards,range(b));
    assert.deepEqual(t.extra,key===1?[b]:key===2?[0]:[0,1]);
    assert.equal(t.hit,true);
    const draws=series();
    record(draws,t);
    assert.equal(draws.extraBins[b+'+'+t.extraMatches],1);
    let i=0;
    const other=trial('numbers',v,n=>i++<b?0:n-1);
    assert.equal(other.hit,key===1);
    const seeded=Vy.rng(42);
    for(let j=0;j<100;j++){
      const run=trial('numbers',v,n=>Math.floor(seeded()*n));
      assert.equal(new Set(run.cards).size,b);
      assert.equal(new Set(run.extra).size,run.extra.length);
      assert.ok(run.cards.every(x=>x>=0&&x<a));
      if(key===1)assert.ok(!run.cards.includes(run.extra[0]));
      else assert.ok(run.extra.every(x=>x>=0&&x<(key===2?5:12)));
    }
  }
  assert.ok(!valid('numbers',[34,7,3]));
  assert.ok(!valid('numbers',[50,5]));
  assert.ok(valid('numbers',[34,7]));
  let i=0;
  const sixAndExtra=trial('numbers',[34,7,1],()=>i++===6?1:0);
  assert.equal(sixAndExtra.bin,6);
  assert.equal(sixAndExtra.extraMatches,1);
  assert.equal(sixAndExtra.hit,false);
});
