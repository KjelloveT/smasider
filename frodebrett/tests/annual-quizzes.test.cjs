const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { test } = require('node:test');
const base = path.join(__dirname, '..');
const read = file => JSON.parse(fs.readFileSync(path.join(base, 'json/annual', file), 'utf8'));
const normalize = s => s.trim().normalize('NFC').toLocaleLowerCase('nn');
const manifest = read('index.json');
const points = [100, 200, 300, 400, 500, 1000];

test('Årsfrøarkivet har ni ulike brett med 36 ruter og finale kvar', () => {
  assert.equal(manifest.year, 2026);
  assert.equal(manifest.through, '2026-12-27');
  assert.equal(manifest.boards.length, 9);
  assert.equal(new Set(manifest.boards.map(x => x.file)).size, 9);
  for (const entry of manifest.boards) {
    assert.match(entry.file, /^2026-[a-z0-9-]+\.json$/);
    const data = read(entry.file);
    assert.equal(data.app, 'frodebrett');
    assert.equal(data.version, 1);
    const quiz = data.quiz;
    assert.equal(quiz.title, entry.title);
    assert.deepEqual(quiz.categories.map(c => c.name), entry.categories);
    assert.equal(quiz.categories.length, 6);
    for (const category of quiz.categories) assert.deepEqual(category.questions.map(q => q.points), points);
    assert.ok(quiz.final.hint && quiz.final.hint !== 'Hugs året 2026.');
    const all = quiz.categories.flatMap(c => c.questions).concat(quiz.final);
    assert.equal(all.length, 37);
    assert.equal(new Set(all.map(q => normalize(q.question))).size, 37);
    assert.equal(new Set(all.map(q => normalize(q.answer))).size, 37);
    let photos = 0, illustrations = 0;
    for (const q of all) {
      assert.ok(q.question.trim() && q.answer.trim());
      assert.equal(q.options.length, 4);
      assert.equal(new Set(q.options.map(normalize)).size, 4);
      assert.ok(q.options.map(normalize).includes(normalize(q.answer)));
      assert.match(q.source.url, /^https:\/\//);
      assert.match(q.source.eventDate, /^2026-\d\d-\d\d$/);
      if (!q.image) continue;
      assert.match(q.image, /^json\/annual-media\/[a-f0-9]{24}\.(jpg|png|webp)$/);
      const bytes = fs.readFileSync(path.join(base, q.image));
      assert.ok(bytes.length > 0 && bytes.length <= 500000);
      assert.equal(path.basename(q.image).split('.')[0], crypto.createHash('sha256').update(bytes).digest('hex').slice(0, 24));
      assert.ok(q.imageAlt.trim());
      assert.ok(q.imageCredit.author.trim() && q.imageCredit.publisher.trim() && q.imageCredit.license.trim());
      assert.equal(q.imageCredit.cleared, true);
      assert.ok(!q.imageCredit.license.toLowerCase().includes('uavklart'));
      assert.match(q.imageCredit.source, /^https:\/\//);
      if (q.imageCredit.illustration) illustrations++; else photos++;
    }
    assert.ok(photos + illustrations >= 15 && photos >= 11 && illustrations <= 4, entry.file);
  }
});
test('Årsfrø har eiga vising og støttar lokale bilete', () => {
  const html = fs.readFileSync(path.join(base, 'index.html'), 'utf8');
  assert.ok(html.includes('id="annual-heading"') && html.includes('js/annual-quizzes.js'));
  const imageCode = fs.readFileSync(path.join(base, 'js/images.js'), 'utf8');
  assert.ok(imageCode.includes('weekly-media|standard-media|annual-media'));
});
