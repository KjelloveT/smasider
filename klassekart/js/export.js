/* ══════════════════════════════════════
   EXPORT.JS — PNG export (local, no CDN)
   Uses native browser canvas for rendering
   ══════════════════════════════════════ */

const Export = (() => {

    function renderPlan() {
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

        return c;
    }

    function toPNG() {
        const a = document.createElement('a');
        a.href = renderPlan().toDataURL('image/png');
        a.download = 'klassekart.png';
        a.click();
    }

    async function printA4() {
        if (document.getElementById('print-sheet')) return;
        const sheet = document.createElement('div');
        sheet.id = 'print-sheet';
        const image = document.createElement('img');
        image.alt = 'Klasseromskart';
        sheet.append(image);
        document.body.append(sheet);
        try {
            image.src = renderPlan().toDataURL('image/png');
            await image.decode();
            window.addEventListener('afterprint', () => sheet.remove(), { once: true });
            window.print();
        } catch {
            sheet.remove();
            Vy.toast('Kunne ikkje førebu kartet til utskrift.');
        }
    }

    function drawLabel(ctx, text, x, y, w, h, rotation, fontSize) {
        const vertical = rotation % 180 === 90;
        const width = (vertical ? h : w) - 8;
        const height = (vertical ? w : h) - 8;
        const lineHeight = fontSize + 2;
        const maxLines = Math.max(1, Math.floor(height / lineHeight));

        ctx.save();
        ctx.translate(x + w / 2, y + h / 2);
        ctx.rotate(-rotation * Math.PI / 180);
        ctx.fillStyle = '#000';
        ctx.font = 'bold ' + fontSize + 'px Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        const lines = [];
        let remaining = text.trim().replace(/\s+/g, ' ');
        while (remaining && lines.length < maxLines) {
            const chars = Array.from(remaining);
            let count = 1;
            while (count < chars.length && ctx.measureText(chars.slice(0, count + 1).join('')).width <= width) {
                count++;
            }
            if (count === chars.length) {
                lines.push(remaining);
                break;
            }
            if (lines.length + 1 === maxLines) {
                while (count > 0 && ctx.measureText(chars.slice(0, count).join('') + '…').width > width) count--;
                lines.push(chars.slice(0, count).join('').trimEnd() + '…');
                break;
            }
            const space = chars.lastIndexOf(' ', count);
            if (space > 0) count = space;
            lines.push(chars.slice(0, count).join(''));
            remaining = chars.slice(count).join('').trimStart();
        }
        lines.forEach((line, i) => ctx.fillText(line, 0, (i - (lines.length - 1) / 2) * lineHeight, width));
        ctx.restore();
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
            drawLabel(ctx, el.dataset.studentName || '', x, y, w, h, rotation, 11);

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
            const label = el.querySelector('.furn-label');
            const fontSize = Math.max(7, Math.min(Math.min(w, h) * 0.3, 12));
            if (label) drawLabel(ctx, label.textContent, x, y, w, h, rotation, fontSize);
        }
    }

    return { toPNG, printA4 };
})();
