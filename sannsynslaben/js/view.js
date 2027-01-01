(function(L){
  'use strict';
  const el=Vy.el;
  function box(cls,...children){
    const node=el('div',cls);
    node.append(...children.filter(x=>x!=null));
    return node;
  }
  const row=(...c)=>box('lab-row',...c);
  const panel=(...c)=>box('vp-panel vp-panel--plain lab-panel',...c);
  const p=t=>el('p','',t);
  const h=t=>el('h2','',t);
  const bold=t=>el('strong','',t);
  function button(title,fn,style='',label){
    const b=el('button','vp-button '+(style?'vp-button--'+style:''),title);
    b.type='button';
    if(label)b.setAttribute('aria-label',label);
    b.onclick=fn;
    return b;
  }
  L.homeLink=function(onHome){
    const link=el('a','lab-brand'),logo=el('img');
    link.href='#tavle';
    link.setAttribute('aria-label','Sannsynslaben – framside');
    logo.alt='';logo.src='../_resources/vyrdepil-design/logos/sannsynslaben-mala.png';
    link.append(logo,bold('Sannsynslaben'));
    if(onHome)link.onclick=e=>{
      if(e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
      e.preventDefault();onHome();
    };
    return link;
  };
  function art(id){
    const img=el('img','lab-art');
    img.alt='';
    img.src='art/'+id+'.png';
    return img;
  }
  function fold(title,...children){
    const d=el('details','vp-accordion');
    d.append(el('summary','',title),box('vp-content lab-panel',...children));
    return d;
  }
  function slider(label,value,max,fn,unit=' %',min=0){
    const wrap=el('label','vp-field');
    const input=el('input'),out=bold(value+unit);
    Object.assign(input,{type:'range',min,max,value});
    input.setAttribute('aria-label',label);
    input.oninput=()=>{out.textContent=input.value+unit;};
    input.onchange=()=>fn(+input.value);
    wrap.append(row(label,out),input);
    return wrap;
  }
  // Keep Norwegian notation even in browsers with a reduced locale database.
  const groupDigits=text=>text.replace(/\B(?=(\d{3})+(?!\d))/g,'\u00a0');
  function fmt(n,places=4){
    const [whole,part]=Number(n).toFixed(places).split('.');
    const decimals=part?.replace(/0+$/,'');
    return groupDigits(whole)+(decimals?','+decimals:'');
  }
  function scientific(value){
    const [mantissa,exponent]=value.toExponential(3).split('e');
    return mantissa.replace('.',',')+' × 10'+exponent.replace('+','').replace(/[-\d]/g,
      ch=>ch==='-'?'⁻':'⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(ch)]);
  }
  function percent(p){
    if(p>0 && p<0.000001)return '≈ '+(p<1e-8?scientific(100*p):fmt(100*p,6))+' %';
    if(p<1 && p>0.999999)return '> 99,9999 %';
    return (Math.abs(Math.round(p*1e6)-p*1e6)>1e-8?'≈ ':'')+fmt(100*p)+' %';
  }
  function fraction(t){
    return groupDigits(t.raw+(t.simple!==t.raw?' = '+t.simple:''));
  }
  function line(p){
    const track=box('probability');
    const marker=el('i');
    marker.style.left=p*100+'%';
    track.append(marker);
    return box('scale',track,box('ends','0 %',el('span','','100 %')));
  }
  function hundred(p){
    const grid=box('hundred');
    grid.setAttribute('role','img');
    grid.setAttribute('aria-label','Hundrerutenett med '+percent(p)+' markert');
    for(let i=0;i<100;i++){
      const cell=box('cell'), part=box('part');
      part.style.width=Math.min(100,Math.max(0,(100*p-i)*100))+'%';
      cell.append(part);
      grid.append(cell);
    }
    return grid;
  }
  Object.assign(L,{el,box,row,panel,p,h,bold,button,art,fold,slider,fmt,scientific,percent,fraction,line,hundred});
})(Lab);
