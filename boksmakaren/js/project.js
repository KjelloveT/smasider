(function (root) {
  'use strict';

  const id = 'boksmakaren';
  const version = 1;
  const settings = ['length', 'width', 'height', 'thickness', 'kerf', 'clearance', 'jointFit', 'capHeight', 'capClearance'];
  const partId = /^(base|side-[ab]|front|back|lid|(?:rail|cap)-[1-4])$/;
  const motifId = /^[\w-]{1,100}$/;
  const maxFileSize = 24_000_000;
  const coordinate = number => Number.isFinite(number) && Math.abs(number) <= 1e6;
  const list = (value, max) => Array.isArray(value) && value.length <= max;
  const object = value => value && typeof value === 'object' && !Array.isArray(value);
  const string = (value, max) => typeof value === 'string' && value.length <= max;

  function check(condition) {
    if (!condition) throw Error('Prosjektfila inneheld ugyldige boksdata.');
  }

  function readMotif(motif) {
    const contour = points => list(points, 3000) && points.length >= 3 && points.every(point =>
      Array.isArray(point) && point.length === 2 && point.every(n => Number.isFinite(n) && n >= 0 && n <= 1.001));
    check(object(motif) && typeof motif.key === 'string' && motifId.test(motif.key) &&
      string(motif.name, 64) && motif.name.trim() &&
      [motif.w, motif.h].every(n => Number.isFinite(n) && n > 0 && n <= 1.001) &&
      contour(motif.points) && list(motif.holes, 80) && motif.holes.every(contour));
    const { key, name, w, h, points, holes } = motif;
    return { key, name, w, h, points, holes };
  }

  function readOutline(outline, item) {
    check(item.font.startsWith('local:') && object(outline) && outline.font === item.font && string(outline.text, 42) &&
      Number.isFinite(outline.size) && outline.size > 0 && outline.size <= 380);
    const { text, size, shape } = outline;
    check(object(shape) && coordinate(shape.w) && shape.w > 0 && coordinate(shape.h) && shape.h > 0 && list(shape.paths, 2000));
    const arity = { M: 2, L: 2, Q: 4, C: 6, Z: 0 };
    let commands = 0;
    for (const path of shape.paths) {
      check(list(path, 12000) && (commands += path.length) <= 12000);
      for (const op of path) {
        check(Array.isArray(op) && Object.hasOwn(arity, op[0]) &&
          op.length === arity[op[0]] + 1 && op.slice(1).every(coordinate));
      }
    }
    return { font: item.font, text, size, shape: { w: shape.w, h: shape.h, paths: shape.paths } };
  }

  function readDecor(item, knownMotifs) {
    check(object(item) && typeof item.part === 'string' && partId.test(item.part) &&
      [item.x, item.y, item.size].every(value => value === null || Number.isFinite(value)));
    const { part, mode, x, y, size, motifKey, angle } = item;
    check(angle == null || Number.isFinite(angle));
    if (motifKey != null) {
      check(knownMotifs.has(motifKey) && ['cut', 'engrave'].includes(mode));
      return { part, mode, x, y, size, motifKey, ...(angle ? { angle } : {}) };
    }
    check((['vector', 'engrave'].includes(mode) || (mode === 'cut' && item.font === 'Stencil')) && string(item.text, 42) && string(item.font, 300));
    const result = { part, mode, x, y, size, text: item.text, font: item.font, ...(angle ? { angle } : {}) };
    if (item.outline != null) result.outline = readOutline(item.outline, item);
    return result;
  }

  function readPattern(pattern) {
    if (pattern === null) return null;
    const { families, familyLimits } = root.BoxPattern;
    check(object(pattern) && Object.hasOwn(families, pattern.family) && Number.isInteger(pattern.variant) &&
      Boolean(families[pattern.family].variants[pattern.variant]) && Number.isSafeInteger(pattern.seed) &&
      Object.entries(familyLimits).every(([key, [min, max]]) =>
        Number.isFinite(pattern[key]) && pattern[key] >= min && pattern[key] <= max) &&
      list(pattern.keepouts, 1000) && pattern.keepouts.every(rect =>
        Array.isArray(rect) && rect.length === 4 && rect.every(coordinate)));
    return {
      family: pattern.family, variant: pattern.variant, seed: pattern.seed, keepouts: pattern.keepouts,
      ...Object.fromEntries(Object.keys(familyLimits).map(key => [key, pattern[key]]))
    };
  }

  function read(data, builtinKeys) {
    if (!object(data) || data.app !== id || data.version !== version) {
      throw Error('Vel ei prosjektfil frå Boksmakaren i versjon 1.');
    }
    check(object(data.settings) && ['no', 'yes', 'cap', 'hinge'].includes(data.settings.lid) &&
      list(data.omitted, 14) && data.omitted.every(key => typeof key === 'string' && partId.test(key)) &&
      object(data.edits) && list(data.edits.decor, 1000) && object(data.edits.patterns) &&
      list(data.motifs, 1000));
    const numbers = settings.map(key => {
      const value = data.settings[key];
      check(string(value, 40) && (value === '' || /^-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value) && Number.isFinite(Number(value))));
      return [key, value];
    });
    const material = data.settings.material ?? 'mdf';
    check(['mdf', 'birch', 'poplar', 'wood'].includes(material));
    const quantities = data.quantities ?? {};
    check(object(quantities) && Object.entries(quantities).every(([part, count]) =>
      partId.test(part) && Number.isInteger(count) && count >= 1 && count <= 30));
    const knownMotifs = new Set(builtinKeys);
    const motifs = data.motifs.map(entry => {
      const motif = readMotif(entry);
      check(!knownMotifs.has(motif.key));
      knownMotifs.add(motif.key);
      return motif;
    });
    const patterns = Object.fromEntries(Object.entries(data.edits.patterns).map(([key, value]) => {
      check(root.BoxPattern.supported(key) && object(value) && list(value.history, 12));
      return [key, { settings: readPattern(value.settings), history: value.history.map(readPattern) }];
    }));
    return {
      app: id, version, motifs, omitted: data.omitted, quantities,
      settings: { ...Object.fromEntries(numbers), lid: data.settings.lid, material },
      edits: { decor: data.edits.decor.map(item => readDecor(item, knownMotifs)), patterns }
    };
  }

  function create(snapshot, motifs) {
    const decor = snapshot.edits.decor.map(item => {
      if (item.motifKey) {
        const { part, mode, x, y, size, motifKey, angle } = item;
        return { part, mode, x, y, size, motifKey, ...(angle ? { angle } : {}) };
      }
      if (!item.font?.startsWith('local:') || !(item.size > 0 && item.size <= 380)) return item;
      const shape = root.BoxFonts.commands(item);
      if (!shape) return item;
      return { ...item, outline: { font: item.font, text: item.text.trim(), size: item.size, shape } };
    });
    return { app: id, version, ...snapshot, edits: { ...snapshot.edits, decor }, motifs };
  }

  root.BoxProject = { id, maxFileSize, read, create };
})(window);
