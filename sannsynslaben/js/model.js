/* All trials start afresh. A draw within a trial may remove an object. */
(function (root) {
  'use strict';
  const names = {
    bowl: ['Kuler i skål','Kor stor er sjansen for raud?'],
    coin: ['Myntkast','Kjem det kron neste gong?'],
    die: ['Éin terning','Kor lenge må du vente på ein seksar?'],
    dice: ['To terningar','Kvifor kjem sju oftare enn to?'],
    wheel: ['Lukkehjul','Kan du lage eit rettferdig hjul?'],
    bag: ['Hemmeleg pose','Kva gøymer seg i posen?'],
    cards: ['Korttrekking','Kor mange hjarter er det att?'],
    monty: ['Dørmysteriet','Vil du byte dør eller bli ståande?'],
    shuffle: ['Stokk kort','Kan alle korta hamne på same plass?'],
    numbers: ['Trekkjemaskina','Kor sjeldan er alle rette?'],
    walk: ['Tilfeldig vandring','Kor mange vegar fører til same stad?']
  };
  const defaults = {
    bowl:[3,7,1,1], coin:[50], die:[6], dice:[6,7], wheel:[5,3,2],
    bag:[], cards:[1,0], monty:[3], shuffle:[3], numbers:[5,2], walk:[4,2,0]
  };
  const lotteryPresets=[
    {name:'Lotto med tilleggstal',values:[34,7,1],extraLabel:'Tilleggstal',extraCount:1},
    {name:'Vikinglotto',values:[48,6,2],extraLabel:'Vikingtal',extraCount:1,extraPool:5},
    {name:'Eurojackpot',values:[50,5,3],extraLabel:'Stjernetal',extraCount:2,extraPool:12}
  ];
  const numberPreset=v=>lotteryPresets.find(({values})=>values.length===v.length&&values.every((n,i)=>n===v[i]));
  const valid = (id,v) => {
    if(id==='numbers'&&Array.isArray(v)&&v.length===3)return !!numberPreset(v);
    if (!Object.hasOwn(defaults,id) || !Array.isArray(v) ||
        v.length !== defaults[id].length || !v.every(x=>Number.isInteger(x)&&x>=0)) return false;
    const [a,b,c,d]=v;
    switch(id){
      case 'bowl': return a+b>=1 && a+b<=20 && [1,2].includes(c) && d<=1 && (d===1 || c<=a+b);
      case 'walk': return a>=2 && a<=10 && b<=a && c<=1;
      case 'coin': return a<=100;
      case 'die': return a>=1 && a<=6;
      case 'dice': return [6,8].includes(a) && b>=2 && b<=6+a;
      case 'wheel': return a+b+c>0 && a+b+c<=36;
      case 'bag': return true;
      case 'cards': return [1,2].includes(a) && b<=1;
      case 'monty': return [3,10,100].includes(a);
      case 'shuffle': return a>=3 && a<=52;
      case 'numbers': return a>=3 && a<=34 && b>=1 && b<=Math.min(a,7);
    }
  };
  const pool=new Uint32Array(4096);
  let left=0;
  function randomInt(n){
    const limit=4294967296-4294967296%n;
    let value;
    do {
      if(!left){root.crypto.getRandomValues(pool);left=pool.length;}
      value=pool[--left];
    } while(value>=limit);
    return value%n;
  }
  function factorial(n){
    let product=1n;
    for(let i=2n;i<=n;i++) product*=i;
    return product;
  }
  function choose(n,k){
    return k<0 || k>n ? 0n : factorial(n)/(factorial(k)*factorial(n-k));
  }
  function gcd(a,b){return b?gcd(b,a%b):a;}
  function ratio(x,y){
    const a=BigInt(x), b=BigInt(y), g=gcd(a,b);
    return {raw:a+'/'+b, simple:(a/g)+'/'+(b/g),p:Number(a)/Number(b)};
  }
  function theory(id,v){
    const [a,b,c]=v;
    if(id==='numbers'){
      const preset=numberPreset(v);
      const extra=preset?.extraPool?choose(preset.extraPool,preset.extraCount):1n;
      return ratio(1,choose(a,b)*extra);
    }
    if(id==='shuffle') return ratio(1,factorial(a));
    if(id==='monty') return ratio(a-1,a);
    if(id==='walk') return ratio(choose(a,b),2**a);
    if(id==='coin') return ratio(a,100);
    if(id==='wheel') return ratio(a,a+b+c);
    if(id==='die') return ratio(1,6);
    if(id==='dice') return ratio(Math.min(6,b-1,7+a-b),6*a);
    const [red,total,count,replace]=population(id,v);
    const loss=replace?0:1;
    return count===1 ? ratio(red,total) : ratio(red*Math.max(0,red-loss),total*(total-loss));
  }
  function population(id,[a,b,c,d]){
    if(id==='cards') return [13,52,a,b];
    if(id==='bag') return [a,10,1,1];
    return [a,a+b,c,d];
  }
  function doors(n,first,rnd=randomInt){
    const prize=rnd(n);
    let other=prize;
    if(prize===first){
      other=rnd(n-1);
      if(other>=first)other++;
    }
    return {first,other,prize,hit:first!==prize};
  }
  const range=n=>Array.from({length:n},(_,i)=>i);
  function drawNumbers(pool,count,rnd){
    const deck=range(pool),cards=[];
    for(let i=0;i<count;i++)cards.push(deck.splice(rnd(deck.length),1)[0]);
    return cards;
  }
  function trial(id,v,rnd=randomInt){
    const [a,b,c]=v;
    if(id==='walk'){
      const turns=range(a).map(()=>rnd(2));
      const bin=turns.reduce((sum,x)=>sum+x,0);
      return {turns,bin,hit:bin===b};
    }
    if(id==='monty')return doors(a,rnd(a),rnd);
    if(id==='coin'||id==='wheel'){
      const x=rnd(id==='coin'?100:a+b+c);
      return {x,hit:x<a,bin:x<a?0:id==='coin'||x<a+b?1:2};
    }
    if(id==='die'||id==='dice'){
      const cards=[rnd(6)+1];
      if(id==='dice')cards.push(rnd(a)+1);
      const bin=cards[0]+(cards[1]||0);
      return {cards,bin,hit:bin===(b??a)};
    }
    if(id==='shuffle'){
      // Feed unbiased indices to the shared Fisher–Yates implementation.
      let size=a;
      const cards=root.Vy.shuffle(range(a),()=> (rnd(size)+0.5)/size--);
      const bin=cards.filter((x,i)=>x===i).length;
      return {cards,bin,hit:bin===a};
    }
    if(id==='numbers'){
      const preset=numberPreset(v);
      const cards=drawNumbers(a,b+(preset&&!preset.extraPool?1:0),rnd);
      const extra=preset?(preset.extraPool?drawNumbers(preset.extraPool,preset.extraCount,rnd):[cards.pop()]):[];
      const bin=cards.filter(x=>x<b).length;
      if(!preset)return {cards,bin,hit:bin===b};
      const extraMatches=extra.filter(x=>x<(preset.extraPool?preset.extraCount:b)).length;
      return {cards,bin,extra,extraMatches,hit:bin===b&&(!preset.extraPool||extraMatches===preset.extraCount)};
    }
    const [red,total,count,replace]=population(id,v);
    const cards=[rnd(total)];
    if(count===2){
      let next=rnd(total-(replace?0:1));
      if(!replace && next>=cards[0])next++;
      cards.push(next);
    }
    return {cards,hit:cards.every(x=>x<red)};
  }
  function series(){
    return {n:0,hits:0,bins:{},extraBins:{},recent:[],points:[],last:null};
  }
  function record(s,t){
    s.n++;
    if(t.hit)s.hits++;
    if(t.bin!=null)s.bins[t.bin]=(s.bins[t.bin]||0)+1;
    if(t.extraMatches!==undefined){
      const key=t.bin+'+'+t.extraMatches;
      s.extraBins[key]=(s.extraBins[key]||0)+1;
    }
    s.last=t;
    s.recent.push(t.hit);
    if(s.recent.length>20)s.recent.shift();
    if(s.n<=100 || s.n%Math.pow(10,Math.max(0,Math.floor(Math.log10(s.n))-1))===0)
      s.points.push([s.n,s.hits/s.n]);
  }
  // Building tasks describe the composition, regardless of draws per trial.
  function matchesTarget(id,v,[num,den]){
    const total=id==='bowl'?v[0]+v[1]:v[0]+v[1]+v[2];
    return total>0 && v[0]*den===total*num;
  }
  root.Lab={lotteryPresets,numberPreset,matchesTarget,names,defaults,valid,randomInt,factorial,choose,theory,ratio,population,doors,range,trial,series,record};
})(globalThis);
