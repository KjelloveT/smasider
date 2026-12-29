// SPDX-License-Identifier: GPL-3.0-only
import { Game } from './game.mjs';
import { button, element, showDialog } from './ui.mjs';

const qrUrl = new URL('../../_libs/qrcode-arase/qrcode.js', import.meta.url);
let qrReady;
function loadQr() {
  if (typeof qrcode === 'function') return Promise.resolve(qrcode);
  return qrReady ||= new Promise((resolve, reject) => {
    const script = element('script');
    script.src = qrUrl.href;
    script.onload = () => resolve(qrcode);
    script.onerror = () => { script.remove(); qrReady = null; reject(new Error('QR-kodaren er utilgjengeleg.')); };
    document.head.append(script);
  });
}

export function readShared(hash) {
  if (hash.length > 380) return null;
  const teacher = /^#tavle=1:([a-z0-9-]{1,40})$/.exec(hash);
  if (teacher) return { teacher: teacher[1] };
  const position = /^#stilling=1:([^#]+)$/.exec(hash);
  if (!position) return null;
  try { return { game: new Game(decodeURIComponent(position[1])) }; } catch { return { error: true }; }
}

export function positionFragment(game) {
  return 'stilling=1:' + encodeURIComponent(game.chess.fen());
}

async function createQr(value) {
  const create = await loadQr();
  const qr = create(0, 'M');
  qr.addData(value, 'Byte');
  qr.make();
  const size = qr.getModuleCount();
  const canvas = element('canvas', '', 'chess-qr');
  canvas.width = canvas.height = (size + 8) * 5;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'QR-kode for lenkja ovanfor');
  const draw = canvas.getContext('2d');
  draw.fillStyle = '#fff';
  draw.fillRect(0, 0, canvas.width, canvas.height);
  draw.fillStyle = '#000';
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) if (qr.isDark(row, col)) draw.fillRect((col + 4) * 5, (row + 4) * 5, 5, 5);
  }
  return canvas;
}

export function share(fragment, title, description) {
  const url = new URL('./', location.href);
  url.hash = fragment;
  const field = element('input', '', 'vp-input');
  field.readOnly = true;
  field.value = url.href;
  field.setAttribute('aria-label', 'Delingslenkje');
  const status = element('p');
  status.setAttribute('role', 'status');
  const qrArea = element('div');
  const copy = button('Kopier lenkja', async () => {
    try {
      await navigator.clipboard.writeText(url.href);
      status.textContent = 'Lenkja er kopiert.';
    } catch {
      field.select();
      status.textContent = 'Lenkja er vald. Du kan kopiere henne frå feltet.';
    }
  }, 'primary');
  const show = button('Vis QR-kode', async () => {
    try {
      qrArea.replaceChildren(await createQr(url.href));
      show.disabled = true;
    } catch (error) { status.textContent = error.message; }
  });
  showDialog(title, [element('p', description), field, copy, show, qrArea, status]);
}
