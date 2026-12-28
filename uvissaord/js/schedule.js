/* Publiserte, datofesta oppgåver. Ord og oppsett ligg ferdige lokalt. */
window.OrdvettSchedule = (function () {
  'use strict';
  const DAY = 86400000, START = '2026-10-24', END = '2027-08-01';
  const LEVELS = Object.freeze([
    { id: 'lett', label: 'Lett', image: 'sprout' },
    { id: 'middels', label: 'Middels', image: 'mixed-forest' },
    { id: 'krokut', label: 'Krokut', image: 'mountain-goat' }
  ]);
  const words = new Map(OrdvettBank.words.map(word => [word.id, word]));
  function dateKey(now = new Date()) {
    return DagensCalendar.dateAt(now.getTime());
  }
  function dateLabel(key) {
    return DagensCalendar.label(key);
  }
  function isDate(key) { return typeof key === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(key) && Number.isFinite(Date.parse(key + 'T12:00:00Z')) && new Date(key + 'T12:00:00Z').toISOString().slice(0, 10) === key; }
  function previousDay(key = dateKey()) { return new Date(Date.parse(key + 'T12:00:00Z') - DAY).toISOString().slice(0, 10); }
  function inRange(key) { return isDate(key) && key >= START; }
  function currentDate() { const today = dateKey(); return today < START ? START : today; }
  function latestArchive(today = dateKey()) { return today <= START ? null : previousDay(today); }
  function archiveDates(month, today = dateKey()) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return [];
    const first = new Date(month + '-01T00:00:00Z'), next = new Date(first);
    next.setUTCMonth(next.getUTCMonth() + 1);
    const from = Math.max(first.getTime(), Date.parse(START));
    const to = Math.min(next.getTime() - DAY, Date.parse(previousDay(today)));
    const dates = [];
    for (let day = from; day <= to; day += DAY) dates.push(new Date(day).toISOString().slice(0, 10));
    return dates;
  }
  function daily(level, key = currentDate()) {
    if (!inRange(key) || !LEVELS.some(item => item.id === level)) throw new Error('Utfordringa finst ikkje i denne ordbanken.');
    const day = (Date.parse(key) - Date.parse(START)) / DAY;
    const period = (Date.parse(END) - Date.parse(START)) / DAY + 1;
    const sourceKey = new Date(Date.parse(START) + (day % period) * DAY).toISOString().slice(0, 10);
    const ids = OrdvettDays.days[sourceKey]?.[level];
    if (!ids || ids.length !== 5 || ids.some(id => !words.has(id))) throw new Error('Dagssettet manglar ord.');
    return { date: key, level, mode: 'daily', seed: (7319 + day * 41 + LEVELS.findIndex(item => item.id === level)) >>> 0,
      key: `${OrdvettBank.bankVersion}-r${OrdvettBank.rulesVersion}-d${key}-${level}`, words: ids.map(id => words.get(id)) };
  }
  function archive(level, key, today = dateKey()) {
    if (!inRange(key) || key >= today) throw new Error('Vel ein tidlegare dag i oppgåveperioden.');
    return { ...daily(level, key), mode: 'archive' };
  }
  function collectionLevel(key) {
    return LEVELS[[0, 0, 1, 1, 2, 2, 2][DagensSamling.info(key).level]].id;
  }
  return Object.freeze({ collectionLevel, START, END, LEVELS, dateKey, dateLabel, isDate, inRange, previousDay, currentDate, latestArchive, archiveDates, daily, archive });
})();
