(function (root) {
  'use strict';

  // Seven rows of five cells. Each open slot leaves a bridge around its entire perimeter.
  const rows = {
    A:'ehhvh hh', B:'uhhuhhu', C:'ehggghe', D:'uhhhhhu', E:'vgguggv', F:'vgguggg',
    G:'ehgnhhe', H:'hhhvhhh', I:'v44444v', J:'7222iic', K:'hikokk i', L:'ggggggv',
    M:'hrlhhhh', N:'hpljhhh', O:'ehhhhhe', P:'uhhuggg', Q:'ehhhlid', R:'uhhukih',
    S:'ehgeohe', T:'v444444', U:'hhhhhh e', V:'hhhhha4', W:'hhhhlrh', X:'hha4ahh',
    Y:'hhha444', Z:'v1248gv', Æ:'fko uook', Ø:'ehjlqhe', Å:'4aehvhh',
    0:'ehjlqhe', 1:'4c4444e', 2:'eh1248v', 3:'u11e11u', 4:'26aivu2', 5:'vggu11u',
    6:'egguhhe', 7:'v124888', 8:'ehhehhe', 9:'ehhf11e',
    '-':'000v000', '.':'0000044', ':':'0440440', '!':'4444404', '?':'eh12404'
  };

  function stencil(text, size) {
    const chars = [...text.trim().toLocaleUpperCase('nn-NO')];
    if (!chars.length || chars.some(char => char !== ' ' && !Object.hasOwn(rows,char))) return null;
    const cells = [];
    chars.forEach((char, index) => {
      if (char === ' ') return;
      const glyph = rows[char].replaceAll(' ','');
      let active = new Map();
      for (let y=0;y<7;y++) {
        const mask = parseInt(glyph[y],32);
        const next = new Map();
        for (let x=0;x<5;) {
          if (!(mask & (16 >> x))) { x++; continue; }
          const start=x;
          while (x<5 && mask & (16 >> x)) x++;
          const key=[start,x].join('-');
          const cell=active.get(key) ?? [index*6+start,y,index*6+x,y+1];
          if (!active.has(key)) cells.push(cell);
          cell[3]=y+1;
          next.set(key,cell);
        }
        active=next;
      }
    });
    const gap=.14;
    const left=Math.min(...cells.map(cell=>cell[0]))+gap, right=Math.max(...cells.map(cell=>cell[2]))-gap;
    const top=Math.min(...cells.map(cell=>cell[1]))+gap, bottom=Math.max(...cells.map(cell=>cell[3]))-gap;
    const unit=size/7, dx=(left+right)/2, dy=(top+bottom)/2;
    const paths=cells.map(([x,y,right,bottom])=>{
      const a=(x+gap-dx)*unit, b=(y+gap-dy)*unit;
      const c=(right-gap-dx)*unit, d=(bottom-gap-dy)*unit;
      return [['M',a,b],['L',c,b],['L',c,d],['L',a,d],['Z']];
    });
    return {w:(right-left)*unit,h:(bottom-top)*unit,paths};
  }

  root.BoxStencil = stencil;
})(window);
