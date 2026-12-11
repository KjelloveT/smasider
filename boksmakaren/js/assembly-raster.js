(function (root) {
  'use strict';

  function createBoxRaster(canvas) {
    const { width, height } = canvas;
    const context = canvas.getContext('2d');
    const frame = context.createImageData(width, height);
    const pixels = new Uint32Array(frame.data.buffer);
    const depths = new Float32Array(width * height);

    function clear() {
      pixels.fill(0);
      depths.fill(-Infinity);
    }

    // A plate projects to a parallelogram. Interpolate texture coordinates and depth
    // in screen space, including around cutouts where the texture is transparent.
    function plane(origin, right, down, texture) {
      const [ox, oy, oz] = origin;
      const ax = right[0] - ox, ay = right[1] - oy, az = right[2] - oz;
      const bx = down[0] - ox, by = down[1] - oy, bz = down[2] - oz;
      const determinant = ax * by - bx * ay;
      if (Math.abs(determinant) < .001) return;
      const x0 = Math.max(0, Math.floor(ox + Math.min(0, ax) + Math.min(0, bx)));
      const x1 = Math.min(width, Math.ceil(ox + Math.max(0, ax) + Math.max(0, bx)));
      const y0 = Math.max(0, Math.floor(oy + Math.min(0, ay) + Math.min(0, by)));
      const y1 = Math.min(height, Math.ceil(oy + Math.max(0, ay) + Math.max(0, by)));
      const du = by / determinant, dv = -ay / determinant;
      const dDepth = az * du + bz * dv;
      const { pixels: source, width: columns, height: rows } = texture;

      for (let y = y0; y < y1; y++) {
        const py = y + .5 - oy;
        const px = x0 + .5 - ox;
        let u = (by * px - bx * py) / determinant;
        let v = (ax * py - ay * px) / determinant;
        let z = oz + az * u + bz * v;
        let i = y * width + x0;
        for (let x = x0; x < x1; x++, i++, u += du, v += dv, z += dDepth) {
          if (z < depths[i] || u < 0 || u >= 1 || v < 0 || v >= 1) continue;
          const value = source[Math.floor(u * columns) + Math.floor(v * rows) * columns];
          if (value >>> 24 < 128) continue;
          depths[i] = z;
          pixels[i] = value;
        }
      }
    }

    return { clear, plane, present: () => context.putImageData(frame, 0, 0) };
  }

  root.createBoxRaster = createBoxRaster;
})(window);
