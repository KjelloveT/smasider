const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = file => fs.readFileSync(path.resolve(__dirname, file), 'utf8');
const Game = vm.runInNewContext(source('../../js/vyrdepil-util.js') + '\n' + source('../js/game.js') + '\nGame');

test('Rask start held vald fordeling av vokalar og konsonantar', () => {
    assert.ok(Game.isVowel('y'));
    for (let vowels = 0; vowels <= 9; vowels++) {
        const letters = Game.generateLetters(vowels);
        assert.equal(letters.length, 9);
        assert.equal(letters.filter(Game.isVowel).length, vowels);
        assert.deepEqual(letters, Game.getCurrentLetters());
    }
});

test('Manuell trekking kan angrast og stoppar ved ni brikker', () => {
    Game.resetLetters();
    assert.ok(Game.isVowel(Game.addLetter('vowel')));
    const letter = Game.addLetter('consonant');
    assert.ok(!Game.isVowel(letter));
    assert.equal(Game.removeLastLetter(), letter);
    for (let i = 0; i < 8; i++) Game.addLetter('consonant');
    assert.equal(Game.addLetter('vowel'), false);
    assert.equal(Game.getCurrentLetters().filter(Game.isVowel).length, 1);
});
