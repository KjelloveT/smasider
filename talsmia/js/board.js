const TalBoard = (() => {
    const root = document.getElementById('screen-game');
    const bank = document.getElementById('numbers-container-game');
    const input = document.getElementById('exprInput');
    const zone = document.getElementById('expression');
    const notice = document.getElementById('boardNotice');
    const keys = document.getElementById('operators');
    const undo = document.getElementById('undoMove');
    const operators = ['+', '-', '*', '/'];
    const display = token => ({ '*': '×', '/': '÷', '-': '−' }[token] || token);
    const normalize = text => text.replace(/[×xX·]/g, '*').replaceAll('÷', '/').replaceAll('−', '-');
    let writing, tokens, history, selected, goal, previous;

    function missing(i) {
        return i > 0 && /[\d)]$/.test(tokens[i - 1]) && /^[\d(]/.test(tokens[i]);
    }

    function tile(token, index) {
        const el = SmiaTiles.button(display(token), index);
        if (writing) {
            el.removeAttribute('data-position');
            el.removeAttribute('aria-label');
            el.disabled = true;
        }
        if (operators.includes(token)) el.classList.add('sm-op');
        if (token === '(' || token === ')') el.classList.add('sm-par');
        return el;
    }

    function slot(index) {
        const el = document.createElement('button');
        el.className = 'sm-slot';
        el.dataset.slot = index;
        el.setAttribute('aria-label', 'Vel rekneteikn til rute ' + index);
        el.setAttribute('aria-pressed', String(selected === index));
        el.onclick = () => {
            selected = index;
            zone.querySelectorAll('[data-slot]').forEach(b => b.setAttribute('aria-pressed', String(b === el)));
            keys.firstElementChild.focus({ preventScroll: true });
        };
        return el;
    }

    function paint() {
        if (writing) tokens = normalize(input.value).match(/\d+|[^\s]/gu) || [];
        else input.value = tokens.join(' ');
        SmiaTiles.mark(bank, tokens);
        selected = null;
        undo.disabled = !history.length;
        zone.replaceChildren();
        let parent = zone;
        tokens.forEach((token, i) => {
            if (!writing && missing(i)) parent.append(slot(i));
            if (token === '(') {
                const group = document.createElement('span');
                group.className = 'sm-group';
                parent.append(group);
                parent = group;
            }
            parent.append(tile(token, i));
            if (token === ')' && parent !== zone) parent = parent.parentElement;
        });
        if (!tokens.length) zone.textContent = writing ? 'Her ser du reknestykket ditt' : 'Dra ei brikke hit eller trykk på henne';
        const result = evaluate();
        if (result.valid && tokens.length > 1) {
            const answer = document.createElement('strong');
            answer.className = 'sm-answer';
            answer.textContent = '= ' + result.value;
            zone.append(answer);
        }
        let message = writing ? 'Kom så nær talet som råd.' : 'Flytt brikkene fritt. Trykk på ei brikke i reknestykket for å ta henne bort.';
        if (!writing && tokens.some((_, i) => missing(i))) message = 'Slepp eit teikn i ruta, eller trykk på ruta og vel teikn.';
        else if (result.valid && !writing) message = result.value === goal ? 'Fulltreff! Lever svaret.' : 'Prøv vidare til du treff talet.';
        else if (tokens.length && /Divisjon|Subtraksjon|Mellomsteg/.test(result.reason)) message = result.reason;
        notice.textContent = message;
    }

    function evaluate() {
        if (tokens.some((_, i) => missing(i))) return { reason: 'Set inn rekneteikna som manglar.' };
        return Game.validateExpression(normalize(input.value), goal);
    }

    function change(next) {
        if (writing) {
            history.push(previous);
            previous = input.value = next;
        } else {
            history.push(tokens);
            tokens = next;
        }
        paint();
    }
    function move(el, at) {
        if (writing) {
            const start = input.selectionStart;
            const text = input.value.slice(0, start) + el.dataset.token + input.value.slice(input.selectionEnd);
            if (text.length > input.maxLength) return;
            change(text);
            input.focus({ preventScroll: true });
            const pos = start + el.dataset.token.length;
            input.setSelectionRange(pos, pos);
        } else {
            change(SmiaTiles.rearrange(tokens, el, at));
        }
    }
    SmiaTiles.bind(root, zone, bank, move, el => {
        if (el.hasAttribute('data-position')) return move(el, null);
        const hole = tokens.findIndex((_, i) => missing(i));
        const fill = operators.includes(el.dataset.token) && hole !== -1;
        move(el, fill ? selected ?? hole : tokens.length);
    });
    input.oninput = () => change(input.value);
    input.onkeydown = e => { if (e.key === 'Enter') document.getElementById('submitBtn').click(); };
    undo.onclick = () => {
        if (writing) previous = input.value = history.pop();
        else tokens = history.pop();
        paint();
    };
    document.getElementById('clearMove').onclick = () => change(writing ? '' : []);

    function start(numbers, target, isWriting) {
        writing = isWriting;
        goal = target;
        input.hidden = !writing;
        document.getElementById('keyLegend').hidden = !writing;
        previous = input.value = '';
        tokens = [];
        history = [];
        bank.replaceChildren(...numbers.map(n => SmiaTiles.button(String(n))));
        keys.replaceChildren(...[...operators, '(', ')'].map(t => {
            const el = SmiaTiles.button(display(t));
            el.dataset.token = t;
            el.classList.add(operators.includes(t) ? 'sm-op' : 'sm-par');
            return el;
        }));
        paint();
    }
    function submit() {
        const result = evaluate();
        if (!result.valid) notice.textContent = result.reason;
        else if (!writing && result.diff) notice.textContent = 'Du er ' + result.diff + ' frå målet. Prøv vidare!';
        else return true;
        return false;
    }
    return { start, submit, normalize };
})();
