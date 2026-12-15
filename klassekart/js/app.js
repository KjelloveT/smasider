/* ══════════════════════════════════════
   APP.JS — Main application logic
   ══════════════════════════════════════ */

const App = (() => {
    let students = [];
    let swapMode = false;
    let swapFirst = null;
    let selectedLayout = null;
    let placement = null;

    function init() {
        Grid.init();
        injectIcons();
        bindToolbar();
        bindModals();
        bindSidebar();
        bindElementTools();
        bindKeyboard();
        
        // Initialize tabs after other modules
        Tabs.init();
        
        Storage.pushHistory(); // Initial state
    }

    function bindKeyboard() {
        window.addEventListener('keydown', (e) => {
            if (e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable]:not([contenteditable=false])')) return;
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
                e.preventDefault();
                if (e.shiftKey) {
                    Storage.redo();
                } else {
                    Storage.undo();
                }
            } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
                e.preventDefault();
                Storage.redo();
            }
        });
    }

    /* Inject SVG icons into all [data-icon] placeholders.
       Det felles ikon-laget (js/vyrdepil-icons.js) hydrerer òg [data-icon] på
       DOMContentLoaded, men alltid i 18px. Vi vil ha kontekstavhengige
       storleikar, så vi tømmer plassholdaren først og merkar han som ferdig —
       elles hamnar det to SVG-ar i kvar knapp. */
    function injectIcons() {
        document.querySelectorAll('[data-icon]').forEach(el => {
            const name = el.dataset.icon;
            const size = el.classList.contains('mh-icon') ? 20
                       : el.classList.contains('sh-icon') ? 16
                       : el.closest('.element-tools, .tool-btn') ? 14
                       : el.closest('.tb-btn, .sb-btn') ? 16
                       : 18;
            el.textContent = '';
            el.appendChild(Icons.create(name, size));
            el.dataset.iconDone = '1';
        });
        /* Logo */
        const logo = document.getElementById('logo-icon');
        if (logo) logo.appendChild(Icons.create('armchair', 26));
    }

    /* ════════════════════════════════
       STUDENT LIST
       ════════════════════════════════ */

    function getStudentList() {
        return [...students];
    }

    function setStudentList(list) {
        students = list.map(student => ({ ...student }));
    }

    function refreshStudentPanel() {
        const container = document.getElementById('student-list');
        if (placement?.data.type === 'student') cancelPlacement();
        container.innerHTML = '';

        if (students.length === 0) {
            container.innerHTML = '<p class="placeholder-text">Ingen elevar lagt til enno.</p>';
            return;
        }

        const placedIds = new Set(Grid.getDesks().map(d => d.dataset.studentId));

        students.forEach(s => {
            const chip = document.createElement('button');
            chip.type = 'button';
            chip.className = 'student-chip';
            if (placedIds.has(s.id)) chip.classList.add('placed');
            chip.dataset.studentId = s.id;
            chip.disabled = placedIds.has(s.id);
            chip.draggable = !chip.disabled;

            chip.addEventListener('click', () => selectPlacement(chip, { type: 'student', id: s.id }));

            const dot = document.createElement('span');
            dot.className = 'chip-color';
            dot.style.background = s.color || '#ffffff';

            const name = document.createElement('span');
            name.className = 'chip-name';
            name.textContent = s.name;

            chip.appendChild(dot);
            chip.appendChild(name);

            chip.addEventListener('dragstart', (e) => {
                if (chip.classList.contains('placed')) { e.preventDefault(); return; }
                e.dataTransfer.setData('text/plain', JSON.stringify({ type: 'student', id: s.id, name: s.name, color: s.color }));
                chip.classList.add('drag-ghost');
            });
            chip.addEventListener('dragend', () => chip.classList.remove('drag-ghost'));

            container.appendChild(chip);
        });
    }

    /* ════════════════════════════════
       TOOLBAR BINDINGS
       ════════════════════════════════ */

    function bindToolbar() {
        document.getElementById('btn-layout').addEventListener('click', () => openModal('modal-layout'));
        document.getElementById('btn-shuffle').addEventListener('click', shuffleStudents);
        document.getElementById('btn-swap').addEventListener('click', toggleSwapMode);
        document.getElementById('btn-file').addEventListener('click', openFileModal);
        document.getElementById('btn-export-png').addEventListener('click', () => Export.toPNG());
        document.getElementById('btn-print-a4').addEventListener('click', () => Export.printA4());
        document.getElementById('btn-fit-plan').addEventListener('click', () => Grid.toggleFit());
        document.getElementById('btn-undo').addEventListener('click', () => Storage.undo());
        document.getElementById('btn-redo').addEventListener('click', () => Storage.redo());
        document.getElementById('btn-grid-toggle').addEventListener('click', toggleGrid);
        document.getElementById('btn-clear').addEventListener('click', clearAll);

        document.getElementById('btn-export-json').addEventListener('click', () => Storage.exportJSON());
        const importButton = document.getElementById('btn-import-json');
        const importField = document.getElementById('import-file');
        importButton.addEventListener('click', () => importField.click());

        importField.addEventListener('change', async e => {
            const [file] = e.target.files;
            e.target.value = '';
            if (!file || importButton.disabled) return;
            importButton.disabled = true;
            const feedback = document.getElementById('import-feedback');
            feedback.textContent = '';
            try {
                await Storage.importJSON(file);
                refreshLoadList();
                feedback.textContent = 'Oppsettet er henta frå fila.';
            } catch (error) {
                feedback.textContent = 'Kunne ikkje importere fila. ' +
                    (error.message || 'Kontroller at fila kan lesast.');
            } finally {
                importButton.disabled = false;
            }
        });

        document.getElementById('btn-import-flokkdeilar').addEventListener('click', () => {
            const container = document.getElementById('flokkdeilar-list');
            container.innerHTML = '';
            const lister = VyrdepilStorage.getList('flokkdeilar', 'lister');
            if (lister.length === 0) {
                container.textContent = 'Ingen Flokkdeilar-lister funne.';
                return;
            }
            lister.forEach(liste => {
                const students = (liste.students || []).filter(s => s.name);
                const btn = document.createElement('button');
                btn.className = 'tb-btn';
                btn.style.cssText = 'display:block;width:100%;margin-bottom:6px;text-align:left;';
                btn.textContent = `${liste.name} (${students.length} elevar)`;
                btn.addEventListener('click', async () => {
                    if (await replaceStudentList(liste.name, students)) {
                        container.textContent = 'Elevlista er henta som ein sjølvstendig kopi. Du kan angre importen.';
                    }
                });
                container.appendChild(btn);
            });
        });
    }

    async function replaceStudentList(name, incoming) {
        const state = Storage.captureState();
        if ((state.students.length || state.desks.length) && !await Vy.confirmAction(
            'Byt elevlista med «' + name + '»? Pultar for elevar som ikkje er i den nye lista blir tekne bort. Du kan angre i Klassekart.',
            'Hent elevliste', 'Hent lista'
        )) return false;

        const previous = new Map(state.students.map(student => [student.id, student]));
        const byId = new Map();
        for (const student of incoming) {
            if (student.id && byId.has(student.id)) continue;
            const id = student.id || crypto.randomUUID();
            byId.set(id, { id, name: student.name, color: previous.get(id)?.color || '#ffffff' });
        }

        state.students = [...byId.values()];
        const issue = Storage.studentListIssue(state.students.map(student => student.name));
        if (issue) {
            Vy.toast(issue);
            return false;
        }
        const placed = new Set();
        state.desks = state.desks.filter(desk => {
            if (!byId.has(desk.id) || placed.has(desk.id)) return false;
            placed.add(desk.id);
            return true;
        }).map(desk => ({ ...desk, name: byId.get(desk.id).name }));
        if (!Storage.restoreState(state)) return false;
        Vy.toast('Elevlista er henta');
        return true;
    }

    function toggleGrid() {
        document.getElementById('canvas').classList.toggle('show-grid');
    }

    function clearAll() {
        if (!confirm('Er du sikker på at du vil tøme alt?')) return;
        Grid.clearCanvas();
        students = [];
        refreshStudentPanel();
        Storage.pushHistory();
    }

    /* ════════════════════════════════
       SHUFFLE (random placement)
       ════════════════════════════════ */

    function shuffleStudents() {
        const desks = Grid.getDesks();
        if (desks.length === 0) {
            alert('Ingen pultar på kartet. Vel eit oppsett først!');
            return;
        }

        const locked = desks.filter(d => d.dataset.locked === '1');
        const unlocked = desks.filter(d => d.dataset.locked !== '1');
        const lockedPositions = locked.map(d => ({
            x: parseInt(d.style.left),
            y: parseInt(d.style.top)
        }));

        const unlockedNames = unlocked.map(d => ({
            name: d.dataset.studentName,
            id: d.dataset.studentId,
            color: d.dataset.color
        }));

        for (let i = unlockedNames.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [unlockedNames[i], unlockedNames[j]] = [unlockedNames[j], unlockedNames[i]];
        }

        unlocked.forEach((d, i) => {
            const info = unlockedNames[i];
            d.dataset.studentName = info.name;
            d.dataset.studentId = info.id;
            d.dataset.color = info.color;
            d.querySelector('.desk-name').textContent = info.name;
            if (info.color && info.color !== '#ffffff') {
                d.style.background = info.color;
            } else {
                d.style.background = '#FDFD96';
            }
        });

        refreshStudentPanel();
        Storage.pushHistory();
    }

    /* ════════════════════════════════
       SWAP MODE
       ════════════════════════════════ */

    function toggleSwapMode() {
        cancelPlacement();
        swapMode = !swapMode;
        swapFirst = null;
        document.getElementById('btn-swap').classList.toggle('active', swapMode);
        Grid.getCanvas().style.cursor = swapMode ? 'crosshair' : '';

        // Show/hide instruction toast
        let toast = document.getElementById('swap-toast');
        if (swapMode) {
            if (!toast) {
                toast = document.createElement('div');
                toast.id = 'swap-toast';
                toast.className = 'neo-box swap-toast';
                document.body.appendChild(toast);
            }
            toast.textContent = 'Vel den første eleven som skal byte plass.';
            toast.classList.remove('hidden');
            Grid.getCanvas().addEventListener('click', onSwapClick);
        } else {
            if (toast) toast.classList.add('hidden');
            Grid.getCanvas().removeEventListener('click', onSwapClick);
            Grid.getDesks().forEach(d => d.classList.remove('swap-target'));
        }
    }

    function exitSwapMode() {
        if (swapMode) toggleSwapMode();
    }

    function onSwapClick(e) {
        const desk = e.target.closest('.desk');
        if (!desk) return;

        const toast = document.getElementById('swap-toast');

        if (!swapFirst) {
            swapFirst = desk;
            desk.classList.add('swap-target');
            if (toast) toast.textContent = 'Vel eleven som skal byte plass med ' + desk.dataset.studentName + '.';
        } else {
            if (desk === swapFirst) {
                swapFirst.classList.remove('swap-target');
                swapFirst = null;
                if (toast) toast.textContent = 'Vel den første eleven som skal byte plass.';
                return;
            }

            const a = swapFirst;
            const b = desk;
            
            const aName = a.dataset.studentName;
            const aId = a.dataset.studentId;
            const aColor = a.dataset.color;
            
            a.dataset.studentName = b.dataset.studentName;
            a.dataset.studentId = b.dataset.studentId;
            a.dataset.color = b.dataset.color;
            a.querySelector('.desk-name').textContent = b.dataset.studentName;

            b.dataset.studentName = aName;
            b.dataset.studentId = aId;
            b.dataset.color = aColor;
            b.querySelector('.desk-name').textContent = aName;

            if (a.dataset.color !== '#ffffff') a.style.background = a.dataset.color;
            else a.style.background = '#FDFD96';
            if (b.dataset.color !== '#ffffff') b.style.background = b.dataset.color;
            else b.style.background = '#FDFD96';

            // Visual feedback: brief pulse
            a.style.transform = 'scale(1.1)';
            b.style.transform = 'scale(1.1)';
            setTimeout(() => {
                a.style.transform = '';
                b.style.transform = '';
            }, 200);

            a.classList.remove('swap-target');
            toggleSwapMode(); // Exit swap mode after one swap
            refreshStudentPanel();
            Storage.pushHistory();
        }
    }

    /* ════════════════════════════════
       MODALS
       ════════════════════════════════ */

    function openModal(id) {
        Vy.openModal(document.getElementById(id));
    }

    function closeModal(id) {
        Vy.closeModal(document.getElementById(id));
    }

    function bindModals() {
        document.querySelectorAll('[data-close]').forEach(btn => {
            btn.addEventListener('click', () => closeModal(btn.dataset.close));
        });

        document.getElementById('btn-students-ok').addEventListener('click', addStudents);
        bindLayoutModal();
        bindFileModal();
    }

    /* ── Add students modal ── */
    async function addStudents() {
        const input = document.getElementById('student-input');
        const feedback = document.getElementById('student-feedback');
        const names = input.value.split('\n').map(name => name.trim()).filter(Boolean);
        feedback.textContent = Storage.studentListIssue(names, students.length);
        if (feedback.textContent) return;

        const seen = new Set(students.map(student => nameKey(student.name)));
        const duplicates = new Set();
        for (const name of names) {
            const key = nameKey(name);
            if (seen.has(key)) duplicates.add(name);
            seen.add(key);
        }
        if (duplicates.size && !await Vy.confirmAction(
            'Fleire elevar har same namn: ' + [...duplicates].join(', ') + '. Skal dei leggjast til som eigne elevar?',
            'Like elevnamn', 'Legg til som eigne elevar'
        )) return;

        students.push(...names.map(name => ({ id: crypto.randomUUID(), name, color: '#ffffff' })));
        refreshStudentPanel();
        if (!Storage.pushHistory()) return;
        input.value = '';
        closeModal('modal-students');
    }

    function nameKey(name) {
        return name.normalize().trim().toLocaleLowerCase('nn');
    }

    /* ── Layout modal ── */
    function bindLayoutModal() {
        const cards = document.querySelectorAll('.layout-card');
        const groupCfg = document.getElementById('layout-group-size');
        const applyBtn = document.getElementById('btn-apply-layout');

        cards.forEach(card => {
            card.addEventListener('click', () => {
                cards.forEach(c => c.classList.remove('active'));
                card.classList.add('active');
                selectedLayout = card.dataset.layout;

                if (selectedLayout === 'groups') {
                    groupCfg.classList.remove('hidden');
                } else {
                    groupCfg.classList.add('hidden');
                    applyLayout(selectedLayout);
                    closeModal('modal-layout');
                }
            });
        });

        applyBtn.addEventListener('click', () => {
            const perGroup = parseInt(document.getElementById('group-size-select').value);
            applyLayout('groups', perGroup);
            closeModal('modal-layout');
        });
    }

    function applyLayout(type, perGroup) {
        if (students.length === 0) {
            alert('Legg til elevar først!');
            return;
        }

        Grid.clearDesks();
        const { w, h } = Grid.getCanvasSize();
        const positions = Layouts.generate(type, students.length, w, h, perGroup);

        students.forEach((s, i) => {
            if (i < positions.length) {
                Grid.createDesk(s.name, positions[i].x, positions[i].y, s.color, false, s.id, positions[i].rotation);
            }
        });

        refreshStudentPanel();
        Storage.pushHistory();
    }

    /* ── File modal (combined save/load/export/import) ── */
    function bindFileModal() {
        const input = document.getElementById('save-name');
        const feedback = document.getElementById('save-feedback');
        input.addEventListener('input', () => { feedback.textContent = ''; });
        document.getElementById('student-input').addEventListener('input', () => {
            document.getElementById('student-feedback').textContent = '';
        });
        document.getElementById('btn-save-ok').addEventListener('click', () => {
            const name = input.value.trim();
            if (!name) {
                feedback.textContent = 'Skriv inn eit namn for oppsettet.';
                return;
            }
            if (name.length > Storage.limits.text) {
                feedback.textContent = 'Namnet kan ha høgst ' + Storage.limits.text + ' teikn.';
                return;
            }
            if (Storage.getAll().some(item => nameKey(item.name) === nameKey(name))) {
                feedback.textContent = 'Det finst alt ein lagra kopi med dette namnet. Vel eit anna namn.';
                return;
            }
            Storage.saveSetup(name, Storage.captureState(true));
            feedback.textContent = Tabs.storageMessage();
            input.value = '';
            refreshLoadList();
        });
    }

    function openFileModal() {
        refreshLoadList();
        openModal('modal-file');
    }

    function refreshLoadList() {
        const list = document.getElementById('load-list');
        const setups = Storage.getAll();

        if (setups.length === 0) {
            list.innerHTML = '<p class="placeholder-text">Ingen lagra oppsett.</p>';
        } else {
            list.innerHTML = '';
            setups.forEach(s => {
                const item = document.createElement('div');
                item.className = 'load-item';

                const nameEl = document.createElement('span');
                nameEl.className = 'load-item-name';
                nameEl.textContent = s.name;

                const actions = document.createElement('div');
                actions.className = 'load-item-actions';

                const loadBtn = document.createElement('button');
                loadBtn.className = 'load-btn';
                loadBtn.innerHTML = Icons.html('folder-open', 14) + ' Hent';
                loadBtn.addEventListener('click', () => {
                    if (s.data.tabs && typeof Tabs !== 'undefined') {
                        Tabs.setAllTabs(s.data.tabs);
                    } else {
                        Storage.restoreState(s.data);
                    }
                    closeModal('modal-file');
                });

                const delBtn = document.createElement('button');
                delBtn.className = 'del-btn';
                delBtn.innerHTML = Icons.html('trash-2', 14);
                delBtn.addEventListener('click', () => {
                    if (confirm('Slette "' + s.name + '"?')) {
                        Storage.deleteSetup(s.id);
                        refreshLoadList();
                    }
                });

                actions.appendChild(loadBtn);
                actions.appendChild(delBtn);
                item.appendChild(nameEl);
                item.appendChild(actions);
                list.appendChild(item);
            });
        }
    }

    /* ════════════════════════════════
       SIDEBAR — Drop on canvas
       ════════════════════════════════ */

    function selectPlacement(source, data) {
        const alreadySelected = placement?.source === source;
        cancelPlacement();
        if (alreadySelected) return;

        exitSwapMode();
        placement = { source, data };
        source.classList.add('placement-source');
        source.setAttribute('aria-pressed', 'true');
        Grid.getCanvas().classList.add('placing-item');
        const status = document.getElementById('placement-status');
        status.textContent = 'Plasser «' + source.textContent.trim() +
            '» ved å trykkje på kartet. Trykk på valet att for å avbryte.';
        status.classList.remove('hidden');
    }

    function cancelPlacement() {
        if (!placement) return;
        placement.source.classList.remove('placement-source');
        placement.source.setAttribute('aria-pressed', 'false');
        Grid.getCanvas().classList.remove('placing-item');
        const status = document.getElementById('placement-status');
        status.classList.add('hidden');
        status.textContent = '';
        placement = null;
    }

    function placeOnCanvas(data, clientX, clientY) {
        if (!Grid.containsPoint(clientX, clientY)) return;
        const { x, y } = Grid.pointOnPlan(clientX, clientY);
        if (data.type === 'student') {
            const student = students.find(s => s.id === data.id);
            if (!student || Grid.getDesks().some(desk => desk.dataset.studentId === data.id)) return;
            const desk = Grid.createDesk(student.name, x - 40, y - 20, student.color, false, student.id);
            Grid.positionItem(desk, x - desk.offsetWidth / 2, y - desk.offsetHeight / 2);
            refreshStudentPanel();
        } else if (data.type === 'furniture' && Storage.isFurnitureType(data.furnitureType)) {
            if (Grid.getFurniture().length >= Storage.limits.furniture) {
                Vy.toast('Eit kart kan ha høgst ' + Storage.limits.furniture + ' møblar og tekstfelt.');
                return;
            }
            const furniture = Grid.createFurniture(data.furnitureType, x - 40, y - 20, 0);
            Grid.positionItem(furniture, x - 40, y - 20);
        } else {
            return;
        }
        Storage.pushHistory();
    }

    function bindSidebar() {
        const canvas = Grid.getCanvas();
        canvas.addEventListener('dragover', e => {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'copy';
        });

        canvas.addEventListener('drop', e => {
            e.preventDefault();
            let data;
            try {
                data = JSON.parse(e.dataTransfer.getData('text/plain'));
            } catch {
                return;
            }
            if (data) placeOnCanvas(data, e.clientX, e.clientY);
        });

        canvas.addEventListener('click', e => {
            if (!placement || e.target !== canvas) return;
            const { data } = placement;
            cancelPlacement();
            placeOnCanvas(data, e.clientX, e.clientY);
        });

        canvas.addEventListener('keydown', e => {
            if (!placement || e.target !== canvas || !['Enter', ' '].includes(e.key)) return;
            e.preventDefault();
            const rect = canvas.getBoundingClientRect();
            const wrap = canvas.parentElement.getBoundingClientRect();
            const x = (Math.max(rect.left, wrap.left) + Math.min(rect.right, wrap.right)) / 2;
            const y = (Math.max(rect.top, wrap.top) + Math.min(rect.bottom, wrap.bottom)) / 2;
            const { data } = placement;
            cancelPlacement();
            placeOnCanvas(data, x, y);
        });

        document.querySelectorAll('.furniture-item').forEach(item => {
            const data = { type: 'furniture', furnitureType: item.dataset.type };
            item.addEventListener('click', () => selectPlacement(item, data));
            item.addEventListener('dragstart', e => {
                e.dataTransfer.setData('text/plain', JSON.stringify(data));
                item.classList.add('drag-ghost');
            });
            item.addEventListener('dragend', () => item.classList.remove('drag-ghost'));
        });

        document.getElementById('btn-add-students').addEventListener('click', () => openModal('modal-students'));
    }

    /* ════════════════════════════════
       LEFT-CLICK SYMBOL TOOLS
       ════════════════════════════════ */

    let contextTarget = null;

    function getElementTools() {
        let tools = document.getElementById('element-tools');
        if (tools) return tools;

        tools = document.createElement('div');
        tools.id = 'element-tools';
        tools.className = 'element-tools hidden';
        tools.innerHTML = [
            '<button class="tool-btn" data-action="rotate" title="Roter"></button>',
            '<button class="tool-btn" data-action="color" title="Farge"></button>',
            '<button class="tool-btn" data-action="lock" aria-pressed="false" title="Lås plasseringa ved Bland" aria-label="Lås plasseringa ved Bland"></button>',
            '<button class="tool-btn" data-action="remove" title="Fjern"></button>'
        ].join('');

        document.body.appendChild(tools);

        tools.querySelector('[data-action="rotate"]').appendChild(Icons.create('rotate-cw', 14));
        tools.querySelector('[data-action="color"]').appendChild(Icons.create('palette', 14));
        tools.querySelector('[data-action="lock"]').appendChild(Icons.create('lock', 14));
        tools.querySelector('[data-action="remove"]').appendChild(Icons.create('trash-2', 14));

        return tools;
    }

    function showElementTools(el) {
        if (!el) return;
        contextTarget = el;
        const tools = getElementTools();
        const rect = el.getBoundingClientRect();
        const canvasRect = Grid.getCanvasRect();
        const isDesk = el.classList.contains('desk');

        const lockBtn = tools.querySelector('[data-action="lock"]');
        const colorBtn = tools.querySelector('[data-action="color"]');

        lockBtn.classList.toggle('hidden', !isDesk);
        lockBtn.setAttribute('aria-pressed', String(el.dataset.locked === '1'));
        colorBtn.classList.toggle('hidden', !isDesk);

        tools.style.left = (Math.max(canvasRect.left + 8, rect.right - 8)) + 'px';
        tools.style.top = (Math.max(canvasRect.top + 8, rect.top - 8)) + 'px';
        tools.classList.remove('hidden');
    }

    function hideElementTools() {
        const tools = document.getElementById('element-tools');
        if (tools) tools.classList.add('hidden');
    }

    function bindElementTools() {
        const picker = document.getElementById('color-picker');
        const tools = getElementTools();

        tools.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-action]');
            if (!btn || !contextTarget) return;

            const action = btn.dataset.action;
            if (action === 'rotate') {
                let rot = parseInt(contextTarget.dataset.rotation) || 0;
                const oldRot = rot;
                rot = (rot + 90) % 360;
                contextTarget.dataset.rotation = String(rot);
                contextTarget.className = contextTarget.className.replace(/rot-\d+/g, '');
                if (rot) contextTarget.classList.add('rot-' + rot);
                
                // Adjust position if rotating to/from vertical to stay on grid
                if ((oldRot % 180) !== (rot % 180)) {
                    const x = parseInt(contextTarget.style.left);
                    const y = parseInt(contextTarget.style.top);
                    const w = contextTarget.offsetWidth;
                    const h = contextTarget.offsetHeight;
                    const snapped = Grid.snapPos(x, y, rot, w, h);
                    const limit = Storage.limits.coordinate;
                    contextTarget.style.left = Grid.clamp(snapped.x, -limit, limit) + 'px';
                    contextTarget.style.top = Grid.clamp(snapped.y, -limit, limit) + 'px';
                }

                if (contextTarget.classList.contains('furniture')) {
                    Grid.updateFurnLayout(contextTarget);
                }
                Storage.pushHistory();
                showElementTools(contextTarget); // Reposition tools
            }

            if (action === 'lock' && contextTarget.classList.contains('desk')) {
                const isLocked = contextTarget.dataset.locked === '1';
                contextTarget.dataset.locked = isLocked ? '0' : '1';
                contextTarget.classList.toggle('locked', !isLocked);

                const lockIcon = contextTarget.querySelector('.lock-icon');
                if (!isLocked && !lockIcon) {
                    const icon = document.createElement('span');
                    icon.className = 'lock-icon';
                    icon.appendChild(Icons.create('lock', 12));
                    contextTarget.appendChild(icon);
                }
                if (isLocked && lockIcon) lockIcon.remove();
                Storage.pushHistory();
                Vy.toast(isLocked ? 'Eleven kan flyttast ved Bland.' : 'Eleven held plassen sin ved Bland.');
            }

            if (action === 'color' && contextTarget.classList.contains('desk')) {
                const tr = btn.getBoundingClientRect();
                picker.style.left = tr.left + 'px';
                picker.style.top = (tr.bottom + 6) + 'px';
                picker.classList.remove('hidden');
            }

            if (action === 'remove') {
                removeElement(contextTarget);
                hideElementTools();
                contextTarget = null;
                return;
            }

            if (contextTarget) showElementTools(contextTarget);
        });

        picker.querySelectorAll('button').forEach(btn => {
            btn.addEventListener('click', () => {
                if (contextTarget && contextTarget.classList.contains('desk')) {
                    const color = btn.dataset.color;
                    contextTarget.dataset.color = color;
                    contextTarget.style.background = color === '#ffffff' ? '#FDFD96' : color;

                    const sid = contextTarget.dataset.studentId;
                    const student = students.find(s => s.id === sid);
                    if (student) student.color = color;
                    refreshStudentPanel();
                    Storage.pushHistory();
                }
                picker.classList.add('hidden');
                if (contextTarget) showElementTools(contextTarget);
            });
        });

        document.addEventListener('click', (e) => {
            if (!tools.contains(e.target) && !e.target.closest('.desk, .furniture')) {
                hideElementTools();
            }
            if (!picker.contains(e.target) && !e.target.closest('[data-action="color"]')) {
                picker.classList.add('hidden');
            }
        });
    }

    function removeElement(el) {
        if (el === swapFirst) exitSwapMode();
        el.remove();
        Grid.deselectAll();
        refreshStudentPanel();
        Storage.pushHistory();
    }

    /* ════════════════════════════════
       INIT
       ════════════════════════════════ */

    document.addEventListener('DOMContentLoaded', init);

    return {
        showElementTools, hideElementTools, removeElement, exitSwapMode,
        getStudentList, setStudentList, refreshStudentPanel, replaceStudentList, cancelPlacement, nameKey
    };
})();
