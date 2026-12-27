const test=require('node:test'),assert=require('node:assert/strict');
global.window=global;
require('../../js/vyrdepil-util.js');
for(const name of ['model','view','forest-view','forest-practice'])require('../js/'+name+'.js');
const {accepts,practiceSet}=Lab.forestPractice;
const {count}=Lab.forestView;

test('Godta likeverdige brøkar, men ikkje null som nemnar eller delar av tekst',()=>{
  const question={kind:'fraction',a:3,b:4};
  for(const answer of ['3/4',' 6 / 8 ','75/100'])assert.ok(accepts(question,answer));
  for(const answer of ['','3','0/0','3/0','4/3','3/4/4','75 %','0,75','3/4feil'])assert.ok(!accepts(question,answer));
});
test('Prosent og desimaltal har ulike einingar, og komma og punktum er likeverdige',()=>{
  const p={kind:'percent',a:5,b:100},d={...p,kind:'decimal'};
  for(const answer of ['0,05','0.050',' ,05 ']){
    assert.ok(accepts(d,answer));
    assert.ok(!accepts(p,answer));
  }
  for(const answer of ['5','5%','5,0 %']){
    assert.ok(accepts(p,answer));
    assert.ok(!accepts(d,answer));
  }
  for(const answer of ['','0,5','0,05 %','5%%','5e-2','0x05','NaN','Infinity']){
    assert.ok(!accepts(d,answer)&&!accepts(p,answer));
  }
});
test('Alle talvariantar har ei løysing som passar til figuren og instruksjonen',t=>{
  const variants=new Set();
  let i=0;
  t.mock.method(Lab,'randomInt',n=>i%n);
  for(i=0;i<10;i++){
    const tasks=practiceSet();
    assert.equal(tasks.length,16);
    assert.equal(new Set(tasks.map(q=>q.kind)).size,6);
    tasks.forEach((q,n)=>{
      const {a,b,kind,scene,balls}=q;
      variants.add([n,a,b,balls.length].join('-'));
      assert.ok(q.help&&q.question.endsWith('?')&&q.hint&&q.why);
      assert.ok(0<=a&&a<=b&&b>0);
      if(scene==='bowl'||scene==='draws'||scene==='trial'){
        const hit=n===7?balls.length-count(balls):count(balls);
        assert.equal(hit*b,a*balls.length);
      }
      if(kind==='build'){
        assert.notEqual(a,2,'Startskåla skal ikkje løyse oppgåva');
        for(let k=0;k<=b;k++)assert.equal(accepts(q,k),k===a);
      }else if(kind==='pick'){
        assert.equal(q.options.filter(label=>accepts(q,label)).length,1);
      }else if(kind==='match'){
        const value=x=>x.endsWith('%')?parseFloat(x)/100:x.includes('/')?
          Number(x.split('/')[0])/Number(x.split('/')[1]):Number(x.replace(',','.'));
        for(let mask=0;mask<2**q.options.length;mask++){
          const picks=q.options.filter((_,j)=>mask&(1<<j));
          const correct=q.options.every(x=>picks.includes(x)===(n===6?value(x)===0.5:value(x)>0.25));
          assert.equal(accepts(q,picks),correct);
        }
      }else{
        const right=kind==='fraction'?a+'/'+b:kind==='percent'?Lab.percent(a/b):Lab.fmt(a/b);
        assert.ok(accepts(q,right),right);
        assert.ok(!accepts(q,'0'));
      }
    });
  }
  assert.equal(variants.size,40);
});
test('Faglege kontrollpunkt skil mellom modell, observasjon og avrunda svar',()=>{
  const tasks=practiceSet();
  assert.ok(accepts(tasks[4],'Skål A')&&2/4>4/10);
  assert.ok(accepts(tasks[8],'Amir')&&5/100===0.05);
  assert.ok(accepts(tasks[10],'0,5'));
  assert.ok(accepts(tasks[13],Math.round(100*2/9)+' %'));
  assert.ok(accepts(tasks[15],'Sjansen er 30 %'));
  assert.ok(!accepts(tasks[15],'Sjansen er 0,5'));
});
