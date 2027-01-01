(function () {
  'use strict';
  const id = 'kludre_klodrian';
  const get = name => document.getElementById(name);
  // Sprite index, name, cost, centre x/y and width relative to the reef.
  const stock = [
    [6,'Tare',2,14,64,15], [4,'Korall',4,32,52,16],
    [2,'Krabbe',5,41,72,12], [7,'Krukke',6,25,68,11],
    [5,'Vifte',8,46,34,17], [10,'Gullfisk',10,83,29,12],
    [8,'Musling',12,62,70,12], [3,'Sjøhest',14,71,40,12],
    [9,'Krystall',16,60,36,13], [11,'Lykt',20,50,53,7]
  ];
  const read = () => {
    const data = VyrdepilStorage.getGameState(id);
    return {version:1, pearls: Number.isSafeInteger(data?.pearls) ? data.pearls : 0,
      owned:stock.filter(([key]) => Array.isArray(data?.owned) && data.owned.includes(key)).map(x=>x[0]),
      hidden:Array.isArray(data?.hidden) ? data.hidden : []};
  };
  let offset = 0, timeout;
  function message(text) {
    clearTimeout(timeout);
    get('receipt').textContent = text;
    timeout = setTimeout(()=>{get('receipt').textContent = '';},3200);
  }
  function sprite(key) {
    const icon = Vy.el('i','sprite');
    icon.style.backgroundPosition = (key%4*100/3)+'% '+Math.floor(key/4)*50+'%';
    icon.setAttribute('aria-hidden','true');
    return icon;
  }
  function select([key,name,cost]) {
    const data = read();
    const owned = data.owned.includes(key);
    const hidden = data.hidden.includes(key);
    if (!owned && cost > data.pearls) {
      message('Du manglar '+(cost-data.pearls)+' til '+name.toLowerCase()+'.');
      return;
    }
    if (!owned) {
      data.pearls -= cost;
      data.owned.push(key);
    } else if (hidden) data.hidden = data.hidden.filter(n=>n!==key);
    else data.hidden.push(key);
    VyrdepilStorage.setGameState(id,data);
    render();
    message(name + (!owned ? ' er kjøpt!' : hidden ? ' er på revet.' : ' er pakka bort.'));
    get('items').querySelector('[data-key="'+key+'"]').focus({preventScroll:true});
  }
  function render() {
    const data = read();
    const count = get('sea').clientWidth < 620 ? 2 : 4;
    offset = Math.max(0,Math.min(offset, stock.length-count));
    get('balance').replaceChildren(KludreReward.amount(data.pearls));
    get('garden').replaceChildren();
    get('items').replaceChildren();
    get('left').disabled = !offset;
    get('right').disabled = offset+count >= stock.length;
    stock.forEach((item,i)=>{
      const [key,name,cost,x,y,w] = item;
      const owned = data.owned.includes(key);
      const placed = owned && !data.hidden.includes(key);
      if (placed) {
        const icon = sprite(key);
        icon.classList.add('placed','item'+key);
        Object.assign(icon.style,{left:x+'%',top:y+'%',width:w+'%'});
        get('garden').append(icon);
      }
      if (i<offset || i>=offset+count) return;
      const button = Vy.el('button','vp-button');
      button.dataset.key = key;
      const action = owned ? placed ? 'Ta bort' : 'Set fram' : 'Kjøp · '+cost;
      button.append(sprite(key),Vy.el('b','',name),owned ? Vy.el('small','',action) : KludreReward.amount(cost));
      button.classList.toggle('vp-button--positive',placed);
      button.setAttribute('aria-label',name+', '+action+(owned ? '' : ' perler'));
      button.onclick = () => select(item);
      get('items').append(button);
    });
  }
  for (const [button,dir] of [['left',-1],['right',1]]) {
    get(button).onclick = () => {
      offset += dir*get('items').childElementCount;
      render();
      message('Varer '+(offset+1)+'–'+(offset+get('items').childElementCount)+' av '+stock.length);
    };
  }
  new ResizeObserver(()=>{if (!get('home').hidden) render();}).observe(get('sea'));
  window.KludreShop = {
    earn(amount) {
      const data = read();
      data.pearls += amount;
      VyrdepilStorage.setGameState(id,data);
    },
    open() {
      offset = 0;
      message('Kjøp pynt med perler. Du kan setje ho fram att gratis.');
      render();
    }
  };
})();
