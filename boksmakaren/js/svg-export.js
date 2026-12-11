(function (root) {
  'use strict';

  const G = root.BoxGeometry;
  const unit = value => Number(value.toFixed(7));
  const trace = points => 'M' + points.map(([x, y]) => unit(x) + ',' + unit(y)).join(' ') + 'Z';
  const colour = { cut: '#ff0000', vector: '#0000ff', engrave: '#000000' };

  function paths(part) {
    const stroke = (path, lineColour) => '<path d="' + path + '" fill="none" stroke="' + lineColour + '" stroke-width=".025"/>';
    const fill = path => '<path d="' + path + '" fill="' + colour.engrave + '" fill-rule="evenodd"/>';
    const letters = part.letters ?? [];
    return [
      ...(part.fills ?? []).map(engraving => fill(engraving.map(trace).join(' '))),
      ...letters.filter(letter => letter.mode !== 'vector').map(letter => fill(root.BoxFonts.svg(letter.paths))),
      ...letters.filter(letter => letter.mode === 'vector').map(letter => stroke(root.BoxFonts.svg(letter.paths), colour.vector)),
      ...(part.patternCuts ?? []).map(hole => stroke(trace(hole), colour.cut)),
      ...(part.cuts ?? []).map(cut => stroke(trace(cut), colour.cut)),
      stroke(trace(part.points), colour.cut)
    ].join('\n');
  }

  function svg(width, height, body) {
    const w = unit(width);
    const h = unit(height);
    return '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + 'mm" height="' + h + 'mm" viewBox="0 0 ' + w + ' ' + h + '">\n' +
      body + '\n</svg>\n';
  }

  function combined(pages) {
    const body = pages.map((parts, index) => {
      const contents = parts.map(paths).join('\n');
      return index === 0 ? contents : '<g transform="translate(0 ' + index * G.D + ')">\n' + contents + '\n</g>';
    }).join('\n');
    return new Blob([svg(G.W, G.D * pages.length, body)], { type: 'image/svg+xml' });
  }

  const crcTable = Uint32Array.from({ length: 256 }, (_, byte) => {
    let entry = byte;
    for (let bit = 0; bit < 8; bit++) entry = (entry >>> 1) ^ (entry & 1 ? 0xedb88320 : 0);
    return entry;
  });

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (const byte of bytes) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255];
    return (crc ^ 0xffffffff) >>> 0;
  }

  function zip(files) {
    const encoder = new TextEncoder();
    const local = [];
    const directory = [];
    let offset = 0;
    let directoryLength = 0;
    for (const file of files) {
      const name = encoder.encode(file.name);
      const bytes = encoder.encode(file.content);
      const crc = crc32(bytes);
      const header = new DataView(new ArrayBuffer(30));
      header.setUint32(0, 0x04034b50, true);
      header.setUint16(4, 20, true);
      header.setUint16(6, 0x0800, true);
      header.setUint16(12, 0x21, true);
      header.setUint32(14, crc, true);
      header.setUint32(18, bytes.length, true);
      header.setUint32(22, bytes.length, true);
      header.setUint16(26, name.length, true);
      local.push(header.buffer, name, bytes);

      const entry = new DataView(new ArrayBuffer(46));
      entry.setUint32(0, 0x02014b50, true);
      entry.setUint16(4, 20, true);
      entry.setUint16(6, 20, true);
      entry.setUint16(8, 0x0800, true);
      entry.setUint16(14, 0x21, true);
      entry.setUint32(16, crc, true);
      entry.setUint32(20, bytes.length, true);
      entry.setUint32(24, bytes.length, true);
      entry.setUint16(28, name.length, true);
      entry.setUint32(42, offset, true);
      directory.push(entry.buffer, name);

      offset += header.byteLength + name.length + bytes.length;
      directoryLength += entry.byteLength + name.length;
    }
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, files.length, true);
    end.setUint16(10, files.length, true);
    end.setUint32(12, directoryLength, true);
    end.setUint32(16, offset, true);
    return new Blob([...local, ...directory, end.buffer], { type: 'application/zip' });
  }

  // Use the same decoration mapping as the packed sheet with a 1 mm artboard margin.
  function separate(parts, layout) {
    const margin = 1;
    const individual = parts.map(part => [{
      ...part, x: margin, y: margin, rotate: false,
      points: part.points.map(([x, y]) => [x + margin, y + margin])
    }]);
    const files = layout(individual).map(([part]) => ({
      name: root.Vy.slug(part.name, part.id) + (part.copy ? '-' + part.copy : '') + '.svg',
      content: svg(part.w + 2 * margin, part.h + 2 * margin, paths(part))
    }));
    return zip(files);
  }

  root.BoxSVG = { combined, separate };
})(window);
