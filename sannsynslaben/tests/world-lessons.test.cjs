const test=require('node:test'),assert=require('node:assert/strict');
global.window=global;
require('../../js/vyrdepil-util.js');
for(const name of ['model','missions','view'])require('../js/'+name+'.js');

// Exercise the real callbacks, including the rotation of the displayed answers.
Lab.button=(text,click)=>({text,click});
Lab.box=(name,...children)=>({
  children,setAttribute(){},
  get firstChild(){return children[0];},
  append(child){children.splice(children.indexOf(child),1); children.push(child);}
});
require('../js/world-lessons.js');

function ask(m,guess){
  const calls=[];
  const {question}=Lab.worldLessonTools({
    step:(tag,title,help,visual,group,skip)=>({group,skip}),
    advance:(patch,moving,reply)=>calls.push({reply}),
    hint:(state,text)=>calls.push({text})
  });
  const {group,skip}=guess?
    question({},'gjett','Gjett',m.guess,'',[],m.choices):
    question({},'grunn','Forstå',m.question,'',[],m.answers,['Prøv igjen']);
  return {buttons:group.children,skip,calls};
}

const worlds=Lab.missions.filter(m=>m.world!==0);
test('Alle 25 gissingar tek vare på valet utan fasit. Hopp over gir inga vurdering.',()=>{
  assert.equal(worlds.length,25);
  for(const m of worlds){
    const {buttons,skip,calls}=ask(m,true);
    assert.deepEqual(buttons.map(b=>b.text),m.choices);
    for(const b of buttons){
      b.click();
      assert.deepEqual(calls.pop(),{reply:{question:m.guess,label:b.text,prediction:true}});
    }
    skip.click();
    assert.deepEqual(calls,[{reply:undefined}]);
  }
});

test('Forstå gir hint til alle feilsvar og godtek berre fasiten uavhengig av plass',()=>{
  for(const m of worlds){
    const {buttons,skip,calls}=ask(m,false);
    assert.equal(skip,null);
    assert.deepEqual(new Set(buttons.map(b=>b.text)),new Set(m.answers));
    for(const b of buttons){
      b.click();
      assert.deepEqual(calls.pop(),b.text===m.answers[0]?
        {reply:{question:m.question,label:b.text,correct:true}}:{text:'Ikkje heilt. Prøv igjen'});
    }
  }
});

test('Norsk talformat held små sjansar skilde frå null',()=>{
  assert.equal(Lab.fmt(1000),'1\u00a0000');
  assert.equal(Lab.percent(1/6),'≈ 16,6667 %');
  assert.equal(Lab.percent(1/5379616),'≈ 0,000019 %');
  assert.equal(Lab.percent(0),'0 %');
  assert.equal(Lab.percent(1.24e-68),'≈ 1,240 × 10⁻⁶⁶ %');
  assert.equal(Lab.fraction(Lab.ratio(1,5379616)),'1/5\u00a0379\u00a0616');
});
