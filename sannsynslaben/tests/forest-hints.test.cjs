const test=require('node:test'),assert=require('node:assert/strict');
global.window=global;
require('../../js/vyrdepil-util.js');
for(const name of ['model','view','forest-view','forest-practice','forest-hints','forest-math'])require('../js/'+name+'.js');

// La visingsmodulane byggje dei verkelege figurane utan ein nettlesar.
global.document={createElement:tag=>({
  tag,children:[],dataset:{},style:{setProperty(key,value){this[key]=value;}},
  append(...nodes){this.children.push(...nodes);},
  setAttribute(key,value){this[key]=value;}
})};
const find=(node,cls)=>[
  ...(node.className?.split(' ').includes(cls)?[node]:[]),
  ...node.children.flatMap(child=>find(child,cls))
];
const text=node=>[node.textContent,...node.children.map(text)].filter(v=>v!==undefined&&v!=='').join(' ');
const hint=(q,hintLevel,extra={},red=2)=>Lab.forestHints.render(q,{hintLevel,...extra},red);
const byGuide=name=>Lab.forestPractice.practiceSet().find(q=>q.guide===name);

test('Alle 16 øvingane har fire ulike visuelle hjelpesteg for kvar talvariant',t=>{
  let i=0;
  t.mock.method(Lab,'randomInt',n=>i%n);
  for(i=0;i<6;i++){
    const tasks=Lab.forestPractice.practiceSet();
    assert.equal(new Set(tasks.map(q=>q.guide)).size,16);
    for(const q of tasks){
      const before=JSON.stringify(q);
      const levels=[1,2,3,4].map(n=>{
        const node=hint(q,n);
        assert.equal(node['aria-label'],'Hjelp '+n+' av 4');
        assert.equal(node.dataset.level,n);
        assert.ok(node.children[0].textContent);
        assert.ok(node.children[1].children.length>0);
        assert.doesNotMatch(text(node),/NaN|undefined|Infinity/);
        return text(node);
      });
      assert.equal(new Set(levels).size,4,q.guide);
      assert.equal(JSON.stringify(q),before);
    }
  }
});

test('Éi og to rader blir viste som brøk, prosent og desimaltal før vi deler opp elevens eige tal',()=>{
  const q={...byGuide('readGrid'),a:65};
  assert.match(text(hint(q,1,{written:'6'})),/0 før komma/);
  const rows=hint(q,2);
  assert.deepEqual(find(rows,'forest-fraction').map(node=>node['aria-label']),['1 av 10','2 av 10']);
  assert.match(text(rows),/10 % = 0,1.*20 % = 0,2/);
  const squares=node=>find(node,'hundred').map(grid=>find(grid,'part').filter(p=>p.style.width==='100%').length);
  assert.deepEqual(squares(rows),[10,20]);
  assert.deepEqual(squares(hint(q,3)),[60,5]);
  assert.match(text(hint(q,4)),/0,6 \+ 0,05 = 0,65/);
});

test('Hjelpa følgjer valet til eleven, også når målet er berre blå kuler',()=>{
  const q=byGuide('certain');
  const bars=find(hint(q,3,{},2),'hint-bar--blue');
  assert.deepEqual(bars.map(node=>node['aria-label']),['3 av 5 delar er blå','5 av 5 delar er blå']);
  assert.deepEqual(bars.map(node=>find(node,'other').length),[3,5]);
  assert.match(text(hint(q,4,{},1)),/Byt éi raud kule til blå/);
  assert.match(text(hint(q,4,{},0)),/No passar skåla/);
  const multi=byGuide('matchHalf');
  assert.match(text(hint(multi,4,{selected:['0,05']})),/Ta bort «0,05»/);
  assert.match(text(hint(multi,4,{selected:['0,5','1\/2']})),/Legg til «50 %»/);
});

test('Feilsvar aukar hjelpa til nivå fire. Tomt svar tel ikkje, og rett svar ryddar hjelpa',t=>{
  const tasks=Lab.forestPractice.practiceSet(),s={};
  t.mock.method(Lab.forestPractice,'practiceSet',()=>tasks);
  const lessons=Lab.forestMath(31,{
    step:(tag,title,help,visual,...actions)=>({actions}),
    update:patch=>Object.assign(s,patch),next:(label,patch)=>patch
  });
  function submit(value){
    const form=lessons[2](s).actions[0];
    form.children[0].children[0].value=value;
    form.onsubmit({preventDefault(){}});
    return lessons[2](s);
  }
  assert.equal(submit('').hint,undefined);
  for(const level of [1,2,3,4,4])assert.equal(submit('6').hint.dataset.level,level);
  const solved=submit(Lab.fmt(tasks[2].a/100));
  assert.equal(solved.hint,undefined);
  assert.equal(s.hintLevel,0);
  assert.equal(solved.actions[1].hintLevel,0);
});
