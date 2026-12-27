const test=require('node:test'),assert=require('node:assert/strict');
require('../js/model.js');
require('../js/missions.js');
require('../js/forest-view.js');

// Undersøk handlingar og vilkår utan å krevje ein nettlesar.
const {count,total}=Lab.forestView;
const show=(...items)=>items;
const box=(name,...children)=>({name,children,setAttribute(){}});
Object.assign(Lab,{box,bold:String,button:(label,run)=>({label,run,dataset:{}})});
Object.assign(Lab.forestView,{bowl:(s,actions)=>actions,bag:show,contents:show,history:show,
  line:show,strip:show,halves:show,pairs:show,fraction:show,hundred:show});
require('../js/forest-lessons.js');

function setup(index){
  function apply(patch,tip,drawn){
    lessons.change=patch;
    lessons.drawn=drawn;
  }
  const lessons=Lab.forestLessons(index,{
    step:(tag,title,help,visual,...actions)=>({tag,title,help,visual,actions}),
    update:apply,tip:hint=>({hint}),advance:apply,
    play:(batch,before,done)=>{lessons.playback={batch,before};done();},
    action:Lab.button,next:(label,patch)=>Lab.button(label,()=>apply(patch)),
    choices:(options,expected)=>({answers:Object.fromEntries(options),expected})
  });
  assert.ok(lessons.length>=5);
  return lessons;
}

test('Eit nummer per raud kule, sjølv når den same blir vald to gonger',()=>{
  const lessons=setup(0),start=lessons[0];
  const state={balls:total(3,8),counted:[]};
  assert.ok(start(state).visual[0].pick(3).hint);
  start(state).visual[0].pick(0);
  state.counted=lessons.change.counted;
  lessons.change=null;
  start(state).visual[0].pick(0);
  assert.equal(lessons.change,null);
  assert.deepEqual(state.counted,[0]);
  assert.equal(start({...state,counted:[0,1,2]}).actions[0].label,'Neste steg');
});
test('Ti einskilde trekk viser rett kule og legg henne tilbake kvar gong',t=>{
  const lessons=setup(0);
  const balls=Object.freeze([false,true,false,false,false,true,false,true]);
  const state={balls,out:null,draws:[]};
  assert.equal(lessons[1](state).actions[0].expected,'Blå');
  // Vel same raude kule to gonger. Motoren reknar dei raude først.
  const picks=[1,1,7,3,0,4,7,2,5,6],slots=[5,5,6,0,1,2,6,7,3,4];
  const trial=Lab.trial;
  let calls=0;
  t.mock.method(Lab,'trial',(id,v)=>{
    assert.equal(id,'bowl');
    assert.deepEqual(v,[3,5,1,1]);
    return trial(id,v,n=>{assert.equal(n,8);return picks[calls++];});
  });
  for(let i=0;i<10;i++){
    const {actions,visual}=lessons[2](state);
    assert.equal(calls,i);
    assert.deepEqual(visual[1][1],[...state.draws,...Array(10-i).fill(null)]);
    assert.equal(actions[0].label,'Trekk kule '+(i+1)+' av 10');
    actions[0].run();
    assert.equal(calls,i+1);
    assert.equal(lessons.drawn,slots[i]);
    Object.assign(state,lessons.change);
    assert.equal(state.out,null);
    assert.deepEqual(state.draws,slots.slice(0,i+1).map(j=>balls[j]));
  }
  assert.equal(lessons[2](state).actions[0].label,'Neste steg');
  assert.equal(calls,10);
});
test('Alle rundar blir ståande i rekkjefølgje med dei nyaste ti trekka øvst',()=>{
  const lessons=setup(0);
  const state={balls:total(3,8),draws:total(3,10),series:[]};
  const history=[[state.draws.slice(),'Runde 1']];
  const choices=lessons[3](state).actions[0].answers;
  assert.equal(typeof choices['Ja, alltid like mange'],'string');
  assert.deepEqual(choices['Nei, det kan variere'],{});
  for(let i=2;i<=50;i++){
    lessons[4](state).actions[0].run();
    Object.assign(state,lessons.change);
    const values=state.series.at(-1);
    assert.equal(values.length,10);
    assert.deepEqual(lessons.playback.batch.map(draw=>state.balls[draw.slot]),values);
    assert.deepEqual(lessons.playback.batch.map(draw=>draw.hit),values);
    assert.ok(values.every(hit=>typeof hit==='boolean'));
    history.unshift([values.slice(),'Runde '+i]);
  }
  assert.deepEqual(lessons[4](state).visual[2].children,history);
});
test('Ein halv krev like mange av kvar farge både for fire og seks kuler',()=>{
  const lessons=setup(1);
  assert.equal(lessons[0]({balls:total(1,4)}).actions[0].expected,'2');
  for(const [i,n] of [[1,4],[3,6]])for(let r=0;r<=n;r++){
    const screen=lessons[i]({balls:total(r,n)});
    assert.equal(Boolean(screen.actions[0]),r===n/2);
    if(r===n/2)assert.equal(screen.actions[0].label,'Neste steg');
  }
});
test('Den raude kula på bordet tel korkje som raud eller som tilgjengeleg',()=>{
  const lessons=setup(3),s={balls:total(3,10),out:null};
  assert.ok(lessons[0](s).visual[0].pick(5).hint);
  lessons[0](s).visual[0].pick(1);
  s.out=lessons.change.out;
  Object.assign(s,lessons[1](s).actions[0].answers['9']);
  Object.assign(s,lessons[2](s).actions[0].answers['2']);
  assert.deepEqual([s.red,s.all],[2,9]);
  const {answers}=lessons[3](s).actions[0];
  assert.deepEqual(answers['2 av 9'],{});
  assert.equal(typeof answers['2 av 10'],'string');
  assert.equal(typeof answers['3 av 10'],'string');
  assert.deepEqual(lessons[4](s).visual.slice(1).map(row=>row[1]),[total(3,10),total(2,9)]);
});
test('Ved tilbakelegging er sjansen 3 av 10 igjen, både med knappen og med kula',()=>{
  const lessons=setup(2),state={balls:total(3,10),out:null};
  lessons[1](state).visual[0].pick(2);
  Object.assign(state,lessons.change);
  const {visual,actions}=lessons[2](state);
  assert.equal(actions[0].label,'Legg kula tilbake');
  assert.deepEqual(visual[2][1],total(2,9));
  for(const putBack of [visual[0].returnBall,actions[0].run]){
    putBack();
    assert.equal(lessons.change.out,null);
    const restored={...state,...lessons.change};
    const {answers}=lessons[3](restored).actions[0];
    assert.equal(typeof answers['2 av 9'],'string');
    assert.equal(typeof answers['3 av 9'],'string');
    assert.deepEqual(answers['3 av 10'],{});
    assert.deepEqual(lessons[4](restored).visual.slice(1).map(row=>row[1]),[total(3,10),total(3,10)]);
  }
});
test('Juster gjettinga etter ti og hundre trekk utan å endre posen eller trekka',()=>{
  const lessons=setup(4);
  for(let secret=1;secret<=9;secret++){
    const state={secret,draws:[],estimate:5};
    function run(step,label){
      const control=lessons[step](state).actions[0];
      const button=label?control.children[0].children.find(b=>b.label===label):
        control.name==='forest-estimate'?control.children.at(-1):control;
      button.run();
      Object.assign(state,lessons.change);
    }
    run(0);
    assert.equal(state.guess,5);
    run(1);
    const first=state.draws.slice();
    assert.equal(first.length,10);
    assert.deepEqual(lessons.playback.batch.map(t=>t.hit),first);
    run(2,'+');
    assert.equal(state.estimate,6);
    assert.deepEqual(state.draws,first);
    run(2);
    assert.equal(state.draws.length,100);
    assert.deepEqual(state.draws.slice(0,10),first);
    assert.deepEqual(lessons.playback.before,first);
    assert.equal(lessons.playback.batch.length,90);
    assert.deepEqual(lessons.playback.batch.map(t=>t.hit),state.draws.slice(10));
    const sample=state.draws.slice();
    assert.deepEqual(lessons[4](state).visual[0][0],total(count(sample),100));
    run(4,'−');
    run(4,'−');
    assert.deepEqual([state.guess,state.afterTen,state.estimate],[5,6,4]);
    assert.deepEqual(state.draws,sample);
    assert.deepEqual(lessons[5](state).visual[1][1],total(secret,10));
    run(6);
    assert.equal(state.secret,secret);
    assert.deepEqual(lessons.playback.before,[]);
    assert.deepEqual(state.draws,sample);
    assert.deepEqual(lessons.playback.batch.map(t=>t.hit),state.repeatDraws);
    assert.equal(state.repeatDraws.length,100);
    assert.equal(lessons[6](state).visual[0].children[0],'Første runde · 100 trekk');
    assert.equal(lessons[6](state).visual[1].children[0],'Ny runde · 100 trekk');
  }
});
