/* ══════════════════════════════════════
   GRID.JS — Canvas grid, snap, drag-and-drop
   ══════════════════════════════════════ */

const Grid = (() => {
    const CELL = 40;
    const BASE_PLAN_WIDTH = 1200;
    const BASE_PLAN_HEIGHT = 800;
    const CHAIR_DEPTH = 12;
    let canvas;
    let selectedEl = null;
    let fitted = false;
    let gesture = null;
    let frame = { x: 0, y: 0, w: BASE_PLAN_WIDTH, h: BASE_PLAN_HEIGHT };

    function init() {
        canvas = document.getElementById('canvas');
        canvas.addEventListener('pointerdown', startGesture);
        canvas.addEventListener('pointermove', moveGesture);
        canvas.addEventListener('pointerup', finishGesture);
        canvas.addEventListener('pointercancel', finishGesture);
        canvas.addEventListener('lostpointercapture', finishGesture);
        canvas.addEventListener('click', onCanvasClick);
        document.addEventListener('keydown', onKeyDown);

        new MutationObserver(changes => {
            if (!gesture && changes.some(change => change.target === canvas || change.target.parentElement === canvas)) {
                updatePlanFrame();
            }
        }).observe(canvas, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'data-rotation'] });
        new ResizeObserver(updateFit).observe(canvas.parentElement);
        window.addEventListener('resize', updateFit);
    }

    function visualBounds(w, h, rotation, chair = 0) {
        const vertical = rotation === 90 || rotation === 270;
        const x = vertical ? (w - h) / 2 : 0;
        const y = vertical ? (h - w) / 2 : 0;
        return {
            left: x - (rotation === 90 ? chair : 0),
            top: y - (rotation === 180 ? chair : 0),
            right: w - x + (rotation === 270 ? chair : 0),
            bottom: h - y + (rotation === 0 ? chair : 0)
        };
    }

    function itemBounds(el) {
        return visualBounds(el.offsetWidth, el.offsetHeight, Number(el.dataset.rotation),
            el.classList.contains('desk') ? CHAIR_DEPTH : 0);
    }

    function getPlanFrame() {
        let left = 0, top = 0, right = 0, bottom = 0;
        for (const el of canvas.querySelectorAll('.desk, .furniture')) {
            const bounds = itemBounds(el);
            const x = parseFloat(el.style.left) || 0;
            const y = parseFloat(el.style.top) || 0;
            left = Math.min(left, x + bounds.left);
            top = Math.min(top, y + bounds.top);
            right = Math.max(right, x + bounds.right);
            bottom = Math.max(bottom, y + bounds.bottom);
        }

        // A display offset keeps older negative positions reachable without rewriting them.
        const x = -Math.floor(left / CELL) * CELL;
        const y = -Math.floor(top / CELL) * CELL;
        const border = 2 * parseFloat(getComputedStyle(canvas).getPropertyValue('--plan-border'));
        const w = Math.ceil((x + right + border) / CELL) * CELL;
        const h = Math.ceil((y + bottom + border) / CELL) * CELL;
        return { x, y, w: Math.max(BASE_PLAN_WIDTH, w), h: Math.max(BASE_PLAN_HEIGHT, h) };
    }

    function updatePlanFrame() {
        frame = getPlanFrame();
        const style = canvas.parentElement.style;
        style.setProperty('--plan-min-width', frame.w + 'px');
        style.setProperty('--plan-min-height', frame.h + 'px');
        style.setProperty('--plan-offset-x', frame.x + 'px');
        style.setProperty('--plan-offset-y', frame.y + 'px');
        updateFit();
    }

    function toggleFit() {
        fitted = !fitted;
        const button = document.getElementById('btn-fit-plan');
        button.setAttribute('aria-pressed', String(fitted));
        canvas.classList.toggle('fit-plan', fitted);
        updateFit();
        canvas.parentElement.scrollTo(0, 0);
        App.hideElementTools();
    }

    function updateFit() {
        if (!fitted) return;
        const wrap = canvas.parentElement;
        const style = getComputedStyle(wrap);
        const width = wrap.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
        const height = Math.min(wrap.clientHeight, window.innerHeight) -
            parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
        const header = document.getElementById('tabs-bar').offsetHeight;
        const scale = Math.max(0.1, Math.min(1, (width - 8) / frame.w, (height - header - 8) / frame.h));
        canvas.style.setProperty('--fit-width', frame.w + 'px');
        canvas.style.setProperty('--fit-scale', String(scale));
    }

    function containsPoint(x, y) {
        const rect = getCanvasRect();
        const wrap = canvas.parentElement.getBoundingClientRect();
        return x >= Math.max(rect.left, wrap.left) && x < Math.min(rect.right, wrap.right) &&
            y >= Math.max(rect.top, wrap.top) && y < Math.min(rect.bottom, wrap.bottom);
    }

    function pointOnPlan(clientX, clientY) {
        const rect = getCanvasRect();
        const scale = rect.width / canvas.offsetWidth;
        return {
            x: (clientX - rect.left) / scale - canvas.clientLeft - frame.x,
            y: (clientY - rect.top) / scale - canvas.clientTop - frame.y
        };
    }

    function snap(val) {
        return Math.round(val / CELL) * CELL;
    }

    function snapPos(x, y, rot, w, h) {
        const isRot = (rot === 90 || rot === 270);
        if (isRot) {
            // For rotated elements, we want the visual bounding box to snap to grid.
            // Visual Left = x + (w-h)/2
            // Visual Top = y + (h-w)/2
            const offset = (w - h) / 2;
            return {
                x: Math.round((x + offset) / CELL) * CELL - offset,
                y: Math.round((y - offset) / CELL) * CELL + offset
            };
        }
        return { x: snap(x), y: snap(y) };
    }

    function clamp(val, min, max) {
        return Math.max(min, Math.min(max, val));
    }

    function getCanvasRect() {
        return canvas.getBoundingClientRect();
    }

    /* ── Select / Deselect ── */
    function selectElement(el) {
        deselectAll();
        if (el) {
            el.classList.add('selected');
            selectedEl = el;
        }
    }

    function deselectAll() {
        if (selectedEl) selectedEl.classList.remove('selected');
        selectedEl = null;
        App.hideElementTools();
        document.getElementById('color-picker').classList.add('hidden');
    }

    function getSelected() {
        return selectedEl;
    }

    /* ── Canvas mouse events ── */
    function onCanvasClick(e) {
        if (e.target === canvas) {
            deselectAll();
            return;
        }

        const el = e.target.closest('.desk, .furniture');
        if (el) {
            selectElement(el);
            App.showElementTools(el);
        }
    }

    function startGesture(e) {
        if (gesture || !e.isPrimary || e.button !== 0 ||
            e.target.closest('.furn-label[contenteditable="true"]')) return;

        const el = e.target.closest('.desk, .furniture');
        if (!el) return;

        selectElement(el);
        const resizing = !!e.target.closest('.resize-handle');
        gesture = {
            el, resizing, pointerId: e.pointerId, start: pointOnPlan(e.clientX, e.clientY),
            x: parseFloat(el.style.left), y: parseFloat(el.style.top),
            width: el.style.width, height: el.style.height,
            w: el.offsetWidth, h: el.offsetHeight, moved: false
        };
        e.target.setPointerCapture(e.pointerId);
        // Keep touch tap/click behaviour, including selection and Byt.
        if (e.pointerType === 'mouse') e.preventDefault();
    }

    function moveGesture(e) {
        if (!gesture || e.pointerId !== gesture.pointerId) return;
        const { el, start } = gesture;
        const point = pointOnPlan(e.clientX, e.clientY);
        const dx = point.x - start.x;
        const dy = point.y - start.y;
        if (!gesture.moved && Math.abs(dx) <= 2 && Math.abs(dy) <= 2) return;
        gesture.moved = true;

        if (gesture.resizing) {
            el.style.width = clamp(snap(gesture.w + dx), CELL, Storage.limits.width) + 'px';
            el.style.height = clamp(snap(gesture.h + dy), CELL, Storage.limits.height) + 'px';
            updateFurnLayout(el);
        } else {
            el.style.zIndex = 50;
            el.style.cursor = 'grabbing';
            positionItem(el, gesture.x + dx, gesture.y + dy);
        }
    }

    function finishGesture(e) {
        if (!gesture || e.pointerId !== gesture.pointerId) return;
        const { el, moved } = gesture;
        const cancelled = e.type !== 'pointerup';
        if (cancelled && moved) {
            el.style.left = gesture.x + 'px';
            el.style.top = gesture.y + 'px';
            el.style.width = gesture.width;
            el.style.height = gesture.height;
            if (gesture.resizing) updateFurnLayout(el);
        }

        gesture = null;
        el.style.zIndex = '';
        el.style.cursor = '';
        if (el.parentElement !== canvas) return;
        updatePlanFrame();
        App.showElementTools(el);
        if (moved && !cancelled) Storage.pushHistory();
    }

    function positionItem(el, x, y) {
        const snapped = snapPos(x, y, Number(el.dataset.rotation), el.offsetWidth, el.offsetHeight);
        const bounds = itemBounds(el);
        const { x: xOffset, y: yOffset } = snapPos(0, 0, Number(el.dataset.rotation), el.offsetWidth, el.offsetHeight);
        const minX = Math.ceil((-bounds.left - frame.x - xOffset) / CELL) * CELL + xOffset;
        const minY = Math.ceil((-bounds.top - frame.y - yOffset) / CELL) * CELL + yOffset;
        const maxX = Math.floor((canvas.clientWidth - frame.x - bounds.right - xOffset) / CELL) * CELL + xOffset;
        const maxY = Math.floor((canvas.clientHeight - frame.y - bounds.bottom - yOffset) / CELL) * CELL + yOffset;
        const limit = Storage.limits.coordinate;
        el.style.left = clamp(snapped.x, Math.max(-limit, minX), Math.min(limit, maxX)) + 'px';
        el.style.top = clamp(snapped.y, Math.max(-limit, minY), Math.min(limit, maxY)) + 'px';
    }

    /* ── Keyboard ── */
    function onKeyDown(e) {
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable) return;

        if (e.key === 'Delete' && selectedEl) {
            App.removeElement(selectedEl);
            selectedEl = null;
        }
        if (e.key === 'Escape') {
            App.cancelPlacement();
            deselectAll();
            App.exitSwapMode();
        }
    }

    /* ── Create desk ── */
    function createDesk(name, x, y, color, locked, id, rotation, restoring = false) {
        const d = document.createElement('div');
        d.className = 'desk';
        d.dataset.studentId = id || crypto.randomUUID();
        d.dataset.studentName = name;
        d.dataset.locked = locked ? '1' : '0';
        d.dataset.color = color || '#ffffff';
        const rot = rotation || 0;
        d.dataset.rotation = rot;
        
        const snapped = restoring ? { x, y } : snapPos(x, y, rot % 360, 80, 40);
        d.style.left = snapped.x + 'px';
        d.style.top = snapped.y + 'px';
        d.style.width = '80px';
        d.style.height = '40px';
        
        if (rot) d.classList.add('rot-' + rot);
        
        if (color && color !== '#ffffff') {
            d.style.background = color;
        }
        if (locked) d.classList.add('locked');

        const nameEl = document.createElement('span');
        nameEl.className = 'desk-name';
        nameEl.textContent = name;
        d.appendChild(nameEl);

        if (locked) {
            const lock = document.createElement('span');
            lock.className = 'lock-icon';
            lock.appendChild(Icons.create('lock', 12));
            d.appendChild(lock);
        }

        canvas.appendChild(d);
        return d;
    }

    /* Icon name map for furniture types */
    const FURN_ICONS = {
        kateter: 'monitor', tavle: 'presentation', dor: 'door-open',
        vindu: 'grid-2x2', hylle: 'library', tekst: 'type'
    };
    const FURN_LABELS = {
        kateter: 'Kateter', tavle: 'Tavle', dor: 'Dør',
        vindu: 'Vindu', hylle: 'Hylle', tekst: 'Tekst'
    };

    /* ── Create furniture ── */
    function createFurniture(type, x, y, rotation, labelText, w, h, restoring = false) {
        const f = document.createElement('div');
        f.className = 'furniture';
        f.dataset.type = type;
        const rot = rotation || 0;
        f.dataset.rotation = rot;
        
        // Initial sizes from CSS or provided
        const initialW = w || 120; // Default fallback
        const initialH = h || 40;
        
        const snapped = restoring ? { x, y } : snapPos(x, y, rot % 360, initialW, initialH);
        f.style.left = snapped.x + 'px';
        f.style.top = snapped.y + 'px';
        if (w) f.style.width = w + 'px';
        if (h) f.style.height = h + 'px';

        if (rot) f.classList.add('rot-' + rot);

        /* Inner wrapper — counter-rotated to keep content upright */
        const inner = document.createElement('div');
        inner.className = 'furn-inner';

        const iconWrap = document.createElement('span');
        iconWrap.className = 'furn-icon-wrap';
        iconWrap.appendChild(Icons.create(FURN_ICONS[type] || 'move', 18));
        inner.appendChild(iconWrap);

        const lbl = document.createElement('span');
        lbl.className = 'furn-label';
        lbl.textContent = labelText ?? FURN_LABELS[type] ?? type;
        if (type === 'tekst') {
            bindTextEditor(lbl);
        }
        inner.appendChild(lbl);

        f.appendChild(inner);

        const handle = document.createElement('span');
        handle.className = 'resize-handle';
        f.appendChild(handle);

        canvas.appendChild(f);
        updateFurnLayout(f);
        return f;
    }

    function bindTextEditor(label) {
        label.contentEditable = 'plaintext-only';
        label.setAttribute('role', 'textbox');
        label.setAttribute('aria-label', 'Tekst på kartet');
        let initial = label.textContent;
        let accepted = initial;
        label.addEventListener('focus', () => { initial = label.textContent; });
        label.addEventListener('beforeinput', event => {
            if (event.inputType === 'insertParagraph' || event.inputType === 'insertLineBreak') {
                event.preventDefault();
                label.blur();
                return;
            }
            const text = event.data ?? event.dataTransfer?.getData('text/plain');
            const selection = window.getSelection();
            const selected = label.contains(selection?.anchorNode) && label.contains(selection?.focusNode)
                ? selection.toString().length : 0;
            if (text && label.textContent.length - selected + text.length > Storage.limits.text) {
                event.preventDefault();
                Vy.toast('Tekstfelt kan ha høgst ' + Storage.limits.text + ' teikn.');
            }
        });
        label.addEventListener('input', () => {
            if (label.textContent.length > Storage.limits.text || !Storage.hasFileCapacity()) {
                label.textContent = accepted;
                Vy.toast('Teksten er for lang for kartet.');
                return;
            }
            accepted = label.textContent;
            Tabs.persist();
        });
        label.addEventListener('blur', () => {
            if (label.textContent !== initial) Storage.pushHistory();
        });
    }

    /* ── Adaptive layout: horizontal vs vertical, auto-size icon+text ── */
    function updateFurnLayout(f) {
        const w = f.offsetWidth;
        const h = f.offsetHeight;
        const rot = (parseInt(f.dataset.rotation) || 0) % 360;
        const effectiveW = (rot === 90 || rot === 270) ? h : w;
        const effectiveH = (rot === 90 || rot === 270) ? w : h;
        const inner = f.querySelector('.furn-inner');
        if (!inner) return;

        inner.classList.remove('lay-h', 'lay-v');
        inner.classList.add(effectiveW >= effectiveH ? 'lay-h' : 'lay-v');

        /* Scale icon to fit */
        const iconWrap = inner.querySelector('.furn-icon-wrap');
        const lbl = inner.querySelector('.furn-label');
        const minDim = Math.min(effectiveW, effectiveH);
        const iconSize = Math.max(12, Math.min(minDim - 8, 22));
        const svgEl = iconWrap ? iconWrap.querySelector('svg') : null;
        if (svgEl) {
            svgEl.setAttribute('width', iconSize);
            svgEl.setAttribute('height', iconSize);
        }

        /* Scale label font */
        if (lbl) {
            const maxFont = Math.max(7, Math.min(minDim * 0.3, 12));
            lbl.style.fontSize = maxFont + 'px';
        }
    }

    /* ── Get all desks / furniture ── */
    function getDesks() {
        return Array.from(canvas.querySelectorAll('.desk'));
    }

    function getFurniture() {
        return Array.from(canvas.querySelectorAll('.furniture'));
    }

    function clearCanvas() {
        App.exitSwapMode();
        App.cancelPlacement();
        gesture = null;
        canvas.querySelectorAll('.desk, .furniture').forEach(el => el.remove());
        deselectAll();
    }

    function clearDesks() {
        App.exitSwapMode();
        App.cancelPlacement();
        canvas.querySelectorAll('.desk').forEach(el => el.remove());
        deselectAll();
    }

    function getCanvasSize() {
        const wrap = canvas.parentElement;
        const style = getComputedStyle(wrap);
        const available = wrap.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
        return { w: Math.max(BASE_PLAN_WIDTH, Math.floor(available / CELL) * CELL), h: BASE_PLAN_HEIGHT };
    }

    function getChairDepth() {
        return CHAIR_DEPTH;
    }

    function getCell() {
        return CELL;
    }

    function getCanvas() {
        return canvas;
    }

    return {
        init, snap, snapPos, clamp, selectElement, deselectAll, getSelected,
        createDesk, createFurniture, updateFurnLayout,
        getDesks, getFurniture,
        clearCanvas, clearDesks, getCanvasSize, getPlanFrame, getCell, getChairDepth, getCanvas,
        getCanvasRect, visualBounds, pointOnPlan, positionItem, containsPoint, toggleFit
    };
})();
