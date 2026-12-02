(function () {
  'use strict';

  const label = document.getElementById('dailyChallengeLabel');
  if (!label) return;

  function update() {
    const run = DagensRound.read(DagensCalendar.today());
    label.textContent = run && run.results.length === run.tasks.length
      ? 'Sjå dagens resultat' : run ? 'Hald fram med dagens utfordring' : 'Start dagens utfordring';
  }

  update();
  DagensCalendar.loadNews().then(update);
  window.addEventListener('pageshow', update);
  window.addEventListener('storage', update);
  window.setInterval(update, 15000);
})();
