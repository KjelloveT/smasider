// Shared by the two Smia boards. Positions are boundaries in the original row.
const SmiaTiles = (() => {
    function bind(root, zone, bank, move, select, fixedSlots = false) {
        let drag, ghost, suppressed;
        const source = '[data-token],[data-position]';

        function locate(event) {
            const hit = document.elementFromPoint(event.clientX, event.clientY);
            if (bank.contains(hit)) return { remove: true, el: bank, mark: 'sm-return' };
            if (!zone.contains(hit)) return {};
            const hole = hit.closest('[data-slot]');
            if (hole) return { at: Number(hole.dataset.slot), el: hole, mark: 'sm-over' };
            let best = { distance: Infinity, at: 0 };
            for (const el of zone.querySelectorAll(fixedSlots ? '[data-slot]' : '[data-position]')) {
                const rect = el.getBoundingClientRect();
                const after = event.clientX >= rect.left + rect.width / 2;
                const dx = Math.max(0, rect.left - event.clientX, event.clientX - rect.right);
                const dy = Math.max(0, rect.top - event.clientY, event.clientY - rect.bottom);
                const distance = dx + 4 * dy;
                if (distance < best.distance) {
                    best = fixedSlots
                        ? { distance, el, at: Number(el.dataset.slot), mark: 'sm-over' }
                        : { distance, el, at: Number(el.dataset.position) + Number(after),
                            mark: after ? 'sm-after' : 'sm-before' };
                }
            }
            return best;
        }

        function clearMark() {
            drag.dest?.el?.classList.remove(drag.dest.mark);
        }

        root.addEventListener('pointerdown', event => {
            const el = event.target.closest(source);
            suppressed = null;
            if (!el || el.disabled || !event.isPrimary || event.button !== 0) return;
            drag = { el, id: event.pointerId, x: event.clientX, y: event.clientY };
            el.setPointerCapture(event.pointerId);
        });
        root.addEventListener('pointermove', event => {
            if (event.pointerId !== drag?.id) return;
            if (!ghost && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 6) return;
            if (!ghost) {
                ghost = drag.el.cloneNode(true);
                ghost.classList.add('sm-ghost');
                ghost.tabIndex = -1;
                ghost.setAttribute('aria-hidden', 'true');
                document.body.append(ghost);
            }
            ghost.style.left = event.clientX + 'px';
            ghost.style.top = event.clientY + 'px';
            clearMark();
            drag.dest = locate(event);
            drag.dest.el?.classList.add(drag.dest.mark);
        });
        function finish(event) {
            if (event.pointerId !== drag?.id) return;
            const { el } = drag;
            clearMark();
            drag = null;
            if (!ghost) return;
            ghost.remove();
            ghost = null;
            suppressed = el;
            if (event.type !== 'pointerup') return;
            const dest = locate(event);
            if (dest.remove && el.hasAttribute('data-position')) move(el, null);
            else if (dest.at !== undefined) move(el, dest.at);
        }
        for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) root.addEventListener(name, finish);
        root.addEventListener('click', event => {
            const el = event.target.closest(source);
            if (el && !el.disabled && !(el === suppressed && event.detail)) select(el);
        });
        zone.addEventListener('keydown', event => {
            const el = event.target.closest('[data-position]');
            if (!el || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
            event.preventDefault();
            const index = Number(el.dataset.position);
            const next = index + (event.key === 'ArrowLeft' ? -1 : 1);
            const selector = fixedSlots ? '[data-slot]' : '[data-position]';
            if (next < 0 || next >= zone.querySelectorAll(selector).length) return;
            move(el, !fixedSlots && next > index ? next + 1 : next);
            zone.querySelectorAll(selector)[next]?.focus();
        });
    }

    function rearrange(tokens, el, at) {
        const result = tokens.slice();
        const from = Number(el.dataset.position);
        const token = Number.isInteger(from) ? result.splice(from, 1)[0] : el.dataset.token;
        if (at !== null) result.splice(from < at ? at - 1 : at, 0, token);
        return result;
    }

    function button(text, position) {
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'sm-tile';
        el.textContent = text;
        if (position !== undefined) {
            el.dataset.position = position;
            el.setAttribute('aria-label', 'Ta bort ' + text);
        } else el.dataset.token = text;
        return el;
    }

    function mark(bank, used) {
        const left = used.slice();
        for (const el of bank.children) {
            const i = left.indexOf(el.dataset.token);
            el.disabled = i !== -1;
            if (i !== -1) left.splice(i, 1);
        }
    }
    return { bind, button, rearrange, mark };
})();
