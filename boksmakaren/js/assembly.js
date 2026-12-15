(function (root) {
  'use strict';

  const { svg, compound } = root.BoxPreview;
  const { svg: glyphPath } = root.BoxFonts;
  const canvasWidth = 720;
  const canvasHeight = 540;
  const range = (value, min, max) => Math.max(min, Math.min(max, value));
  const solid = (r, g, b) => ({ pixels: Uint32Array.of(0xff000000 | b << 16 | g << 8 | r), width: 1, height: 1 });
  const veneer = [solid(173, 121, 68), solid(188, 135, 77), solid(152, 103, 62)];

  function dimensions(points) {
    const xs = points.map(point => point[0]);
    const ys = points.map(point => point[1]);
    const x = Math.min(...xs), y = Math.min(...ys);
    return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
  }

  function positionBoard(part, model) {
    const thickness = model.thickness;
    const [x, y, h] = model.bodyOutside;
    const capExtension = thickness + model.capClearance / 2;
    const capHeight = h + thickness;
    const support = thickness + model.inside[2];
    const spread = range(Math.max(x, y) * .31, 25, 65);
    const spec = (locate, move, wood, art = {}) => ({
      locate, move: move.map(value => value * spread), wood, art
    });
    // Keep the joint profiles in place and orient the design as seen from the engraved face.
    const rotateHalfTurn = { flipX: true, flipY: true };
    const flipVertical = { flipY: true };
    switch (part.id) {
      case 'base': return spec((u,v,d) => [u,v,thickness-d], [0,0,-.85], '#edc88f', { back: true });
      // The sheet layout already rotates the decoration on the four body walls by 180°.
      case 'front': return spec((u,v,d) => [d,u,v], [-1.3,0,0], '#edc38a');
      case 'back': return spec((u,v,d) => [x-d,y-u,v], [1.3,0,0], '#edc38a');
      case 'side-a': return spec((u,v,d) => [x-u,d,v], [0,-1.12,0], '#e0ae75');
      // The identical long sides face in opposite directions when fitted around the box.
      case 'side-b': return spec((u,v,d) => [x-u,y-d,v], [0,1.12,0], '#e0ae75', { flipX: true });
      case 'lid':
        if (model.hinged) {
          return spec((u,v,d) => [u,v,capHeight-d], [0,0,1.55], '#f6d6a0', flipVertical);
        }
        if (model.cap) {
          return spec((u,v,d) => [u-capExtension,v-capExtension,capHeight-d], [0,0,1.55], '#f6d6a0', flipVertical);
        }
        return spec((u,v,d) => [u+model.clearance,v+thickness+model.clearance/2,support+model.rail+thickness-d],
          [-.28,0,1.22], '#f6d6a0', flipVertical);
      case 'rail-1': return spec((u,v,d) => [u+thickness,thickness+d,support+v], [.34,-.53,.14], '#dfad73', flipVertical);
      case 'rail-2': return spec((u,v,d) => [u+thickness,y-thickness-d,support+v], [.34,.53,.14], '#dfad73', rotateHalfTurn);
      case 'rail-3':
        return spec((u,v,d) => [u+thickness,thickness+d,support+model.rail+model.gap+v], [.52,-.67,.62], '#dfad73', flipVertical);
      case 'rail-4':
        return spec((u,v,d) => [u+thickness,y-thickness-d,support+model.rail+model.gap+v], [.52,.67,.62], '#dfad73', rotateHalfTurn);
      case 'cap-1': return spec((u,v,d) => [u-capExtension,d-capExtension,capHeight-v], [0,-.75,.75], '#e6b67f');
      case 'cap-2': return spec((u,v,d) => [x+capExtension-u,y+capExtension-d,capHeight-v], [0,.75,.75], '#e6b67f');
      case 'cap-3': return spec((u,v,d) => [d-capExtension,y+capExtension-u,capHeight-v], [-.78,0,.75], '#ebc18b');
      case 'cap-4': return spec((u,v,d) => [x+capExtension-d,u-capExtension,capHeight-v], [.78,0,.75], '#ebc18b');
    }
  }

  function texture(part, profile, mask, colour, art) {
    const canvas = document.createElement('canvas');
    const quality = Math.min(3.8, 720 / Math.max(profile.w, profile.h));
    canvas.width = Math.max(1, Math.ceil(profile.w * quality));
    canvas.height = Math.max(1, Math.ceil(profile.h * quality));
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.scale(canvas.width / profile.w, canvas.height / profile.h);
    context.fillStyle = colour;
    context.fill(mask, 'evenodd');
    context.clip(mask, 'evenodd');
    context.strokeStyle = '#8e5d34';
    context.lineWidth = .32;
    context.stroke(mask);
    if (art) {
      context.translate(art.flipX ? profile.w : 0, art.flipY ? profile.h : 0);
      context.scale(art.flipX ? -1 : 1, art.flipY ? -1 : 1);
      context.translate((profile.w - part.w) / 2, (profile.h - part.h) / 2);
      context.fillStyle = '#292017';
      for (const paths of part.fills ?? []) context.fill(new Path2D(compound(paths)), 'evenodd');
      for (const letter of part.letters ?? []) {
        const path = new Path2D(glyphPath(letter.paths));
        if (letter.mode === 'vector') {
          context.strokeStyle = '#124989';
          context.lineWidth = .38;
          context.stroke(path);
        } else {
          context.fill(path);
        }
      }
    }
    const data = context.getImageData(0, 0, canvas.width, canvas.height);
    return { pixels: new Uint32Array(data.data.buffer), width: canvas.width, height: canvas.height };
  }

  function prepareBoard(part, model) {
    const profile = dimensions(part.nominal);
    const outline = part.nominal.map(([x,y]) => [x-profile.x,y-profile.y]);
    const insetX = (profile.w - part.w) / 2, insetY = (profile.h - part.h) / 2;
    const position = positionBoard(part, model);
    const { art } = position;
    const holes = [...(part.patternCuts ?? []), ...(part.cuts ?? [])]
      .map(hole => hole.map(([x, y]) => [
        art.flipX ? profile.w - x - insetX : x + insetX,
        art.flipY ? profile.h - y - insetY : y + insetY
      ]));
    const contours = [outline, ...holes];
    const mask = new Path2D(compound(contours));
    const plain = texture(part, profile, mask, position.wood);
    const decorated = part.fills?.length || part.letters?.length
      ? texture(part, profile, mask, position.wood, art) : plain;
    const front = art.back ? plain : decorated;
    const back = art.back ? decorated : plain;
    return { ...profile, ...position, contours, front, back };
  }

  function boardCorners(board, thickness) {
    return [0, thickness].flatMap(d => [
      [0, 0, d], [board.w, 0, d], [0, board.h, d], [board.w, board.h, d]
    ]);
  }

  function frameModel(boards, thickness) {
    const corners = boards.flatMap(board => boardCorners(board, thickness)
      .map(corner => ({ point: board.locate(...corner), move: board.move })));
    const center = [0, 1, 2].map(axis => {
      const values = corners.map(({ point }) => point[axis]);
      return (Math.min(...values) + Math.max(...values)) / 2;
    });
    let horizontalRadius = 0;
    let radius = 0;
    // Bounding both endpoints also covers every intermediate explosion position.
    // The projected bounds can change on rotation; the camera frame stays put.
    for (const { point, move } of corners) {
      const [x, y, z] = point.map((value, axis) => value - center[axis]);
      horizontalRadius = Math.max(horizontalRadius, Math.hypot(x, y), Math.hypot(x + move[0], y + move[1]));
      radius = Math.max(radius, Math.hypot(x, y, z), Math.hypot(x + move[0], y + move[1], z + move[2]));
    }
    const scale = Math.min((canvasWidth - 64) / (2 * horizontalRadius), (canvasHeight - 32) / (2 * radius));
    return { center, scale };
  }

  function createBoxAssembly(host, viewport, canRotate, isVisible) {
    const surface = svg('svg', { viewBox: [0, 0, canvasWidth, canvasHeight].join(' '), role: 'img' }, host);
    const object = svg('foreignObject', { width: canvasWidth, height: canvasHeight, 'aria-hidden': 'true' }, surface);
    const canvas = document.createElement('canvas');
    canvas.width = canvasWidth;
    canvas.height = canvasHeight;
    canvas.className = 'bm-assembly-canvas';
    object.append(canvas);
    const raster = root.createBoxRaster(canvas);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');

    let model;
    let boards = [];
    let framing;
    let yaw = -.68;
    let pitch = .55;
    let exploded = false;
    let distance = 0;
    let frame = 0;
    let drag;

    function schedule() {
      if (!frame && model && isVisible()) frame = requestAnimationFrame(draw);
    }

    function draw() {
      frame = 0;
      if (!model || !isVisible()) return;
      const target = Number(exploded);
      distance = reduced.matches || Math.abs(target - distance) < .018 ?
        target : distance + (target - distance) * .27;
      const sinYaw = Math.sin(yaw), cosYaw = Math.cos(yaw);
      const sinPitch = Math.sin(pitch), cosPitch = Math.cos(pitch);
      const thickness = model.thickness;
      const { center, scale } = framing;
      raster.clear();
      for (const board of boards) {
        const locate = (u, v, d) => {
          const [x, y, z] = board.locate(u, v, d)
            .map((value, axis) => value - center[axis] + distance * board.move[axis]);
          const near = sinYaw * x - cosYaw * y;
          return [
            canvasWidth / 2 + scale * (cosYaw * x + sinYaw * y),
            canvasHeight / 2 + scale * (sinPitch * near - cosPitch * z),
            cosPitch * near + sinPitch * z
          ];
        };
        const [a, b, c, , e, f, g] = boardCorners(board, thickness).map(corner => locate(...corner));
        raster.plane(a, b, c, board.front);
        raster.plane(e, f, g, board.back);
        for (const contour of board.contours) {
          const outer = contour.map(([u,v]) => locate(u, v, 0));
          const inner = contour.map(([u,v]) => locate(u, v, thickness));
          for (let i = 0; i < contour.length; i++) {
            const next = (i + 1) % contour.length;
            const edge = contour[i][0] === contour[next][0] ? 2 : contour[i][1] === contour[next][1] ? 1 : 0;
            raster.plane(outer[i], outer[next], inner[i], veneer[edge]);
          }
        }
      }
      raster.present();
      if (distance !== target) schedule();
    }

    function rotate(dx, dy) {
      yaw = (yaw + dx) % (2 * Math.PI);
      pitch = range(pitch + dy, -1.52, 1.52);
      schedule();
    }

    viewport.addEventListener('pointerdown', event => {
      if (!model || !isVisible() || !canRotate() || event.button !== 0 || drag) return;
      event.preventDefault();
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
      viewport.dataset.orbiting = '';
      viewport.setPointerCapture(event.pointerId);
      viewport.focus({ preventScroll: true });
    });
    viewport.addEventListener('pointermove', event => {
      if (drag?.id !== event.pointerId) return;
      rotate((event.clientX - drag.x) * .012, (event.clientY - drag.y) * .012);
      drag.x = event.clientX;
      drag.y = event.clientY;
    });
    function end(event) {
      if (drag?.id !== event.pointerId) return;
      drag = null;
      delete viewport.dataset.orbiting;
    }
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) viewport.addEventListener(event, end);
    viewport.addEventListener('keydown', event => {
      if (event.target !== viewport || !model || !isVisible() || !canRotate() ||
          event.altKey || event.ctrlKey || event.metaKey) return;
      const direction = {
        ArrowLeft: [-.13,0], ArrowRight: [.13,0], ArrowUp: [0,-.12], ArrowDown: [0,.12]
      }[event.key];
      if (direction) {
        event.preventDefault();
        rotate(...direction);
      }
    });

    return {
      show(nextModel, decoratedParts) {
        model = nextModel;
        surface.toggleAttribute('hidden', !model);
        if (!model) {
          boards = [];
          return null;
        }
        boards = decoratedParts.map(part => prepareBoard(part, model));
        framing = frameModel(boards, model.thickness);
        surface.setAttribute('aria-label', '3D-boks med ' + boards.length + ' delar');
        schedule();
        return surface;
      },
      toggleExplosion() {
        exploded = !exploded;
        schedule();
        return exploded;
      }
    };
  }

  root.createBoxAssembly = createBoxAssembly;
})(window);
