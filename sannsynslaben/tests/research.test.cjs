const test=require('node:test'),assert=require('node:assert/strict');
global.window=global;
require('../../js/vyrdepil-util.js');
for(const name of ['model','experiment','research-model'])require('../js/'+name+'.js');
const R=Lab.research;
function expected(id,x,r){
  if(id==='bowl')return r/10*(x?r/10:(r-1)/9);
  if(id==='wheel')return x/10;
  if(id==='dice'){
    let hits=0;
    for(let i=1;i<=6;i++)for(let j=1;j<=x;j++)if(i+j===r)hits++;
    return hits/(6*x);
  }
  return ({2:2,4:6,6:20,8:70,10:252})[x]/2**x;
}
test('Alle 560 planar held målet og serielengda faste og endrar éin føresetnad',()=>{
  const routes=new Set();
  for(const [id,t] of Object.entries(R.topics)){
    assert.ok(R.valid(R.plan(id)));
    for(const a of t.choices)for(const b of t.choices)for(const common of t.common)for(const n of R.sizes){
      const v={id,a,b,common,n};
      if(a===b){assert.ok(!R.valid(v));continue;}
      const hash=R.encode(v);routes.add(hash);
      assert.deepEqual(R.decode(hash),v);
      const {pair}=R.study(v);
      pair.forEach(({model,v},i)=>{
        assert.ok(Lab.valid(id,v));
        assert.ok(Math.abs(expected(id,i?b:a,common)-model.p)<1e-12);
        if(id==='bowl')assert.deepEqual(v.slice(0,3),[common,10-common,2]);
        if(id==='dice')assert.equal(v[1],common);
        if(id==='wheel')assert.equal(v[0]+v[1],9);
        if(id==='walk')assert.equal(v[1]*2-v[0],0);
      });
    }
  }
  assert.equal(routes.size,560);
});
test('Deling godtek berre eintydige planar og tek ikkje med svar eller data',()=>{
  const v=R.plan('bowl');
  assert.equal(R.encode({...v,secret:'privat',data:{hits:3},reason:'mi grunngiving'}),'forskar-1-bowl-0-1-4-50');
  for(const bad of ['0-bowl-0-1-3-50','1-bowl-1-1-3-50','1-wheel-1-9-0-10','1-dice-6-8-13-100',
    '1-walk-3-4-0-10','1-walk-2-4-0-0','1-wheel-1-2-0-010','1-walk-2-4-0-10-svar',
    '1-constructor-2-4-0-10','1-walk-2-4-0-10%20','1-walk-2-4-0-9999'])
    assert.equal(R.decode('forskar-'+bad),null);
  assert.throws(()=>R.study({...v,a:v.b}),RangeError);
});
test('Første runde er synleg, kontroll-A og B endrar ikkje den første serien',()=>{
  for(const id of Object.keys(R.topics)){
    const s=R.study({...R.plan(id),n:10}),[a,b]=s.pair;
    assert.equal(s.compare(),null);
    assert.equal(s.repeatA(),null);
    s.run(true);assert.equal(a.data.n,1);assert.equal(b.data.n,0);
    s.run(true);assert.equal(a.data.n,10);assert.equal(s.current(),b);
    const original=structuredClone(a.data);
    const extra=s.repeatA();
    assert.equal(extra.n,10);assert.notEqual(extra,a.data);assert.equal(b.data.n,0);
    s.run();assert.equal(s.repeatA(),null);
    assert.equal(s.compare(),null);
    s.run(true);s.run();
    assert.equal(s.current(),undefined);assert.equal(b.data.n,10);
    assert.deepEqual(a.data,original);
    for(const t of [a,b]){
      assert.equal(t.data.recent.filter(Boolean).length,t.data.hits);
      assert.equal(t.data.points.at(-1)[1],t.data.hits/10);
    }
  }
});
test('A og B kan få lik treffdel eller motsett rekkjefølgje av teorien',()=>{
  const s=R.study({...R.plan('wheel'),n:10});
  for(const [i,t] of s.pair.entries()){
    t.run=()=>Lab.record(t.data,Lab.trial('wheel',t.v,()=>i?9:0));
  }
  for(let i=0;i<20;i++)s.run();
  assert.deepEqual(s.compare(),{observed:-1,model:1});
  s.pair[1].data.hits=10;
  assert.deepEqual(s.compare(),{observed:0,model:1});
});
