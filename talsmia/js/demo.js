// The example shares the game's arithmetic rules, but has no timer or score.
(() => {
    const demo = document.querySelector('.sm-demo');
    const bank = demo.querySelector('.sm-choices');
    const zone = demo.querySelector('.sm-sum');
    const relation = demo.querySelector('.sm-example b');
    const status = demo.querySelector('[role="status"]');
    const instruction = status.textContent;
    const numbers = [4, 75, 2, 25];
    const signs = ['+', '−', '×', '÷'];
    const slots = ['', '', ''];

    function tile(token, position) {
        const el = SmiaTiles.button(token, position);
        if (signs.includes(token)) el.classList.add('sm-op');
        return el;
    }

    function paint() {
        SmiaTiles.mark(bank, slots);
        zone.replaceChildren(...slots.map((token, index) => {
            const el = token ? tile(token, index) : document.createElement('span');
            el.dataset.slot = index;
            if (!token) {
                el.className = 'sm-blank';
                el.setAttribute('role', 'img');
                el.setAttribute('aria-label', index === 1 ? 'Tom rute for rekneteikn' : 'Tom talrute');
            }
            return el;
        }));

        relation.textContent = '=';
        if (slots.includes('')) {
            demo.removeAttribute('data-result');
            status.textContent = instruction;
            return;
        }
        const result = Game.parseAndEvaluate(TalBoard.normalize(slots.join('')), numbers);
        const solved = result.valid && result.value === 100;
        demo.dataset.result = solved ? 'success' : 'retry';
        if (solved) {
            status.textContent = 'Rett! Kan du lage 100 på ein annan måte?';
        } else {
            relation.textContent = '≠';
            const reason = result.valid ? 'Du fekk ' + result.value : result.reason;
            status.textContent = reason + '. Prøv eit anna tal eller teikn.';
        }
    }

    function move(el, at) {
        const from = Number(el.dataset.position);
        const token = el.dataset.token ?? slots[from];
        if (at === null) {
            slots[from] = '';
        } else if (signs.includes(token) !== (at === 1)) {
            status.textContent = 'Legg rekneteiknet i midten og eit tal på kvar side.';
            return;
        } else {
            if (Number.isInteger(from)) slots[from] = slots[at];
            slots[at] = token;
        }
        paint();
    }

    bank.replaceChildren(...[...numbers.map(String), ...signs].map(token => tile(token)));
    SmiaTiles.bind(demo, zone, bank, move, el => {
        if (el.hasAttribute('data-position')) return move(el, null);
        if (signs.includes(el.dataset.token)) return move(el, 1);
        const open = [0, 2].find(i => !slots[i]);
        if (open !== undefined) move(el, open);
        else status.textContent = 'Trykk på talet du vil ta bort, eller dra eit nytt tal oppå det.';
    }, true);
    paint();
})();
