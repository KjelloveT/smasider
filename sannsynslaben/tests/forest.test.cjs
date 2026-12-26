const test=require('node:test'),assert=require('node:assert/strict');
require('../js/model.js');
require('../js/missions.js');
require('../js/forest-view.js');

// Undersøk handlingar og vilkår utan å krevje ein nettlesar.
const {count,total}=Lab.forestView;
const show=(...items)=>items;
Object.assign(Lab,{box:show,bold:String,button:(label,run)=>({label,run})});
Object.assign(Lab.forestView,{bowl:(s,actions)=>actions,bag:show,contents:show,history:show,
  line:show,strip:show,halves:show,pairs:show,fraction:show,hundred:show});
require('../js/forest-lessons.js');

function setup(index){
  function apply(patch){
    lessons.change=patch;
  }
  const lessons=Lab.forestLessons(index,{
    step:(tag,title,help,visual,...actions)=>({tag,title,help,visual,actions}),
    update:apply,tip:hint=>({hint}),advance:apply,
    action:Lab.button,next:label=>label,choices:options=>Object.fromEntries(options)
  });
  assert.ok(lessons.length>=5);
  return lessons;
}

test('Eit nummer per raud kule, sjølv når den same blir vald to gonger',()=>{
  const lessons=setup(0),start=lessons[0];
  const state={balls:total(3,10),counted:[]};
  assert.ok(start(state).visual[0].pick(3).hint);
  start(state).visual[0].pick(0);
  state.counted=lessons.change.counted;
  lessons.change=null;
  start(state).visual[0].pick(0);
  assert.equal(lessons.change,null);
  assert.deepEqual(state.counted,[0]);
});
test('Eitt trekk og ni til. Den valde kula svarar til resultatet',()=>{
  const lessons=setup(0);
  const balls=[false,true,false,false,false,true,false,false,true,false];
  for(let i=0;i<50;i++){
    lessons[2]({balls}).actions[0].run();
    const first=lessons.change;
    assert.equal(first.draws[0],balls[first.out]);
    lessons[4]({balls,draws:first.draws}).actions[0].run();
    const {draws}=lessons.change;
    assert.equal(draws.length,10);
    assert.equal(draws[0],first.draws[0]);
    assert.equal(count(balls),3);
  }
});
test('Ein halv krev like mange av kvar farge både for fire og seks kuler',()=>{
  const lessons=setup(1);
  for(const [i,n] of [[1,4],[3,6]])for(let r=0;r<=n;r++){
    const screen=lessons[i]({balls:total(r,n)});
    assert.equal(Boolean(screen.actions[0]),r===n/2);
  }
});
test('Den raude kula på bordet tel korkje som raud eller som tilgjengeleg',()=>{
  const lessons=setup(3),s={balls:total(3,10),out:null};
  assert.ok(lessons[0](s).visual[0].pick(5).hint);
  lessons[0](s).visual[0].pick(1);
  s.out=lessons.change.out;
  lessons[1](s).actions[0]['9']();
  s.all=lessons.change.all;
  lessons[2](s).actions[0]['2']();
  s.red=lessons.change.red;
  assert.deepEqual([s.red,s.all],[2,9]);
  const other=setup(2);
  other[2](s).visual[0].returnBall();
  assert.equal(other.change.out,null);
});
test('Dei første ti trekka er med i dei hundre. Sortering endrar ingen tal',()=>{
  const lessons=setup(4);
  for(let secret=1;secret<=9;secret++){
    const state={secret,draws:[],estimate:5};
    lessons[1](state).actions[0].run();
    const first=lessons.change.draws;
    lessons[2]({...state,draws:first}).actions[0].run();
    state.draws=lessons.change.draws;
    assert.equal(state.draws.length,100);
    assert.deepEqual(state.draws.slice(0,10),first);
    assert.deepEqual(lessons[4](state).visual[0][0],total(count(state.draws),100));
  }
});
