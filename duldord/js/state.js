/* Duldord — dagslogikk, fasitord og vurdering av gjett. */
(function (global) {
  'use strict';

  const ALPHABET = 'abcdefghijklmnopqrstuvwxyzæøå';
  const WORD_LENGTH = 5;
  const MAX_GUESSES = 6;

  const MONTHS = ['januar', 'februar', 'mars', 'april', 'mai', 'juni',
    'juli', 'august', 'september', 'oktober', 'november', 'desember'];
  const WEEKDAYS = ['Sundag', 'Måndag', 'Tysdag', 'Onsdag', 'Torsdag', 'Fredag', 'Laurdag'];

  const publishedCount = global.DULDORD_WORDS?.length;
  const continuation = [
    'huset bilen guten vegen skule hunde deira sidan halve halde kunne ville måtte mykje noko'.split(' '),
    'bøker timar netter stolen bordet fiske surre henta vatne'.split(' '),
    'bruke blada korte varme vinter glade glede teikn drikke kvile'.split(' '),
    'brett bryte spele augar elvar frukt skift gjere stein'.split(' '),
    'byrje runde rasta vonar peike liggje kaste skape brygg'.split(' '),
    'bløme kløne råkar knute skjul skjel sprik sprett tette'.split(' '),
    'øydde kveik ljose bøtte røyne hylle glytt skjer skodd'.split(' ')
  ].map(words => words.filter(word => word.length === WORD_LENGTH));

  function dateKeyForIndex(index) {
    const start = Date.parse(global.DULDORD_START + 'T00:00:00Z');
    return new Date(start + index * 86400000).toISOString().slice(0, 10);
  }

  function todayIndex() {
    return DagensCalendar.ordinal(DagensCalendar.dateAt()) - DagensCalendar.ordinal(global.DULDORD_START);
  }

  function wordCount() {
    return Math.max(publishedCount, todayIndex() + 1);
  }

  // Local noon is used only for long-standing calendar display callers.
  function dateForIndex(index) {
    const [year, month, day] = dateKeyForIndex(index).split('-').map(Number);
    return new Date(year, month - 1, day, 12);
  }

  function formatDate(date) {
    return `${date.getDate()}. ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
  }

  /** Heildato med vekedag, for den synlege datoen på spelbrettet. */
  function formatLongDate(date) {
    return `${WEEKDAYS[date.getDay()]} ${formatDate(date)}`;
  }

  /**
   * Fasitordet for ein dag. Orda ligg lett obfuskerte i datafila så dei ikkje
   * kan lesast rett ut av utviklarverktøya; her rullar vi dei tilbake.
   */
  function wordForIndex(index) {
    const encoded = global.DULDORD_WORDS[index];
    if (!encoded) {
      if (!Number.isInteger(index) || index < publishedCount) return null;
      const date = dateKeyForIndex(index);
      const weekday = (new Date(date + 'T00:00:00Z').getUTCDay() + 6) % 7;
      const pool = continuation[weekday];
      return pool[Math.floor((index - publishedCount) / 7) % pool.length];
    }
    const shift = (index * 7 + 13) % ALPHABET.length;
    let out = '';
    for (const ch of encoded) {
      const p = ALPHABET.indexOf(ch);
      out += ALPHABET[(p - shift + ALPHABET.length) % ALPHABET.length];
    }
    return out;
  }

  /**
   * Vurderer eit gjett mot fasiten og gjev 'correct' | 'present' | 'absent'
   * per rute. To gjennomkøyringar: fyrst dei rette plassane, så resten mot
   * dei bokstavane som er att. Utan det ville «hallo» mot «halde» vist to
   * treff på l, sjølv om fasiten berre har éin.
   */
  function scoreGuess(guess, answer) {
    const result = new Array(WORD_LENGTH).fill('absent');
    const remaining = Object.create(null);

    for (let i = 0; i < WORD_LENGTH; i++) {
      if (guess[i] === answer[i]) {
        result[i] = 'correct';
      } else {
        remaining[answer[i]] = (remaining[answer[i]] || 0) + 1;
      }
    }
    for (let i = 0; i < WORD_LENGTH; i++) {
      if (result[i] === 'correct') continue;
      const ch = guess[i];
      if (remaining[ch] > 0) {
        result[i] = 'present';
        remaining[ch]--;
      }
    }
    return result;
  }

  /** Beste kjende status for ein bokstav, brukt til å farge tastaturet. */
  const RANK = { absent: 0, present: 1, correct: 2 };
  function letterStates(guesses, answer) {
    const map = Object.create(null);
    guesses.forEach(guess => {
      scoreGuess(guess, answer).forEach((state, i) => {
        const ch = guess[i];
        if (!(ch in map) || RANK[state] > RANK[map[ch]]) map[ch] = state;
      });
    });
    return map;
  }

  function isLetter(ch) {
    return ALPHABET.indexOf(ch) >= 0;
  }

  global.DuldordState = {
    ALPHABET, WORD_LENGTH, MAX_GUESSES,
    wordCount, todayIndex, dateForIndex, dateKeyForIndex, formatDate, formatLongDate,
    wordForIndex, scoreGuess, letterStates, isLetter
  };
})(window);
