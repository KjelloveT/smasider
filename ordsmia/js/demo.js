const WordDemo = (() => {
    function init() {
        const demo = document.querySelector('.sm-demo');
        const bank = demo.querySelector('.sm-choices');
        const zone = demo.querySelector('.sm-example');
        const status = demo.querySelector('[role="status"]');
        const instruction = status.textContent;
        const letters = [...'LAKOS'];
        const slots = ['', '', ''];
        bank.replaceChildren(...letters.map(letter => SmiaTiles.button(letter)));

        function paint() {
            SmiaTiles.mark(bank, slots);
            zone.replaceChildren(...slots.map((letter, index) => {
                const el = letter ? SmiaTiles.button(letter, index) : document.createElement('span');
                el.dataset.slot = index;
                if (!letter) el.className = 'sm-blank';
                return el;
            }));

            const word = slots.join('');
            if (word.length < slots.length) {
                demo.removeAttribute('data-result');
                status.textContent = instruction;
                return;
            }
            const result = Game.validateWord(word, letters.map(letter => letter.toLowerCase()));
            demo.dataset.result = result.valid ? 'success' : 'retry';
            status.textContent = result.valid
                ? word + ' er eit ord! Kan du lage eit til?'
                : word + ' står ikkje i ordlista. Prøv ei anna rekkjefølgje.';
        }

        function move(el, at) {
            const from = Number(el.dataset.position);
            if (Number.isInteger(from)) {
                if (at === null) slots[from] = '';
                else [slots[from], slots[at]] = [slots[at], slots[from]];
            } else if (at >= 0 && at < slots.length) {
                slots[at] = el.dataset.token;
            } else {
                status.textContent = 'Trykk på ein bokstav i ordet for å ta han bort.';
                return;
            }
            paint();
        }

        SmiaTiles.bind(demo, zone, bank, move, el => {
            move(el, el.hasAttribute('data-position') ? null : slots.indexOf(''));
        }, true);
        paint();
    }
    return { init };
})();
