// Tumbleworks main: game state, build/play loop, challenges, and the
// deterministic ?shot=<name>&seed=<n> presets used for the screenshots.
(function (global) {
  'use strict';
  const P = global.TumblePhysics;
  const Parts = global.TumbleParts;
  const World = global.TumbleWorld;

  function mulberry(seed) { return P.makeRng(seed); }

  function createGame(canvas) {
    const ctx = canvas.getContext('2d');
    const game = {
      canvas: canvas, ctx: ctx,
      world: null, parts: [], state: null, challenge: World.CHALLENGES[0],
      tool: 'beam', ghost: null, frame: 0, fanDir: 1,
      shotMode: false
    };

    game.setTool = function (tool) { game.tool = tool; game.ghost = null; };

    game.resetChallenge = function (challengeId) {
      const id = challengeId != null ? challengeId : (game.state ? game.state.challengeId : 0);
      const rng = mulberry(1234 + id * 77);
      const world = new P.PhysicsWorld({ seed: 1234 + id * 77 });
      World.buildScene(world);
      game.world = world;
      game.parts = [];
      game.state = World.newState(id);
      game.state.world = world;
      game.challenge = World.CHALLENGES[id];
      game.state.spawned = World.setupChallenge(world, game.parts, id, rng);
      game.state.mode = 'build';
      game.state.score = 0;
      game.ghost = null;
      game.frame = 0;
    };

    game.nextChallenge = function () {
      const next = ((game.state.challengeId + 1) % World.CHALLENGES.length);
      game.resetChallenge(next);
    };

    game.togglePlay = function () {
      if (game.state.mode === 'build') {
        game.state.mode = 'play';
        global.TumbleAudio.pop();
      } else {
        game.state.mode = 'build';
      }
    };

    function charge(tool) {
      const def = Parts.PARTS[tool];
      if (game.state.spent + def.cost > game.challenge.budget) {
        game.state.banner = 'OUT OF BUDGET!';
        game.state.winDetail = 'Press R to reset and try a cheaper build.';
        game.state.bannerTimer = 90;
        return false;
      }
      game.state.spent += def.cost;
      return true;
    }

    game.placeDrag = function (tool, x1, y1, x2, y2) {
      if (game.state.mode !== 'build') return;
      if (!charge(tool)) return;
      let part = null;
      if (tool === 'beam') part = Parts.buildBeam(game.world, x1, y1, x2, y2, {});
      else if (tool === 'plank') part = Parts.buildBeam(game.world, x1, y1, x2, y2, { strong: true, width: 10, color: '#8a5a28' });
      else if (tool === 'spring') part = Parts.buildSpring(game.world, x1, y1, x2, y2);
      else if (tool === 'rope') part = Parts.buildRope(game.world, x1, y1, x2, y2);
      if (part) { game.parts.push(part); global.TumbleAudio.pop(); }
      else game.state.spent -= Parts.PARTS[tool].cost;
    };

    game.placeAt = function (tool, x, y) {
      if (game.state.mode !== 'build') return;
      let part = null;
      if (tool === 'erase') { game.eraseAt(x, y); return; }
      if (tool === 'anchor') {
        part = Parts.buildAnchor(game.world, x, y);
        if (part) { game.parts.push(part); global.TumbleAudio.pop(); }
        return;
      }
      if (!charge(tool)) return;
      if (tool === 'wheel') part = Parts.buildWheel(game.world, x, y);
      else if (tool === 'ball') { part = Parts.buildBall(game.world, x, y); game.state.ballsUsed++; }
      else if (tool === 'box') part = Parts.buildBox(game.world, x, y);
      else if (tool === 'bomb') part = Parts.buildBomb(game.world, x, y);
      else if (tool === 'fan') { part = Parts.buildFan(game.world, x, y, game.fanDir); game.fanDir *= -1; }
      else if (tool === 'magnet') part = Parts.buildMagnet(game.world, x, y);
      if (part) { game.parts.push(part); global.TumbleAudio.pop(); }
      else game.state.spent -= Parts.PARTS[tool].cost;
    };

    game.eraseAt = function (x, y) {
      let best = null, bd = 34;
      for (const part of game.parts) {
        for (const p of part.points) {
          const d = Math.hypot(p.x - x, p.y - y);
          if (d < bd) { bd = d; best = part; }
        }
      }
      if (!best) return;
      // Refund part of the cost.
      const def = Parts.PARTS[best.kind];
      if (def) game.state.spent = Math.max(0, game.state.spent - Math.floor(def.cost / 2));
      Parts.removePart(game.world, best);
      game.parts.splice(game.parts.indexOf(best), 1);
      global.TumbleAudio.pop();
    };

    function giveVelocity(point, vx, vy) {
      point.px = point.x - vx;
      point.py = point.y - vy;
    }

    function buildBridge(world, parts) {
      // A sturdy bridge across the gap: deck beams + diagonal supports + anchors.
      const xs = [520, 580, 640, 700, 760];
      const deck = [];
      for (const x of xs) {
        const p = P.makePoint(x, 372, { radius: 4, mass: 1 });
        p.id = 900 + x;
        world.addPoint(p);
        deck.push(p);
      }
      deck[0].invMass = 0; deck[0].material = 'anchor';
      deck[deck.length - 1].invMass = 0; deck[deck.length - 1].material = 'anchor';
      const sticks = [];
      for (let i = 0; i < deck.length - 1; i++) {
        sticks.push(P.makeStick(deck[i], deck[i + 1], { type: 'rod', breakAt: 0.5, width: 9, color: '#b07a3e' }));
      }
      sticks.push(P.makeStick(deck[0], deck[2], { type: 'rod', breakAt: 0.5, width: 6, color: '#8a5a28' }));
      sticks.push(P.makeStick(deck[2], deck[4], { type: 'rod', breakAt: 0.5, width: 6, color: '#8a5a28' }));
      sticks.push(P.makeStick(deck[1], deck[3], { type: 'rod', breakAt: 0.5, width: 6, color: '#8a5a28' }));
      for (const s of sticks) world.addStick(s);
      const part = { kind: 'beam', points: deck, sticks: sticks, extras: {} };
      parts.push(part);
      return part;
    }

    function buildCart(world, parts, x, y) {
      // Beam chassis + two wheels = a cart.
      const beam = Parts.buildBeam(world, x, y, x + 110, y, { strong: true, width: 9 });
      if (beam) parts.push(beam);
      const w1 = Parts.buildWheel(world, x + 22, y + 22);
      const w2 = Parts.buildWheel(world, x + 88, y + 22);
      parts.push(w1, w2);
      // Axle links: chassis ends to wheel centers.
      const s1 = P.makeStick(beam.points[0], w1.extras.center, { type: 'rod', breakAt: null, width: 4, color: '#666' });
      const s2 = P.makeStick(beam.points[1], w2.extras.center, { type: 'rod', breakAt: null, width: 4, color: '#666' });
      world.addStick(s1); world.addStick(s2);
      beam.sticks.push(s1, s2);
      return { beam: beam, w1: w1, w2: w2 };
    }

    // ---- deterministic screenshot presets ----
    game.applyShot = function (shot, seed) {
      const rng = mulberry(seed || 1);
      game.shotMode = true;
      if (shot === 'collapse') {
        game.resetChallenge(2);
        game.state.mode = 'play';
        // Bomb at the tower base + two balls hurled at it: mid-collapse chaos.
        const bomb = Parts.buildBomb(game.world, 985, 345);
        bomb.extras.bomb.timer = 12;
        game.parts.push(bomb);
        for (let i = 0; i < 2; i++) {
          const b = Parts.buildBall(game.world, 700 + i * 60, 330);
          giveVelocity(b.points[0], 12 + i * 2, -3);
          game.parts.push(b);
        }
        // A loose plank tower on the left plateau, already tipping.
        const p1 = Parts.buildBeam(game.world, 120, 372, 120, 250, { strong: true, width: 10 });
        const p2 = Parts.buildBeam(game.world, 120, 250, 240, 250, { strong: true, width: 10 });
        if (p1) game.parts.push(p1);
        if (p2) game.parts.push(p2);
        for (let i = 0; i < 80; i++) game.stepPhysics();
        game.state.banner = '';
      } else if (shot === 'flight') {
        game.resetChallenge(3);
        game.state.mode = 'play';
        const cart = buildCart(game.world, game.parts, 230, 300);
        // Driver ball riding the chassis + a fan behind it for extra push.
        const driver = Parts.buildBall(game.world, 285, 262);
        giveVelocity(driver.points[0], 10, -1);
        game.parts.push(driver);
        // Launch it down the ramp with speed, just leaving the lip mid-air.
        for (const p of cart.beam.points) giveVelocity(p, 10, -1);
        for (const w of [cart.w1, cart.w2]) {
          for (const p of w.points) giveVelocity(p, 10, -3);
        }
        const fan = Parts.buildFan(game.world, 170, 320, 1);
        game.parts.push(fan);
        for (let i = 0; i < 24; i++) game.stepPhysics();
      } else if (shot === 'build') {
        game.resetChallenge(1);
        game.state.mode = 'build';
        game.tool = 'beam';
        // Half-built bridge: two deck beams + one diagonal, ghost beam mid-drag.
        const a = P.makePoint(520, 372, { radius: 4, mass: 1, fixed: true });
        const b = P.makePoint(600, 372, { radius: 4, mass: 1 });
        const c = P.makePoint(680, 372, { radius: 4, mass: 1 });
        game.world.addPoint(a); game.world.addPoint(b); game.world.addPoint(c);
        const s1 = P.makeStick(a, b, { type: 'rod', breakAt: 0.5, width: 9, color: '#b07a3e' });
        const s2 = P.makeStick(b, c, { type: 'rod', breakAt: 0.5, width: 9, color: '#b07a3e' });
        const s3 = P.makeStick(a, c, { type: 'rod', breakAt: 0.5, width: 6, color: '#8a5a28' });
        game.world.addStick(s1); game.world.addStick(s2); game.world.addStick(s3);
        game.parts.push({ kind: 'beam', points: [a, b, c], sticks: [s1, s2, s3], extras: {} });
        // A wheel + box staged on the left plateau.
        const w = Parts.buildWheel(game.world, 300, 340);
        const box = Parts.buildBox(game.world, 420, 330);
        game.parts.push(w, box);
        game.ghost = { kind: 'drag', x1: 680, y1: 372, x2: 760, y2: 372 };
        game.state.spent = 24;
      } else if (shot === 'challenge') {
        game.resetChallenge(1);
        game.state.mode = 'play';
        buildBridge(game.world, game.parts);
        // Three balls rolling across the finished bridge.
        for (let i = 0; i < 3; i++) {
          const b = Parts.buildBall(game.world, 545 + i * 55, 340);
          giveVelocity(b.points[0], 3.5, 0);
          game.parts.push(b);
        }
        for (let i = 0; i < 26; i++) game.stepPhysics();
        game.state.won = true;
        game.state.score = 100;
        game.state.banner = 'CHALLENGE COMPLETE!';
        game.state.winDetail = 'All 3 balls crossed the bridge!';
        game.state.bannerTimer = 9999;
        // Confetti burst (seeded, deterministic).
        for (let i = 0; i < 60; i++) {
          game.world.spawnParticle(420 + rng() * 440, 90 + rng() * 120,
            (rng() - 0.5) * 2, 0.5 + rng(), 200,
            ['#ffd23e', '#e63946', '#2fae5f', '#3e7cb1', '#b13e7c'][Math.floor(rng() * 5)],
            4 + rng() * 3, 0.06);
        }
      }
      game.frame = 40;
      global.TumbleRender.render(ctx, game);
      window.__shotReady = true;
    };

    game.stepPhysics = function () {
      game.world.step();
      // Wheel spin follows horizontal speed.
      for (const part of game.parts) {
        if (part.kind === 'wheel' && part.extras.center) {
          const c = part.extras.center;
          part.extras.angle = (part.extras.angle || 0) + (c.x - c.px) / 17;
        }
      }
      // Drain physics events into sounds.
      for (const ev of game.world.drainEvents()) {
        if (ev.type === 'thud') global.TumbleAudio.thud(ev.hard);
        else if (ev.type === 'break') global.TumbleAudio.crack();
        else if (ev.type === 'boom') global.TumbleAudio.boom();
      }
      // Challenge win check.
      if (game.state.mode === 'play' && !game.state.won) {
        const res = World.checkChallenge(game.state);
        if (res && res.won) {
          game.state.won = true;
          game.state.score = res.score;
          game.state.banner = 'CHALLENGE COMPLETE!';
          game.state.winDetail = res.detail;
          game.state.bannerTimer = 400;
          global.TumbleAudio.win();
          for (let i = 0; i < 50; i++) {
            game.world.spawnParticle(640 + (Math.random() - 0.5) * 500, 120 + Math.random() * 80,
              (Math.random() - 0.5) * 3, 1, 120,
              ['#ffd23e', '#e63946', '#2fae5f', '#3e7cb1'][i % 4], 4, 0.08);
          }
        }
      }
      if (game.state.bannerTimer > 0 && game.state.bannerTimer < 9000) game.state.bannerTimer--;
    };

    game.frameStep = function () {
      game.frame++;
      if (game.state.mode === 'play') {
        game.stepPhysics();
        game.stepPhysics();
      }
      global.TumbleRender.render(ctx, game);
    };

    game.start = function () {
      const params = new URLSearchParams(window.location.search);
      const shot = params.get('shot');
      const seed = parseInt(params.get('seed') || '1', 10);
      if (shot) {
        game.applyShot(shot, seed);
        return;
      }
      game.resetChallenge(0);
      global.TumbleInput.attachInput(canvas, game);
      let last = performance.now();
      let acc = 0;
      function loop(now) {
        const dt = Math.min(50, now - last);
        last = now;
        acc += dt;
        while (acc >= 1000 / 60) { game.frameStep(); acc -= 1000 / 60; }
        requestAnimationFrame(loop);
      }
      requestAnimationFrame(loop);
    };

    return game;
  }

  global.TumbleMain = { createGame: createGame };
})(typeof window !== 'undefined' ? window : globalThis);
