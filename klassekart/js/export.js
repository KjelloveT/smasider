/* ══════════════════════════════════════
   EXPORT.JS — PNG export (local, no CDN)
   Uses native browser canvas for rendering
   ══════════════════════════════════════ */

const Export = (() => {

    function toPNG() {
        const source = document.getElementById('canvas');
        const { x: offsetX, y: offsetY, w, h } = Grid.getPlanFrame();
        const padding = 20;

        const c = document.createElement('canvas');
        const paddedWidth = w + padding * 2;
        const paddedHeight = h + padding * 2;
        const scale = Math.min(2, 8192 / Math.max(paddedWidth, paddedHeight),
            Math.sqrt(16000000 / (paddedWidth * paddedHeight)));
        c.width = Math.ceil(paddedWidth * scale);
        c.height = Math.ceil(paddedHeight * scale);
        const ctx = c.getContext('2d');
        ctx.scale(scale, scale);

        // Fill background
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, w + padding * 2, h + padding * 2);

        ctx.translate(padding, padding);

        if (source.classList.contains('show-grid')) {
            ctx.strokeStyle = '#eee';
            ctx.lineWidth = 1;
            const cell = Grid.getCell();
            for (let x = 0; x <= w; x += cell) {
                ctx.beginPath();
                ctx.moveTo(x, 0);
                ctx.lineTo(x, h);
                ctx.stroke();
            }
            for (let y = 0; y <= h; y += cell) {
                ctx.beginPath();
                ctx.moveTo(0, y);
                ctx.lineTo(w, y);
                ctx.stroke();
            }
        }

        const items = Array.from(source.querySelectorAll('.furniture, .desk'));
        items.sort((a, b) => {
            const za = parseInt(getComputedStyle(a).zIndex) || 0;
            const zb = parseInt(getComputedStyle(b).zIndex) || 0;
            return za - zb;
        });

        items.forEach(el => {
            const x = (parseFloat(el.style.left) || 0) + offsetX;
            const y = (parseFloat(el.style.top) || 0) + offsetY;
            const ew = el.offsetWidth;
            const eh = el.offsetHeight;

            const rot = (parseInt(el.dataset.rotation) || 0) % 360;
            
            ctx.save();
            ctx.translate(x + ew / 2, y + eh / 2);
            if (rot) {
                ctx.rotate(rot * Math.PI / 180);
            }
            // Draw box with (0,0) as center
            drawBox(ctx, -ew / 2, -eh / 2, ew, eh, el, rot);
            ctx.restore();
        });

        ctx.strokeStyle = '#000';
        ctx.lineWidth = 3;
        ctx.strokeRect(0, 0, w, h);

        const dataUrl = c.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = dataUrl;
        a.download = 'klassekart.png';
        a.click();
    }

    function drawBox(ctx, x, y, w, h, el, rotation = 0) {
        const bg = getComputedStyle(el).backgroundColor || '#fff';
        ctx.fillStyle = bg;
        ctx.fillRect(x, y, w, h);

        ctx.strokeStyle = '#000';
        ctx.lineWidth = 2;
        if (el.classList.contains('locked')) {
            ctx.setLineDash([4, 3]);
        }
        ctx.strokeRect(x, y, w, h);
        ctx.setLineDash([]);

        if (el.classList.contains('desk')) {
            const name = el.dataset.studentName || '';
            ctx.save();
            // Counter-rotate text so it stays horizontal
            if (rotation) {
                ctx.translate(x + w / 2, y + h / 2);
                ctx.rotate(-rotation * Math.PI / 180);
                ctx.translate(-(x + w / 2), -(y + h / 2));
            }
            
            ctx.fillStyle = '#000';
            ctx.font = 'bold 11px Arial, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const maxW = w - 6;
            let displayName = name;
            if (ctx.measureText(name).width > maxW) {
                while (displayName.length > 1 && ctx.measureText(displayName + '…').width > maxW) {
                    displayName = displayName.slice(0, -1);
                }
                displayName += '…';
            }
            ctx.fillText(displayName, x + w / 2, y + h / 2);
            ctx.restore();

            /* Chair marker — now using CSS style (pseudo-element style) */
            ctx.fillStyle = '#8B4513';
            const chairH = 6;
            const chairPad = w * 0.15; // 15% from each side
            // In CSS: bottom: -12px, height: 6px. Desk border is 3px.
            // Visually the chair starts 9px below the desk box.
            ctx.fillRect(x + chairPad, y + h + 6, w - (chairPad * 2), chairH);
            ctx.strokeStyle = '#000';
            ctx.lineWidth = 2;
            ctx.strokeRect(x + chairPad, y + h + 6, w - (chairPad * 2), chairH);

            if (el.dataset.locked === '1') {
                ctx.fillStyle = '#000';
                ctx.font = 'bold 8px Arial, sans-serif';
                ctx.textAlign = 'right';
                ctx.textBaseline = 'top';
                ctx.fillText('⚿', x + w - 3, y + 2);
            }
        }

        if (el.classList.contains('furniture')) {
            const lbl = el.querySelector('.furn-label');
            ctx.save();
            // Counter-rotate text for furniture too
            if (rotation) {
                ctx.translate(x + w / 2, y + h / 2);
                ctx.rotate(-rotation * Math.PI / 180);
                ctx.translate(-(x + w / 2), -(y + h / 2));
            }
            
            ctx.fillStyle = '#000';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';

            if (lbl) {
                const fontSize = Math.max(7, Math.min(Math.min(w, h) * 0.3, 12));
                ctx.font = 'bold ' + fontSize + 'px Arial, sans-serif';
                ctx.fillText(lbl.textContent, x + w / 2, y + h / 2);
            }
            ctx.restore();
        }
    }

    return { toPNG };
})();
