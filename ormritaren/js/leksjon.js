/* Ormritaren — leksjonsvising og kodeløype.
 *
 * Ei leksjon har fire delar: læretekst med eit køyrbart døme, ein kodeløype
 * der programmet blir bygd opp steg for steg, oppgåver, og ei oppsummering.
 *
 * Læreteksten kjem som blokker i JSON og blir bygd med textContent og
 * element vi lagar sjølve — aldri innerHTML på ein streng frå fila
 * (AGENTS.md §5.3). Det kostar litt meir kode enn å skrive HTML rett i JSON,
 * men er den einaste forma som framleis er trygg den dagen ein lærar
 * importerer eit oppgåvesett han har fått tilsendt.
 */
const OrmLeksjon = (function () {

    let modul = null;         // heile modulfila
    let leksjon = null;       // den aktive leksjonen
    let indeks = 0;
    let vert = {};            // callbacks inn i app.js
    let loypesteg = 0;
    let bridges = null;
    let availableModules = [];
    let preview = false;
    let editorPreview = false;

    const VYRDE_POSAR = {
        glad: {
            src: 'resources/vyrde-glad.png',
            alt: 'Vyrde helsar med eit stort smil',
            width: 380,
            height: 384
        },
        tenkande: {
            src: 'resources/vyrde-tenkande.png',
            alt: 'Vyrde tenkjer med handa på haka'
        },
        byggjer: {
            src: 'resources/vyrde-byggjer.png',
            alt: 'Vyrde byggjer eit program av klossar'
        },
        oppgaver: {
            src: 'resources/vyrde-oppgaver.png',
            alt: 'Vyrde held ein blyant og eit oppgåveark'
        }
    };

    function init(verten) {
        vert = verten;
        preview = Boolean(verten.preview);
        editorPreview = Boolean(verten.editorPreview);
    }

    async function loadBridges() {
        try {
            const response = await fetch('moduler/bruer.json');
            return response.ok ? await response.json() : null;
        } catch {
            return null;
        }
    }

    /* ---- lasting -------------------------------------------------------- */

    async function last(modulId, leksjonId) {
        const [katalog, support] = await Promise.all([
            fetch('moduler/index.json').then(response => response.json()),
            loadBridges()
        ]);
        bridges = support;
        availableModules = (katalog.modular || []).filter(item => item.klar !== false);
        if (!preview) await OrmFramgang.setCatalogue(availableModules);
        const oppf = (katalog.modular || []).find(m => m.id === modulId);
        if (!oppf) throw new Error(`Fann ingen modul som heiter ${modulId}`);
        if (oppf.klar === false) throw new Error(`${oppf.tittel} er ikkje skriven enno.`);

        modul = await (await fetch('moduler/' + oppf.fil)).json();
        modul.katalog = oppf;

        const idar = modul.leksjonar.map(l => l.id);
        const valt = leksjonId || (!preview && OrmFramgang.neste(modul.id, idar)) || idar[0];
        indeks = Math.max(0, idar.indexOf(valt));
        leksjon = modul.leksjonar[indeks];

        if (!preview) OrmFramgang.merk(modul.id, leksjon.id, {});
        return { modul, leksjon, indeks };
    }

    /* ---- rendering ------------------------------------------------------ */

    function teikn(panel) {
        panel.textContent = '';
        loypesteg = 0;

        // data-bolk lèt redigeringsverktøyet rulle førehandsvisinga til den
        // same delen som læraren står og skriv i.
        const merk = (node, namn) => { node.dataset.bolk = namn; return node; };

        panel.appendChild(merk(topptekst(), 'om'));
        const core = bridgePanel(true);
        if (core) panel.appendChild(merk(core, 'grunnlag'));
        const pilot = OrmPilot.panel(modul.id, leksjon.id, kode => vert.opneKode(kode));
        if (pilot) panel.appendChild(merk(pilot, 'pilot'));
        const support = bridgePanel();
        if (support) panel.appendChild(merk(support, 'stotte'));
        if (leksjon.tekst?.length) {
            panel.appendChild(merk(trekkspel('Kom og lær med meg', 'tekst', blokker(leksjon.tekst), VYRDE_POSAR.glad), 'tekst'));
        }

        if (leksjon.doeme) panel.appendChild(merk(doeme(leksjon.doeme), 'doeme'));
        if (leksjon.loype) panel.appendChild(merk(loype(leksjon.loype), 'loype'));
        if (leksjon.oppgaver?.length) {
            panel.appendChild(merk(oppgaver(leksjon.oppgaver), 'oppgaver'));
        }
        if (leksjon.oppsummering) panel.appendChild(avslutning());
        const exploration = bridges?.explore?.[leksjon.id];
        if (exploration) {
            const explore = document.createElement('p');
            OrmTekst.set(explore, exploration);
            panel.appendChild(merk(trekkspel('Utforsk', 'utforsk', explore), 'utforsk'));
        }
        const application = bridges?.apply?.[leksjon.id];
        if (application) {
            const practice = OrmOppgaver.kort({
                ...application, id: 'bruk-' + leksjon.id, type: 'skriv'
            });
            panel.appendChild(merk(trekkspel(application.title, 'bruk', practice), 'bruk'));
        }
        updateSolved(panel);
        for (const card of panel.querySelectorAll('[data-task-id]')) {
            if (!preview && finnOppgave(card.dataset.taskId)) card.appendChild(shareButton(card.dataset.taskId));
        }
        if (window.hydrateIcons) hydrateIcons(panel);
    }

    function bridgePanel(core = false) {
        const required = new Set(bridges?.first?.[modul.id]?.[leksjon.id] || []);
        const ids = (bridges?.routes[modul.id]?.[leksjon.id] || [])
            .filter(id => core === required.has(id));
        if (!ids.length) return null;
        const content = document.createElement('div');
        if (core) {
            const heading = document.createElement('h2');
            heading.textContent = 'Dette treng du i koden';
            content.appendChild(heading);
        }
        for (const id of ids) {
            const [title, explanation, code, activity] = bridges.cards[id];
            const card = document.createElement(core ? 'section' : 'details');
            card.className = core ? 'vp-panel vp-panel--plain vp-panel--compact orm-bru' : 'vp-accordion';
            const summary = document.createElement(core ? 'h3' : 'summary');
            summary.textContent = title;
            const body = document.createElement('div');
            body.className = 'vp-accordion-body';
            const text = document.createElement('p');
            text.textContent = explanation;
            const sample = document.createElement('pre');
            sample.className = 'orm-leskode';
            sample.textContent = code;
            const instruction = document.createElement('p');
            instruction.textContent = activity;
            const loadButton = document.createElement('button');
            loadButton.type = 'button';
            loadButton.className = 'vp-button vp-button--tool';
            loadButton.textContent = 'Prøv dømet i editoren';
            loadButton.addEventListener('click', () => vert.opneKode(code));
            body.append(text, sample, instruction, loadButton);
            card.append(summary, body);
            content.appendChild(card);
        }
        if (core) return content;
        return trekkspel('Førebuing og små øvingar', 'stotte', content);
    }

    function topptekst() {
        const topp = document.createElement('header');
        topp.className = 'orm-leksjonstopp';

        const sti = document.createElement('a');
        sti.className = 'orm-leksjonssti';
        sti.href = 'index.html';
        sti.textContent = '← ' + modul.tittel;
        topp.appendChild(sti);

        const teljar = document.createElement('p');
        teljar.className = 'orm-leksjonsteljar';
        teljar.textContent = `Leksjon ${indeks + 1} av ${modul.leksjonar.length}`;
        topp.appendChild(teljar);

        const h1 = document.createElement('h1');
        h1.className = 'heading2 no-mt';
        h1.textContent = leksjon.tittel;
        topp.appendChild(h1);

        const solved = document.createElement('p');
        solved.className = 'orm-loeyste';
        solved.setAttribute('aria-live', 'polite');
        if (preview) {
            const notice = document.createElement('p');
            notice.textContent = 'Lærarførehandsvising. Du kan prøve oppgåvene her utan å registrere elevframgang.';
            topp.appendChild(notice);
        } else {
            topp.append(solved, shareButton());
            updateSolved(topp);
        }

        if (leksjon.kompetansemaal?.length) {
            const maal = document.createElement('details');
            maal.className = 'orm-maal';
            const s = document.createElement('summary');
            s.textContent = 'Læreplan og lokale mål';
            maal.appendChild(s);
            const ul = document.createElement('ul');
            ul.className = 'orm-maalliste';
            leksjon.kompetansemaal.forEach(m => {
                const li = document.createElement('li');
                li.textContent = m;
                ul.appendChild(li);
            });
            maal.appendChild(ul);
            topp.appendChild(maal);
        }

        return topp;
    }

    /** Læretekst-blokkene. Berre desse fire typane finst — med vilje. */
    function blokker(liste) {
        const boks = document.createElement('div');
        boks.className = 'orm-leksjonstekst';

        liste.forEach(b => {
            if (b.type === 'avsnitt') {
                const p = document.createElement('p');
                OrmTekst.set(p, b.tekst);
                boks.appendChild(p);

            } else if (b.type === 'kode') {
                const pre = document.createElement('pre');
                pre.className = 'orm-leskode';
                pre.textContent = b.kode;
                boks.appendChild(pre);

            } else if (b.type === 'merk') {
                const p = document.createElement('p');
                p.className = 'orm-merk';
                OrmTekst.set(p, b.tekst);
                boks.appendChild(p);

            } else if (b.type === 'punkt') {
                const ul = document.createElement('ul');
                ul.className = 'orm-punktliste';
                (b.punkt || []).forEach(t => {
                    const li = document.createElement('li');
                    OrmTekst.set(li, t);
                    ul.appendChild(li);
                });
                boks.appendChild(ul);
            }
        });

        return boks;
    }

    /* ---- døme ----------------------------------------------------------- */

    function doeme(d) {
        const innhald = document.createElement('div');

        const pre = document.createElement('pre');
        pre.className = 'orm-leskode';
        pre.textContent = d.kode;
        innhald.appendChild(pre);

        if (d.oppmoding) {
            const p = document.createElement('p');
            p.className = 'orm-oppmoding';
            OrmTekst.set(p, d.oppmoding);
            innhald.appendChild(p);
        }

        const knapp = document.createElement('button');
        knapp.type = 'button';
        knapp.className = 'vp-button btn orm-btn-liten';
        knapp.textContent = 'Hent dømet inn i editoren';
        knapp.addEventListener('click', () => vert.opneKode(d.kode));
        innhald.appendChild(knapp);

        return trekkspel('Prøv sjølv', 'doeme', innhald, VYRDE_POSAR.tenkande);
    }

    /* ---- kodeløype ------------------------------------------------------ */

    function loype(t) {
        const innhald = document.createElement('div');
        innhald.className = 'orm-loype';

        /* Ein fast notis om kva ei løype er. Utan han er det ikkje opplagt at
         * stega heng saman til eitt program — mange trur kvart steg er ei ny,
         * lausriven oppgåve, og går glipp av at koden veks. */
        const notis = document.createElement('p');
        notis.className = 'orm-loype-notis';
        OrmTekst.set(notis,
            '**Dette er ei løype.** Du byggjer eitt ferdig program steg for steg. ' +
            'Kvart steg legg til nokre linjer — dei nye blir markerte i editoren — ' +
            'og du køyrer undervegs for å sjå kva som endra seg.' +
            (t.maal ? ` I denne løypa lagar du **${t.maal}**.` : ''));
        innhald.appendChild(notis);

        const tekst = document.createElement('p');
        tekst.className = 'orm-loypetekst';
        innhald.appendChild(tekst);

        const proev = document.createElement('p');
        proev.className = 'orm-oppmoding';
        innhald.appendChild(proev);

        const rad = document.createElement('div');
        rad.className = 'orm-loyperad';

        const foerre = document.createElement('button');
        foerre.type = 'button';
        foerre.className = 'vp-button btn orm-btn-liten';
        foerre.textContent = 'Førre';
        rad.appendChild(foerre);

        const teljar = document.createElement('span');
        teljar.className = 'orm-loypeteljar';
        rad.appendChild(teljar);

        const neste = document.createElement('button');
        neste.type = 'button';
        neste.className = 'vp-button btn orm-btn-liten orm-btn-neste';
        neste.textContent = 'Neste steg';
        rad.appendChild(neste);

        innhald.appendChild(rad);

        const vis = (n, skrivKode) => {
            const index = Math.max(0, Math.min(n, t.steg.length - 1));
            const steg = t.steg[index];
            if (skrivKode) {
                const previousCode = index > 0 ? t.steg[index - 1].kode : '';
                if (vert.opneLoypesteg(steg.kode, nyeLinjer(previousCode, steg.kode)) === false) return;
            }
            loypesteg = index;
            OrmTekst.set(tekst, steg.tekst);
            OrmTekst.set(proev, steg.proev || '');
            proev.hidden = !steg.proev;
            teljar.textContent = `Steg ${loypesteg + 1} av ${t.steg.length}`;
            foerre.disabled = loypesteg === 0;
            neste.disabled = loypesteg === t.steg.length - 1;
        };

        foerre.addEventListener('click', () => vis(loypesteg - 1, true));
        neste.addEventListener('click', () => vis(loypesteg + 1, true));

        const start = document.createElement('button');
        start.type = 'button';
        start.className = 'vp-button btn orm-btn-liten';
        start.textContent = 'Start løypa';
        start.addEventListener('click', () => vis(0, true));
        rad.insertBefore(start, foerre);

        vis(0, false);
        return trekkspel(t.tittel || 'Bygg programmet steg for steg', 'loype', innhald, VYRDE_POSAR.byggjer);
    }

    /** Kva linjer som er nye i dette steget, så editoren kan markere dei.
     *  Vi lagrar heile koden per steg framfor eit diff — eit steg kan då
     *  aldri hamne i utakt med førehistoria si, og eleven kan hoppe rett
     *  til steg 5 utan at vi må spele av 1–4. */
    function nyeLinjer(foer, etter) {
        const gamle = foer ? foer.split('\n') : [];
        const nye = etter.split('\n');
        const att = gamle.slice();
        const treff = [];

        nye.forEach((linje, i) => {
            const j = att.indexOf(linje);
            if (j >= 0) att.splice(j, 1);   // fanst frå før
            else treff.push(i);             // ny i dette steget
        });
        return treff;
    }

    /* ---- oppgåver ------------------------------------------------------- */

    function oppgaver(liste) {
        const innhald = document.createElement('div');
        liste.forEach((o, i) => innhald.appendChild(OrmOppgaver.kort(o, i + 1)));
        return trekkspel('Oppgåver', 'oppgaver', innhald, VYRDE_POSAR.oppgaver);
    }

    /* ---- oppsummering og navigasjon ------------------------------------- */

    function avslutning() {
        const seksjon = document.createElement('section');
        seksjon.className = 'orm-leksjon-avslutning';
        seksjon.dataset.bolk = 'oppsummering';
        seksjon.appendChild(deltittel('Kort oppsummert'));
        const p = document.createElement('p');
        OrmTekst.set(p, leksjon.oppsummering);
        seksjon.appendChild(p);
        seksjon.appendChild(navigasjon());
        return seksjon;
    }

    function trekkspel(tittel, namn, innhald, vyrdePose) {
        const details = document.createElement('details');
        details.className = 'vp-accordion orm-leksjon-accordion';
        if (namn === 'tekst') details.open = true;

        const summary = document.createElement('summary');
        summary.className = 'orm-leksjon-summary';
        const tekst = document.createElement('span');
        tekst.textContent = tittel;
        summary.appendChild(tekst);

        if (vyrdePose) {
            const vyrde = document.createElement('img');
            vyrde.className = 'orm-accordion-vyrde';
            vyrde.src = vyrdePose.src;
            vyrde.width = vyrdePose.width || 384;
            vyrde.height = vyrdePose.height || 368;
            vyrde.alt = vyrdePose.alt;
            vyrde.loading = 'lazy';
            summary.appendChild(vyrde);
        }

        const body = document.createElement('div');
        body.className = 'orm-accordion-body';
        body.appendChild(innhald);
        details.append(summary, body);
        return details;
    }

    function navigasjon() {
        const nav = document.createElement('nav');
        nav.className = 'orm-leksjonsnav';
        nav.setAttribute('aria-label', 'Naviger mellom leksjonar');

        if (editorPreview) return nav;
        if (indeks > 0) nav.appendChild(navlenkje(modul.leksjonar[indeks - 1], '← Førre'));

        if (!preview) {
            const ferdig = document.createElement('button');
            ferdig.type = 'button';
            ferdig.className = 'vp-button btn orm-btn-ferdig';
            const alt = OrmFramgang.erFerdig(modul.id, leksjon.id);
            ferdig.textContent = alt ? 'Gjennomgått ✓' : 'Merk som gjennomgått';
            ferdig.disabled = alt;
            ferdig.addEventListener('click', () => {
                OrmFramgang.merk(modul.id, leksjon.id, { status: 'ferdig' });
                ferdig.textContent = 'Gjennomgått ✓';
                ferdig.disabled = true;
            });
            nav.appendChild(ferdig);
        }

        if (indeks < modul.leksjonar.length - 1) {
            nav.appendChild(navlenkje(modul.leksjonar[indeks + 1], 'Neste →'));
        }
        if (modul.id === 'grunnkurs' && indeks === modul.leksjonar.length - 1 && availableModules.length) {
            const topics = document.createElement('div');
            topics.className = 'orm-temaoeyer';
            const title = document.createElement('h3');
            title.textContent = 'Vel eit tema å arbeide vidare med';
            topics.appendChild(title);
            for (const next of availableModules.filter(item => item.id !== modul.id)) {
                const link = document.createElement('a');
                link.className = 'vp-button vp-button--tool';
                link.href = 'kode.html?' + new URLSearchParams(preview ? { modul: next.id, laerar: '1' } : { modul: next.id });
                link.textContent = next.tittel;
                topics.appendChild(link);
            }
            nav.appendChild(topics);
        }
        return nav;
    }

    function navlenkje(mot, tekst) {
        const a = document.createElement('a');
        a.className = 'vp-button btn orm-btn-liten';
        a.href = `kode.html?modul=${encodeURIComponent(modul.id)}&leksjon=${encodeURIComponent(mot.id)}`;
        if (preview) a.href += '&laerar=1';
        a.textContent = tekst;
        return a;
    }

    function deltittel(tekst, ikon) {
        const h = document.createElement('h2');
        h.className = 'heading4 orm-deltittel';
        if (ikon) {
            const i = document.createElement('span');
            i.dataset.icon = ikon;
            i.dataset.iconSize = '18';
            h.appendChild(i);
        }
        const t = document.createElement('span');
        t.textContent = tekst;
        h.appendChild(t);
        return h;
    }

    /* ---- offentleg ------------------------------------------------------ */

    const finnOppgave = (id) => (leksjon?.oppgaver || []).find(o => o.id === id) || null;

    function updateSolved(container) {
        if (preview) return;
        const label = container.querySelector('.orm-loeyste');
        const tasks = leksjon?.oppgaver || [];
        if (!label || !tasks.length) return;
        const solved = new Set(OrmFramgang.hent(modul.id, leksjon.id)?.solved || []);
        label.textContent = tasks.filter(task => solved.has(task.id)).length + ' av ' + tasks.length + ' oppgåver løyste';
        for (const card of container.querySelectorAll('[data-task-id]')) {
            if (solved.has(card.dataset.taskId)) card.classList.add('orm-oppgave-rett');
        }
    }

    function focusTask(panel, id) {
        const card = [...panel.querySelectorAll('[data-task-id]')].find(node => node.dataset.taskId === id);
        if (!card) return;
        for (let el = card.parentElement; el && el !== panel; el = el.parentElement) {
            if (el.tagName === 'DETAILS') el.open = true;
        }
        card.tabIndex = -1;
        card.focus();
    }

    function shareButton(taskId) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'vp-button vp-button--tool';
        button.textContent = taskId ? 'Del oppgåva' : 'Del leksjonen';
        button.addEventListener('click', async () => {
            const route = new URLSearchParams({ modul: modul.id, leksjon: leksjon.id });
            if (taskId) route.set('oppgave', taskId);
            const url = new URL('kode.html', location.href);
            url.hash = route.toString();
            try {
                await navigator.clipboard.writeText(url.href);
                button.textContent = 'Lenkja er kopiert';
            } catch {
                const link = document.createElement('a');
                link.href = url.href;
                link.textContent = 'Opne delingslenkja';
                button.replaceWith(link);
                link.focus();
            }
        });
        return button;
    }

    /** Set leksjonen direkte i staden for å hente henne frå tenaren.
     *
     * Redigeringsverktøyet viser leksjonen slik læraren har endra henne i
     * nettlesaren — ho finst ikkje på tenaren enno. Vi merkjer heller ingen
     * framgang her: ein lærar som ser gjennom ei leksjon skal ikkje få henne
     * registrert som gjennomgått.
     */
    function settLeksjon(nyModul, nyIndeks, support) {
        modul = nyModul;
        bridges = support;
        availableModules = [];
        indeks = Math.max(0, Math.min(nyIndeks | 0, nyModul.leksjonar.length - 1));
        leksjon = modul.leksjonar[indeks];
        loypesteg = 0;
        return { modul, leksjon, indeks };
    }

    return {
        init, last, loadBridges, teikn, settLeksjon, finnOppgave, updateSolved, focusTask,
        modul: () => modul,
        leksjon: () => leksjon
    };
})();
