// Countdown - UI og håndtering av brukergrensesnitt

const UI = (function() {
    // DOM-elementer
    let screens = {};
    let timerEl, wordInput, submitBtn;
    
    // Initialiser UI-referanser
    function init() {
        screens = {
            menu: document.getElementById('screen-menu'),
            game: document.getElementById('screen-game'),
            manual: document.getElementById('screen-manual'),
            classroom: document.getElementById('screen-classroom'),
            result: document.getElementById('screen-result')
        };
        timerEl = document.getElementById('timer');
        wordInput = document.getElementById('wordInput');
        submitBtn = document.getElementById('submitBtn');
    }
    
    // Vis skjerm
    function showScreen(name) {
        VyrdepilAppShell.setGameActive(name !== 'menu');
        window.scrollTo(0, 0);
        Object.values(screens).forEach(s => s.classList.remove('active'));
        if (screens[name]) screens[name].classList.add('active');
    }
    
    // Oppdater timer-visning
    function updateTimer(seconds) {
        if (!timerEl) return;
        timerEl.textContent = seconds;
        timerEl.classList.remove('warning', 'danger');
        if (seconds <= 10) timerEl.classList.add('danger');
        else if (seconds <= 20) timerEl.classList.add('warning');
    }
    
    // Hent input-verdi
    function getInputValue() {
        return wordInput ? wordInput.value : '';
    }
    
    // Vis resultat
    function showResult(playerWord, isValid, score, possibleWords, timeUsed) {
        const resultDiv = document.getElementById('result-content');
        const yourWord = document.getElementById('your-word');
        const yourScore = document.getElementById('your-score');
        const possibleDiv = document.getElementById('possible-words');
        
        yourWord.textContent = playerWord.toUpperCase();
        yourWord.className = isValid ? 'your-word' : 'your-word invalid';
        yourScore.textContent = isValid ? `${score} poeng` : 'Ugyldig ord';
        
        // Vis mulige ord
        possibleDiv.innerHTML = '';
        possibleWords.forEach((word, idx) => {
            const span = document.createElement('span');
            span.className = 'possible-word' + (word.toLowerCase() === playerWord.toLowerCase() ? ' highlight' : '');
            span.textContent = `${word.toUpperCase()} (${word.length})`;
            possibleDiv.appendChild(span);
        });
        
        // Oppdater statistikk
        updateStats();
    }
    
    // Oppdater statistikk på resultatskjerm
    function updateStats() {
        const highScore = Storage.getHighScore();
        document.getElementById('stat-highscore').textContent = highScore;
    }
    
    // Vis historikk på menyskjerm
    function showHistory() {
        const list = document.getElementById('history-list');
        if (!list) return;
        
        const history = Storage.getHistory();
        list.innerHTML = '';
        
        if (history.length === 0) {
            list.innerHTML = '<p style="text-align:center;color:#666">Ingen ord lagra enno</p>';
            return;
        }
        
        history.forEach(entry => {
            const div = document.createElement('div');
            div.className = 'history-item';
            const word = document.createElement('span');
            const wordText = document.createElement('strong');
            wordText.textContent = String(entry.word || '').toUpperCase();
            word.append(wordText, ` (${(Array.isArray(entry.letters) ? entry.letters : []).join('').toUpperCase()})`);
            const score = document.createElement('span');
            score.textContent = `${entry.score}p`;
            div.append(word, score);
            list.appendChild(div);
        });
    }
    
    // Aktiver/deaktiver input
    function setInputEnabled(enabled) {
        if (wordInput) wordInput.disabled = !enabled;
        if (submitBtn) submitBtn.disabled = !enabled;
    }
    
    return {
        init,
        showScreen,
        updateTimer,
        getInputValue,
        showResult,
        updateStats,
        showHistory,
        setInputEnabled
    };
})();
