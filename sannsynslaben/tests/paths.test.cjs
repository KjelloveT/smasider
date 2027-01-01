const test=require('node:test'),assert=require('node:assert/strict');
global.window=global;
require('../../js/vyrdepil-util.js');
for(const name of ['model','missions','paths-model','paths'])require('../js/'+name+'.js');
const P=Lab.paths;
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-12,a+' ≠ '+b);

test('Kvart kart har øving og fordjuping med eigne mål og status',()=>{
  for(let w=0;w<6;w++){
    const [practice,hard,walk]=P.detours(w,new Set(),new Set());
    assert.equal(practice.url,w?'tur-oving'+(w+1)+'-1':'steg-32');
    assert.equal(practice.detail,w?'8 øvingar':'16 øvingar');
    assert.equal(hard.url,'veg-'+(w+1));
    assert.equal(walk?.url,w===1?'vandring':undefined);
    const done=new Set();
    const routes=P.routes.filter(r=>r.w===w);
    for(const r of routes)done.add('tur-'+r.key+'-1');
    const partial=P.detours(w,new Set(),done);
    assert.equal(partial[0].passed,false);
    assert.equal(partial[1].detail,'2 av 4');
    if(w)assert.equal(partial[0].url,'tur-oving'+(w+1)+'-2');
    for(const r of routes)for(let n=2;n<=r.count;n++)done.add('tur-'+r.key+'-'+n);
    const all=P.detours(w,new Set([31]),done);
    assert.equal(all[0].passed,true);
    assert.equal(all[1].passed,true);
    assert.equal(all[0].url,practice.url);
  }
});

test('64 eigne oppdrag med stabile elev- og tavlelenkjer',()=>{
  const ids=new Set();
  for(let w=0;w<6;w++){
    const routes=P.routes.filter(r=>r.w===w);
    assert.equal(routes.filter(r=>!r.practice).length,2);
    assert.equal(routes.find(r=>r.practice)?.count,w?8:undefined);
    for(const route of routes)for(let num=1;num<=route.count;num++)for(const teacher of [false,true]){
      const id=(teacher?'vis-':'tur-')+route.key+'-'+num;
      ids.add(id);
      assert.deepEqual(P.parse(id),{route,num,teacher});
    }
  }
  assert.equal(ids.size,128);
  for(const id of ['steg-32','tur-pose-3','vis-oving2-0','tur-dag-1-x','tur-oving1-1','tur-oving6-9'])
    assert.equal(P.parse(id),null);
});
test('Alle greinene summerer til éin, og første trekk har rett marginal',()=>{
  for(let n=3;n<=20;n++)for(let r=0;r<=n;r++)for(const replace of [false,true]){
    const paths=P.draws(r,n,replace);
    const prob=prefix=>paths.filter(x=>x.labels.startsWith(prefix)).reduce((s,x)=>s+x.a/x.b,0);
    near(prob(''),1);
    near(prob('R'),r/n);
    near(prob('RRR'),replace?(r/n)**3:r*(r-1)*(r-2)/(n*(n-1)*(n-2)));
  }
  for(const [replace,p] of [[false,1/120],[true,.027]]){
    const x=P.draws(3,10,replace).find(x=>x.labels==='RRR');
    near(x.a/x.b,p);
  }
});
test('Galtonbrettet har éin veg per bitmønster og binomiske teljingar',()=>{
  for(const bins of [[1,3,3,1],[1,4,6,4,1]]){
    const paths=P.galtonPaths(bins.length-1);
    assert.equal(new Set(paths.map(x=>x.turns.join(''))).size,2**(bins.length-1));
    assert.deepEqual(bins.map((_,i)=>paths.filter(x=>x.bin===i).length),bins);
  }
});
test('Tilfeldig vert må skilje ut rundane der premien blir vist',()=>{
  for(const random of [false,true]){
    const cases=P.hosts(random);
    assert.ok(cases.every(x=>x.open!==1&&(x.open===x.prize)===(x.result==='Avbroten')));
    const valid=cases.filter(x=>x.result!=='Avbroten');
    assert.equal(valid.length,random?4:6);
    near(valid.filter(x=>x.result==='Byte').length/valid.length,random?1/2:2/3);
  }
});
test('Alarmar må reknast frå to ulike grupper',()=>{
  assert.deepEqual(P.alarms(1),{bad:100,good:9900,yes:90,no:495});
  let prev=0;
  for(let i=1;i<=50;i++){
    const {bad,good,yes,no}=P.alarms(i);
    assert.equal(bad+good,10000);
    near(yes/bad,.9);near(no/good,.05);
    assert.ok(yes/(yes+no)>prev);
    prev=yes/(yes+no);
    if(i===1)assert.equal((prev*100).toFixed(1),'15.4');
  }
});
test('Eitt av alle para eller ein bestemt person',()=>{
  near(P.birthday(23),.5072972343239854);
  near(P.birthday(40),.891231809817949);
  near(P.birthday(23,true),1-(364/365)**22);
  for(let i=3;i<100;i++)assert.ok(P.birthday(i)>P.birthday(i,true));
});
test('Sjeldne treff utan tap av presisjon når 1 − p rundar til 1',()=>{
  near(P.wait(10n,10n),.6513215599);
  assert.equal(Lab.choose(34,7),5379616n);
  const d=Lab.factorial(52);
  assert.equal(String(d).length,68);
  near(P.wait(d,d),1-Math.exp(-1));
  near(P.wait(d,2n*d),1-Math.exp(-2));
});
test('Likeverdige brøkar, desimalkomma og avvising av ugyldige svar',()=>{
  for(const s of ['1/2',' 2 / 4 ','50/100'])assert.ok(P.accepts(s,[2,4]));
  for(const s of ['','1/0','2//4','-2/4','4/2','1e2'])assert.ok(!P.accepts(s,[2,4]));
  assert.ok(P.accepts('15,4',15.4));assert.ok(P.accepts('1, 2','1, 2'));
  for(const f of [()=>P.draws(6,5,true),()=>P.alarms(0),()=>P.galtonPaths(5),
    ()=>P.birthday(2.1),()=>P.sample([5,-1]),()=>P.sample([]),()=>P.wait(0n,3n)])
    assert.throws(f,RangeError);
});
