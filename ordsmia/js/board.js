const WordBoard = (() => {
    function create(manual) {
        const root = document.getElementById(manual ? 'screen-manual' : 'screen-game');
        const bank = document.getElementById(manual ? 'letters-container-manual' : 'letters-container');
        const input = document.getElementById(manual ? 'wordInputManual' : 'wordInput');
        const zone = root.querySelector('.sm-zone');
        const notice = root.querySelector('.sm-status');
        function paint() {
            const word = input.value.toUpperCase();
            SmiaTiles.mark(bank, [...word]);
            zone.replaceChildren(...Array.from(word, (letter, i) => SmiaTiles.button(letter, i)));
            if (!word) zone.textContent = 'Dra bokstavane hit eller trykk på dei';
            const result = Game.validateWord(word);
            notice.textContent = !word ? 'Lag det lengste ordet du kan.' :
                result.valid ? 'Gyldig ord! ' + word.length + ' bokstavar.' : result.reason;
        }
        function move(el, at) {
            const next = SmiaTiles.rearrange([...input.value.toUpperCase()], el, at);
            if (next.length > 9) return;
            input.value = next.join('');
            paint();
        }
        SmiaTiles.bind(root, zone, bank, move, el => move(el, el.hasAttribute('data-position') ? null : input.value.length));
        input.addEventListener('input', paint);
        return letters => {
            input.value = '';
            bank.replaceChildren(...letters.map(letter => SmiaTiles.button(letter.toUpperCase())));
            zone.hidden = notice.hidden = false;
            paint();
        };
    }
    return { quick: create(false), manual: create(true) };
})();
