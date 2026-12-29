// SPDX-License-Identifier: GPL-3.0-only
const intervals = [1, 3, 7, 21];
export const dayNumber = (date = Date.now()) => Math.floor(date / 86400000);

export function readProgress(saving) {
  const completed = {};
  if (!saving || typeof saving !== 'object') return completed;
  // 30 108 puzzle IDs plus lessons, plans and opening groups.
  for (const [id, value] of Object.entries(saving).slice(0, 32000)) {
    if (!/^[a-zA-Z0-9-]{1,40}$/.test(id)) continue;
    if (value === 1 || value === 2) {
      completed[id] = { level: value, streak: 0, due: dayNumber() };
    } else if ([1, 2].includes(value?.level) && Number.isInteger(value.streak) &&
        value.streak >= 0 && value.streak <= 4 && Number.isInteger(value.due) &&
        value.due >= 0 && value.due <= dayNumber() + 365) {
      completed[id] = { level: value.level, streak: value.streak, due: value.due };
    }
  }
  return completed;
}

export function recordResult(completed, id, helped, today = dayNumber()) {
  const previous = completed[id];
  const due = previous && previous.due <= today;
  const streak = helped ? 0 : due ? Math.min(4, previous.streak + 1) : Math.max(1, previous?.streak || 0);
  const delay = helped ? 1 : intervals[Math.max(0, streak - 1)];
  const next = !helped && previous?.due > today ? previous.due : today + delay;
  completed[id] = { level: helped ? 1 : 2, streak, due: next };
}

export function orderPuzzles(puzzles, completed, today = dayNumber()) {
  return {
    due: puzzles.filter(item => completed[item.id]?.due <= today)
      .sort((a, b) => completed[a.id].due - completed[b.id].due),
    new: puzzles.filter(item => !completed[item.id])
  };
}
