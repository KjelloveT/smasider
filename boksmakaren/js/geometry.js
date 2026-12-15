(function (root) {
  'use strict';
  const W = 400, D = 300, M = 8, GAP = 4;
  const defaults = { length: 120, width: 80, height: 55, thickness: 3, kerf: 0, clearance: .4, lid: true, jointFit: 0, capHeight: 12, capClearance: .8 };
  const rect = (w,h) => [[0,0],[w,0],[w,h],[0,h]];
  function clean(points) {
    const a = points.filter((p,i) => !i || p[0] !== points[i-1][0] || p[1] !== points[i-1][1]);
    return a.filter((p,i) => {
      const b = a[(i+a.length-1)%a.length], c = a[(i+1)%a.length];
      return !(p[0] === b[0] && p[0] === c[0] || p[1] === b[1] && p[1] === c[1]);
    });
  }
  // Starts at floor level for both mating panels: one occupies each corner band.
  function edge(x, dir, joinH, height, t, phase, fit) {
    const count = Math.max(3, Math.round(joinH / Math.max(7, 2.8*t)));
    const band = joinH/count;
    const shift = i => (i+phase)%2 ? x+dir*t : x;
    const p=[[shift(0),0]];
    for(let i=1;i<count;i++){
      const at=i*band+(shift(i-1)===x?1:-1)*fit/4;
      p.push([shift(i-1),at],[shift(i),at]);
    }
    p.push([shift(count-1),joinH]);
    if(height>joinH) p.push([x,joinH],[x,height]);
    return p;
  }
  // Reserve solid corners; the wall fingers and floor sockets share these ranges.
  function floorFingers(span,t) {
    const margin=Math.max(2*t,6), inside=span-2*margin;
    const target=Math.max(7,2.4*t);
    let count=Math.max(1,Math.floor(inside/target));
    if(count%2===0) count--;
    const step=inside/count;
    const fingers=[];
    for(let i=0;i<count;i+=2) fingers.push([margin+i*step,margin+(i+1)*step]);
    return fingers;
  }
  function steps(ranges, depth, point) {
    return ranges.flatMap(([a,b])=>[point(a,0),point(a,depth),point(b,depth),point(b,0)]);
  }
  function floorShape(x,y,t,all=true,fit=0) {
    const slots=w=>floorFingers(w,t).map(([a,b])=>[a+fit/2,b-fit/2]);
    return clean([[0,0],...steps(slots(x),t,(s,d)=>[s,d]),[x,0],
      ...(all?steps(slots(y),t,(s,d)=>[x-d,s]):[]),[x,y],
      ...(all?steps(slots(x),t,(s,d)=>[x-s,y-d]):[]),[0,y],
      ...(all?steps(slots(y),t,(s,d)=>[d,y-s]):[])]);
  }
  function floorTestWall(w,h,t) {
    return clean([[0,0],...steps(floorFingers(w,t),-t,(s,d)=>[s,d]),[w,0],[w,h],[0,h]]);
  }
  function wall(w,h,joinL,joinR,t,phase,grip,floor=true,fit=0) {
    const r=edge(w,-1,joinR,h,t,phase,fit), l=edge(0,1,joinL,h,t,phase,fit).reverse();
    const mid=w/2, half=Math.min(11,(w-2*t)/5);
    const notch=grip ? [[mid+half,h],[mid+half,h-5],[mid-half,h-5],[mid-half,h]] : [];
    const foot=floor?steps(floorFingers(w,t),-t,(s,d)=>[s,d]):[];
    return clean([...r,...notch,...l,...foot]);
  }
  function offset(poly, delta) {
    if(!delta) return poly;
    // Contours are counterclockwise in the model's coordinate space.
    const normal = (a,b) => [Math.sign(b[1]-a[1]),-Math.sign(b[0]-a[0])];
    return poly.map((p,i)=>{
      const a=normal(poly.at(i-1),p), b=normal(p,poly[(i+1)%poly.length]);
      return [p[0]+delta*(a[0]+b[0]),p[1]+delta*(a[1]+b[1])];
    });
  }
  function part(id,name,p,kerf) {
    const cut=offset(p,kerf/2);
    const xs=cut.map(q=>q[0]), ys=cut.map(q=>q[1]);
    const x=Math.min(...xs), y=Math.min(...ys);
    return { id,name, nominal:p, w:Math.max(...xs)-x,h:Math.max(...ys)-y, points:cut.map(q=>[q[0]-x,q[1]-y]) };
  }
  function make(v) {
    const {length:L,width:B,height:H,thickness:t,kerf:k,clearance:c,jointFit:fit,capHeight:capH,capClearance:capC}={...defaults,...v};
    const mode=v.mode??(v.lid===false?'open':'slide'), lid=mode==='slide', cap=mode==='cap', hinged=mode==='hinge';
    if(![L,B,H,t,k,c].every(Number.isFinite)) throw Error('Fyll ut alle måla.');
    if(L<30 || L>390 || B<30 || B>390 || H<20 || H>390) throw Error('Lengd og breidd må vere 30–390 mm, og høgda 20–390 mm.');
    if(t<2 || t>8) throw Error('Mål platetjukkleiken. Prøveutgåva støttar 2–8 mm.');
    if(k<0 || k>1 || c<.15 || c>1.5) throw Error('Bruk skjerebreidd 0–1 mm og lokklaring 0,15–1,5 mm.');
    if(!Number.isFinite(fit)||fit<0||fit>.3) throw Error('Bruk fugestramming frå 0 til 0,30 mm.');
    if(cap && (!Number.isFinite(capH)||!Number.isFinite(capC)||capH<8||capH>Math.min(30,H+t)||capC<.3||capC>3))
      throw Error('Bruk 8–30 mm lokkant, ikkje høgare enn boksen, og 0,3–3 mm lokklaring.');
    const x=L+2*t,y=B+2*t, rail=Math.max(t,4);
    const low=H+rail, top=lid ? low+t+c+rail : H, front=lid ? low : H;
    const a=[
      ['base','Botn med fingerfuger',floorShape(x,y,t,true,fit)],
      ['side-a','Langside A',wall(x,top,front,top,t,0,false,true,fit)],
      ['side-b','Langside B',wall(x,top,front,top,t,0,false,true,fit)],
      ['front','Framside',wall(y,front,front,front,t,1,lid,true,fit)],
      ['back','Bakside',wall(y,top,top,top,t,1,false,true,fit)]
    ];
    if(lid) {
      a.push(['lid','Skyvelok',rect(L+t-c,B-c)]);
      for(let i=1;i<=4;i++) a.push(['rail-'+i,i<3?'Støttelist '+i:'Haldelist '+(i-2),rect(L,rail)]);
    }
    const capW=x+2*t+capC, capD=y+2*t+capC;
    if(hinged) a.push(['lid','Lok til lause hengsler',rect(x,y)]);
    if(cap){
      a.push(['lid','Topplate til loket',floorShape(capW,capD,t,true,fit)]);
      for(const [i,w] of [capW,capW,capD,capD].entries()){
        a.push(['cap-'+(i+1),i<2?'Langkant til loket '+(i+1):'Kortkant til loket '+(i-1),
          wall(w,capH,capH,capH,t,i<2?0:1,false,true,fit)]);
      }
    }
    return {mode,hinged,jointFit:fit,kerf:k,cap,capHeight:capH,capClearance:capC,capInside:cap?[x+capC,y+capC]:null,
      bodyOutside:[x,y,top+t], parts:a.map(([id,name,p])=>part(id,name,p,k)), outside:cap?[capW,capD,top+2*t]:[x,y,top+t+(hinged?t:0)],
      inside:[L,B,H], rail, gap:t+c, front, top, thickness:t, lid, clearance:c};
  }
  function coupon(v) {
    const m=make(v), t=v.thickness, k=v.kerf, H=27, fit=m.jointFit;
    const a=[
      ['coupon-a','Hjørnefuge A',wall(55,H,H,H,t,0,false,false,fit)],
      ['coupon-b','Hjørnefuge B',wall(55,H,H,H,t,1,false,false,fit)],
      ['floor-test','Botnprøve',floorShape(58,23,t,false,fit)],
      ['floor-wall-test','Veggprøve til botnen',floorTestWall(58,16,t)]
    ];
    if(m.lid) a.push(['rail-test','Veggbit',rect(50,27)],['rail-low','Støttelist',rect(50,m.rail)],
      ['rail-top','Haldelist',rect(50,m.rail)],['lid-test','Lokbit',rect(42,22)]);
    return a.map(([id,name,p])=>part(id,name,p,k));
  }
  function pack(input) {
    const orientations=p=>[{w:p.w,h:p.h,rotate:false},{w:p.h,h:p.w,rotate:true}];
    const ordered=[...input].sort((a,b)=>b.w*b.h-a.w*a.h || Math.max(b.w,b.h)-Math.max(a.w,a.h));
    const sheets=[];
    for(const p of ordered) {
      const fits=orientations(p).filter(q=>q.w<=W-2*M && q.h<=D-2*M);
      if(!fits.length) throw Error(`${p.name} får ikkje plass på ei 400 × 300 mm plate med 8 mm kantmargin. Prøv mindre mål.`);
      const candidates = [];
      sheets.forEach((s,si)=>{
        s.rows.forEach((row,ri)=>fits.forEach(q=>{
          if(q.h<=row.h+1e-8 && row.x+q.w<=W-M) candidates.push({si,ri,q,cost:row.h-q.h});
        }));
        fits.forEach(q=>{if(s.y+q.h<=D-M) candidates.push({si,ri:-1,q,cost:1000+q.h});});
      });
      candidates.sort((a,b)=>a.cost-b.cost);
      const choice=candidates[0] || {si:sheets.length,ri:-1,q:[...fits].sort((a,b)=>a.h-b.h)[0]};
      const s=sheets[choice.si] || (sheets[choice.si]={rows:[],placed:[],y:M});
      const q=choice.q;
      const row=choice.ri<0 ? {x:M,y:s.y,h:q.h} : s.rows[choice.ri];
      if(choice.ri<0){s.rows.push(row);s.y+=q.h+GAP;}
      const points=p.points.map(([x,y])=>q.rotate?[row.x+p.h-y,row.y+x]:[row.x+x,row.y+y]);
      s.placed.push({...p,...q,x:row.x,y:row.y,points});
      row.x+=q.w+GAP;
    }
    return sheets.map(s=>s.placed);
  }
  function pdf(sheets) {
    const f=mm=>(mm*72/25.4).toFixed(7);
    const pageIds=sheets.map((_,i)=>3+2*i);
    const objects=[
      '<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /PrintScaling /None >> >>',
      `<< /Type /Pages /Count ${sheets.length} /Kids [${pageIds.map(i=>i+' 0 R').join(' ')}] >>`
    ];
    const trace=points=>points.map(([x,y],n)=>`${f(x)} ${f(D-y)} ${n?'l':'m'}`).join('\n')+'\nh\n';
    const contour=points=>trace(points).slice(0,-1)+' S\n';
    const textTrace=paths=>paths.map(path=>{
      let prev;
      const pt=(x,y)=>f(x)+' '+f(D-y);
      return path.map(([op,...v])=>{
        if(op==='Z')return 'h';
        const endpoint=v.slice(-2);
        let line;
        if(op==='Q'){
          const [x,y]=prev,[cx,cy,ex,ey]=v;
          line=pt((x+2*cx)/3,(y+2*cy)/3)+' '+pt((ex+2*cx)/3,(ey+2*cy)/3)+' '+pt(ex,ey)+' c';
        } else if(op==='C') line=pt(v[0],v[1])+' '+pt(v[2],v[3])+' '+pt(v[4],v[5])+' c';
        else line=pt(...endpoint)+(op==='M'?' m':' l');
        prev=endpoint;
        return line;
      }).join('\n')+'\n';
    }).join('');
    const hex=text=>Array.from(text,c=>c.charCodeAt(0).toString(16).padStart(2,'0')).join('');
    sheets.forEach((parts,i)=>{
      const marks=parts.flatMap(p=>p.marks||[]);
      const lettering=marks.map(({text,size,origin:[x,y],east:[a,b],north:[c,d]})=>
        `BT /F1 ${f(size)} Tf ${a} ${-b} ${c} ${-d} ${f(x)} ${f(D-y)} Tm <${hex(text)}> Tj ET\n`).join('');
      const fills=parts.flatMap(p=>p.fills||[]).map(paths=>paths.map(trace).join('')+'f*\n').join('');
      const letters=parts.flatMap(p=>p.letters||[]);
      const black=letters.filter(p=>p.mode!=='vector').map(p=>textTrace(p.paths)+'f\n').join('');
      const blue=letters.filter(p=>p.mode==='vector').map(p=>textTrace(p.paths)+'S\n').join('');
      const width=f(.025)+' w\n0 j\n';
      const s=(lettering||fills||black?'0 g\n'+lettering+fills+black:'')+
        (blue?'0 0 1 RG\n'+width+blue:'')+'1 0 0 RG\n'+width+
        parts.flatMap(p=>p.patternCuts||[]).map(contour).join('')+
        parts.flatMap(p=>p.cuts||[]).map(contour).join('')+parts.map(p=>contour(p.points)).join('');
      objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${f(W)} ${f(D)}] /Resources << ${marks.length ? '/Font << /F1 << /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >> >>' : ''} >> /Contents ${pageIds[i]+1} 0 R >>`,
        `<< /Length ${s.length} >>\nstream\n${s}endstream`);
    });
    let out='%PDF-1.6\n'; const offsets=[];
    objects.forEach((o,i)=>{offsets.push(out.length);out+=`${i+1} 0 obj\n${o}\nendobj\n`;});
    const start=out.length;
    out+=`xref\n0 ${objects.length+1}\n0000000000 65535 f \n`;
    offsets.forEach(o=>{out+=String(o).padStart(10,'0')+' 00000 n \n';});
    return out+`trailer\n<< /Size ${objects.length+1} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`;
  }
  const api={W,D,M,GAP,defaults,make,coupon,pack,pdf};
  if(typeof module==='object') module.exports=api;
  else root.BoxGeometry=api;
})(globalThis);
