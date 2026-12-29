// SPDX-License-Identifier: GPL-3.0-only
import { sideName, uci } from './game.mjs';

export const byId = id => document.getElementById(id);
export function element(tag, text = '', className = '') {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

export function button(text, action, variant = '') {
  const node = element('button', text, 'vp-button' + (variant ? ' vp-button--' + variant : ''));
  node.type = 'button';
  node.addEventListener('click', action);
  return node;
}

export function selectField(label, values, selected) {
  const select = element('select', '', 'vp-input');
  setOptions(select, values, selected);
  const wrapper = element('label', label, 'vp-field');
  wrapper.append(select);
  return { wrapper, select };
}

export function setOptions(select, values, selected) {
  select.replaceChildren(...values.map(([value, label]) => new Option(label, value, false, value === selected)));
}

export function readMoves(game, selected, constrain = null) {
  return game.legal.filter(move => (!selected || move.from === selected) &&
    (!constrain || constrain.includes(uci(move))));
}

export function resultText(result) {
  if (!result) return '';
  return result.reason + '. ' + (result.winner ? sideName(result.winner) + ' vinn.' : 'Remis.');
}

export function clockText(millis) {
  const seconds = Math.ceil(millis / 1000);
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}

const dialog = byId('chess-dialog');
const opener = byId('close-dialog');
let returnFocus;
let onClose;
export function closeDialog() {
  if (globalThis.Vy) globalThis.Vy.closeModal(dialog);
  else dialog.close();
}

export function showDialog(title, content, afterClose) {
  returnFocus = document.activeElement;
  onClose = afterClose;
  byId('dialog-title').textContent = title;
  byId('dialog-body').replaceChildren(...content);
  if (globalThis.Vy) globalThis.Vy.openModal(dialog, returnFocus);
  else dialog.showModal();
  opener.focus();
}

dialog.addEventListener('close', () => {
  const callback = onClose;
  onClose = null;
  if (!globalThis.Vy && returnFocus?.isConnected) returnFocus.focus();
  callback?.();
});
globalThis.Vy?.bindOverlayClose(dialog, closeDialog);
opener.addEventListener('click', closeDialog);
