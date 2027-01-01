/* ══════════════════════════════════════════════
   VYRDEPIL — Framsida byggjer spel/verktøy-grids
   frå json/apps.json (same kjelde som toppmenyen).
   ══════════════════════════════════════════════ */
(function () {
  'use strict';

  /* Kor lenge «Nytt»- og «Oppdatert»-merket heng ved før det fell av av seg sjølv. */
  const BADGE_DAYS = 45;

  const HOME_SUMMARIES = Object.freeze({
    duldord: 'Ein nynorsk versjon av Wordle. Finn dagens løynde ord.',
    ordvett: 'Finn fem ulike ord. Du kan kjøpe hint i hintbutikken. Klarer du å finne alle fem før du går tom for myntar?',
    ljodstigen: 'Øv på bokstavlydar, ord og setningar.',
    sjakk: 'Lær sjakk steg for steg, spel mot Stockfish eller ein ven og løys sjakknøtter.',
    sannsynslaben: 'Lær om sannsyn ved å prøve deg fram.',
    sudoku: 'Her kan du spele mange variantar av sudoku! Som lærar kan du lage fleire brett om gongen og laste dei ned som PDF eller bilete.',
    fykefuga: 'Løys oppgåver medan du flyg gjennom ei bane med ulike farkostar.',
    tevlingstreet: 'Set opp dine eigne turneringar. Vis rundane og oppsettet på storskjerm eller skriv ut oppsettet på papir.',
    vidfaren: 'Utforsk land med spørsmål om geografi, kart og kjenneteikn.',
    heimsank: 'Løys matteoppgåver for å samle flest mogleg kort.',
    reknedaesj: 'Spring, hopp og rekn deg gjennom eit fartfylt mattespel.',
    rettslause_raud: 'Hopp gjennom banar og bruk rekning for å kome vidare.',
    kludre_klodrian: 'Sym gjennom havet og vel porten med rett svar.',
    baretevling: 'Spel slagskip og øv på koordinatar og himmelretningar. Dette er ein variant av det populære spelet «Battleships».',
    frodebrett: 'Lag Jeopardy-brett med eigne kategoriar og poeng. Kvar veke kjem det ein ny nyheitsquiz. Du finn òg hundrevis av quizar for alle skulefag.',
    ordaklok: 'Øv på gloser med fire ulike måtar å spele på.',
    tidvis: 'Øv på analoge og digitale klokkeslett. Lærarar kan lage arbeidsark og øvingsoppgåver.',
    heite_stavrim: 'Ein enkel måte å spele «By og land» på. Finn ord som passar til bokstaven og kategoriane, saman med laget ditt.',
    ordsmia: 'Du får ni tilfeldige bokstavar. Kva er det lengste ordet du klarer å lage av dei? Ein nynorsk versjon av det populære spelet «Countdown».',
    talsmia: 'Bruk seks tal og rekneartar for å nå eit måltal.',
    frodekapp: 'Lag quiz og spel solo medan tevlingstenesta blir sett opp att.',
    bolkestokk: 'Lær blokkprogrammering steg for steg langs ein enkel læringssti.',
    ormritaren: 'Lær tekstprogrammering i Python. Samstundes lærer du å bruke programmering til å løyse matteoppgåver.',
    bildebehandling: 'Skjer, roter og endre storleik på bilete lokalt.',
    biletflett: 'Lag collagar ved å dra bilete inn i ferdige oppsett.',
    lydskurd: 'Klipp, bland og lagre lydspor på ei tidslinje.',
    rissverk: 'Teikn og set saman eigne logoar, ikon og diagram.',
    klassekart: 'Lag dine eigne klassekart på ein enkel måte.',
    flokkdeilar: 'Eit verktøy for å dele elevar inn i grupper.',
    eikekveik: 'Lag dine eigne tankekart.',
    ordskodde: 'Lag ei fargerik ordsky av ein tekst.',
    ordkryss: 'Lag kryssord automatisk frå ord og forklaringar.',
    leitekryss: 'Her lagar du enkelt dine eigne leitekryss til elevane dine.',
    vitjingsruta: 'Lag og tilpass QR-kodar for lenkjer, nett og kontaktar.',
    dagsvegen: 'Vis dagsplanen og tel ned pågåande undervisningsøkter.',
    vegamot: 'Bygg interaktive forteljingar med vegval og der slutten ikkje alltid vert den same.',
    livslina: 'Følg ein elev gjennom vidaregåande og utforsk korleis skule, arbeid, økonomi og fritid formar kvardagen.'
  });

  function svg(inner, size) {
    return `<svg width="${size}" height="${size}" style="vertical-align:-5px;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
  }

  /** Talet på dagar sidan ein ISO-dato. Ugyldig dato tel som uendeleg lenge sidan. */
  function daysSince(iso) {
    const then = Date.parse(String(iso) + 'T00:00:00');
    if (isNaN(then)) return Infinity;
    return (Date.now() - then) / 86400000;
  }

  /** «I ustand» vinn over alt, så vinn «Nytt» over «Oppdatert».
      Kjem-snart-korta får elles ikkje merke. */
  function badgeFor(app) {
    if (app.broken) {
      return { text: typeof app.broken === 'string' ? app.broken : 'I ustand', cls: 'card-flag card-flag-broken' };
    }
    if (app.disabled) return null;
    if (daysSince(app.added) <= BADGE_DAYS) return { text: 'Nytt', cls: 'card-flag card-flag-new' };
    if (daysSince(app.updated) <= BADGE_DAYS) return { text: 'Oppdatert', cls: 'card-flag card-flag-updated' };
    return null;
  }

  function card(app, logos, subject) {
    const el = document.createElement(app.disabled ? 'div' : 'a');
    el.className = 'card vp-home-app' + (app.disabled ? ' disabled' : '');
    if (!app.disabled && app.href) el.href = app.href;

    const logo = logos[app.id] || app.img;
    if (logo) {
      const img = document.createElement('img');
      img.src = logo;
      img.alt = '';
      img.width = 160;
      img.height = 160;
      img.loading = 'lazy';
      img.decoding = 'async';
      img.className = 'vp-home-app-logo';
      el.appendChild(img);
    } else if (app.icon) {
      const span = document.createElement('span');
      span.className = 'card-icon';
      span.innerHTML = svg(app.icon, 48).replace(' style="vertical-align:-5px;"', '');
      el.appendChild(span);
    }

    const badge = badgeFor(app);
    if (badge) {
      const flag = document.createElement('span');
      flag.className = badge.cls;
      flag.textContent = badge.text;
      el.appendChild(flag);
    }

    const h = document.createElement('h2');
    h.className = 'card-title';
    h.textContent = app.name;
    el.appendChild(h);

    const audience = Array.isArray(app.audience)
      ? app.audience.filter(label => typeof label === 'string' && label.trim() && (!subject || !label.startsWith('Lærar')))
      : [];
    if (subject) audience.unshift(subject);
    if (audience.length) {
      const list = document.createElement('ul');
      list.className = 'vp-home-audience';
      list.setAttribute('aria-label', 'Passar for');
      audience.forEach(label => {
        const item = document.createElement('li');
        item.className = 'vp-home-audience-badge';
        if (label === subject) item.classList.add('vp-home-subject');
        item.textContent = label;
        list.appendChild(item);
      });
      el.appendChild(list);
    }

    const summary = HOME_SUMMARIES[app.id] || (app.desc || [])[0];
    if (summary) {
      const p = document.createElement('p');
      p.className = 'card-desc';
      p.textContent = summary;
      el.appendChild(p);
    }

    const tag = document.createElement('span');
    if (app.disabled) {
      tag.className = 'coming-tag';
      tag.textContent = app.comingTag || 'Kjem snart';
    } else {
      tag.className = 'card-btn';
      tag.textContent = 'Opne';
    }
    el.appendChild(tag);
    return el;
  }

  async function showLatestSummary() {
    try {
      const response = await fetch('json/endringslogg.json');
      if (!response.ok) return;
      const { versjonar } = await response.json();
      const latest = versjonar?.[0];
      const summary = document.getElementById('latestSummary');
      if (!latest?.samandrag || !document.querySelector('.vp-home-kicker').textContent.endsWith(' ' + latest.versjon)) return;
      summary.textContent = latest.samandrag;
      summary.hidden = false;
    } catch {
      // Versjonsnummeret og lenkja står i sjølve sida.
    }
  }
  showLatestSummary();

  function updateAnnualQuiz() {
    const today = DagensCalendar.today();
    document.getElementById('homeAnnual').hidden = today < '2027-01-01' || today >= '2027-01-22';
  }
  updateAnnualQuiz();
  document.addEventListener('visibilitychange', updateAnnualQuiz);

  function showQuizPeriod(period) {
    if (!period?.edition || !period.from || !period.through) return;
    // Torsdagen avgjer kva ISO-år utgjevingsveka høyrer til.
    const thursday = new Date(period.edition);
    thursday.setUTCDate(thursday.getUTCDate() + 4 - (thursday.getUTCDay() || 7));
    const first = Date.UTC(thursday.getUTCFullYear(), 0, 1);
    const week = 1 + Math.floor((thursday - first) / (7 * 86400000));
    const formatter = new Intl.DateTimeFormat('nn-NO', {
      timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric'
    });
    const range = formatter.formatRange(new Date(period.from), new Date(period.through));
    const label = document.getElementById('quizPeriod');
    label.textContent = 'Veke ' + week + ' (' + range + ')';
    label.hidden = false;
  }

  function showQuizCollage(quiz) {
    const published = item => /^json\/weekly-media\/[a-f0-9]{24}\.(jpg|png|webp)$/.test(item?.image);
    const groups = quiz.categories.map(category => (category.questions || []).filter(published));
    const pictures = new Map();
    for (const item of [...groups.map(group => group[0]), ...groups.flat(), quiz.final]) {
      if (published(item)) pictures.set(item.image, item);
      if (pictures.size === 3) break;
    }
    if (!pictures.size) return;
    const fallback = document.querySelector('.vp-home-news-art');
    const grid = Vy.el('div', 'home-collage');
    for (const item of pictures.values()) {
      const image = Vy.el('img');
      image.loading = 'lazy';
      image.alt = item.imageAlt || '';
      const credit = item.imageCredit;
      image.title = [image.alt, credit?.author, credit?.publisher, credit?.license, 'Utsnitt'].filter(Boolean).join(' · ');
      image.onerror = () => {
        image.remove();
        if (!grid.childElementCount) grid.replaceWith(fallback);
      };
      image.src = 'frodebrett/' + item.image;
      grid.append(image);
    }
    fallback.replaceWith(grid);
  }

  async function showQuizTeaser() {
    try {
      const response = await fetch('frodebrett/json/weekly-news.json', { cache: 'no-cache' });
      if (!response.ok) return;
      const { quiz, testRun, period } = await response.json();
      if (testRun || !quiz?.title || !Array.isArray(quiz.categories)) return;
      const sample = quiz.categories.flatMap(category => category.questions || [])
        .find(item => typeof item.question === 'string' && item.question.endsWith('?') &&
          item.question.length <= 110 && !item.image);
      if (sample) document.getElementById('quizTeaser').textContent = sample.question;
      showQuizPeriod(period);
      showQuizCollage(quiz);
    } catch {
      // Den faste omtalen og lenkja er tilgjengelege òg utan nett.
    }
  }
  showQuizTeaser();

  Promise.all([
    fetch('json/apps.json').then(response => {
      if (!response.ok) throw new Error('Appkatalogen kunne ikkje lastast');
      return response.json();
    }),
    window.VyrdepilDesign ? window.VyrdepilDesign.loadRegistry() : Promise.resolve({ logo: { files: {} } })
  ])
    .then(([data, registry]) => {
      const host = document.getElementById('appSections');
      if (!host) return;
      const logos = registry && registry.logo && registry.logo.files || {};
      const categories = new Map(data.categories.map(cat => [cat.id, cat]));
      const visible = data.apps.filter(app => !app.hidden && app.id !== 'dagens-utfordring');
      const shared = new Set(['ordaklok', 'tidvis', 'fykefuga']);
      const teacherOnly = new Set(['heite_stavrim', 'baretevling']);
      const forTeacher = app => shared.has(app.id) || teacherOnly.has(app.id) ||
        app.audience.some(label => label.startsWith('Lærar'));
      const forPupil = app => !teacherOnly.has(app.id) &&
        app.audience.some(label => !label.startsWith('Lærar'));

      function showRole() {
        const hash = location.hash;
        const pupil = hash === '#elev' || hash === '#dagens-utfordringar';
        const teacher = hash === '#laerar';
        document.querySelectorAll('.home-roles a').forEach(link => {
          const active = link.hash === (pupil ? '#elev' : hash);
          if (active) link.setAttribute('aria-current', 'page');
          else link.removeAttribute('aria-current');
        });
        document.querySelector('.teacher-tip').hidden = !teacher;
        const hub = document.querySelector('.daily-hub');
        hub.hidden = teacher;
        host.replaceChildren();
        if (!teacher) window.dispatchEvent(new Event('daily-visible'));
        if (!pupil && !teacher) return;
        const exercises = new Set(['ljodstigen', 'ordaklok', 'tidvis', 'sannsynslaben', 'bolkestokk', 'ormritaren']);
        const tools = new Set(['bildebehandling', 'lydskurd', 'boksmakaren', 'rissverk', 'eikekveik', 'vegamot']);
        const kind = app => exercises.has(app.id) ? 'ovingar' : tools.has(app.id) ? 'verktoy' : 'spel';
        const groups = pupil ? [
          { id: 'spel', label: 'Spel' },
          { id: 'ovingar', label: 'Øvingar' },
          { id: 'verktoy', label: 'Verktøy' }
        ] : [...categories.values()].sort((a, b) =>
          Number(b.id === 'klasseverktoy') - Number(a.id === 'klasseverktoy'));
        if (hash === '#dagens-utfordringar') hub.scrollIntoView();
        groups.forEach(cat => {
          const apps = pupil
            ? visible.filter(a => forPupil(a) && kind(a) === cat.id).sort((a, b) => a.name.localeCompare(b.name, 'nn'))
            : visible.filter(a => a.cat === cat.id && forTeacher(a));
          if (!apps.length) return;

          const sec = document.createElement('section');
          sec.className = 'vp-home-category';

          const h2 = document.createElement('h2');
          h2.className = 'vp-heading vp-home-section-heading vp-home-category-heading';
          h2.textContent = cat.label;
          h2.id = 'home-category-' + cat.id;
          if (cat.icon) {
            const ic = document.createElement('span');
            ic.className = 'vp-home-category-icon';
            ic.setAttribute('aria-hidden', 'true');
            ic.innerHTML = svg(cat.icon, 28).replace(' style="vertical-align:-5px;"', '');
            h2.prepend(ic);
          }
          sec.setAttribute('aria-labelledby', h2.id);
          sec.appendChild(h2);

          const grid = document.createElement('div');
          grid.className = 'card-grid';
          for (const app of apps) {
            const subject = ['ormritaren', 'bolkestokk'].includes(app.id) ? 'Programmering'
              : app.cat === 'matematikk_programmering' ? 'Matematikk'
              : app.id === 'eikekveik' ? 'Tankekart' : categories.get(app.cat).label;
            grid.append(card(app, logos, pupil ? subject : null));
          }
          sec.appendChild(grid);

          host.appendChild(sec);
        });
      }
      window.addEventListener('hashchange', () => {
        showRole();
        if (['#elev', '#laerar'].includes(location.hash)) {
          document.querySelector('.home-roles').scrollIntoView();
        }
      });
      showRole();
    })
    .catch(e => console.error('Klarte ikkje laste json/apps.json:', e));
})();
