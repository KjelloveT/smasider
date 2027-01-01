const SmiaStart = (() => {
    function init(onChange, leave) {
        const modes = document.querySelectorAll('#screen-menu [data-mode]');
        const time = document.getElementById('roundTime');
        const classroom = document.getElementById('classroom-time');
        const levels = document.getElementById('levels');
        const count = document.getElementById('countField');
        const description = document.getElementById('modeDescription');
        let mode;

        function sync() {
            classroom.value = time.value;
            onChange(mode, time.value);
        }

        function choose(button) {
            mode = button.dataset.mode;
            modes.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
            description.textContent = button.dataset.description;
            if (levels) levels.hidden = mode !== 'quick';
            count.hidden = mode === 'classroom' || mode === 'manual';
            document.getElementById('startText').textContent =
                mode === 'classroom' ? 'Opne tavla' : mode === 'manual' ? 'Start trekking' : 'Start spel';
            sync();
        }

        modes.forEach(button => button.addEventListener('click', () => choose(button)));
        time.onchange = sync;
        classroom.addEventListener('change', () => { time.value = classroom.value; });
        document.querySelectorAll('[data-sm-home]').forEach(button => button.addEventListener('click', leave));
        choose(modes[0]);
    }
    return { init };
})();
