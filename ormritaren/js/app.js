/* Ormritaren — oppstart og kopling mellom modulane. */
(function () {

    const STARTKODE = `# Velkomen til Ormritaren!
# Trykk "Køyr" eller Ctrl+Enter for å starte programmet.

namn = input("Kva heiter du? ")
print("Hei,", namn + "!")

for i in range(1, 6):
    print(i, "gonger 7 er", i * 7)
`;

    const el = {};
    let aktivFilId = null;
    let ulagraEndringar = false;
    const taskDrafts = new Map();
    const query = new URLSearchParams(location.search);
    const editorPreview = query.get('forhandsvis') === '1';
    const preview = editorPreview || query.get('laerar') === '1';

    document.addEventListener('DOMContentLoaded', start);

    function start() {
        [
            'utskrift', 'status', 'pythonVersjon', 'tregVarsel', 'koyrKnapp', 'stoppKnapp', 'tomKnapp',
            'filliste', 'nyKnapp', 'lagreKnapp', 'lastNedKnapp', 'lastOppFelt',
            'filnamn', 'symbolrad', 'kodefelt', 'skriftMindre', 'skriftMeir',
            'fanerad', 'arbeidsflate', 'isolasjonsVarsel', 'lagringsVarsel',
            'lerret', 'biletboks', 'tomGrafikkKnapp', 'bibliotekliste',
            'panelGrafikk', 'grafikkFane', 'filerKnapp', 'filpanel', 'filTal',
            'panelLeksjon', 'panelLeksjonInnhald', 'leksjonRullNed', 'leksjonFane', 'diagnosePanel',
            'stegKnapp', 'stegrad', 'nesteLinjeKnapp', 'spelAvKnapp', 'stegFart', 'stegInfo',
            'stegLinje', 'stegLinjeNr', 'stegLinjeKode'
        ].forEach(id => { el[id] = document.getElementById(id); });

        OrmUI.init({ utskrift: el.utskrift, status: el.status, treg: el.tregVarsel });

        OrmGrafikk.init(
            { lerret: el.lerret, bilete: el.biletboks },
            visGrafikkPanel
        );
        OrmPakkar.init(el.bibliotekliste, settInnDoeme);
        OrmEditor.lag(el.kodefelt, el.symbolrad, koyr);
        OrmEditor.cm().on('change', () => { ulagraEndringar = true; oppdaterLagreknapp(); });

        if (window.hydrateIcons) hydrateIcons(document);

        koplKnappar();
        koplLeksjonsrulling();
        // CodeMirror og canvas måler begge feil om dei blir viste att etter
        // display:none, så begge må få beskjed når fana byter.
        OrmUI.koplFanar(el.fanerad, el.arbeidsflate, (fane) => {
            if (fane === 'kode') OrmEditor.cm().refresh();
            if (fane === 'grafikk') OrmGrafikk.tilpassStorleik();
            el.fanerad.querySelector(`.box-tab[data-fane="${fane}"]`)?.classList.remove('orm-fane-nytt');
        });

        if (!OrmRunner.harStdin()) el.isolasjonsVarsel.hidden = false;

        if (preview) document.querySelector('.orm-toppverktoy').hidden = true;
        else lastFiler();
        startMotor();
        startLeksjonEllerFri();
    }

    /* ---- leksjonsmodus --------------------------------------------------- */

    /** Utan modul-ID opnar den frie arbeidsflata. */
    async function startLeksjonEllerFri() {
        const url = new URLSearchParams(location.search);
        const route = new URLSearchParams(location.hash.slice(1));
        const modulId = route.get('modul') || url.get('modul');
        if (editorPreview) { startForhandsvising(); return; }
        window.addEventListener('hashchange', () => {
            const next = new URLSearchParams(location.hash.slice(1));
            if (!next.has('modul')) return;
            if (next.get('modul') !== OrmLeksjon.modul()?.id || next.get('leksjon') !== OrmLeksjon.leksjon()?.id) {
                location.reload();
                return;
            }
            const task = OrmLeksjon.finnOppgave(next.get('oppgave'));
            if (task) {
                visFane('leksjon');
                OrmLeksjon.focusTask(el.panelLeksjonInnhald, task.id);
            }
        });
        if (!modulId) { if (!preview) gjenopprett(); return; }

        OrmOppgaver.init({
            opneKode: (kode, oppgaveId) => opneKode(kode, oppgaveId),
            sjekk: (oppgave, onFase) => OrmRunner.test(OrmEditor.hent(), oppgave.testar || [], onFase),
            loest: (id) => {
                if (preview) return;
                const modul = OrmLeksjon.modul();
                const leksjon = OrmLeksjon.leksjon();
                if (!modul || !leksjon) return;
                if (OrmLeksjon.finnOppgave(id)) OrmFramgang.recordSolved(modul.id, leksjon.id, id);
                OrmLeksjon.updateSolved(el.panelLeksjonInnhald);
            }
        });

        OrmLeksjon.init({
            preview,
            opneKode: (kode) => opneKode(kode),
            opneLoypesteg: (kode, nye) => {
                if (!opneKode(kode)) return false;
                OrmEditor.markerNyeLinjer(nye);
                return true;
            }
        });

        try {
            await OrmLeksjon.last(modulId, route.get('leksjon') || url.get('leksjon'));
        } catch (feil) {
            el.panelLeksjon.hidden = false;
            el.arbeidsflate.dataset.modus = 'leksjon';
            const p = document.createElement('p');
            p.className = 'orm-varsel orm-varsel-aatvaring';
            p.textContent = String(feil.message || feil) +
                ' Du kan framleis bruke arbeidsflata som fri programmering.';
            el.panelLeksjonInnhald.appendChild(p);
            oppdaterLeksjonsrullhint();
            if (!preview) gjenopprett();
            return;
        }

        el.arbeidsflate.dataset.modus = 'leksjon';
        el.panelLeksjon.hidden = false;
        el.leksjonFane.hidden = false;
        OrmLeksjon.teikn(el.panelLeksjonInnhald);
        oppdaterLeksjonsrullhint();

        // Leksjonar treng ikkje fillista i vegen, men ho skal framleis finnast.
        setFilnamn(OrmLeksjon.leksjon().tittel + '.py');
        OrmEditor.set(OrmLeksjon.leksjon().doeme?.kode || '# Skriv koden din her\n');
        visFane('leksjon');
        const sharedTask = OrmLeksjon.finnOppgave(route.get('oppgave'));
        if (sharedTask) {
            OrmLeksjon.focusTask(el.panelLeksjonInnhald, sharedTask.id);
        }
        ulagraEndringar = false;
        oppdaterLagreknapp();
    }

    /* ---- førehandsvising for redigeringsverktøyet ------------------------ */

    /* Same arbeidsflate som eleven får, men leksjonen kjem frå vindauget
     * over i staden for frå tenaren — læraren har endra henne i nettlesaren,
     * og ho finst ikkje på tenaren enno.
     *
     * Vi merkjer ingen framgang her. Ein lærar som blar gjennom for å sjå
     * korleis noko ser ut, skal ikkje få leksjonane registrerte som
     * gjennomgåtte på si eiga maskin. */
    function startForhandsvising() {
        // Hero, botntekst og bibliotekruta stel plass i ei smal sidekolonne.
        document.body.dataset.forhandsvis = '1';

        OrmOppgaver.init({
            opneKode: (kode, oppgaveId) => opneKode(kode, oppgaveId),
            sjekk: (oppgave, onFase) => OrmRunner.test(OrmEditor.hent(), oppgave.testar || [], onFase),
            loest: () => {}
        });

        OrmLeksjon.init({
            preview: true,
            editorPreview: true,
            opneKode: (kode) => opneKode(kode),
            opneLoypesteg: (kode, nye) => {
                if (!opneKode(kode)) return false;
                OrmEditor.markerNyeLinjer(nye);
                return true;
            }
        });

        el.arbeidsflate.dataset.modus = 'leksjon';
        el.panelLeksjon.hidden = false;
        el.leksjonFane.hidden = false;

        const support = OrmLeksjon.loadBridges();
        let renderVersion = 0;
        window.addEventListener('message', async (e) => {
            // Berre vår eiga side kan styre denne visinga.
            if (e.origin !== location.origin || e.source !== window.parent) return;
            const m = e.data;
            if (!m || typeof m !== 'object') return;

            if (m.type === 'ormritaren:leksjon') {
                const version = ++renderVersion;
                const bridges = await support;
                if (version !== renderVersion) return;
                OrmLeksjon.settLeksjon(m.modul, m.indeks || 0, bridges);
                OrmLeksjon.teikn(el.panelLeksjonInnhald);
                oppdaterLeksjonsrullhint();
                // Koden i editoren skal følgje dømet, men ikkje riste laus
                // det læraren står og prøver ut.
                if (m.settKode !== false) {
                    OrmEditor.set(OrmLeksjon.leksjon().doeme?.kode || '');
                    ulagraEndringar = false;
                    oppdaterLagreknapp();
                }
                rullTilBolk(m.bolk);
                // Sei ifrå at elementa er nye, så den som styrer oss kan
                // setje rullinga på plass att.
                window.parent.postMessage({ type: 'ormritaren:teikna' }, location.origin);
            } else if (m.type === 'ormritaren:bolk') {
                rullTilBolk(m.bolk);
            }
        });

        // Si ifrå at vi er klare til å ta imot ein leksjon.
        if (window.parent !== window) {
            window.parent.postMessage({ type: 'ormritaren:klar' }, location.origin);
        }
    }

    function rullTilBolk(namn) {
        if (!namn) return;
        const boks = el.panelLeksjonInnhald;
        const maal = boks.querySelector(`[data-bolk="${CSS.escape(namn)}"]`);
        if (!maal) return;
        if (maal instanceof HTMLDetailsElement) maal.open = true;

        /* Vi flyttar rullinga i panelet for hand i staden for å bruke
         * scrollIntoView.
         *
         * scrollIntoView rullar kvar einaste rullbare forelder — og når vi
         * står i ei ramme på same opphav, går han rett gjennom rammekanten og
         * rullar redigeringssida rundt oss òg. Resultatet var at sida hoppa
         * tilbake kvar gong visinga skulle følgje med.
         *
         * Direkte, ikkje mjukt: læraren hoppar mellom bolkar medan han skriv,
         * og ein animasjon på veg ville lege etter heile tida. */
        const av = maal.getBoundingClientRect().top - boks.getBoundingClientRect().top + boks.scrollTop;
        boks.scrollTop = Math.max(0, av - 8);
        oppdaterLeksjonsrullhint();
    }

    function koplLeksjonsrulling() {
        const boks = el.panelLeksjonInnhald;
        el.leksjonRullNed.addEventListener('click', () => {
            const roleg = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            boks.scrollBy({
                top: Math.max(200, boks.clientHeight * 0.72),
                behavior: roleg ? 'auto' : 'smooth'
            });
        });
        boks.addEventListener('scroll', oppdaterLeksjonsrullhint, { passive: true });
        boks.addEventListener('toggle', () => requestAnimationFrame(oppdaterLeksjonsrullhint), true);
        window.addEventListener('resize', oppdaterLeksjonsrullhint);
    }

    function oppdaterLeksjonsrullhint() {
        const boks = el.panelLeksjonInnhald;
        const harMeir = boks.clientHeight > 0 &&
            boks.scrollHeight > boks.clientHeight + 2 &&
            boks.scrollTop + boks.clientHeight < boks.scrollHeight - 2;
        el.leksjonRullNed.hidden = !harMeir;
        el.panelLeksjon.classList.toggle('orm-har-meir', harMeir);
    }

    /** Legg kode i editoren. Spør fyrst om eleven har endra noko sjølv —
     *  utforsking skal ikkje straffast med tap av arbeid. */
    function opneKode(kode, oppgaveId) {
        const currentTask = el.arbeidsflate.dataset.oppgave;
        if (currentTask && currentTask === oppgaveId && ulagraEndringar) {
            visFane('kode');
            return true;
        }
        if (ulagraEndringar && !currentTask &&
            !confirm('Du har endra koden. Hente inn den nye koden likevel?')) return false;
        if (ulagraEndringar && currentTask) taskDrafts.set(currentTask, OrmEditor.hent());
        const draft = taskDrafts.get(oppgaveId);
        OrmEditor.set(draft ?? kode);
        OrmEditor.reinsk();
        ulagraEndringar = draft !== undefined;
        oppdaterLagreknapp();
        visFane('kode');
        if (oppgaveId) el.arbeidsflate.dataset.oppgave = oppgaveId;
        else delete el.arbeidsflate.dataset.oppgave;
        return true;
    }

    /* ---- motoren ------------------------------------------------------- */

    function startMotor() {
        OrmUI.status('Startar Python …', 'ventar');
        el.koyrKnapp.disabled = true;

        OrmRunner.init({
            onFramdrift: (steg) => OrmUI.status(steg, 'ventar'),
            onKlar: (versjon, pyodideVersjon) => {
                OrmUI.status('Klar', 'klar');
                el.pythonVersjon.textContent = versjon ? `· Python ${versjon}` : '';
                el.pythonVersjon.title = pyodideVersjon ? 'Pyodide ' + pyodideVersjon : '';
                el.koyrKnapp.disabled = false;
            },
            onOppstartsfeil: (melding) => {
                OrmUI.status('Python starta ikkje', 'feil');
                OrmUI.skriv('Klarte ikkje starte Python: ' + melding + '\n', true);
                // Utskriftsruta ligg bak ei fane på mobil, så feilen må òg stå
                // der eleven faktisk ser — med prøver som seier kvifor.
                OrmDiagnose.vis(melding, el.diagnosePanel);
            },
            onStart: () => {
                OrmUI.tomUtskrift();
                OrmGrafikk.tom();
                OrmEditor.reinsk();
                OrmUI.status('Førebur køyring og sjekkar bibliotek …', 'ventar');
                el.koyrKnapp.disabled = true;
                el.stoppKnapp.disabled = false;
            },
            onKoyrstart: () => OrmUI.status('Køyrer …', 'koyrer'),
            onUtskrift: (tekst, erFeil) => OrmUI.skriv(tekst, erFeil),
            onTeikn: (kommandoar) => OrmGrafikk.leggTil(kommandoar),
            onBilete: (base64, axes) => OrmGrafikk.visBilete(base64, axes),
            onPakkeliste: (pakkar) => OrmPakkar.settLasta(pakkar),
            onInput: (ledetekst, svar) => OrmUI.spor(ledetekst, svar, () => OrmRunner.stopp()),
            onSteg: (linje, trace) => visSteg(linje, trace),
            onTreg: (treg) => OrmUI.visTreg(treg),
            onFerdig: (feil, variablar) => {
                avsluttStegmodus();
                el.koyrKnapp.disabled = false;
                el.stoppKnapp.disabled = true;
                OrmUI.visVariablar(variablar);
                if (feil) {
                    OrmUI.skrivFeil(feil);
                    OrmEditor.markerFeillinje(feil.linje);
                    OrmUI.status('Programmet stoppa med feil', 'feil');
                } else {
                    OrmUI.status('Ferdig', 'klar');
                }
            },
            onStoppa: (manuallyStopped) => {
                avsluttStegmodus();
                el.stoppKnapp.disabled = true;
                if (manuallyStopped) OrmUI.skriv('\n— Du stoppa programmet. —\n', true);
                OrmUI.status('Startar Python på nytt …', 'ventar');
            }
        });
    }

    function koyr() {
        if (!OrmRunner.erKlar() || OrmRunner.koyrer()) return;
        // På mobil ligg utskrifta i ei anna fane — hopp dit så eleven ser noko skje.
        if (window.matchMedia('(max-width: 860px)').matches) visFane('ut');
        OrmRunner.koyr(OrmEditor.hent());
    }

    /* ---- steg for steg --------------------------------------------------
     *
     * Poenget er å sjå samanhengen: linja som står for tur lyser i editoren,
     * og utskrift, variablar og teikning oppdaterer seg i same augeblink.
     * Python blokkerer mellom kvar linje, så det er ingen forskjell på det
     * eleven ser og det som faktisk har skjedd. */

    let stegModus = false;
    let spelarAv = false;
    let avspelingsTimer = null;
    let stegTeljar = 0;

    /* Millisekund mellom linjene, frå fartsvelgaren. Tregaste er nesten
     * to sekund — det er meint å vere lesbart, ikkje effektivt. */
    const FART = { 1: 1800, 2: 1100, 3: 650, 4: 350, 5: 120 };

    function startStegmodus() {
        if (!OrmRunner.erKlar() || OrmRunner.koyrer()) return;
        if (!OrmRunner.harStdin()) {
            OrmUI.status('Steg for steg krev delt minne — sjå meldinga øvst', 'feil');
            return;
        }
        stegModus = true;
        stegTeljar = 0;
        spelarAv = false;
        el.stegrad.hidden = false;
        el.stegKnapp.disabled = true;
        el.stegInfo.textContent = '';
        oppdaterAvspelingsknapp();
        OrmRunner.koyrStegvis(OrmEditor.hent());
    }

    function visSteg(linje, trace) {
        stegTeljar++;
        OrmEditor.markerKoyrelinje(linje);
        OrmUI.visVariablar(trace.variables, trace.scope);
        const changes = trace.previous.filter(event => event.kind === 'change');
        const returned = trace.previous.findLast(event => event.kind === 'return');
        const called = trace.previous.findLast(event => event.kind === 'call');
        const previous = changes.at(-1);
        const flow = trace.previous.findLast(event => event.kind === 'range' || event.kind === 'branch');
        const messages = [];
        if (flow?.kind === 'range') {
            messages.push(flow.round === null ? 'Lykkja på linje ' + flow.line + ' er ferdig.'
                : 'Runde ' + flow.round + ' i lykkja på linje ' + flow.line + '.');
        } else if (flow?.kind === 'branch') {
            messages.push('Vilkår på linje ' + flow.line + ': ' + (flow.taken ? 'sant.' : 'usant.'));
        }
        if (called) messages.push('Nytt kall: ' + called.name + '.');
        if (returned) messages.push(returned.name + ' gav tilbake ' + returned.value + '.');
        if (previous) {
            messages.push('Sist endra: ' + previous.name + ' frå ' + (previous.before ?? 'utan verdi')
                + ' til ' + (previous.after ?? 'sletta') + '.');
        }
        if (!spelarAv) el.stegInfo.textContent = 'Neste linje: ' + linje + '. ' + messages.join(' ');

        visSteglinje(linje);

        // På mobil ligg utskrift og grafikk bak fanar. Vi byter ikkje fane av
        // oss sjølv, men merkjer dei så eleven ser at noko skjedde.
        merkFane('ut');

        if (spelarAv) {
            avspelingsTimer = setTimeout(
                () => OrmRunner.nesteSteg(), FART[el.stegFart.value] || 1100);
        }
    }

    /* Gjentek linja rett over grafikken. Utan dette må eleven som følgjer
     * skilpadda sjå opp i editoren for kvar linje — og då ser han ikkje
     * strekane bli teikna, som var heile poenget. Vi viser boksen berre når
     * det faktisk er grafikk å sjå på; elles seier stegraden det same. */
    function visSteglinje(linje) {
        if (el.panelGrafikk.hidden) { el.stegLinje.hidden = true; return; }
        const tekst = OrmEditor.linjeTekst(linje);
        el.stegLinjeNr.textContent = `Linje ${linje}`;
        el.stegLinjeKode.textContent = tekst.trim() ? tekst : '(tom linje)';
        el.stegLinje.hidden = false;
    }

    function avsluttStegmodus() {
        if (!stegModus) return;
        stegModus = false;
        spelarAv = false;
        clearTimeout(avspelingsTimer);
        el.stegrad.hidden = true;
        el.stegLinje.hidden = true;
        el.stegKnapp.disabled = false;
        OrmEditor.markerKoyrelinje(null);
        // Elles står knappen att på «Pause» til neste gong nokon startar
        // steg for steg, og lyg om kva han gjer.
        oppdaterAvspelingsknapp();
    }

    function oppdaterAvspelingsknapp() {
        el.spelAvKnapp.textContent = spelarAv ? 'Pause' : 'Spel av';
        el.nesteLinjeKnapp.disabled = spelarAv;
        if (window.hydrateIcons) {
            const i = document.createElement('span');
            i.dataset.icon = spelarAv ? 'pause' : 'play';
            el.spelAvKnapp.prepend(i);
            hydrateIcons(el.spelAvKnapp);
        }
    }

    /* ---- knappar ------------------------------------------------------- */

    function koplKnappar() {
        el.koyrKnapp.addEventListener('click', koyr);
        el.stoppKnapp.addEventListener('click', () => OrmRunner.stopp());
        el.stegKnapp.addEventListener('click', startStegmodus);
        el.nesteLinjeKnapp.addEventListener('click', () => OrmRunner.nesteSteg());
        el.spelAvKnapp.addEventListener('click', () => {
            spelarAv = !spelarAv;
            oppdaterAvspelingsknapp();
            if (spelarAv) OrmRunner.nesteSteg();
            else clearTimeout(avspelingsTimer);
        });

        el.tomKnapp.addEventListener('click', () => OrmUI.tomUtskrift());
        el.tomGrafikkKnapp.addEventListener('click', () => {
            OrmGrafikk.tom();
            el.panelGrafikk.hidden = true;
            el.grafikkFane.hidden = true;
            if (el.arbeidsflate.dataset.fane === 'grafikk') visFane('kode');
        });

        koplFilmeny();

        el.nyKnapp.addEventListener('click', nyFil);
        el.lagreKnapp.addEventListener('click', lagreFil);
        el.lastNedKnapp.addEventListener('click', lastNed);
        el.lastOppFelt.addEventListener('change', lastOpp);

        el.filnamn.addEventListener('input', () => {
            const namn = el.filnamn.value.slice(0, 50);
            if (namn !== el.filnamn.value) el.filnamn.value = namn;
            ulagraEndringar = true;
            oppdaterLagreknapp();
        });

        let skrift = preview ? 15 : OrmLager.tilstand().skrift || 15;
        OrmEditor.setSkrift(skrift);
        const stillSkrift = (delta) => {
            skrift = Math.min(30, Math.max(11, skrift + delta));
            OrmEditor.setSkrift(skrift);
            if (!preview) OrmLager.setTilstand({ skrift });
        };
        el.skriftMindre.addEventListener('click', () => stillSkrift(-1));
        el.skriftMeir.addEventListener('click', () => stillSkrift(1));

        window.addEventListener('beforeunload', (e) => {
            if (!ulagraEndringar) return;
            e.preventDefault();
            e.returnValue = '';
        });
    }

    /* ---- filmenyen ------------------------------------------------------ */

    function koplFilmeny() {
        el.filerKnapp.addEventListener('click', (e) => {
            e.stopPropagation();
            setFilmeny(el.filpanel.hidden);
        });

        // Klikk utanfor og Escape lukkar, slik ein ventar av ein nedtrekksmeny.
        document.addEventListener('click', (e) => {
            if (!el.filpanel.hidden && !el.filpanel.contains(e.target)) setFilmeny(false);
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && !el.filpanel.hidden) {
                setFilmeny(false);
                el.filerKnapp.focus();
            }
        });
    }

    function setFilmeny(open) {
        el.filpanel.hidden = !open;
        el.filerKnapp.setAttribute('aria-expanded', String(open));
    }

    function visFane(namn) {
        const knapp = el.fanerad.querySelector(`.box-tab[data-fane="${namn}"]`);
        if (knapp) knapp.click();
    }

    /* Grafikkruta står skjult til programmet faktisk lagar noko som skal dit.
     * Ei tom teikneflate under kvar einaste køyring er berre rot for dei
     * fleste programma, som ikkje teiknar i det heile. */
    function visGrafikkPanel() {
        if (!el.panelGrafikk.hidden) return;
        el.panelGrafikk.hidden = false;
        el.grafikkFane.hidden = false;
        // Lerretet hadde ingen storleik medan det var skjult — mål på nytt
        // no som det er i layouten.
        OrmGrafikk.tilpassStorleik();
        merkFane('grafikk');
    }

    /* Marker at det kom noko nytt i ei fane eleven ikkje ser på.
     * Vi byter ikkje fane av oss sjølv her: eit program kan skrive både
     * tekst og teikne, og då ville skjermen hoppa fram og tilbake. */
    function merkFane(namn) {
        if (el.arbeidsflate.dataset.fane === namn) return;
        el.fanerad.querySelector(`.box-tab[data-fane="${namn}"]`)?.classList.add('orm-fane-nytt');
    }

    function settInnDoeme(kode) {
        if (ulagraEndringar && !confirm('Du har endringar som ikkje er lagra. Byte ut koden med dømet?')) return;
        OrmEditor.set(kode);
        ulagraEndringar = true;
        oppdaterLagreknapp();
        visFane('kode');
        OrmEditor.cm().focus();
    }

    function oppdaterLagreknapp() {
        el.lagreKnapp.classList.toggle('orm-ulagra', ulagraEndringar);
    }

    /* ---- filer --------------------------------------------------------- */

    function lastFiler() {
        const filer = OrmLager.filer();
        el.filliste.textContent = '';
        el.filTal.textContent = filer.length ? `(${filer.length})` : '';

        if (!filer.length) {
            const tom = document.createElement('p');
            tom.className = 'orm-tomliste';
            tom.textContent = 'Ingen lagra filer enno.';
            el.filliste.appendChild(tom);
            return;
        }

        filer.slice().sort((a, b) => (b.endra || '').localeCompare(a.endra || ''))
            .forEach(fil => el.filliste.appendChild(filrad(fil)));
    }

    function filrad(fil) {
        const rad = document.createElement('div');
        rad.className = 'orm-filrad' + (fil.id === aktivFilId ? ' aktiv' : '');

        const opne = document.createElement('button');
        opne.type = 'button';
        opne.className = 'orm-filnamn';
        opne.textContent = fil.namn;               // brukargenerert — textContent
        opne.addEventListener('click', () => opneFil(fil.id));
        rad.appendChild(opne);

        const slett = document.createElement('button');
        slett.type = 'button';
        slett.className = 'orm-filslett';
        slett.setAttribute('aria-label', `Slett ${fil.namn}`);
        slett.innerHTML = window.ICON ? ICON('trash2', 15) : '×';
        slett.addEventListener('click', () => {
            if (!confirm(`Slette «${fil.namn}»?`)) return;
            OrmLager.slett(fil.id);
            if (aktivFilId === fil.id) { aktivFilId = null; OrmLager.setTilstand({ aktivFil: null }); }
            lastFiler();
        });
        rad.appendChild(slett);

        return rad;
    }

    function opneFil(id) {
        if (ulagraEndringar && !confirm('Du har endringar som ikkje er lagra. Opne ei anna fil likevel?')) return;
        const fil = OrmLager.hent(id);
        if (!fil) return;
        aktivFilId = fil.id;
        setFilnamn(fil.namn);
        if (ulagraEndringar && el.arbeidsflate.dataset.oppgave) {
            taskDrafts.set(el.arbeidsflate.dataset.oppgave, OrmEditor.hent());
        }
        delete el.arbeidsflate.dataset.oppgave;
        OrmEditor.set(fil.kode);
        ulagraEndringar = false;
        oppdaterLagreknapp();
        OrmLager.setTilstand({ aktivFil: fil.id });
        lastFiler();
        setFilmeny(false);
        visFane('kode');
    }

    function nyFil() {
        if (ulagraEndringar && !confirm('Du har endringar som ikkje er lagra. Lage ei ny fil likevel?')) return;
        aktivFilId = null;
        setFilnamn('nytt-program.py');
        if (ulagraEndringar && el.arbeidsflate.dataset.oppgave) {
            taskDrafts.set(el.arbeidsflate.dataset.oppgave, OrmEditor.hent());
        }
        delete el.arbeidsflate.dataset.oppgave;
        OrmEditor.set('# Skriv koden din her\n');
        ulagraEndringar = false;
        oppdaterLagreknapp();
        OrmLager.setTilstand({ aktivFil: null });
        lastFiler();
        visFane('kode');
    }

    function lagreFil() {
        const namn = ((el.filnamn.value || '').trim() || 'utan-namn.py').slice(0, 50);
        const svar = OrmLager.lagre({ id: aktivFilId, namn, kode: OrmEditor.hent() });

        if (!svar.ok) {
            el.lagringsVarsel.textContent = svar.grunn;
            el.lagringsVarsel.hidden = false;
            return;
        }
        el.lagringsVarsel.hidden = true;
        aktivFilId = svar.id;
        ulagraEndringar = false;
        oppdaterLagreknapp();
        OrmLager.setTilstand({ aktivFil: svar.id });
        lastFiler();
        OrmUI.status(`Lagra «${namn}»`, 'klar');
    }

    function lastNed() {
        const namn = ((el.filnamn.value || 'program.py').trim()).slice(0, 50);
        const blob = new Blob([OrmEditor.hent()], { type: 'text/x-python;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = namn.endsWith('.py') ? namn : namn.slice(0, 47) + '.py';
        a.click();
        URL.revokeObjectURL(url);
    }

    function lastOpp(e) {
        const fil = e.target.files && e.target.files[0];
        if (!fil) return;
        const lesar = new FileReader();
        lesar.onload = () => {
            aktivFilId = null;
            setFilnamn(fil.name);
            OrmEditor.set(String(lesar.result));
            ulagraEndringar = true;
            oppdaterLagreknapp();
            visFane('kode');
        };
        lesar.readAsText(fil);
        e.target.value = '';
    }

    function gjenopprett() {
        const sist = OrmLager.tilstand().aktivFil;
        const fil = sist && OrmLager.hent(sist);
        if (fil) {
            aktivFilId = fil.id;
            setFilnamn(fil.namn);
            OrmEditor.set(fil.kode);
            lastFiler();
        } else {
            setFilnamn('fyrste-program.py');
            OrmEditor.set(STARTKODE);
        }
        ulagraEndringar = false;
        oppdaterLagreknapp();
    }

    function setFilnamn(value) {
        el.filnamn.value = String(value || '').slice(0, 50);
    }
})();
