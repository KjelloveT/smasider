(function(L){
  'use strict';
  const {range,randomInt,ratio}=L;
  const routes=[
    ['pose','Posedetektiven','Bruk fleire seriar til å anslå innhaldet i ein pose.','telje raude og lese ein brøk','bag'],
    ['trekk','Den lange trekkjeturen','Følg tre trekk med og utan tilbakelegging.','finne ut kva som blir att etter eitt trekk','bowl'],
    ['galton','Galtonbrettet','Følg ei kule og tel vegar mellom pinnane.','lese ei rekkje med høgre og venstre','coin'],
    ['skeiv','Skeive kast','Bygg ein mynt og ein terning med ulike vekter.','samanlikne delar av ein heil','die'],
    ['sektor','Hjulet som lurer deg','Finn samla vinkel når ein farge kjem fleire gonger.','kjenne att ein heil og ein halv sirkel','wheel'],
    ['verkstad','Rettferdig verkstad','Lag spelereglar der to lag får like mange poeng i snitt.','forstå brøk og poeng per treff','wheel'],
    ['grein','Greinbyggjaren','Bygg eit tre og summer vegar som gir treff.','gonge saman to brøkar','bowl'],
    ['overlapp','Og, eller, begge','Sorter utfall som passar til fleire krav.','kjenne att partal og talpar','dice'],
    ['vert','Verten endrar reglane','Kva skjer når verten kan røpe premien?','kjenne dørmysteriet med tre dører','monty'],
    ['alarm','Falsk alarm','Finn sanne og falske varsel frå ein kontrollmaskin.','finne prosent av ei gruppe','numbers'],
    ['dag','Bursdagsmysteriet','Sjå etter like dagar i små og store grupper.','finne den motsette hendinga','numbers'],
    ['sjeldan','Sjeldnare enn du trur','Skil mellom venta tal treff og ein garanti.','skilje utval frå rekkjefølgjer','shuffle']
  ].map(([key,name,about,before,art],i)=>({key,name,about,before,art,w:Math.floor(i/2),count:2}));
  for(let w=1;w<6;w++)routes.push({key:'oving'+(w+1),name:'Øv i '+L.worlds[w][0],w,count:8,practice:true});
  function parse(hash){
    const match=/^(tur|vis)-([a-z0-9]+)-([1-8])$/.exec(hash);
    if(!match)return null;
    const route=routes.find(r=>r.key===match[2]);
    if(!route||+match[3]>route.count)return null;
    return {route,num:+match[3],teacher:match[1]==='vis'};
  }
  function within(n,min,max){
    if(!Number.isInteger(n)||n<min||n>max)throw RangeError('Ugyldig verdi');
    return n;
  }
  function draws(red,total,replace,steps=3){
    within(total,steps,20);within(red,0,total);within(steps,1,3);
    const paths=[];
    function visit(labels,r,n,a,b){
      if(labels.length===steps){
        paths.push({labels,a,b});return;
      }
      for(const [colour,count] of [['R',r],['B',n-r]]){
        if(count)visit(labels+colour,r-(!replace&&colour==='R'?1:0),replace?n:n-1,a*count,b*n);
      }
    }
    visit('',red,total,1,1);
    return paths;
  }
  function galton(levels){
    within(levels,3,4);
    return range(2**levels).map(i=>{
      const turns=i.toString(2).padStart(levels,'0').split('').map(Number);
      return {turns,bin:turns.reduce((a,b)=>a+b,0)};
    });
  }
  function hosts(random){
    // Each prize location is paired with two equally likely host coin flips.
    return range(6).map(i=>{
      const prize=Math.floor(i/2)+1;
      const open=random||prize===1?2+i%2:5-prize;
      return {prize,open,result:prize===open?'Avbroten':prize===1?'Bli':'Byte'};
    });
  }
  function alarms(rate){
    within(rate,1,50);
    const bad=100*rate,good=10000-bad;
    return {bad,good,yes:bad*9/10,no:good/20};
  }
  function birthday(n,fixed=false){
    within(n,2,365);
    let different=1;
    for(let i=1;i<n;i++)different*=(365-(fixed?1:i))/365;
    return 1-different;
  }
  function wait(den,count){
    if(typeof den!=='bigint'||den<2n||typeof count!=='bigint'||count<1n)throw RangeError();
    return -Math.expm1(Number(count)*Math.log1p(-1/Number(den)));
  }
  function sample(weights){
    const total=weights.reduce((a,b)=>a+within(b,0,1000),0);
    within(total,1,1000);
    let n=randomInt(total);
    return weights.findIndex(w=>(n-=w)<0);
  }
  function accepts(value,expected){
    const raw=String(value).trim().replace(',','.');
    if(Array.isArray(expected)){
      const m=/^(\d{1,8})\s*\/\s*(\d{1,8})$/.exec(raw);
      return !!m&&+m[2]>0&&+m[1]*expected[1]===+m[2]*expected[0];
    }
    if(typeof expected==='string')return String(value).trim()===expected;
    return /^\d{1,9}(?:\.\d{1,8})?$/.test(raw)&&Number(raw)===expected;
  }
  function describe(a,b){
    const t=ratio(a,b);
    return L.fraction(t)+' '+(a*10000%b?'≈ ':'= ')+L.fmt(t.p)+' '+(a*1000000%b?'≈ ':'= ')+L.fmt(100*t.p)+' %';
  }
  L.paths={routes,parse,draws,galtonPaths:galton,hosts,alarms,birthday,wait,sample,accepts,describe};
})(Lab);
