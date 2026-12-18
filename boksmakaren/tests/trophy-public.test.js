const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../js/trophy');
const G = require('../js/geometry');
const D = require('../js/decor');

for (const id of ['skjold', 'stjerne', 'medaljong']) {
  test(id + ' fits the standard two-piece foot across heights and stock sizes', () => {
    const settings = T.templates[id].suggested;
    for (const height of [120, settings.height, 240]) {
      for (const thickness of [3, 4]) {
        const model = T.make({ ...settings, template: id, height, thickness, footThickness: 3, kerf: .16 });
        const [face, upper, lower] = model.parts;
        assert.equal(model.parts.length, 3);
        assert.equal(model.textPart, face.id);
        assert.ok(face.decorZone && T.decorClear(face.decorZone, face));
        assert.equal(face.vectorMarks.length, T.templates[id].marks.length);
        assert.equal(face.fixedCuts.length, 0);
        assert.equal(lower.fixedCuts.length, 0);
        assert.equal(upper.fixedCuts.length, 2);
        assert.equal(model.joint.tabDepth, 3);
        assert.equal(model.joint.slotWidth, thickness);
        for (const cut of upper.fixedCuts) {
          const ys = cut.map(point => point[1]);
          assert.ok(Math.abs(Math.max(...ys) - Math.min(...ys) - thickness + .16) < 1e-6);
        }
        const pdf = G.pdf(D.layout(G.pack(model.parts), []));
        assert.match(pdf, /\/MediaBox \[0 0 1133\.8582677 850\.3937008\]/);
        assert.equal((pdf.match(/h S\n/g) || []).length, 5);
      }
    }
  });
}
