const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = file => fs.readFileSync(path.join(__dirname, '..', 'js', file), 'utf8');
const context = vm.createContext({});
const { Game, TalLevels } = vm.runInContext(read('game.js') + '\n' + read('levels.js') + '\n({ Game, TalLevels })', context);

// Independent check: combine pairs in every order, starting with each possible subset.
function minimum(numbers, goal) {
    const seen = new Set();
    function reaches(items) {
        if (items.length === 1) return items[0] === goal;
        const key = items.sort((a, b) => a - b).join(',');
        if (seen.has(key)) return false;
        seen.add(key);
        for (let i = 0; i < items.length; i++) {
            for (let j = i + 1; j < items.length; j++) {
                const a = items[i], b = items[j];
                const rest = items.filter((_, k) => k !== i && k !== j);
                for (const result of [a + b, b - a, a * b, b / a]) {
                    if (result > 0 && Number.isInteger(result) && reaches([...rest, result])) return true;
                }
            }
        }
        return false;
    }
    const groups = [[]];
    for (const n of numbers) groups.push(...groups.map(group => [...group, n]));
    return groups.sort((a, b) => a.length - b.length).find(group => reaches(group))?.length;
}

test('Ein enkeltbrikke og gjentekne tal tel rett', () => {
    const sizes = TalLevels.minima([100, 50, 4, 4, 2, 3]);
    assert.equal(sizes.get(100), 1);
    assert.equal(sizes.get(108), 3);
    assert.equal(sizes.get(400), 2);
});

for (const [level, [low, high]] of [[2, 3], [3, 4], [5, 5], [6, 6]].entries()) {
    test('Minstetal på nivå ' + (level + 1) + ' med alle seks fordelingar', () => {
        for (let count = 0; count <= 5; count++) {
            const { numbers, target, size } = TalLevels.generate(count, level);
            assert.equal(numbers.length, 6);
            assert.equal(numbers.filter(n => n > 10).length, count);
            assert.ok(target >= 100 && target <= 999);
            assert.ok(size >= low && size <= high);
            assert.equal(minimum(numbers, target), size, numbers + ' → ' + target);
            assert.deepEqual(Game.getCurrentNumbers(), numbers);
            assert.equal(Game.getCurrentTarget(), target);
        }
    });
}
