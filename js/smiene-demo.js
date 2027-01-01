// A practice move only. It never touches the active round, clock or history.
(() => {
    const demo = document.querySelector('.sm-demo');
    const numbers = document.body.dataset.vpApp === 'talsmia';
    const choices = demo.querySelector('.sm-choices');
    const example = demo.querySelector('.sm-example');
    const blank = demo.querySelector('.sm-blank');
    const message = demo.querySelector('[role="status"]');
    const instruction = message.textContent;
    const answers = numbers ? ['+', '−', '×', '÷'] : ['A', 'E', 'O', 'I'];
    const hints = {
        '+': '25 + 4 blir 29. Prøv eit anna teikn.',
        '−': '25 − 4 blir 21. Prøv eit anna teikn.',
        '÷': '25 delt på 4 gir ikkje eit heilt tal. Prøv eit anna teikn.'
    };

    function reset() {
        blank.textContent = '?';
        message.textContent = instruction;
        demo.removeAttribute('data-result');
        choices.replaceChildren(...answers.map(token => {
            const button = SmiaTiles.button(token);
            if (numbers) button.classList.add('sm-op');
            return button;
        }));
    }

    function tryTile(button) {
        const token = button.dataset.token;
        blank.textContent = token;
        const correct = token === (numbers ? '×' : 'O');
        demo.dataset.result = correct ? 'success' : 'retry';
        if (!correct) {
            message.textContent = numbers
                ? hints[token]
                : 'Du laga S' + token + 'L. Kva bokstav treng du for å lage SOL?';
            return;
        }
        message.textContent = numbers
            ? 'Rett! 25 × 4 blir 100. I spelet får du seks tal å velje mellom.'
            : 'Du laga SOL! I spelet får du ni bokstavar. Lengre ord gir fleire poeng.';
        const again = document.createElement('button');
        again.className = 'vp-button vp-button--compact';
        again.textContent = 'Prøv på nytt';
        again.onclick = () => {
            reset();
            choices.firstElementChild.focus({ preventScroll: true });
        };
        choices.replaceChildren(again);
        again.focus({ preventScroll: true });
    }

    SmiaTiles.bind(demo, example, choices, tryTile, tryTile);
    reset();
})();
