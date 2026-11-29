// Tumbleworks part catalogue: every buildable part, its cost, strength and shape.
// Parts are assemblies of verlet points + sticks so they bend, snap and tumble.
(function (global) {
  'use strict';
  const P = global.TumblePhysics;

  const PARTS = {
    beam:   { name: 'Beam',   cost: 5,  key: '1', desc: 'Wood beam — drag to span it' },
    plank:  { name: 'Plank',  cost: 8,  key: '2', desc: 'Thick plank — strong, heavy' },
    wheel:  { name: 'Wheel',  cost: 15, key: '3', desc: 'Rubber wheel — rolls & drives carts' },
    ball:   { name: 'Ball',   cost: 10, key: '4', desc: 'Heavy steel ball — smash things' },
    box:    { name: 'Box',    cost: 12, key: '5', desc: 'Crate — stackable building block' },
    spring: { name: 'Spring', cost: 8,  key: '6', desc: 'Spring — stretches, bounces back' },
    rope:   { name: 'Rope',   cost: 6,  key: '7', desc: 'Rope — swings, holds, snaps' },
    bomb:   { name: 'Bomb',   cost: 20, key: '8', desc: 'Bomb — blows up after 1.5 s' },
    fan:    { name: 'Fan',    cost: 15, key: '9', desc: 'Fan — blows parts sideways' },
    magnet: { name: 'Magnet', cost: 15, key: '0', desc: 'Magnet — pulls parts toward it' },
    anchor: { name: 'Anchor', cost: 0,  key: 'A', desc: 'Anchor — pin a point in place' },
    erase:  { name: 'Erase',  cost: 0,  key: 'X', desc: 'Erase — click a part to remove it' }
  };
  const TOOL_ORDER = ['beam', 'plank', 'wheel', 'ball', 'box', 'spring', 'rope', 'bomb', 'fan', 'magnet', 'anchor', 'erase'];

  let nextId = 1;
  function pid() { return nextId++; }

  // Find a nearby free point to weld to (shared joints make structures hold together).
  function nearPoint(world, x, y, maxDist) {
    let best = null, bd = maxDist;
    for (const p of world.points) {
      if (p.material === 'anchor') continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }

  function addPoint(world, x, y, opts) {
    const p = P.makePoint(x, y, opts);
    p.id = pid();
    world.addPoint(p);
    return p;
  }
  function addStick(world, a, b, opts) {
    const s = P.makeStick(a, b, opts);
    world.addStick(s);
    return s;
  }

  // A part record: {kind, points, sticks, extras} so erase can remove the whole part.
  function record(kind, points, sticks, extras) {
    return { kind: kind, points: points, sticks: sticks, extras: extras || {} };
  }

  function buildBeam(world, x1, y1, x2, y2, opts) {
    opts = opts || {};
    const a = nearPoint(world, x1, y1, 18) || addPoint(world, x1, y1, { radius: 4, mass: 1, color: '#b07a3e' });
    const b = nearPoint(world, x2, y2, 18) || addPoint(world, x2, y2, { radius: 4, mass: 1, color: '#b07a3e' });
    if (a === b) return null;
    const s = addStick(world, a, b, { type: 'rod', breakAt: opts.strong ? 0.55 : 0.34, width: opts.width || 7, color: opts.color || '#b07a3e' });
    return record(opts.strong ? 'plank' : 'beam', [a, b], [s]);
  }

  function buildSpring(world, x1, y1, x2, y2) {
    const a = nearPoint(world, x1, y1, 18) || addPoint(world, x1, y1, { radius: 4, mass: 1 });
    const b = nearPoint(world, x2, y2, 18) || addPoint(world, x2, y2, { radius: 4, mass: 1 });
    if (a === b) return null;
    const s = addStick(world, a, b, { type: 'spring', stiffness: 0.6, breakAt: null, width: 5, color: '#e8b13c' });
    return record('spring', [a, b], [s]);
  }

  function buildRope(world, x1, y1, x2, y2) {
    const n = 6;
    const pts = [];
    const a = nearPoint(world, x1, y1, 18) || addPoint(world, x1, y1, { radius: 3, mass: 0.6 });
    pts.push(a);
    for (let i = 1; i < n; i++) {
      const t = i / (n - 1);
      const p = addPoint(world, x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, { radius: 3, mass: 0.6 });
      pts.push(p);
    }
    const last = nearPoint(world, x2, y2, 18);
    const sticks = [];
    for (let i = 0; i < pts.length - 1; i++) {
      sticks.push(addStick(world, pts[i], pts[i + 1], { type: 'rope', breakAt: 0.5, width: 3, color: '#8a6b3f' }));
    }
    if (last && last !== pts[pts.length - 1]) {
      sticks.push(addStick(world, pts[pts.length - 1], last, { type: 'rope', breakAt: 0.5, width: 3, color: '#8a6b3f' }));
    }
    return record('rope', pts, sticks);
  }

  function buildWheel(world, x, y) {
    const c = addPoint(world, x, y, { radius: 6, mass: 2, material: 'rubber', color: '#2b2b2b' });
    const rim = [];
    const R = 17;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      rim.push(addPoint(world, x + Math.cos(a) * R, y + Math.sin(a) * R, { radius: 5, mass: 0.7, material: 'rubber', color: '#2b2b2b' }));
    }
    const sticks = [];
    for (let i = 0; i < 8; i++) {
      sticks.push(addStick(world, c, rim[i], { type: 'rod', breakAt: null, width: 3, color: '#888' }));
      sticks.push(addStick(world, rim[i], rim[(i + 1) % 8], { type: 'rod', breakAt: null, width: 4, color: '#2b2b2b' }));
    }
    return record('wheel', [c].concat(rim), sticks, { center: c, radius: R, angle: 0 });
  }

  function buildBall(world, x, y) {
    const p = addPoint(world, x, y, { radius: 16, mass: 6, material: 'steel', color: '#d84a4a' });
    return record('ball', [p], [], { center: p });
  }

  function buildBox(world, x, y) {
    const s = 30;
    const c = [
      addPoint(world, x - s, y - s, { radius: 4, mass: 1.5, color: '#c98f4e' }),
      addPoint(world, x + s, y - s, { radius: 4, mass: 1.5, color: '#c98f4e' }),
      addPoint(world, x + s, y + s, { radius: 4, mass: 1.5, color: '#c98f4e' }),
      addPoint(world, x - s, y + s, { radius: 4, mass: 1.5, color: '#c98f4e' })
    ];
    const sticks = [
      addStick(world, c[0], c[1], { type: 'rod', breakAt: 0.6, width: 6, color: '#c98f4e' }),
      addStick(world, c[1], c[2], { type: 'rod', breakAt: 0.6, width: 6, color: '#c98f4e' }),
      addStick(world, c[2], c[3], { type: 'rod', breakAt: 0.6, width: 6, color: '#c98f4e' }),
      addStick(world, c[3], c[0], { type: 'rod', breakAt: 0.6, width: 6, color: '#c98f4e' }),
      addStick(world, c[0], c[2], { type: 'rod', breakAt: 0.8, width: 3, color: '#a8763a' }),
      addStick(world, c[1], c[3], { type: 'rod', breakAt: 0.8, width: 3, color: '#a8763a' })
    ];
    return record('box', c, sticks, { corners: c });
  }

  function buildBomb(world, x, y) {
    const p = addPoint(world, x, y, { radius: 12, mass: 3, material: 'bomb', color: '#222' });
    const bomb = { x: x, y: y, timer: 90, done: false, point: p };
    world.bombs.push(bomb);
    return record('bomb', [p], [], { bomb: bomb, center: p });
  }

  function buildFan(world, x, y, dir) {
    const p = addPoint(world, x, y, { radius: 8, mass: 4, fixed: true, material: 'anchor', color: '#3e7cb1' });
    const fan = { x: x, y: y, dir: dir || 1, range: 170, power: 0.55, point: p };
    world.fans.push(fan);
    return record('fan', [p], [], { fan: fan });
  }

  function buildMagnet(world, x, y) {
    const p = addPoint(world, x, y, { radius: 9, mass: 4, fixed: true, material: 'anchor', color: '#b13e7c' });
    const mag = { x: x, y: y, range: 150, power: 0.5, point: p };
    world.magnets.push(mag);
    return record('magnet', [p], [], { magnet: mag });
  }

  function buildAnchor(world, x, y) {
    const p = nearPoint(world, x, y, 20);
    if (p) { p.invMass = 0; p.material = 'anchor'; return record('anchor', [p], [], { pinned: p }); }
    const q = addPoint(world, x, y, { radius: 5, mass: 1, fixed: true, material: 'anchor', color: '#888' });
    return record('anchor', [q], [], { pinned: q });
  }

  function removePart(world, part) {
    world.points = world.points.filter(function (p) { return part.points.indexOf(p) < 0; });
    world.sticks = world.sticks.filter(function (s) { return part.sticks.indexOf(s) < 0; });
    if (part.extras.bomb) { const i = world.bombs.indexOf(part.extras.bomb); if (i >= 0) world.bombs.splice(i, 1); }
    if (part.extras.fan) { const i = world.fans.indexOf(part.extras.fan); if (i >= 0) world.fans.splice(i, 1); }
    if (part.extras.magnet) { const i = world.magnets.indexOf(part.extras.magnet); if (i >= 0) world.magnets.splice(i, 1); }
    if (part.extras.pinned) { part.extras.pinned.invMass = 1; part.extras.pinned.material = 'wood'; }
  }

  global.TumbleParts = {
    PARTS: PARTS, TOOL_ORDER: TOOL_ORDER,
    buildBeam: buildBeam, buildSpring: buildSpring, buildRope: buildRope,
    buildWheel: buildWheel, buildBall: buildBall, buildBox: buildBox,
    buildBomb: buildBomb, buildFan: buildFan, buildMagnet: buildMagnet,
    buildAnchor: buildAnchor, removePart: removePart, nearPoint: nearPoint
  };
})(typeof window !== 'undefined' ? window : globalThis);
