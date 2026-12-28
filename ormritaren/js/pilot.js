/* Små føredøme med kjende verdiar. Editor-sporet kjem frå Python. */
const OrmPilot = (function () {
    const CATALOGUE = {
        grunnkurs: {
            input: {
                title: 'Frå tast til tal',
                prompt: 'Tenk: Du skriv 3. Kva blir to like svar som tekst?',
                columns: ['Handling', 'Verdi', 'Type'],
                steps: [
                    ['Les éi inntasting', ['input får teiknet 3', '"3"', 'str']],
                    ['Set saman teksten', ['"3" + "3"', '"33"', 'str']],
                    ['Gjer om til eit heiltal', ['int("3")', 3, 'int']],
                    ['Legg saman tala', ['3 + 3', 6, 'int']],
                ],
                practice: 'Prøv inndata 12 og 0. Forklar kvifor tekst og tal gjev ulike svar.',
                code: 'tekst = input("Skriv eit heiltal: ")\nprint(tekst + tekst)\ntal = int(tekst)\nprint(tal + tal)',
            },
            loekker: {
                title: 'Kven blir med i summen?',
                prompt: 'Gjett om 4 kjem med i range(1, 4).',
                columns: ['Kort', 'Sum før', 'Sum etter'],
                steps: [1, 2, 3].map(n => ['Legg til ' + n, [n, n * (n - 1) / 2, n * (n + 1) / 2]])
                    .concat([['Sjå stoppmerket', ['4: stoppmerke', 6, 'inga ny runde']]]),
                practice: 'Flytt print ut av lykkja. Prøv så å summere til 1 og til 5. Kor mange linjer skriv du ut kvar gong?',
                code: 'total = 0\nfor tal in range(1, 4):\n    total += tal\n    print(total)',
            },
            val: callPilot(),
            funksjonar: callPilot(),
        },
        sannsyn: {
            'to-terningar': {
                title: 'Frå to terningar til ein indeks',
                prompt: 'Gjett kvar paret 6 + 6 hamnar. Prøveserien har tre førehandsvalde par.',
                columns: ['Par', 'Indeks', 'Frekvens etter kastet'],
                steps: [[1, 1], [1, 6], [6, 6]].map(([a, b]) => ['Vis kastet ' + a + ' + ' + b, [a + ' + ' + b, a + b, 1]])
                    .concat([['Samanlikn med alle 36 ordna par', null]]),
                indices: true,
                practice: 'Forklar kvifor elleve moglege summar treng tretten plassar her. I verkelege kast finst 36 ordna par, og seks av dei gjev 7.',
                code: 'tal = [0] * 13\nfor fyrste, andre in [(1, 1), (1, 6), (6, 6)]:\n    sum_kast = fyrste + andre\n    tal[sum_kast] += 1\nprint(tal)',
            },
        },
        funksjonar: {
            'teikn-graf': {
                title: 'Frå tabellrad til punkt',
                prompt: 'Gjett y når x er 0 i funksjonen 2x + 1.',
                columns: ['x', 'y', 'Punkt'],
                steps: [-1, 0, 1].map(x => ['Vis punktet for x = ' + x, [x, 2 * x + 1, '(' + x + ', ' + (2 * x + 1) + ')']])
                    .concat([['Bind saman punkta', null]]),
                plot: true,
                practice: 'Byt uttrykket til x ** 2. Kva veit vi om funksjonen mellom punkta? Legg til fleire x-verdiar og sjå kva figuren viser.',
                code: 'import matplotlib.pyplot as plt\nx = [-1, 0, 1]\ny = []\nfor tal in x:\n    y.append(2 * tal + 1)\nprint(y)\nplt.plot(x, y)\nplt.show()',
            },
        },
    };

    function callPilot() {
        const a = 4;
        const b = 7;
        return {
            title: 'Kva veg tek kallet?',
            prompt: 'Gjett kva storst(4, 7) returnerer.',
            columns: ['Handling', 'Verdi', 'Utskrift'],
            steps: [
                ['Legg inn argumenta', ['Lokale namn', 'a = ' + a + ', b = ' + b, 'tom']],
                ['Sjekk vilkåret', [a + ' > ' + b, a > b ? 'True' : 'False', 'tom']],
                ['Følg den valde greina', ['return', Math.max(a, b), 'tom']],
                ['Kall print', ['print(svar)', Math.max(a, b), Math.max(a, b)]],
            ],
            practice: 'Prøv storst(7, 7) og storst(9, 2). Forklar kvifor likskap gjev rett resultat.',
            code: 'def storst(a, b):\n    if a > b:\n        return a\n    return b\n\nsvar = storst(4, 7)\nprint(svar)',
        };
    }

    function element(tag, text) {
        const node = document.createElement(tag);
        if (text !== undefined) node.textContent = text;
        return node;
    }

    function plot(canvas, rows, connect) {
        const ctx = canvas.getContext('2d');
        const point = (x, y) => [120 + x * 66, 112 - y * 25];
        ctx.clearRect(0, 0, 240, 154);
        ctx.strokeStyle = '#142820';
        ctx.beginPath();
        ctx.moveTo(22, 112);
        ctx.lineTo(220, 112);
        ctx.moveTo(120, 144);
        ctx.lineTo(120, 24);
        ctx.stroke();
        ctx.fillText('x', 224, 116);
        ctx.fillText('y', 125, 22);
        if (connect) {
            ctx.beginPath();
            rows.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](...point(x, y)));
            ctx.stroke();
        }
        rows.forEach(([x, y, label]) => {
            const [px, py] = point(x, y);
            ctx.beginPath();
            ctx.arc(px, py, 4, 0, 2 * Math.PI);
            ctx.fill();
            ctx.fillText(label, px + 5, py - 5);
        });
        canvas.setAttribute('aria-label', rows.length
            ? 'Koordinatsystem med punkta ' + rows.map(row => row[2]).join(', ')
            : 'Tomt koordinatsystem');
    }

    function panel(moduleId, lessonId, loadCode) {
        const pilot = CATALOGUE[moduleId]?.[lessonId];
        if (!pilot) return null;

        const block = element('details');
        block.className = 'vp-accordion orm-pilot';
        block.appendChild(element('summary', pilot.title));
        const content = element('div');
        content.className = 'vp-accordion-body';
        content.append(element('p', 'Føredøme med førehandsvalde verdiar.'), element('p', pilot.prompt));
        const table = element('table');
        table.className = 'vp-data-table';
        const headings = table.createTHead().insertRow();
        for (const column of pilot.columns) {
            const heading = element('th', column);
            heading.scope = 'col';
            headings.appendChild(heading);
        }
        const body = table.createTBody();
        content.appendChild(table);
        const message = element('p');
        message.setAttribute('role', 'status');
        content.appendChild(message);
        let bins;
        let canvas;
        if (pilot.plot) {
            canvas = element('canvas');
            canvas.width = 240;
            canvas.height = 154;
            canvas.setAttribute('role', 'img');
            content.appendChild(canvas);
            plot(canvas, [], false);
        }
        const theory = element('p');
        theory.hidden = true;
        if (pilot.indices) {
            bins = element('ol');
            bins.className = 'orm-pilot-bins';
            for (let i = 0; i <= 12; i++) bins.appendChild(element('li', i + (i < 2 ? ' · umogleg' : ' · 0')));
            content.append(bins, theory);
        }
        const action = element('button', pilot.steps[0][0]);
        action.className = 'vp-button vp-button--primary';
        action.type = 'button';
        const practice = element('p', pilot.practice);
        practice.hidden = true;
        const editor = element('button', 'Hent programmet til editoren');
        editor.type = 'button';
        editor.className = 'vp-button vp-button--tool';
        editor.addEventListener('click', () => loadCode(pilot.code));
        let index = 0;
        const seen = [];
        action.addEventListener('click', () => {
            if (index === pilot.steps.length) {
                index = 0;
                seen.length = 0;
                body.replaceChildren();
                practice.hidden = true;
                theory.hidden = true;
                message.textContent = 'Føredømet er nullstilt.';
                if (bins) [...bins.children].forEach((el, i) => { el.textContent = i + (i < 2 ? ' · umogleg' : ' · 0'); });
            } else {
                const [label, values] = pilot.steps[index++];
                if (values) {
                    seen.push(values);
                    const row = body.insertRow();
                    for (const value of values) row.insertCell().textContent = String(value);
                    if (bins) bins.children[values[1]].textContent = values[1] + ' · ' + values[2];
                }
                message.textContent = values ? values.join(' · ') : label;
                if (bins && !values) {
                    const allPairs = Array(13).fill(0);
                    for (let first = 1; first <= 6; first++) {
                        for (let second = 1; second <= 6; second++) allPairs[first + second]++;
                    }
                    theory.textContent = 'Teori, av 36 ordna par: '
                        + allPairs.slice(2).map((count, i) => (i + 2) + ' → ' + count).join(' · ')
                        + '. Teljarane over kjem frå berre dei tre faste kasta.';
                    theory.hidden = false;
                }
                practice.hidden = index < pilot.steps.length;
            }
            if (canvas) plot(canvas, seen, index === pilot.steps.length);
            action.textContent = pilot.steps[index]?.[0] || 'Prøv føredømet om att';
        });
        content.append(action, practice, editor);
        block.appendChild(content);
        return block;
    }

    return { panel };
})();
