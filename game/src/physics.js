// Tumbleworks physics core: verlet particles, distance constraints, circle collisions.
// Own engine, written for this game. No external physics library.
(function (global) {
  'use strict';

  // Seeded RNG (mulberry32) so screenshot presets are deterministic.
  function makeRng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // A point particle. px/py = previous position (verlet). invMass 0 = pinned.
  function makePoint(x, y, opts) {
    opts = opts || {};
    return {
      x: x, y: y, px: x, py: y,
      invMass: opts.fixed ? 0 : 1 / (opts.mass || 1),
      radius: opts.radius || 4,
      material: opts.material || 'wood',
      color: opts.color || '#b07a3e',
      id: opts.id || 0
    };
  }

  // A distance constraint between two points. type: 'rod' | 'spring' | 'rope'.
  // breakAt: strain above which the joint snaps (null = unbreakable).
  function makeStick(a, b, opts) {
    opts = opts || {};
    const dx = b.x - a.x, dy = b.y - a.y;
    return {
      a: a, b: b,
      rest: opts.rest != null ? opts.rest : Math.hypot(dx, dy),
      stiffness: opts.stiffness != null ? opts.stiffness : 1,
      type: opts.type || 'rod',
      breakAt: opts.breakAt != null ? opts.breakAt : null,
      broken: false,
      strain: 0,
      width: opts.width || 7,
      color: opts.color || '#b07a3e'
    };
  }

  function PhysicsWorld(opts) {
    opts = opts || {};
    this.gravity = opts.gravity != null ? opts.gravity : 0.32;
    this.points = [];
    this.sticks = [];
    this.segments = []; // static ground / ramps: {x1,y1,x2,y2, friction}
    this.bombs = [];
    this.fans = [];
    this.magnets = [];
    this.particles = []; // debris / dust / confetti {x,y,vx,vy,life,maxLife,color,size,grav}
    this.rng = makeRng(opts.seed || 1);
    this.stepCount = 0;
    this.events = []; // {type:'break'|'thud'|'boom'|'win', ...} drained by the game each frame
    this.airDrag = 0.995;
  }

  PhysicsWorld.prototype.addPoint = function (p) { this.points.push(p); return p; };
  PhysicsWorld.prototype.addStick = function (s) { this.sticks.push(s); return s; };
  PhysicsWorld.prototype.addSegment = function (x1, y1, x2, y2, friction) {
    const s = { x1: x1, y1: y1, x2: x2, y2: y2, friction: friction != null ? friction : 0.25 };
    this.segments.push(s); return s;
  };

  PhysicsWorld.prototype.spawnParticle = function (x, y, vx, vy, life, color, size, grav) {
    if (this.particles.length > 600) this.particles.shift();
    this.particles.push({ x: x, y: y, vx: vx, vy: vy, life: life, maxLife: life, color: color, size: size || 3, grav: grav == null ? 0.25 : grav });
  };

  PhysicsWorld.prototype.burst = function (x, y, n, colors, speed) {
    for (let i = 0; i < n; i++) {
      const a = this.rng() * Math.PI * 2;
      const sp = (0.4 + this.rng() * 0.8) * (speed || 3);
      this.spawnParticle(x, y, Math.cos(a) * sp, Math.sin(a) * sp - 1, 30 + this.rng() * 40,
        colors[Math.floor(this.rng() * colors.length)], 2 + this.rng() * 3, 0.22);
    }
  };

  PhysicsWorld.prototype.explode = function (x, y, power) {
    power = power || 260;
    for (const p of this.points) {
      if (p.invMass === 0) continue;
      const dx = p.x - x, dy = p.y - y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < power) {
        const f = (1 - d / power) * 14;
        p.px -= (dx / d) * f; p.py -= (dy / d) * f;
      }
    }
    this.burst(x, y, 42, ['#ff9d00', '#ff5a1f', '#ffd23e', '#7a7a7a'], 6);
    this.events.push({ type: 'boom', x: x, y: y });
  };

  PhysicsWorld.prototype.step = function () {
    this.stepCount++;
    const g = this.gravity;
    // --- integrate ---
    for (const p of this.points) {
      if (p.invMass === 0) { p.px = p.x; p.py = p.y; continue; }
      const vx = (p.x - p.px) * this.airDrag;
      const vy = (p.y - p.py) * this.airDrag;
      p.px = p.x; p.py = p.y;
      p.x += vx; p.y += vy + g;
    }
    // --- fans push, magnets pull ---
    for (const f of this.fans) {
      for (const p of this.points) {
        if (p.invMass === 0) continue;
        const dx = p.x - f.x, dy = p.y - f.y;
        const d = Math.hypot(dx, dy);
        if (d < f.range && dx * f.dir > 0) {
          const along = Math.abs(dy) < f.range * 0.45 ? 1 : 0.4;
          p.x += f.dir * f.power * along;
          p.y -= 0.05;
        }
      }
    }
    for (const m of this.magnets) {
      for (const p of this.points) {
        if (p.invMass === 0 || p.material === 'anchor') continue;
        const dx = m.x - p.x, dy = m.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d > 4 && d < m.range) {
          const f = m.power * (1 - d / m.range);
          p.x += (dx / d) * f; p.y += (dy / d) * f;
        }
      }
    }
    // --- constraints, several passes ---
    for (let iter = 0; iter < 4; iter++) {
      for (const s of this.sticks) {
        if (s.broken) continue;
        const a = s.a, b = s.b;
        let dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 0.0001;
        const diff = (d - s.rest) / d;
        s.strain = Math.abs(d - s.rest) / s.rest;
        if (iter === 0 && s.breakAt != null && s.strain > s.breakAt) {
          s.broken = true;
          this.burst((a.x + b.x) / 2, (a.y + b.y) / 2, 10, ['#b07a3e', '#8a5a28', '#d9a05b'], 2.5);
          this.events.push({ type: 'break', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
          continue;
        }
        const k = s.stiffness * (s.type === 'spring' ? 0.35 : 0.9);
        const wa = a.invMass, wb = b.invMass, wsum = wa + wb;
        if (wsum === 0) continue;
        const off = diff * k;
        a.x += dx * off * (wa / wsum); a.y += dy * off * (wa / wsum);
        b.x -= dx * off * (wb / wsum); b.y -= dy * off * (wb / wsum);
      }
      // --- collisions: points vs static segments ---
      for (const p of this.points) {
        if (p.invMass === 0) continue;
        for (const seg of this.segments) {
          const ex = seg.x2 - seg.x1, ey = seg.y2 - seg.y1;
          const len2 = ex * ex + ey * ey || 1;
          let t = ((p.x - seg.x1) * ex + (p.y - seg.y1) * ey) / len2;
          t = Math.max(0, Math.min(1, t));
          const cx = seg.x1 + ex * t, cy = seg.y1 + ey * t;
          let dx = p.x - cx, dy = p.y - cy;
          const d = Math.hypot(dx, dy);
          const r = p.radius;
          if (d < r) {
            if (d < 0.0001) { dx = 0; dy = -1; } else { dx /= d; dy /= d; }
            const push = r - d;
            p.x += dx * push; p.y += dy * push;
            // friction: damp velocity along the segment
            const vx = p.x - p.px, vy = p.y - p.py;
            const tx = -dy, ty = dx;
            const tv = vx * tx + vy * ty;
            const nv = vx * dx + vy * dy;
            const fr = 1 - seg.friction * 0.55;
            const nvx = dx * Math.max(0, nv) + tx * tv * fr;
            const nvy = dy * Math.max(0, nv) + ty * tv * fr;
            p.px = p.x - nvx; p.py = p.y - nvy;
            if (Math.abs(nv) > 2.2 && this.stepCount % 6 === 0) {
              this.events.push({ type: 'thud', x: p.x, y: p.y, hard: Math.abs(nv) > 5 });
            }
          }
        }
      }
      // --- capsule collision: big balls roll on player-built beams/planks ---
      for (const p of this.points) {
        if (p.radius < 12) continue;
        for (const s of this.sticks) {
          if (s.broken || s.type !== 'rod' || s.width < 6) continue;
          if (s.a === p || s.b === p) continue;
          const ex = s.b.x - s.a.x, ey = s.b.y - s.a.y;
          const len2 = ex * ex + ey * ey || 1;
          let t = ((p.x - s.a.x) * ex + (p.y - s.a.y) * ey) / len2;
          t = Math.max(0, Math.min(1, t));
          const cx = s.a.x + ex * t, cy = s.a.y + ey * t;
          let dx = p.x - cx, dy = p.y - cy;
          const d = Math.hypot(dx, dy);
          const min = p.radius + s.width / 2 - 1;
          if (d < min && d > 0.0001) {
            dx /= d; dy /= d;
            p.x += dx * (min - d); p.y += dy * (min - d);
            const vx = p.x - p.px, vy = p.y - p.py;
            const tv = vx * -dy + vy * dx;
            p.px = p.x - (-dy) * tv * 0.92;
            p.py = p.y - dx * tv * 0.92;
          }
        }
      }
      // --- circle vs circle (balls, wheels, loose points) ---
      const pts = this.points;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        if (a.radius <= 4) continue;
        for (let j = i + 1; j < pts.length; j++) {
          const b = pts[j];
          if (b.radius <= 4) continue;
          let dx = b.x - a.x, dy = b.y - a.y;
          const min = a.radius + b.radius;
          const d2 = dx * dx + dy * dy;
          if (d2 >= min * min || d2 === 0) continue;
          const d = Math.sqrt(d2);
          dx /= d; dy /= d;
          const push = (min - d) / 2;
          const wa = a.invMass, wb = b.invMass, wsum = wa + wb;
          if (wsum === 0) continue;
          a.x -= dx * push * (wa / wsum) * 2; a.y -= dy * push * (wa / wsum) * 2;
          b.x += dx * push * (wb / wsum) * 2; b.y += dy * push * (wb / wsum) * 2;
        }
      }
    }
    // --- bombs tick (follow their point) ---
    for (const b of this.bombs) {
      if (b.done) continue;
      if (b.point) { b.x = b.point.x; b.y = b.point.y; }
      b.timer--;
      if (b.timer <= 0) { b.done = true; this.explode(b.x, b.y, 240); }
    }
    // --- particles ---
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life--;
      if (pt.life <= 0) { this.particles.splice(i, 1); continue; }
      pt.vy += pt.grav; pt.x += pt.vx; pt.y += pt.vy; pt.vx *= 0.98;
      if (pt.y > 398) { pt.y = 398; pt.vy *= -0.3; pt.vx *= 0.7; }
    }
    // --- world bounds ---
    for (const p of this.points) {
      if (p.x < p.radius) p.x = p.radius;
      if (p.x > 1280 - p.radius) p.x = 1280 - p.radius;
      if (p.y > 400 - p.radius) { p.y = 400 - p.radius; }
    }
  };

  PhysicsWorld.prototype.drainEvents = function () {
    const e = this.events; this.events = []; return e;
  };

  global.TumblePhysics = { makeRng: makeRng, makePoint: makePoint, makeStick: makeStick, PhysicsWorld: PhysicsWorld };
})(typeof window !== 'undefined' ? window : globalThis);
