const WordBoard = (() => {
    function create(manual) {
        const root = document.getElementById(manual ? 'screen-manual' : 'screen-game');
        const bank = document.getElementById(manual ? 'letters-container-manual' : 'letters-container');
        const input = document.getElementById(manual ? 'wordInputManual' : 'wordInput');
        const zone = root.querySelector('.sm-zone');
        const notice = root.querySelector('.sm-status');
        function feedback(word, checked) {
            const result = Game.validateWord(word);
            const error = !result.valid && (checked || word.length >= 3);
            notice.classList.toggle('vp-notice--error', error);
            notice.classList.toggle('vp-notice--success', result.valid);
            input.setAttribute('aria-invalid', String(error));
            notice.textContent = !word && !checked ? 'Lag det lengste ordet du kan.' :
                result.valid ? 'Gyldig ord! ' + word.length + ' bokstavar.' : result.reason;
            if (checked && error && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
                zone.animate([0, -5, 5, -3, 3, 0].map(x => ({ transform: 'translateX(' + x + 'px)' })),
                    { duration: 290, easing: 'ease-out' });
            }
            return result.valid;
        }

        function paint() {
            const word = input.value.toUpperCase();
            SmiaTiles.mark(bank, [...word]);
            zone.replaceChildren(...Array.from(word, (letter, i) => SmiaTiles.button(letter, i)));
            if (!word) zone.textContent = 'Dra bokstavane hit eller trykk på dei';
            feedback(word, false);
        }
        function move(el, at) {
            const next = SmiaTiles.rearrange([...input.value.toUpperCase()], el, at);
            if (next.length > 9) return;
            input.value = next.join('');
            paint();
        }
        SmiaTiles.bind(root, zone, bank, move, el => move(el, el.hasAttribute('data-position') ? null : input.value.length));
        input.addEventListener('input', paint);
        function start(letters) {
            input.value = '';
            bank.replaceChildren(...letters.map(letter => SmiaTiles.button(letter.toUpperCase())));
            zone.hidden = notice.hidden = false;
            paint();
        }
        return { start, check: () => feedback(input.value.trim(), true) };
    }
    return { quick: create(false), manual: create(true) };
})();
