(function () {
  'use strict';
  const sea = document.getElementById('sea');
  const canvas = document.getElementById('water');
  const ctx = canvas.getContext('2d');
  const motion = document.getElementById('motion');
  const full = document.getElementById('full');
  const frame = document.getElementById('frame');
  const bubbles = Array.from({length:48}, () => ({
    x: Math.random(), y: Math.random(), speed: .03 + Math.random()*.07, r: 1+Math.random()*5
  }));
  let reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let time = 0, last = 0;
  function toggleMotion() {
    sea.classList.toggle('still', reduced);
    motion.title = reduced ? 'Slå på rørsle' : 'Slå av rørsle';
    motion.setAttribute('aria-label', motion.title);
    motion.classList.toggle('vp-button--tool', reduced);
    ctx.clearRect(0,0,canvas.width,canvas.height);
  }
  motion.onclick = () => { reduced = !reduced; toggleMotion(); };
  toggleMotion();
  full.hidden = !VyrdepilFullscreen.isSupported;
  full.onclick = () => VyrdepilFullscreen.toggle(frame);
  full.title = 'Fullskjerm';
  document.addEventListener('fullscreenchange', () => {
    full.title = document.fullscreenElement ? 'Avslutt fullskjerm' : 'Fullskjerm';
    full.setAttribute('aria-label',full.title);
  });
  new ResizeObserver(() => {
    canvas.width = sea.clientWidth;
    canvas.height = sea.clientHeight;
  }).observe(sea);

  function paint(now) {
    requestAnimationFrame(paint);
    if (reduced || sea.dataset.view === 'rest' || now-last < 32) return;
    time += Math.min(50, now-last)/1000;
    last = now;
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0,0,w,h);
    // Refracted bands of light widen and fade towards the seabed.
    const light = ctx.createLinearGradient(0,0,0,h);
    light.addColorStop(0,'rgba(255,255,209,.18)');
    light.addColorStop(1,'rgba(160,250,255,0)');
    ctx.fillStyle = light;
    for (let i=0;i<10;i++) {
      const x = w*(.06+i*.089+.04*Math.sin(time*.4+i));
      const drift = w*(.17*Math.sin(time*.32+i*.15));
      ctx.beginPath();
      ctx.moveTo(x,0);
      ctx.lineTo(x+w*.017,0);
      ctx.lineTo(x+drift+w*.085,h);
      ctx.lineTo(x+drift,h);
      ctx.fill();
    }
    // Thin travelling reflections under the surface.
    ctx.lineWidth = 1.25;
    for (let i=0;i<14;i++) {
      const x = ((i*.37 + time*.026)%1.2-.1)*w;
      const y = (.03 + (i%5)*.025)*h;
      ctx.beginPath();
      ctx.strokeStyle = 'rgba(221,255,255,'+(.17+.13*Math.sin(time*2+i))+')';
      for (let j=0;j<=32;j++) {
        ctx.lineTo(x+j*w/350,y+Math.sin(j*.32+time*2+i)*3);
      }
      ctx.stroke();
    }
    for (const b of bubbles) {
      const x = b.x*w + 14*Math.sin(time*1.3+b.x*31);
      const y = h*(1-(b.y+time*b.speed)%1);
      ctx.strokeStyle = 'rgba(216,255,255,.6)';
      ctx.beginPath();
      ctx.arc(x,y,b.r,0,Math.PI*2);
      ctx.stroke();
      ctx.fillStyle = '#ffffffaa';
      ctx.fillRect(x-b.r*.5,y-b.r*.6,1.6,1.6);
    }
    if (sea.dataset.view === 'play' && sea.classList.contains('fast')) {
      // Follow the fish and carry streaks and foam from right to left.
      const aim = parseFloat(sea.style.getPropertyValue('--aim'))/100 || .51;
      const urgent = document.getElementById('clock').classList.contains('urgent');
      ctx.save();
      ctx.lineCap = 'round';
      for (let i=0;i<48;i++) {
        const u = (time*(.28 + (i%7)*.038)+i*.618)%1.22;
        const x = (1.15-u)*w;
        const y = h*(.50+.15*Math.sin(i*87)+.045*Math.sin(x/w*9+time*2+i*.13));
        const length = w*(.025+.018*(i%5));
        const glow = ctx.createLinearGradient(x,y,x+length,y);
        glow.addColorStop(0,urgent?'#ffea9cd9':'#b9ffffcc');
        glow.addColorStop(1,'#86ffff00');
        ctx.strokeStyle = glow;
        ctx.lineWidth = 1+i%3;
        ctx.beginPath();
        ctx.moveTo(x,y);
        ctx.quadraticCurveTo(x+length*.5,y+Math.cos(i+time)*7,x+length,y+Math.sin(i+time)*8);
        ctx.stroke();
      }
      ctx.restore();
      for (let i=0;i<66;i++) {
        const t = (time*1.5+i*.618)%1;
        ctx.fillStyle = 'rgba(255,220,99,'+(1-t)+')';
        ctx.fillRect(w*(.2-t*.23),h*(aim+.065*t*Math.sin(i*3+time*3)),6,3);
      }
    }
  }
  requestAnimationFrame(paint);
})();
