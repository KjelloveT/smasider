/* ══════════════════════════════════════
   STORAGE.JS — localStorage + JSON import/export
   ══════════════════════════════════════ */

const Storage = (() => {
    const GAME = 'klassekart';
    const LIST_KEY = 'oppsett';
    const EXPORT_VERSION = 1;
    // Bound untrusted parsing and DOM work while leaving room for large classes and many layouts.
    const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
    const MAX_STUDENTS = 300;
    const MAX_DESKS = 300;
    const MAX_FURNITURE = 100;
    const MAX_TABS = 100;
    const MAX_TEXT_LENGTH = 500;
    // Allow both axes to grow for large templates while keeping file input bounded.
    const MAX_COORDINATE = 16384;
    const limits = Object.freeze({ students: MAX_STUDENTS, furniture: MAX_FURNITURE, tabs: MAX_TABS,
        text: MAX_TEXT_LENGTH, coordinate: MAX_COORDINATE, width: 1200, height: 800 });

    function studentListIssue(names, existing = 0) {
        if (!names.length) return 'Skriv inn minst eitt elevnamn.';
        if (names.length + existing > limits.students) return 'Eit kart kan ha høgst ' + limits.students + ' elevar.';
        if (names.some(name => !isText(name, limits.text))) {
            return 'Eit elevnamn må ha mellom 1 og ' + limits.text + ' teikn.';
        }
        return '';
    }
    const FURNITURE_TYPES = new Set(['kateter', 'tavle', 'dor', 'vindu', 'hylle', 'tekst']);
    const VALID_ROTATIONS = new Set([0, 90, 180, 270]);

    function getAll() {
        return VyrdepilStorage.getList(GAME, LIST_KEY);
    }

    function saveSetup(name, data) {
        const entry = {
            id: crypto.randomUUID(),
            name,
            date: new Date().toISOString(),
            data
        };
        VyrdepilStorage.saveListItem(GAME, LIST_KEY, entry);
        return entry;
    }

    function deleteSetup(id) {
        VyrdepilStorage.deleteListItem(GAME, LIST_KEY, id);
    }

    function loadSetup(id) {
        return VyrdepilStorage.getList(GAME, LIST_KEY).find(s => s.id === id) || null;
    }

    /* ── History (Undo/Redo) ── */
    const history = [];
    const redoStack = [];
    const MAX_HISTORY = 20;

    function pushHistory() {
        const state = captureState(true);
        const previous = history.at(-1);
        const serialized = JSON.stringify(state);
        if (previous && !hasFileCapacity(state)) {
            restoreGlobalState(previous);
            Vy.toast('Kartet er for stort til ei Klassekart-fil. Endringa vart ikkje lagd til.');
            return false;
        }
        // Only push if different from last state
        if (history.length > 0) {
            const last = JSON.stringify(history[history.length - 1]);
            if (last === serialized) return true;
        }
        
        history.push(state);
        Tabs.persist(state.tabs);
        if (history.length > MAX_HISTORY) history.shift();
        redoStack.length = 0; // Clear redo on new action
        updateHistoryButtons();
        return true;
    }

    function undo() {
        if (history.length <= 1) return;
        const current = history.pop();
        redoStack.push(current);
        const previous = history[history.length - 1];
        restoreGlobalState(previous);
        updateHistoryButtons();
    }

    function redo() {
        if (redoStack.length === 0) return;
        const next = redoStack.pop();
        history.push(next);
        restoreGlobalState(next);
        updateHistoryButtons();
    }

    function restoreGlobalState(state) {
        if (state.tabs && typeof Tabs !== 'undefined') {
            Tabs.setAllTabs(state.tabs, true); // true = skip push history
        } else {
            restoreState(state, true);
            Tabs.persist();
        }
    }

    function updateHistoryButtons() {
        const btnUndo = document.getElementById('btn-undo');
        const btnRedo = document.getElementById('btn-redo');
        if (btnUndo) btnUndo.disabled = history.length <= 1;
        if (btnRedo) btnRedo.disabled = redoStack.length === 0;
    }

    /* ── Snapshot current state ── */
    function captureState(includeTabs = false) {
        const desks = Grid.getDesks().map(d => ({
            id: d.dataset.studentId,
            name: d.dataset.studentName,
            x: parseFloat(d.style.left),
            y: parseFloat(d.style.top),
            w: d.offsetWidth,
            h: d.offsetHeight,
            color: d.dataset.color || '#ffffff',
            locked: d.dataset.locked === '1',
            rotation: parseInt(d.dataset.rotation) || 0
        }));

        const furniture = Grid.getFurniture().map(f => {
            const lbl = f.querySelector('.furn-label');
            return {
                type: f.dataset.type,
                x: parseFloat(f.style.left),
                y: parseFloat(f.style.top),
                w: f.offsetWidth,
                h: f.offsetHeight,
                rotation: parseInt(f.dataset.rotation) || 0,
                label: lbl ? lbl.textContent : ''
            };
        });

        const students = App.getStudentList().map(student => ({ ...student }));
        
        const state = { students, desks, furniture };
        
        if (includeTabs && typeof Tabs !== 'undefined') {
            state.tabs = Tabs.getAllTabs();
        }

        return state;
    }

    /* ── Restore state ── */
    function restoreState(data, isUndoRedo = false) {
        Grid.clearCanvas();
        App.setStudentList(data.students || []);

        (data.furniture || []).forEach(f => {
            Grid.createFurniture(f.type, f.x, f.y, f.rotation, f.label, f.w, f.h, true);
        });

        (data.desks || []).forEach(d => {
            const el = Grid.createDesk(d.name, d.x, d.y, d.color, d.locked, d.id, d.rotation, true);
            if (d.w) el.style.width = d.w + 'px';
            if (d.h) el.style.height = d.h + 'px';
        });

        App.refreshStudentPanel();
        
        return isUndoRedo || pushHistory();
    }

    /* ── JSON file export ── */
    function serializeFile(state) {
        return JSON.stringify({ app: GAME, version: EXPORT_VERSION, ...state });
    }

    function hasFileCapacity(state = captureState(true)) {
        const file = serializeFile(state);
        return file.length <= MAX_IMPORT_BYTES / 3 || new TextEncoder().encode(file).length <= MAX_IMPORT_BYTES;
    }

    function exportJSON() {
        const file = serializeFile(captureState(true));
        const blob = new Blob([file], { type: 'application/json' });
        if (blob.size > MAX_IMPORT_BYTES) {
            Vy.toast('Kartet er for stort til ei Klassekart-fil.');
            return;
        }
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'klassekart.json';
        a.click();
        URL.revokeObjectURL(url);
    }

    function isRecord(value) {
        return value !== null && typeof value === 'object' && !Array.isArray(value);
    }

    function isText(value, maxLength, allowEmpty = false) {
        return typeof value === 'string' && value.length <= maxLength && (allowEmpty || value.trim().length > 0);
    }

    function isId(value) {
        return isText(value, 128);
    }

    function isColor(value) {
        return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
    }

    function isFurnitureType(type) {
        return FURNITURE_TYPES.has(type);
    }

    function isCoordinate(value, max) {
        return Number.isFinite(value) && Math.abs(value) <= max;
    }

    function validateLayout(state, allowTabs = true) {
        if (!isRecord(state) || !Array.isArray(state.students) || !Array.isArray(state.desks) || !Array.isArray(state.furniture)) {
            throw new Error('Fila manglar ei gyldig Klassekart-flate.');
        }
        if (state.students.length > MAX_STUDENTS || state.desks.length > MAX_DESKS || state.furniture.length > MAX_FURNITURE) {
            throw new Error('Fila har for mange elevar, plassar eller møblar.');
        }

        const studentIds = new Set();
        for (const student of state.students) {
            if (!isRecord(student) || !isId(student.id) || !isText(student.name, MAX_TEXT_LENGTH)) {
                throw new Error('Fila har ein ugyldig elev.');
            }
            if (studentIds.has(student.id)) throw new Error('Fila har duplikate elev-ID-ar.');
            studentIds.add(student.id);
            if (student.color != null && !isColor(student.color)) throw new Error('Fila har ein ugyldig elevfarge.');
        }

        const deskIds = new Set();
        for (const desk of state.desks) {
            if (!isRecord(desk) || !isId(desk.id) || !isText(desk.name, MAX_TEXT_LENGTH) ||
                !isCoordinate(desk.x, MAX_COORDINATE) || !isCoordinate(desk.y, MAX_COORDINATE)) {
                throw new Error('Fila har ein ugyldig elevplass.');
            }
            if (deskIds.has(desk.id)) throw new Error('Fila har duplikate ID-ar for elevplassar.');
            deskIds.add(desk.id);
            if (desk.color != null && !isColor(desk.color)) throw new Error('Fila har ein ugyldig plassfarge.');
            if (desk.locked != null && typeof desk.locked !== 'boolean') throw new Error('Fila har ein ugyldig låsestatus.');
            if (desk.rotation != null && !VALID_ROTATIONS.has(desk.rotation)) throw new Error('Fila har ein ugyldig rotasjon.');
            if (desk.w != null && (!Number.isFinite(desk.w) || desk.w < 40 || desk.w > limits.width)) throw new Error('Fila har ei ugyldig plassbreidd.');
            if (desk.h != null && (!Number.isFinite(desk.h) || desk.h < 40 || desk.h > limits.height)) throw new Error('Fila har ei ugyldig plasshøgd.');
        }

        for (const furniture of state.furniture) {
            if (!isRecord(furniture) || !isFurnitureType(furniture.type) ||
                !isCoordinate(furniture.x, MAX_COORDINATE) || !isCoordinate(furniture.y, MAX_COORDINATE)) {
                throw new Error('Fila har eit ugyldig møbel.');
            }
            if (furniture.rotation != null && !VALID_ROTATIONS.has(furniture.rotation)) throw new Error('Fila har ein ugyldig møbelrotasjon.');
            if (furniture.w != null && (!Number.isFinite(furniture.w) || furniture.w < 40 || furniture.w > limits.width)) throw new Error('Fila har ei ugyldig møbelbreidd.');
            if (furniture.h != null && (!Number.isFinite(furniture.h) || furniture.h < 40 || furniture.h > limits.height)) throw new Error('Fila har ei ugyldig møbelhøgd.');
            if (furniture.label != null && !isText(furniture.label, MAX_TEXT_LENGTH, true)) throw new Error('Fila har ein ugyldig møbeletekst.');
        }

        if (Object.prototype.hasOwnProperty.call(state, 'tabs')) {
            if (!allowTabs || !Array.isArray(state.tabs) || state.tabs.length === 0 || state.tabs.length > MAX_TABS) {
                throw new Error('Fila har ei ugyldig faneliste.');
            }
            const tabIds = new Set();
            let activeCount = 0;
            for (const tab of state.tabs) {
                if (!isRecord(tab) || !isId(tab.id) || !isText(tab.name, MAX_TEXT_LENGTH) || tabIds.has(tab.id)) {
                    throw new Error('Fila har ei ugyldig eller duplisert fane.');
                }
                tabIds.add(tab.id);
                if (tab.active != null) {
                    if (typeof tab.active !== 'boolean') throw new Error('Fila har ein ugyldig aktiv fane.');
                    if (tab.active) activeCount++;
                }
                validateLayout(tab.data, false);
            }
            if (activeCount > 1) throw new Error('Fila har meir enn éi aktiv fane.');
        }
    }

    function validateImportPayload(data) {
        if (!isRecord(data)) throw new Error('Fila inneheld ikkje eit Klassekart-oppsett.');

        const hasApp = Object.prototype.hasOwnProperty.call(data, 'app');
        const hasVersion = Object.prototype.hasOwnProperty.call(data, 'version');
        if (!hasApp && !hasVersion) {
            // Older Klassekart exports were unversioned captureState() objects.
            // Accept them only when their complete legacy shape is valid.
            const legacyKeys = new Set(['students', 'desks', 'furniture', 'tabs']);
            if (Object.keys(data).some(key => !legacyKeys.has(key))) {
                throw new Error('Fila har ikkje formatet til ei eldre Klassekart-fil.');
            }
            data = { ...data, app: GAME, version: EXPORT_VERSION };
        } else {
            if (data.app !== GAME) throw new Error('Fila høyrer ikkje til Klassekart.');
            if (!Number.isInteger(data.version) || data.version < 1) throw new Error('Fila manglar eit gyldig versjonsnummer.');
            if (data.version > EXPORT_VERSION) throw new Error('Fila er laga i ei nyare utgåve av Klassekart.');
        }

        validateLayout(data);
        return data;
    }

    /* ── JSON file import ── */
    function importJSON(file) {
        return new Promise((resolve, reject) => {
            if (!file || !Number.isFinite(file.size) || file.size < 0 || file.size > MAX_IMPORT_BYTES) {
                reject(new Error('JSON-fila er ugyldig eller større enn 5 MB.'));
                return;
            }
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    let json;
                    try {
                        json = JSON.parse(e.target.result);
                    } catch {
                        throw new Error('Fila har ugyldig JSON. Vel ei Klassekart-fil som er eksportert på nytt.');
                    }
                    const data = validateImportPayload(json);
                    if (data.tabs) {
                        if (typeof Tabs === 'undefined') throw new Error('Denne utgåva av Klassekart kan ikkje opne fanene i fila.');
                        if (!Tabs.setAllTabs(data.tabs)) throw new Error('Oppsettet er for stort saman med dei opne fanene.');
                    } else if (!restoreState(data)) {
                        throw new Error('Oppsettet er for stort saman med dei opne fanene.');
                    }
                    resolve(data);
                } catch (err) {
                    reject(err);
                }
            };
            reader.onerror = reject;
            reader.readAsText(file);
        });
    }

    return {
        getAll, saveSetup, deleteSetup, loadSetup,
        captureState, restoreState, restoreGlobalState, exportJSON, importJSON,
        pushHistory, undo, redo, hasFileCapacity, limits, studentListIssue, isFurnitureType
    };
})();
