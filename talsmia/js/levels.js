// Each bit is one physical tile, including when two tiles show the same number.
const TalLevels = (() => {
    const ranges = [[2, 3], [3, 4], [5, 5], [6, 6]];
    const subsets = Array.from({ length: 7 }, () => []);
    for (let mask = 1; mask < 64; mask++) {
        const size = mask.toString(2).replaceAll('0', '').length;
        subsets[size].push(mask);
    }

    // Every expression has a final operation joining two disjoint subexpressions.
    // Visit smaller sets first so the first sighting of a target is minimal.
    function minima(numbers, limit = 6, allowDivision = true) {
        const values = [];
        const minimum = new Map();
        for (let size = 1; size <= limit; size++) {
            for (const mask of subsets[size]) {
                const results = new Set();
                values[mask] = results;
                if (size === 1) results.add(numbers[Math.log2(mask)]);
                for (let left = (mask - 1) & mask; left; left = (left - 1) & mask) {
                    const right = mask ^ left;
                    if (left > right) continue;
                    for (const a of values[left]) {
                        for (const b of values[right]) {
                            results.add(a + b);
                            results.add(a * b);
                            if (a !== b) results.add(Math.abs(a - b));
                            if (allowDivision && a % b === 0) results.add(a / b);
                            if (allowDivision && b % a === 0) results.add(b / a);
                        }
                    }
                }
                for (const value of results) {
                    if (value >= 100 && value <= 999 && !minimum.has(value)) minimum.set(value, size);
                }
            }
        }
        return minimum;
    }

    function generate(count, level) {
        const [low, high] = ranges[level];
        for (let attempt = 0; attempt < 32; attempt++) {
            let size;
            const round = Game.generateRound(count, numbers => {
                const candidates = [];
                // Easy always has a shortest solution without division.
                const easy = level === 0 ? minima(numbers, high, false) : null;
                for (const [target, length] of minima(numbers, high)) {
                    if (easy && easy.get(target) !== length) continue;
                    if (length >= low) candidates.push({ target, length });
                }
                if (!candidates.length) return null;
                const choice = candidates[Math.floor(Math.random() * candidates.length)];
                size = choice.length;
                return choice.target;
            });
            if (round.target !== null) return { ...round, size };
        }
        return null; // Never lower the requested minimum on an unlucky draw.
    }
    return { generate, minima };
})();
