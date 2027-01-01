(function () {
  'use strict';
  const id = 'kludre_klodrian';
  const get = name => document.getElementById(name);
  // Rooted objects use the point where their base meets sand or rock.
  // Swimming animals use a centre point. Depth controls stacking within the garden.
  const stock = [
    // id, name, cost, x, y, width, depth, motion
    [6,'Tare',2,14,66,15,2,'sway'], [4,'Korall',4,33,49,13,3,'sway'],
    [2,'Krabbe',5,39,76,10,8,'walk'], [7,'Krukke',6,22,68,9,5],
    [5,'Vifte',8,44,41,11,2,'sway'], [10,'Gullfisk',10,68,23,8,1,'swim'],
    [8,'Musling',12,60,71,9,6], [3,'Sjøhest',14,68,39,8,4,'float'],
    [9,'Krystall',16,60,40,10,3], [11,'Lykt',20,52,45,5,2,'glow'],
    [12,'Sjøstjerne',25,29,74,7,8], [13,'Blekksprut',40,80,64,10,6,'float'],
    [14,'Blå vase',60,87,64,9,4], [15,'Lyskorall',90,74,58,13,3,'sway'],
    [16,'Skjelpadde',125,31,55,11,6,'swim'], [17,'Skattekiste',200,68,75,12,7],
    [18,'Manet',350,9,36,9,1,'float'], [19,'Delfin',500,84,31,14,1,'swim'],
    [22,'Gullkrone',750,51,62,6,5], [21,'Blåkval',1000,35,22,14,0,'swim'],
    [23,'Havperle',1500,92,73,10,7], [20,'Havslott',2500,53,36,13,1]
  ];
  // Portrait artwork has its own ledges. Heights are percentages of the uncropped painting.
  const portrait = {
    6:[11,62,18], 4:[24,46,17], 2:[39,69,14], 7:[21,60,13],
    5:[37,43,14], 10:[63,27,12], 8:[57,65,12], 3:[71,40,11],
    9:[63,43,14], 11:[51,48,8], 12:[26,68,10], 13:[73,54,13],
    14:[89,60,11], 15:[83,51,17], 16:[32,52,15], 17:[70,68,16],
    18:[10,41,12], 19:[83,32,18], 20:[50,40,19], 21:[37,27,19],
    22:[49,57,11], 23:[90,66,14]
  };
  const read = () => {
    const data = VyrdepilStorage.getGameState(id);
    return {version:1, pearls: Number.isSafeInteger(data?.pearls) ? data.pearls : 0,
      owned:stock.filter(([key]) => Array.isArray(data?.owned) && data.owned.includes(key)).map(x=>x[0]),
      hidden:Array.isArray(data?.hidden) ? data.hidden : []};
  };
  let offset = 0, timeout, shelf = 0, confirmKey, confirmTimer;
  const confirmMs = 10000;
  const tabs = [...get('bays').children];
  const goods = () => stock.filter(([key]) => (key>=12)===Boolean(shelf));
  function cancelPurchase() {
    clearTimeout(confirmTimer);
    confirmKey = undefined;
  }
  function changeShelf(index) {
    cancelPurchase();
    shelf = index;
    offset = 0;
    tabs.forEach((tab,i)=>tab.setAttribute('aria-pressed',String(i===shelf)));
    render();
    message(shelf ? '12 skattar frå 25 til 2 500 perler' : 'Kjøp pynt med perler. Du kan setje ho fram att gratis.');
  }
  tabs.forEach((tab,i)=>tab.onclick=()=>changeShelf(i));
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
      get('items').querySelector('[data-key="'+key+'"]').focus({preventScroll:true});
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
  function arrange(data) {
    const garden = get('garden');
    stock.forEach(([key,,,x,y,w,depth,motion])=>{
      const existing = garden.querySelector('[data-piece="'+key+'"]');
      if (!data.owned.includes(key) || data.hidden.includes(key)) {
        existing?.remove();
        return;
      }
      if (existing) return;
      const icon = sprite(key);
      icon.dataset.piece = key;
      const [px,py,pw] = portrait[key];
      icon.style.setProperty('--x',x+'%');
      icon.style.setProperty('--y',y+'%');
      icon.style.setProperty('--size',w+'%');
      icon.style.setProperty('--px',px+'%');
      icon.style.setProperty('--py',py-50);
      icon.style.setProperty('--pw',pw+'%');
      icon.classList.add('placed',motion || 'anchored');
      Object.assign(icon.style,{zIndex:depth,
        animationDelay:-(key*.83)+'s'});
      garden.append(icon);
    });
  }
  function render() {
    const data = read();
    const count = get('sea').clientWidth < 620 ? 2 : 4;
    const list = goods();
    offset = Math.max(0,Math.min(offset, list.length-count));
    get('balance').replaceChildren(KludreReward.amount(data.pearls));
    arrange(data);
    get('items').replaceChildren();
    get('left').disabled = !offset;
    get('right').disabled = offset+count >= list.length;
    list.forEach((item,i)=>{
      const [key,name,cost] = item;
      const owned = data.owned.includes(key);
      const placed = owned && !data.hidden.includes(key);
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
      changeShelf(0);
    }
  };
})();
