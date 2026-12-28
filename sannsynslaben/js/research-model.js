/* The address holds a plan only. No free text, observations or random state. */
(function(L){
  'use strict';
  const topics={
    bowl:{title:'To raude på rad',question:'Kva skjer om vi legg den første kula tilbake?',
      start:[0,1,4],choices:[0,1],common:[2,3,4,5,6,7,8],label:'Raude av ti',
      variable:'tilbakelegging',setting:x=>x?'Med tilbakelegging':'Utan tilbakelegging',
      goal:r=>'Trekk to raude. Start kvar runde med '+r+' raude og '+(10-r)+' blå.',
      values:(x,r)=>[r,10-r,2,x]},
    dice:{title:'To terningar',question:'Kva skjer om den eine terningen får fleire sider?',
      start:[6,8,7],choices:[6,8],common:L.range(11).map(i=>i+2),label:'Sum som gir treff',
      variable:'sidetalet på den andre terningen',setting:x=>'6 og '+x+' sider',
      goal:r=>'Få summen '+r+'. Første terning har alltid seks sider. Alle sidene har lik sjanse på kvar terning.',
      values:(x,r)=>[x,r]},
    wheel:{title:'Treff raudt',question:'Kor mykje har storleiken på det raude feltet å seie?',
      start:[2,5,0],choices:L.range(8).map(i=>i+1),common:[0],
      variable:'kor grensa mellom raudt og blått går',setting:x=>'Raudt · '+x+' av 10',
      goal:()=> 'Land på raudt. Hjulet har ti like delar. Éin er alltid gul. Resten er raude eller blå.',
      values:x=>[x,9-x,1]},
    walk:{title:'Tilbake til start',question:'Gjer fleire steg det lettare å ende på null?',
      start:[2,6,0],choices:[2,4,6,8,10],common:[0],
      variable:'talet på steg',setting:x=>x+' steg',
      goal:()=> 'End på null. Start på null kvar gong. Kvart steg går uavhengig mot venstre eller høgre med lik sjanse.',
      values:x=>[x,x/2,1]}
  };
  const sizes=[10,50,100,500,1000];
  function plan(id){
    const [a,b,common]=topics[id].start;
    return {id,a,b,common,n:50};
  }
  function valid({id,a,b,common,n}){
    if(!Object.hasOwn(topics,id))return false;
    const t=topics[id];
    return sizes.includes(n)&&t.common.includes(common)&&a!==b&&
      [a,b].every(x=>t.choices.includes(x)&&L.valid(id,t.values(x,common)));
  }
  function encode({id,a,b,common,n}){
    return ['forskar',1,id,a,b,common,n].join('-');
  }
  function decode(hash){
    if(!/^forskar-1-[a-z]+(?:-\d{1,4}){4}$/.test(hash))return null;
    const [,,id,a,b,common,n]=hash.split('-');
    const v={id,a:+a,b:+b,common:+common,n:+n};
    return valid(v)&&encode(v)===hash?v:null;
  }
  function study(v){
    if(!valid(v))throw RangeError('Ugyldig forsøksplan');
    const {id,a,b,common,n}=v;
    const make=x=>L.experiment(id,topics[id].values(x,common),()=>{});
    const pair=[make(a),make(b)];
    const current=()=>pair.find(s=>s.data.n<n);
    function run(rest=false){
      const s=current();
      if(!s)return;
      s.run(rest&&s.data.n?n-s.data.n:1);
    }
    // A repeat is an independent reference series. It never changes the planned pair.
    function repeatA(){
      if(current()!==pair[1]||pair[1].data.n)return null;
      const extra=make(a);
      extra.run(n);
      return extra.data;
    }
    function compare(){
      if(current())return null;
      const [x,y]=pair;
      return {observed:Math.sign(y.data.hits-x.data.hits),model:Math.sign(y.model.p-x.model.p)};
    }
    return {pair,current,run,compare,repeatA};
  }
  L.research={topics,sizes,plan,valid,encode,decode,study};
})(Lab);
