/* Ormritaren — oppgåvekort og retting.
 *
 * Tre typar:
 *   skriv  — eleven skriv koden sjølv, testane rettar
 *   les    — eleven ser eit program og svarar på kva det skriv ut, utan å køyre
 *   rett   — eleven får eit program med vanlege nybyrjarfeil og skal fikse det
 *
 * `les` finst fordi 10. trinn har eit eige kompetansemål om å *lese og
 * forklare* Python-kode. Det blir ikkje dekt av å skrive kode sjølv.
 */
const OrmOppgaver = (function () {

    /* Kva som er meldt inn utanfrå: opne kode i editoren, hente koden,
     * køyre testar, og seie frå når ei oppgåve er løyst. */
    let vert = {};

    function init(verten) { vert = verten; }

    /* Kvar oppgåvetype har eiga farge og eige ikon. Fargen åleine ville ikkje
     * halde — han er vanskeleg å skilje for mange, og forsvinn i utskrift —
     * så typen står alltid med ord i tillegg. */
    const TYPAR = {
        skriv: { merke: 'Skriv',       ikon: 'pencil' },
        les:   { merke: 'Les koden',   ikon: 'eye' },
        rett:  { merke: 'Rett feilen', ikon: 'search' }
    };

    /** @returns {HTMLElement} kortet for éi oppgåve */
    function kort(oppgave, nr) {
        const type = TYPAR[oppgave.type] || { merke: 'Oppgåve', ikon: 'helpCircle' };

        const boks = document.createElement('section');
        boks.className = 'box4 orm-oppgave';
        boks.dataset.type = oppgave.type;
        boks.dataset.id = oppgave.id;

        const topp = document.createElement('div');
        topp.className = 'box-header orm-oppgavetopp';

        const merke = document.createElement('span');
        merke.className = 'orm-oppgavemerke';
        const ikon = document.createElement('span');
        ikon.dataset.icon = type.ikon;
        ikon.dataset.iconSize = '15';
        merke.appendChild(ikon);
        const merketekst = document.createElement('span');
        merketekst.textContent = type.merke;
        merke.appendChild(merketekst);
        topp.appendChild(merke);

        const tittel = document.createElement('span');
        tittel.className = 'orm-oppgavenummer';
        if (nr !== undefined) {
            tittel.textContent = 'Oppgåve ' + nr;
            topp.appendChild(tittel);
        }
        boks.appendChild(topp);

        boks.dataset.taskId = oppgave.id;
        const kropp = document.createElement('div');
        kropp.className = 'box-body orm-oppgavekropp';
        boks.appendChild(kropp);

        if (oppgave.tekst) {
            const p = document.createElement('p');
            p.className = 'orm-oppgavetekst';
            OrmTekst.set(p, oppgave.tekst);
            kropp.appendChild(p);
        }

        if (oppgave.type === 'les') {
            byggLes(oppgave, kropp, boks);
            hintTrapp(oppgave, kropp);
            if (oppgave.oving?.length) readingPractice(oppgave, kropp);
        }
        else byggKode(oppgave, kropp, boks);

        return boks;
    }

    /* ---- skriv og rett -------------------------------------------------- */

    function byggKode(oppgave, kropp, boks) {
        if ((oppgave.startkode || '').split('\n').some(line => line.trim() === 'pass')) {
            const placeholder = document.createElement('p');
            placeholder.className = 'orm-oppgavetekst';
            OrmTekst.set(placeholder, 'Linje med `pass` gjer ingenting. Ho held plassen open til du skriv di eiga kode der.');
            kropp.appendChild(placeholder);
        }
        const knappar = document.createElement('div');
        knappar.className = 'orm-oppgaveknappar';

        const opne = document.createElement('button');
        opne.type = 'button';
        opne.className = 'vp-button btn orm-btn-liten';
        opne.textContent = oppgave.type === 'rett'
            ? 'Hent den øydelagde koden'
            : 'Hent startkoden';
        opne.addEventListener('click', () => vert.opneKode(oppgave.startkode || '', oppgave.id));
        knappar.appendChild(opne);

        const sjekk = document.createElement('button');
        sjekk.type = 'button';
        sjekk.className = 'vp-button btn orm-btn-sjekk';
        sjekk.textContent = 'Sjekk svaret';
        knappar.appendChild(sjekk);

        kropp.appendChild(knappar);

        const svarboks = document.createElement('div');
        svarboks.className = 'orm-svar';
        svarboks.hidden = true;
        svarboks.setAttribute('role', 'status');
        kropp.appendChild(svarboks);

        const practice = oppgave.kodeoving?.length ? codingPractice(oppgave) : null;
        hintTrapp(oppgave, kropp, () => {
            if (practice) practice.open = true;
        });
        if (practice) kropp.appendChild(practice);

        sjekk.addEventListener('click', async () => {
            sjekk.disabled = true;
            sjekk.textContent = 'Førebur retting …';
            try {
                const resultat = await vert.sjekk(oppgave, fase => {
                    sjekk.textContent = fase === 'kode' ? 'Sjekkar koden …' : 'Førebur retting og sjekkar bibliotek …';
                });
                visResultat(svarboks, resultat, oppgave, boks);
            } finally {
                sjekk.disabled = false;
                sjekk.textContent = 'Sjekk svaret';
            }
        });
    }

    function visResultat(svarboks, resultat, oppgave, boks) {
        svarboks.textContent = '';
        svarboks.hidden = false;

        const feila = resultat.filter(r => !r.ok);
        const rett = resultat.length > 0 && feila.length === 0;
        const methods = resultat.filter(r => r.metode);
        const answers = resultat.filter(r => !r.metode);

        boks.classList.toggle('orm-oppgave-rett', rett);
        svarboks.className = 'orm-svar ' + (rett ? 'orm-svar-rett' : 'orm-svar-feil');

        const tittel = document.createElement('p');
        tittel.className = 'orm-svartittel';
        tittel.textContent = rett
            ? 'Svaret stemde i alle prøvene.'
            : (feila.length === 1 ? 'Ikkje heilt enno:' : `${feila.length} ting stemmer ikkje:`);
        svarboks.appendChild(tittel);

        if (methods.length && answers.length && answers.every(r => r.ok) && !rett) {
            const answerStatus = document.createElement('p');
            answerStatus.textContent = 'Resultatet stemde. Prøv no metoden frå oppgåva.';
            svarboks.appendChild(answerStatus);
        }
        if (rett) {
            vert.loest(oppgave.id);
            return;
        }

        const liste = document.createElement('ul');
        liste.className = 'orm-svarliste';
        feila.forEach(f => {
            const li = document.createElement('li');
            li.textContent = f.melding || 'Testen gjekk ikkje gjennom.';
            if (f.linje) li.textContent += ` (linje ${f.linje})`;

            if (f.type && f.type !== 'ValueError') {
                const reason = document.createElement('p');
                reason.innerHTML = OrmFeil.forklar(f);
                li.appendChild(reason);
            }
            if (f.fekk !== undefined) {
                const jf = document.createElement('div');
                jf.className = 'orm-svarjamfoer';
                jf.appendChild(jamfoerrad('Du fekk', f.fekk));
                jf.appendChild(jamfoerrad('Venta', f.vente));
                li.appendChild(jf);
            }
            liste.appendChild(li);
        });
        svarboks.appendChild(liste);
    }

    function jamfoerrad(merkelapp, verdi) {
        const rad = document.createElement('div');
        const m = document.createElement('span');
        m.className = 'orm-jamfoer-merke';
        m.textContent = merkelapp + ':';
        rad.appendChild(m);
        const v = document.createElement('code');
        v.className = 'orm-jamfoer-verdi';
        v.textContent = String(verdi);
        rad.appendChild(v);
        return rad;
    }

    /* ---- les ------------------------------------------------------------ */

    function readingFeedback(task, selected) {
        const actual = task.alternativ[selected];
        const expected = task.alternativ[task.rett];
        const lines = value => value.trim().split(String.fromCharCode(10));
        if (lines(actual).length !== lines(expected).length) {
            return 'Tel kor mange gonger print faktisk blir kalla, og sjekk kvar linjeskifta kjem.';
        }
        const different = lines(expected).findIndex((line, i) => line !== lines(actual)[i]);
        if (different > 0) {
            return 'Følg med vidare etter den fyrste utskrifta. Sjå spesielt på utskriftslinje ' + (different + 1) + '.';
        }
        if (/Error$/.test(actual) || /Error$/.test(expected)) {
            return 'Sjå om Python stoppar før køyring, eller nett når ei utrekning bruker ein verdi.';
        }
        if (actual.includes('None') !== expected.includes('None')) {
            return 'Sjekk skiljet mellom det som blir skrive ut og det funksjonen sender tilbake.';
        }
        return task.hint?.[0] || 'Følg koden éi linje om gongen før du vel igjen.';
    }

    function byggLes(oppgave, kropp, boks) {
        const pre = document.createElement('pre');
        pre.className = 'orm-leskode';
        pre.textContent = oppgave.kode;
        kropp.appendChild(pre);

        const sporsmal = document.createElement('p');
        sporsmal.className = 'orm-lessporsmal';
        sporsmal.textContent = oppgave.sporsmal || 'Kva skriv programmet ut?';
        kropp.appendChild(sporsmal);

        const gruppe = document.createElement('div');
        gruppe.className = 'orm-alternativ';
        gruppe.setAttribute('role', 'radiogroup');
        gruppe.setAttribute('aria-label', sporsmal.textContent);

        const namn = 'alt-' + oppgave.id;
        (oppgave.alternativ || []).forEach((alt, i) => {
            const merkelapp = document.createElement('label');
            merkelapp.className = 'orm-alternativ-val';

            const radio = document.createElement('input');
            radio.type = 'radio';
            radio.name = namn;
            radio.value = String(i);
            merkelapp.appendChild(radio);

            const tekst = document.createElement('code');
            tekst.textContent = alt;
            merkelapp.appendChild(tekst);

            gruppe.appendChild(merkelapp);
        });
        kropp.appendChild(gruppe);

        const knappar = document.createElement('div');
        knappar.className = 'orm-oppgaveknappar';
        const svarKnapp = document.createElement('button');
        svarKnapp.type = 'button';
        svarKnapp.className = 'vp-button btn orm-btn-sjekk';
        svarKnapp.textContent = 'Svar';
        gruppe.addEventListener('change', () => { svarKnapp.disabled = false; });
        knappar.appendChild(svarKnapp);
        kropp.appendChild(knappar);

        const svarboks = document.createElement('div');
        svarboks.className = 'orm-svar';
        svarboks.hidden = true;
        kropp.appendChild(svarboks);

        svarboks.setAttribute('role', 'status');
        svarKnapp.addEventListener('click', () => {
            const valt = gruppe.querySelector('input:checked');
            if (!valt) {
                svarboks.hidden = false;
                svarboks.className = 'orm-svar orm-svar-feil';
                svarboks.textContent = 'Vel eit av alternativa fyrst.';
                return;
            }
            const rett = Number(valt.value) === oppgave.rett;
            svarboks.textContent = '';
            svarboks.hidden = false;
            svarboks.className = 'orm-svar ' + (rett ? 'orm-svar-rett' : 'orm-svar-feil');
            boks.classList.toggle('orm-oppgave-rett', rett);

            const tittel = document.createElement('p');
            tittel.className = 'orm-svartittel';
            tittel.textContent = rett ? 'Rett!' : 'Ikkje heilt.';
            svarboks.appendChild(tittel);

            const lastAnswer = document.createElement('p');
            lastAnswer.textContent = 'Sist svart: ' + oppgave.alternativ[Number(valt.value)];
            svarboks.appendChild(lastAnswer);

            if (!rett) {
                const retry = document.createElement('p');
                OrmTekst.set(retry, readingFeedback(oppgave, Number(valt.value)));
                svarboks.appendChild(retry);
            }
            if (rett && oppgave.forklaring) {
                const f = document.createElement('p');
                f.className = 'orm-svarforklaring';
                OrmTekst.set(f, oppgave.forklaring);
                svarboks.appendChild(f);
            }

            // Halve poenget: fyrst tenkje, så sjekke sjølv. Køyring blir
            // difor fyrst tilgjengeleg etter at eleven har svart.
            const proev = document.createElement('button');
            proev.type = 'button';
            proev.className = 'vp-button btn orm-btn-liten';
            proev.textContent = 'Hent koden';
            proev.addEventListener('click', () => vert.opneKode(oppgave.kode, oppgave.id));
            svarboks.appendChild(proev);

            if (rett) vert.loest(oppgave.id);
            svarKnapp.textContent = rett ? 'Svar' : 'Prøv igjen';
            svarKnapp.disabled = rett;
        });
    }

    function pythonValue(value) {
        if (value === null) return 'None';
        if (typeof value === 'boolean') return value ? 'True' : 'False';
        if (Array.isArray(value)) return '[' + value.map(pythonValue).join(', ') + ']';
        return JSON.stringify(value);
    }

    function codingPractice(task) {
        const details = document.createElement('details');
        details.className = 'vp-accordion';
        const summary = document.createElement('summary');
        summary.textContent = 'Øv meir';
        const body = document.createElement('div');
        body.className = 'vp-accordion-body';
        const prompt = document.createElement('p');
        const context = document.createElement('p');
        const guessLabel = document.createElement('label');
        guessLabel.textContent = 'Kva verdi ventar du?';
        const prediction = document.createElement('input');
        prediction.type = 'text';
        prediction.className = 'vp-input';
        guessLabel.appendChild(prediction);
        const predictions = task.kodeoving.map(() => '');
        prediction.addEventListener('input', () => { predictions[index] = prediction.value; });
        const check = document.createElement('button');
        check.type = 'button';
        check.className = 'vp-button vp-button--primary';
        check.textContent = 'Prøv koden med dette tilfellet';
        const next = document.createElement('button');
        next.type = 'button';
        next.className = 'vp-button vp-button--tool';
        next.textContent = 'Byt øving';
        const status = document.createElement('p');
        status.setAttribute('role', 'status');
        let index = 0;
        function render() {
            const exercise = task.kodeoving[index];
            prompt.textContent = 'Øving ' + (index + 1) + ' av ' + task.kodeoving.length;
            if (exercise.oppdrag) {
                context.textContent = exercise.oppdrag;
            } else {
                const args = (exercise.args || []).map(pythonValue).join(', ');
                context.textContent = 'Følg kallet ' + exercise.fn + '(' + args + ').'
                    + (exercise.trekk ? ' Prøva bruker ei fast rekkje med ' + exercise.trekk.length + ' tilfeldige val.' : '');
            }
            guessLabel.hidden = Boolean(exercise.oppdrag || exercise.trekk || exercise.type === 'sannsyn');
            prediction.value = predictions[index];
            status.textContent = '';
        }
        check.addEventListener('click', async () => {
            check.disabled = true;
            next.disabled = true;
            status.textContent = 'Prøver koden i editoren …';
            const { referanse, oppdrag, ...test } = task.kodeoving[index];
            try {
                const results = await vert.sjekk({ ...task, testar: [test] }, fase => {
                    status.textContent = fase === 'kode' ? 'Prøver koden …' : 'Førebur prøva og sjekkar bibliotek …';
                });
                const outcome = results[0];
                status.textContent = outcome?.ok
                    ? ('Programmet gav venta resultat i denne øvinga.'
                        + (!guessLabel.hidden && prediction.value.trim()
                            ? ' Samanlikn gissinga di med ' + pythonValue(test.vent) + '.' : ''))
                    : (outcome?.melding || 'Klarte ikkje sjekke programmet.');
            } finally {
                check.disabled = false;
                next.disabled = false;
            }
        });
        next.addEventListener('click', () => {
            index = (index + 1) % task.kodeoving.length;
            render();
        });
        render();
        body.append(prompt, context, guessLabel, check, next, status);
        details.append(summary, body);
        return details;
    }

    function readingPractice(task, container) {
        const details = document.createElement('details');
        details.className = 'vp-accordion';
        const summary = document.createElement('summary');
        summary.textContent = 'Øv meir';
        const body = document.createElement('div');
        body.className = 'vp-accordion-body';
        const prompt = document.createElement('p');
        const source = document.createElement('pre');
        source.className = 'orm-leskode';
        const label = document.createElement('label');
        label.textContent = 'Skriv utskrifta eller namnet på feilen';
        const input = document.createElement('textarea');
        input.className = 'vp-input';
        input.rows = 3;
        label.appendChild(input);
        const status = document.createElement('p');
        status.setAttribute('role', 'status');
        const check = document.createElement('button');
        check.type = 'button';
        check.className = 'vp-button vp-button--primary';
        check.textContent = 'Sjekk øvinga';
        const next = document.createElement('button');
        next.type = 'button';
        next.className = 'vp-button vp-button--tool';
        next.textContent = 'Byt øving';
        const attempts = task.oving.map(() => '');
        let index = 0;
        const show = () => {
            const active = task.oving[index];
            prompt.textContent = 'Øving ' + (index + 1) + ' av ' + task.oving.length
                + (active.stdin ? '. Inndata: ' + active.stdin.join(', ') : '');
            source.textContent = active.kode;
            input.value = attempts[index];
            status.textContent = '';
        };
        const normalise = text => text.trim().split(String.fromCharCode(10))
            .map(line => line.trimEnd()).join(String.fromCharCode(10));
        input.addEventListener('input', () => { attempts[index] = input.value; });
        check.addEventListener('click', () => {
            status.textContent = normalise(input.value) === normalise(task.oving[index].vent)
                ? 'Svaret stemmer.'
                : 'Følg kvar linje i koden og prøv igjen. Sjekk mellomrom og linjeskift dersom du ventar utskrift.';
        });
        next.addEventListener('click', () => {
            index = (index + 1) % task.oving.length;
            show();
            input.focus();
        });
        show();
        body.append(prompt, source, label, check, next, status);
        details.append(summary, body);
        container.appendChild(details);
    }

    /* ---- hint ----------------------------------------------------------- */

    /** Hint kan opnast før fyrste forsøk. Kvar oppgåve held si eiga trapp. */
    function hintTrapp(oppgave, kropp, afterSolution) {
        const hint = oppgave.hint || [];
        if (!hint.length && !oppgave.loeysing) return null;

        const boks = document.createElement('div');
        boks.className = 'orm-hintboks';
        kropp.appendChild(boks);

        let vist = 0;

        const knapp = document.createElement('button');
        knapp.type = 'button';
            knapp.className = 'vp-button btn orm-btn-liten orm-btn-hint';
        knapp.textContent = hint.length ? 'Eg treng eit lite hint' : 'Vis løysingsforslag';
        boks.appendChild(knapp);

        const liste = document.createElement('div');
        liste.className = 'orm-hintliste';
        liste.setAttribute('aria-live', 'polite');
        boks.insertBefore(liste, knapp);

        knapp.addEventListener('click', () => {
            if (vist < hint.length) {
                const p = document.createElement('p');
                p.className = 'orm-hint-tekst';
                OrmTekst.set(p, hint[vist]);
                liste.appendChild(p);
                vist++;
                if (vist < hint.length) knapp.textContent = 'Vis eit hint til';
                else if (oppgave.loeysing) knapp.textContent = 'Vis løysingsforslag';
                else knapp.hidden = true;
            } else if (oppgave.loeysing) {
                visLoeysing(liste, oppgave.loeysing);
                knapp.hidden = true;
                afterSolution?.();
            }
        });

    }

    function visLoeysing(liste, loeysing) {
        const tittel = document.createElement('p');
        tittel.className = 'orm-hint-tekst';
        tittel.textContent = 'Eitt forslag til løysing — det finst ofte fleire:';
        liste.appendChild(tittel);
        const pre = document.createElement('pre');
        pre.className = 'orm-leskode';
        pre.textContent = loeysing;
        liste.appendChild(pre);
    }

    return { init, kort };
})();
