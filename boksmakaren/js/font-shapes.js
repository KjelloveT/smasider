(function(root){
  'use strict';
  const fontMap=new Map(), cache=new WeakMap();
  const parseBuffer=(bytes)=>root.opentype.parse(bytes);
  const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer;
  for(const [id,base64] of window.BoxFontData||[]){
    fontMap.set(id,{id,name:id==='DejaVuSans'?'DejaVu Sans':'DejaVu Serif Bold',base64,font:null});
  }
  const styles = new Map([
    ['Condensed', { name: 'Smal blokkskrift', base: 'DejaVuSans', stretch: .63, slant: 0 }],
    ['Slanted', { name: 'Skrå antikva', base: 'DejaVuSerif-Bold', stretch: .93, slant: -.26 }]
  ]);
  function resolve(id){
    const f=fontMap.get(id||'DejaVuSans');
    if(f && !f.font)f.font=parseBuffer(decode(f.base64));
    return f?.font;
  }
  function add(buffer, preferred){
    if(buffer.byteLength>8000000)throw Error('Skriftfila er for stor.');
    const font=parseBuffer(buffer);
    const names=font.names||{}, family=names.preferredFamily?.en||names.fontFamily?.en;
    const full=names.fullName?.en || family || Object.values(names.fullName||{})[0];
    const id='local:'+ (names.postScriptName?.en||full||preferred);
    const name=full||preferred;
    if(!name||!font.supported)throw Error('Ukjend eller ustøtta skrift.');
    fontMap.set(id,{font,id,name:String(name).slice(0,90)});return id;
  }
  function commands(item){
    if(!Number.isFinite(item.size)||item.size<=0)return null;
    const text=item.text.trim();
    if(item.font==='Stencil') return root.BoxStencil(text,item.size);
    const style=styles.get(item.font);
    const font=resolve(style?.base ?? item.font);
    if(!font && item.outline?.font===item.font && item.outline.text===text){
      const {size,shape}=item.outline, scale=item.size/size;
      return {...shape,w:shape.w*scale,h:shape.h*scale,paths:map(shape.paths,(x,y)=>[x*scale,y*scale])};
    }
    if(!font||!text||Array.from(text).some(c=>c!==' '&&(!font.charToGlyphIndex(c)||/\p{C}/u.test(c))))return null;
    let records=cache.get(font);
    if(!records){records=new Map();cache.set(font,records);}
    const exactStyle=style&&item.wideText===true;
    const key=item.size+'|'+text+'|'+(style ? item.font+'|'+Boolean(exactStyle) : '');
    if(records.has(key))return records.get(key);
    let raw,rect;
    try {
      const path=font.getPath(text,0,0,item.size,{kerning:true,features:{liga:false,rlig:false}});
      raw=path.commands;
      if(exactStyle) {
        for(const command of raw) {
          for(const [x,y] of [['x','y'],['x1','y1'],['x2','y2']]) {
            if(x in command) command[x]=command[x]*style.stretch+command[y]*style.slant;
          }
        }
      }
      rect=path.getBoundingBox();
    } catch { return null; }
    const {x1,y1,x2,y2}=rect;
    if(!raw.length||![x1,y1,x2,y2].every(Number.isFinite)||x2<=x1||y2<=y1)return null;
    const cx=(x1+x2)/2,cy=(y1+y2)/2;
    const paths=[];
    let path=[];
    for(const cmd of raw){
      const {type,x,y,x1,y1,x2,y2}=cmd;
      if(type==='M'){path=[];paths.push(path);}
      if(type==='Q')path.push(['Q',x1-cx,y1-cy,x-cx,y-cy]);
      else if(type==='C')path.push(['C',x1-cx,y1-cy,x2-cx,y2-cy,x-cx,y-cy]);
      else if(type==='Z')path.push(['Z']);
      else if(type==='M'||type==='L')path.push([type,x-cx,y-cy]);
    }
    if(records.size>100)records.clear();
    const result=style&&!exactStyle ? {
      w:(x2-x1)*style.stretch+(y2-y1)*Math.abs(style.slant),h:y2-y1,
      paths:map(paths,(x,y)=>[x*style.stretch+y*style.slant,y])
    } : {w:x2-x1,h:y2-y1,paths};
    records.set(key,result);
    return result;
  }
  const map=(paths,m)=>paths.map(path=>path.map(([op,...v])=>[op,...v.flatMap((a,i)=>i%2?[]:m(a,v[i+1]))]));
  const svg=paths=>paths.flat().map(([op,...v])=>op+v.map(n=>Math.round(n*1e4)/1e4).join(' ')).join(' ');
  const onPanel=(o,r=commands(o))=>{
    return r?map(r.paths,(x,y)=>[x+o.x,y+o.y]):[];
  };
  root.BoxFonts={commands,map,svg,onPanel,add,options:()=>[...fontMap.values()].filter(font=>!font.id.startsWith('local:')).map(({id,name})=>({id,name})).concat(
    [...styles].map(([id,{name}])=>({id,name})),{id:'Stencil',name:'Sjablong'},
    [...fontMap.values()].filter(font=>font.id.startsWith('local:')).map(({id,name})=>({id,name})))};
})(globalThis);
