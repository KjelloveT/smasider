/* ══════════════════════════════════════
   LAYOUTS.JS — Møbleringsmalar
   Generates desk positions for N students
   ══════════════════════════════════════ */

const Layouts = (() => {
    const CELL = 40;
    const DESK_W = 80;
    const DESK_H = 40;
    const GAP = CELL;
    const MARGIN = CELL * 3;

    function rows(n, canvasW, canvasH) {
        const cols = Math.min(6, Math.ceil(Math.sqrt(n)));
        const positions = [];
        const totalW = cols * DESK_W + (cols - 1) * GAP;
        const startX = Math.max(MARGIN, Math.floor((canvasW - totalW) / 2 / CELL) * CELL);
        let x = startX, y = MARGIN;

        for (let i = 0; i < n; i++) {
            positions.push({ x, y });
            x += DESK_W + GAP;
            if ((i + 1) % cols === 0) {
                x = startX;
                y += DESK_H + GAP * 1.5;
            }
        }
        return positions;
    }

    function pairs(n, canvasW, canvasH) {
        const pairsPerRow = Math.min(4, Math.ceil(n / 2 / Math.ceil(n / 8)));
        const positions = [];
        const pairW = DESK_W * 2;
        const pairGap = GAP * 2;
        const totalW = pairsPerRow * pairW + (pairsPerRow - 1) * pairGap;
        const startX = Math.max(MARGIN, Math.floor((canvasW - totalW) / 2 / CELL) * CELL);
        let col = 0, row = 0;

        for (let i = 0; i < n; i++) {
            const pairIdx = Math.floor(col / 2);
            const side = col % 2;
            const x = startX + pairIdx * (pairW + pairGap) + side * DESK_W;
            const y = MARGIN + row * (DESK_H + GAP * 1.5);
            positions.push({ x, y });

            col++;
            if (col >= pairsPerRow * 2) {
                col = 0;
                row++;
            }
        }
        return positions;
    }

    function groups(n, canvasW, canvasH, perGroup) {
        perGroup = perGroup || 4;
        const nGroups = Math.ceil(n / perGroup);
        const groupsPerRow = Math.min(4, Math.ceil(Math.sqrt(nGroups)));
        const positions = [];

        /* 
           Groups are always 2 rows deep to avoid chair clashing.
           Row 0 (top): Chairs face UP (180 deg)
           Row 1 (bottom): Chairs face DOWN (0 deg)
        */
        const rowsInGroup = 2;
        const groupW = Math.ceil(perGroup / rowsInGroup) * DESK_W;
        const groupH = rowsInGroup * DESK_H;
        const gapBetweenGroups = GAP * 3;
        const totalRowW = groupsPerRow * groupW + (groupsPerRow - 1) * gapBetweenGroups;
        const startX = Math.max(MARGIN, Math.floor((canvasW - totalRowW) / 2 / CELL) * CELL);

        let studentIdx = 0;
        for (let g = 0; g < nGroups; g++) {
            const inGroup = Math.min(perGroup, n - studentIdx);
            const gRow = Math.floor(g / groupsPerRow);
            const gCol = g % groupsPerRow;
            const gx = startX + gCol * (groupW + gapBetweenGroups);
            const gy = MARGIN + gRow * (groupH + gapBetweenGroups);

            for (let s = 0; s < inGroup; s++) {
                const row = s % rowsInGroup; // Alternating rows
                const col = Math.floor(s / rowsInGroup);
                
                positions.push({
                    x: gx + col * DESK_W,
                    y: gy + row * DESK_H,
                    rotation: row === 0 ? 180 : 0
                });
                studentIdx++;
            }
        }
        return positions;
    }

    function horseshoe(n, canvasW, canvasH) {
        const positions = [];
        const topSlots = Math.min(n, Math.max(2, Math.ceil(n * 0.4)));
        const sideSlots = n - topSlots;
        const leftSlots = Math.ceil(sideSlots / 2);
        const rightSlots = sideSlots - leftSlots;

        // Visual dimensions for rotated desks (40x80)
        const sideH = Math.max(leftSlots, rightSlots) * (DESK_W + GAP);
        const topW = topSlots * (DESK_W + GAP) - GAP;
        
        const startX = Math.max(MARGIN, Math.floor((canvasW - topW) / 2 / CELL) * CELL);
        const startY = Math.max(MARGIN, Math.floor((canvasH - sideH) / 2 / CELL) * CELL);

        // Top row (facing DOWN into room)
        for (let i = 0; i < topSlots && positions.length < n; i++) {
            positions.push({
                x: startX + i * (DESK_W + GAP),
                y: startY,
                rotation: 180
            });
        }

        // Left side (facing RIGHT into room)
        for (let i = 0; i < leftSlots && positions.length < n; i++) {
            positions.push({
                x: startX - DESK_H - GAP,
                y: startY + DESK_H + GAP + i * (DESK_W + GAP),
                rotation: 90
            });
        }

        // Right side (facing LEFT into room)
        for (let i = 0; i < rightSlots && positions.length < n; i++) {
            positions.push({
                x: startX + topW + GAP,
                y: startY + DESK_H + GAP + i * (DESK_W + GAP),
                rotation: 270
            });
        }

        return positions;
    }

    function longtable(n, canvasW, canvasH) {
        const positions = [];
        const seatsPerTable = Math.min(10, Math.max(4, Math.ceil(n / 2)));
        const nTables = Math.ceil(n / seatsPerTable);

        for (let t = 0; t < nTables; t++) {
            const inTable = Math.min(seatsPerTable, n - t * seatsPerTable);
            const perSide = Math.ceil(inTable / 2);
            const tableW = perSide * DESK_W;
            const startX = Math.max(MARGIN, Math.floor((canvasW - tableW) / 2 / CELL) * CELL);
            const topY = MARGIN + t * (DESK_H * 2 + GAP * 4);
            const bottomY = topY + DESK_H; // Adjacent desks

            for (let s = 0; s < inTable; s++) {
                const side = s < perSide ? 0 : 1;
                const idx = side === 0 ? s : s - perSide;
                positions.push({
                    x: startX + idx * DESK_W,
                    y: side === 0 ? topY : bottomY,
                    rotation: side === 0 ? 180 : 0 // Top row faces down, bottom row faces up
                });
            }
        }
        return positions;
    }

    function wall(n, canvasW, canvasH) {
        const positions = [];
        const wallGap = GAP;

        const perSide = Math.ceil(n / 3);
        const leftN = Math.min(perSide, n);
        const topN = Math.min(perSide, n - leftN);
        const rightN = n - leftN - topN;
        const topRight = MARGIN + (topN - 1) * (DESK_W + wallGap) + DESK_W;
        const rightWall = Math.max(canvasW - DESK_H - CELL, topRight + CELL);

        // Left wall (facing wall/LEFT, chair on RIGHT)
        for (let i = 0; i < leftN; i++) {
            positions.push({
                x: CELL, 
                y: MARGIN + i * (DESK_W + wallGap),
                rotation: 270
            });
        }

        // Top wall (facing wall/UP, chair at BOTTOM)
        for (let i = 0; i < topN; i++) {
            positions.push({
                x: MARGIN + i * (DESK_W + wallGap),
                y: CELL,
                rotation: 0
            });
        }

        // Right wall (facing wall/RIGHT, chair on LEFT)
        for (let i = 0; i < rightN; i++) {
            positions.push({
                x: rightWall,
                y: MARGIN + i * (DESK_W + wallGap),
                rotation: 90
            });
        }

        return positions;
    }

    function circle(n, canvasW, canvasH) {
        if (n === 1) return [{ x: canvasW / 2 - DESK_W / 2, y: canvasH / 2 - DESK_H / 2 }];

        // Use the snapped boxes, including chairs, to find a ring with no collisions.
        let radius = Math.max(Math.min(canvasW, canvasH) * 0.35, n * DESK_W / (2 * Math.PI));
        while (true) {
            const centerX = Math.max(canvasW / 2, radius + MARGIN);
            const centerY = Math.max(canvasH / 2, radius + MARGIN);
            const positions = Array.from({ length: n }, (_, i) => {
                const angle = i / n * 2 * Math.PI - Math.PI / 2;
                const dx = radius * Math.cos(angle);
                const dy = radius * Math.sin(angle);
                const rotation = Math.abs(dx) > Math.abs(dy)
                    ? (dx < 0 ? 90 : 270)
                    : (dy < 0 ? 180 : 0);
                const point = Grid.snapPos(centerX + dx - DESK_W / 2, centerY + dy - DESK_H / 2,
                    rotation, DESK_W, DESK_H);
                return { ...point, rotation };
            });

            const boxes = positions.map(({ x, y, rotation }) => {
                const b = Grid.visualBounds(DESK_W, DESK_H, rotation, Grid.getChairDepth());
                return { left: x + b.left, top: y + b.top, right: x + b.right, bottom: y + b.bottom };
            });
            const overlaps = boxes.some((box, i) => boxes.slice(0, i).some(other =>
                box.left < other.right && box.right > other.left &&
                box.top < other.bottom && box.bottom > other.top
            ));
            if (!overlaps) return positions;
            radius += CELL;
        }
    }

    function generate(type, n, canvasW, canvasH, perGroup) {
        switch (type) {
            case 'rows':      return rows(n, canvasW, canvasH);
            case 'pairs':     return pairs(n, canvasW, canvasH);
            case 'groups':    return groups(n, canvasW, canvasH, perGroup);
            case 'horseshoe': return horseshoe(n, canvasW, canvasH);
            case 'longtable': return longtable(n, canvasW, canvasH);
            case 'wall':      return wall(n, canvasW, canvasH);
            case 'circle':    return circle(n, canvasW, canvasH);
            default:          return rows(n, canvasW, canvasH);
        }
    }

    return { generate };
})();
