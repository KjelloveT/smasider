(function(L){
  'use strict';
  const {el,box,fold,p,range,valid}=L;
  const titles=['Skål','Mynt','Éin terning','To terningar','Lukkehjul','Pose','Korttrekk','Dører','Stokking','Taltrekking','Vandring'];
  const starter=()=>['bowl',[2,6,1,1],false];
  function decode(route){
    if(route==='tavle')return [1,[starter()],10];
    if(!route.startsWith('tavle-')||route.length>512)return null;
    try{
      const data=JSON.parse(decodeURIComponent(route.slice(6)));
      if(!Array.isArray(data)||data.length!==3)return null;
      const [version,slots,count]=data;
      if(version!==1||!Number.isInteger(count)||count<1||count>100000||
        !Array.isArray(slots)||![1,2].includes(slots.length))return null;
      return slots.every(item=>Array.isArray(item)&&item.length===3&&typeof item[0]==='string'&&
        valid(item[0],item[1])&&typeof item[2]==='boolean'&&!(item[0]==='bag'&&item[2]))?data:null;
    }catch{return null;}
  }
  function event(s){
    const [a,b,c]=s.v;
    if(s.id==='walk')return L.walkGoal(s.v);
    const preset=s.id==='numbers'?L.numberPreset(s.v):null;
    if(preset)return b+' rette hovudtal'+(preset.extraPool?' + '+preset.extraCount+(preset.extraCount===1?' rett ':' rette ')+preset.extraLabel.toLowerCase():'');
    return {bowl:c===1?'raud kule':'to raude',bag:'raud kule',die:'få '+a,dice:'sum '+b,coin:'kron',
      wheel:'raud',monty:'byte vinn',cards:a===1?'hjarter':'to hjarter',shuffle:'same rekkje',numbers:'alle rette'}[s.id];
  }
  function dataPanel(s){
    const {n,hits,bins,extraBins}=s.data;
    const preset=s.id==='numbers'?L.numberPreset(s.v):null;
    const t=el('table','vp-data-table'),head=el('tr');
    head.append(el('th','','Utfall'),el('th','','Tal'),el('th','','Del'));
    t.append(head);
    function add(name,num){
      const r=el('tr');
      r.append(el('td','',name),el('td','',L.fmt(num)),el('td','',n?L.percent(num/n):'–'));t.append(r);
    }
    add(event(s),hits);add(s.id==='monty'?'Bli vinn':'Ikkje treff',n-hits);
    if(preset){
      t.prepend(el('caption','','Fordeling etter rette hovudtal og '+preset.extraLabel.toLowerCase()));
      for(const main of range(s.v[1]+1))for(const extra of range(preset.extraCount+1)){
        const key=main+'+'+extra;
        if(preset.extraPool||main<s.v[1]||extra===0)
          add(main+' + '+extra+' rette',extraBins[key]||0);
      }
    }else if(['die','dice','wheel','numbers','shuffle'].includes(s.id)){
      const [a,b]=s.v;
      t.append(Object.assign(el('caption'),{textContent:'Treff og fordeling av utfall'}));
      const outcomes={die:6,dice:a+5,wheel:3,numbers:b+1,shuffle:a+1}[s.id];
      for(const i of range(outcomes)){
        const key=s.id==='die'?i+1:s.id==='dice'?i+2:i;
        add(s.id==='wheel'?['Raud','Blå','Gul'][i]:s.id==='shuffle'?i+' på same plass':s.id==='numbers'?i+(i===1?' rett':' rette'):key,bins[key]||0);
      }
    }
    const content=box('lab-panel',n>1?L.graph(s):p('Grafen kjem etter to forsøk.'),t);
    if(s.id==='walk')content.prepend(L.walkChart(s));
    const bars=L.bars(s.id==='dice'?{...s,change:([,goal])=>s.explore(goal)}:s);if(bars)content.append(bars);
    if(s.show){
      if(['bowl','cards'].includes(s.id)){
        const tree=L.tree(s);if(tree)content.append(tree);
      }
      if(['shuffle','numbers'].includes(s.id))content.append(L.scaling(s));
      else content.append(L.hundred(s.model.p));
    }
    return fold('Graf og tabell',content);
  }
  function shareSetup(slots,count){
    const cfg=slots.map(s=>[s.id,s.v,s.show&&s.id!=='bag']);
    return 'tavle-'+encodeURIComponent(JSON.stringify([1,cfg,count]));
  }
  L.desk={event,dataPanel,starter,titles,shareSetup};
  L.decodeBoard=decode;
})(Lab);
