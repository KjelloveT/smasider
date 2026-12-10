/* ══════════════════════════════════════
   TABS.JS — Manage multiple classroom layouts
   ══════════════════════════════════════ */

const Tabs = (() => {
    let tabs = [];
    let activeTabId = null;
    let editedId = null;

    function init() {
        const savedState = VyrdepilStorage.getGameState('klassekart');
        const savedTabs = savedState?.tabs || null;
        if (savedTabs && Array.isArray(savedTabs)) {
            tabs = savedTabs;
        }

        if (tabs.length === 0) {
            // Create initial tab
            const id = crypto.randomUUID();
            tabs.push({
                id,
                name: 'Hovudoppsett',
                data: Storage.captureState()
            });
            activeTabId = id;
        } else {
            activeTabId = (tabs.find(tab => tab.active) || tabs[0]).id;
        }

        render();
        bindEvents();
        
        // Load the initial tab state
        const activeTab = tabs.find(t => t.id === activeTabId);
        if (activeTab) {
            Storage.restoreState(activeTab.data, true); // true to skip history push on init
        }
    }

    function openEditor(tab) {
        const modal = document.getElementById('modal-new-tab');
        const form = document.getElementById('new-tab-form');
        const nameInput = document.getElementById('new-tab-name');
        editedId = tab?.id || null;
        document.getElementById('new-tab-title').textContent = tab ? 'Endre namn' : 'Nytt klasseoppsett';
        document.getElementById('tab-copy-info').hidden = !!tab;
        form.querySelector('[type=submit]').textContent = tab ? 'Lagre namn' : 'Lag oppsett';
        nameInput.value = tab ? tab.name : nextName('Ny fane');
        nameInput.setCustomValidity('');
        Vy.openModal(modal);
        nameInput.select();
    }

    function bindEvents() {
        const modal = document.getElementById('modal-new-tab');
        const form = document.getElementById('new-tab-form');
        const nameInput = document.getElementById('new-tab-name');
        document.getElementById('btn-new-tab').addEventListener('click', () => {
            if (canAddTab()) openEditor();
        });
        nameInput.addEventListener('input', () => nameInput.setCustomValidity(''));
        form.addEventListener('submit', event => {
            event.preventDefault();
            const name = nameInput.value.trim();
            let issue = '';
            if (!name) issue = 'Skriv inn eit namn på oppsettet.';
            else if (name.length > Storage.limits.text) issue = 'Namnet kan ha høgst ' + Storage.limits.text + ' teikn.';
            else if (hasName(name, editedId)) issue = 'Det finst alt ei fane med dette namnet.';
            if (issue) {
                nameInput.setCustomValidity(issue);
                nameInput.reportValidity();
                return;
            }
            Vy.closeModal(modal);
            if (editedId) {
                const tab = tabs.find(item => item.id === editedId);
                if (!tab) return;
                tab.name = name;
                render();
                Storage.pushHistory();
                focusTab(tab.id);
            } else {
                createNewTab(name);
            }
        });
    }

    function hasName(name, except) {
        const key = App.nameKey(name);
        return tabs.some(tab => tab.id !== except && App.nameKey(tab.name) === key);
    }

    function nextName(base) {
        let name = base;
        for (let i = 2; hasName(name); i++) {
            const suffix = ' ' + i;
            name = base.slice(0, Storage.limits.text - suffix.length) + suffix;
        }
        return name;
    }

    function canAddTab() {
        if (tabs.length < Storage.limits.tabs) return true;
        Vy.toast('Du kan ha høgst ' + Storage.limits.tabs + ' faner i eit oppsett.');
        return false;
    }

    function focusTab(id) {
        document.querySelectorAll('#tabs-list .tab-item').forEach(el => {
            if (el.dataset.id === id) el.querySelector('.tab-name').focus({ preventScroll: true });
        });
    }

    function createNewTab(name, sourceId = activeTabId) {
        if (!canAddTab()) return;
        saveCurrentState();
        App.exitSwapMode();
        App.cancelPlacement();
        const data = tabs.find(tab => tab.id === sourceId).data;
        const id = crypto.randomUUID();
        tabs.push({ id, name, data });
        activeTabId = id;
        Storage.restoreState(data, true);
        render();
        if (Storage.pushHistory()) {
            document.querySelector('#tabs-list .active')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
            focusTab(id);
        }
    }

    function saveCurrentState() {
        const activeTab = tabs.find(t => t.id === activeTabId);
        if (activeTab) {
            activeTab.data = Storage.captureState();
        }
    }

    function switchTab(id) {
        if (id === activeTabId) return;

        saveCurrentState();
        activeTabId = id;
        
        const activeTab = tabs.find(t => t.id === activeTabId);
        if (activeTab) {
            Storage.restoreState(activeTab.data, true);
        }

        document.querySelectorAll('#tabs-list .tab-item').forEach(el => {
            const active = el.dataset.id === activeTabId;
            el.classList.toggle('active', active);
            el.querySelector('.tab-name').setAttribute('aria-current', String(active));
        });
        Storage.pushHistory();
    }

    function deleteTab(id, e) {
        if (e) e.stopPropagation();
        if (tabs.length <= 1) {
            alert('Du må ha minst éi fane.');
            return;
        }

        if (!confirm('Vil du slette denne fana?')) return;

        const index = tabs.findIndex(t => t.id === id);
        tabs = tabs.filter(t => t.id !== id);

        if (activeTabId === id) {
            activeTabId = tabs[Math.max(0, index - 1)].id;
            const activeTab = tabs.find(t => t.id === activeTabId);
            Storage.restoreState(activeTab.data, true);
        }

        render();
        Storage.pushHistory();
    }

    function openTabMenu(tab) {
        const dialog = Vy.createDialog('Faneval for «' + tab.name + '»');
        const rename = Vy.el('button', 'vp-button', 'Endre namn');
        const duplicate = Vy.el('button', 'vp-button', 'Dupliser');
        rename.type = duplicate.type = 'button';
        function afterClose(action) {
            // Give the shared dialog time to restore focus before opening the next editor.
            dialog.addEventListener('close', action, { once: true });
            Vy.closeModal(dialog);
        }
        rename.addEventListener('click', () => afterClose(() => openEditor(tab)));
        duplicate.addEventListener('click', () => afterClose(() => {
            const suffix = ' – kopi';
            createNewTab(nextName(tab.name.slice(0, Storage.limits.text - suffix.length) + suffix), tab.id);
        }));
        const actions = Vy.el('div', 'vp-toolbar-group');
        actions.append(rename, duplicate);
        dialog.append(actions);
        Vy.openModal(dialog);
    }

    function render() {
        const container = document.getElementById('tabs-list');
        if (!container) return;
        container.innerHTML = '';

        tabs.forEach(tab => {
            const el = document.createElement('div');
            el.className = `tab-item ${tab.id === activeTabId ? 'active' : ''}`;
            el.dataset.id = tab.id;
            
            const name = document.createElement('button');
            name.type = 'button';
            name.className = 'tab-name';
            name.textContent = tab.name;
            name.setAttribute('aria-current', String(tab.id === activeTabId));
            name.title = 'Dobbeltklikk for å endre namn';
            name.addEventListener('dblclick', () => openEditor(tab));

            const menu = document.createElement('button');
            menu.type = 'button';
            menu.className = 'tab-menu';
            menu.textContent = '⋯';
            menu.setAttribute('aria-label', 'Faneval for ' + tab.name);
            menu.setAttribute('aria-haspopup', 'dialog');
            menu.addEventListener('click', e => { e.stopPropagation(); openTabMenu(tab); });

            const close = document.createElement('button');
            close.type = 'button';
            close.className = 'tab-close';
            close.innerHTML = Icons.html('x', 14);
            close.setAttribute('aria-label', 'Slett fane ' + tab.name);
            close.title = 'Slett fane';
            close.addEventListener('click', e => deleteTab(tab.id, e));

            el.append(name, menu, close);
            el.addEventListener('click', () => {
                if (tab.id !== activeTabId) {
                    switchTab(tab.id);
                    focusTab(tab.id);
                }
            });

            container.appendChild(el);
        });
    }

    function persist(snapshot = getAllTabs()) {
        const currentState = VyrdepilStorage.getGameState('klassekart') || {};
        currentState.tabs = snapshot;
        VyrdepilStorage.setGameState('klassekart', currentState);
        const status = document.getElementById('draft-status');
        const message = storageMessage();
        if (status.textContent !== message) status.textContent = message;
    }

    function storageMessage() {
        return VyrdepilStorage.getStatus().mode === 'persistent'
            ? 'Lagra på denne eininga'
            : 'Berre i denne fana. Last ned JSON for å ta vare på endringane.';
    }

    function getActiveTab() {
        return tabs.find(t => t.id === activeTabId);
    }

    // When loading a whole file, we might want to replace all tabs or just add one
    function setAllTabs(newTabs, skipHistory = false) {
        // History and named copies own their snapshots. Editing a tab replaces its data.
        tabs = newTabs.map(tab => ({ ...tab }));
        if (tabs.length > 0) {
            // Find if there was an active tab before, otherwise use first
            const active = tabs.find(t => t.active) || tabs[0];
            activeTabId = active.id;
            Storage.restoreState(active.data, true);
        }
        render();
        if (!skipHistory) return Storage.pushHistory();
        persist();
        return true;
    }

    function getAllTabs() {
        saveCurrentState();
        // Mark which one is active for restoration
        return tabs.map(t => ({
            ...t,
            active: t.id === activeTabId
        }));
    }

    return {
        init,
        getActiveTab,
        saveCurrentState,
        persist,
        storageMessage,
        getAllTabs,
        setAllTabs
    };
})();
