'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
require('../js/puzzles.js');
require('../js/draw.js');

test('Mathdoku held firesifra måltal i naturleg form på skjerm og papir', t => {
  const labels = [];
  global.document = {
    createElementNS() {
      const attrs = {};
      return {
        append() {},
        setAttribute(key, value) {
          attrs[key] = value;
          if (key === 'data-cage-label') labels.push(attrs);
        }
      };
    }
  };
  t.after(() => { delete global.document; });
  const clues = [7, 24, 360, 1008, 1120, 1890, 2016, 32768].map((total, cell) =>
    ({ type: 'cage', operation: 'x', cells: [cell], total }));
  for (const largeCageLabels of [false, true]) {
    for (const hideOperation of [true, false]) {
      labels.length = 0;
      Sudoku.draw.render({ variant: 'math9', clues, hideOperation }, { largeCageLabels });
      assert.equal(labels.length, clues.length);
      for (const [i, attrs] of labels.entries()) {
        assert.ok(!('textLength' in attrs || 'lengthAdjust' in attrs));
        if (String(clues[i].total).length <= 4 && (hideOperation || !largeCageLabels)) {
          assert.equal(attrs['font-size'], labels[0]['font-size']);
        }
      }
    }
  }
});
