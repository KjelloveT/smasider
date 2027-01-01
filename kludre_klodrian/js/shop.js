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
    [9,'Krystall',16,60,36,13], [11,'Lykt',20,50,53,7],
    [12,'Sjøstjerne',25,25,71,9], [13,'Blekksprut',40,43,57,12],
    [14,'Blå vase',60,15,65,10], [15,'Lyskorall',90,83,62,15],
    [16,'Skjelpadde',125,67,44,13], [17,'Skattekiste',200,54,68,13],
    [18,'Manet',350,9,42,10], [19,'Delfin',500,84,26,17],
    [22,'Gullkrone',750,30,36,7], [21,'Blåkval',1000,49,32,19],
    [23,'Havperle',1500,68,68,12], [20,'Havslott',2500,28,55,16]
  ];
  const read = () => {
    const data = VyrdepilStorage.getGameState(id);
    return {version:1, pearls: Number.isSafeInteger(data?.pearls) ? data.pearls : 0,
      owned:stock.filter(([key]) => Array.isArray(data?.owned) && data.owned.includes(key)).map(x=>x[0]),
      hidden:Array.isArray(data?.hidden) ? data.hidden : []};
  };
  let offset = 0, timeout, bay = 0, confirmKey, confirmTimer;
  const confirmMs = 10000;
  const tabs = [...get('bays').children];
  const goods = () => stock.filter(([key]) => (key>=12)===Boolean(bay));
  function cancelPurchase() {
    clearTimeout(confirmTimer);
    confirmKey = undefined;
  }
  function changeBay(index) {
    cancelPurchase();
    bay = index;
    offset = 0;
    tabs.forEach((tab,i)=>tab.setAttribute('aria-pressed',String(i===bay)));
    get('sea').classList.toggle('treasure',!!bay);
    render();
    message(bay ? 'Skattvika · 12 skattar frå 25 til 2 500 perler' : 'Kjøp pynt med perler. Du kan setje ho fram att gratis.');
  }
  tabs.forEach((tab,i)=>tab.onclick=()=>changeBay(i));
  function message(text, duration = 3200) {
    clearTimeout(timeout);
    get('receipt').textContent = text;
    timeout = setTimeout(()=>{get('receipt').textContent = '';},duration);
  }
  function sprite(key) {
    const icon = Vy.el('i','sprite');
    if (key>=12) { icon.classList.add('rare'); key-=12; }
    icon.style.backgroundPosition = (key%4*100/3)+'% '+Math.floor(key/4)*50+'%';
    icon.setAttribute('aria-hidden','true');
    return icon;
  }
  function select([key,name,cost]) {
    const data = read();
    const owned = data.owned.includes(key);
    const hidden = data.hidden.includes(key);
    const confirmed = confirmKey===key;
    cancelPurchase();
    if (!owned && cost > data.pearls) {
      render();
      message('Du manglar '+(cost-data.pearls)+' til '+name.toLowerCase()+'.');
      return;
    }
    if (!owned && cost>=100 && !confirmed) {
      confirmKey = key;
      render();
      const button = get('items').querySelector('[data-key="'+key+'"]');
      button.focus({preventScroll:true});
      message('Kjøpe '+name.toLowerCase()+' for '+cost+' perler? Trykk ein gong til.',confirmMs);
      confirmTimer = setTimeout(()=>{cancelPurchase();render();},confirmMs);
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
    const list = goods();
    offset = Math.max(0,Math.min(offset, list.length-count));
    get('balance').replaceChildren(KludreReward.amount(data.pearls));
    get('garden').replaceChildren();
    get('items').replaceChildren();
    get('left').disabled = !offset;
    get('right').disabled = offset+count >= list.length;
    list.forEach((item,i)=>{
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
      if (confirmKey===key) {
        button.lastChild.replaceWith(Vy.el('small','','Stadfest'));
        button.setAttribute('aria-label','Stadfest kjøp av '+name+' for '+cost+' perler');
        button.classList.add('vp-button--purchase');
      }
      button.onclick = () => select(item);
      get('items').append(button);
    });
  }
  for (const [button,dir] of [['left',-1],['right',1]]) {
    get(button).onclick = () => {
      cancelPurchase();
      offset += dir*get('items').childElementCount;
      render();
      message('Varer '+(offset+1)+'–'+(offset+get('items').childElementCount)+' av '+goods().length);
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
      changeBay(0);
    }
  };
})();
