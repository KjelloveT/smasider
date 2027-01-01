(function () {
  'use strict';
  const sea = document.getElementById('sea');
  const sound = document.getElementById('sound');
  const source = 'resources/pearl.png';
  let audio, muted = false;

  function unlock() {
    if (muted || !window.AudioContext) return;
    try {
      audio ??= new AudioContext();
      if (audio.state === 'suspended') audio.resume().catch(()=>{});
    } catch { sound.hidden = true; }
  }
  function chime(bonus) {
    if (muted || !audio || audio.state!=='running') return;
    const notes = bonus ? [659,988,1318] : [659,988];
    notes.forEach((frequency,index)=>{
      const tone = audio.createOscillator();
      const envelope = audio.createGain();
      const start = audio.currentTime+.085*index;
      tone.frequency.value = frequency;
      envelope.gain.setValueAtTime(0,start);
      envelope.gain.linearRampToValueAtTime(.065,start+.016);
      envelope.gain.exponentialRampToValueAtTime(.0001,start+.37);
      tone.connect(envelope).connect(audio.destination);
      tone.start(start);
      tone.stop(start+.38);
    });
  }
  sound.title = 'Slå av lyd';
  sound.onclick = () => {
    muted = !muted;
    sound.classList.toggle('muted',muted);
    sound.title = muted ? 'Slå på lyd' : 'Slå av lyd';
    sound.setAttribute('aria-label',sound.title);
    unlock();
    if (!muted) chime(false);
  };
  function amount(count) {
    const node = Vy.el('span','pearls');
    const icon = new Image();
    icon.src = source;
    icon.alt = '';
    node.setAttribute('role','img');
    node.setAttribute('aria-label',count+(count===1?' perle':' perler'));
    node.append(icon,String(count));
    return node;
  }
  function fly(button,gain,fast) {
    chime(gain===2);
    if (sea.classList.contains('still')) return;
    const start = button.getBoundingClientRect();
    const target = document.querySelector('#status img');
    const end = target.getBoundingClientRect();
    const bounds = sea.getBoundingClientRect();
    const x = start.left+start.width/2-bounds.left;
    const y = start.top+start.height/2-bounds.top;
    const dx = end.left+end.width/2-bounds.left-x;
    const dy = end.top+end.height/2-bounds.top-y;
    const duration = fast ? 390 : 720;
    for (let i=0;i<gain;i++) {
      const pearl = target.cloneNode();
      pearl.className = 'reward';
      pearl.style.left = x+'px';
      pearl.style.top = y+'px';
      sea.append(pearl);
      const animation = pearl.animate([
        {transform:'scale(.55)'},
        {transform:'translate('+dx*.28+'px,'+(dy*.28-bounds.height*.09)+'px) scale(1.35)',offset:.34},
        {transform:'translate('+dx+'px,'+dy+'px) scale(.55)'}
      ],{duration,delay:i*65,easing:'ease-in-out',fill:'both'});
      animation.onfinish = animation.oncancel = () => pearl.remove();
    }
    target.animate([{transform:'scale(1)'},{transform:'scale(1.45)'},{transform:'scale(1)'}],
      {delay:duration-120,duration:220});
  }
  window.KludreReward = {amount,fly,unlock};
})();
