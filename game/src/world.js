// Tumbleworks world: the static scene (ground, gap, ramp, flag) plus the
// three challenges and free play, with win / fail conditions and scoring.
(function (global) {
  'use strict';
  const P = global.TumblePhysics;
  const Parts = global.TumbleParts;

  const CHALLENGES = [
    { id: 0, name: 'Free Play', goal: 'Build anything. Break everything. No budget, no rules.', budget: 9999 },
    { id: 1, name: 'Bridge the Gap', goal: 'Bridge the pit so all 3 balls roll across to the far side.', budget: 60 },
    { id: 2, name: 'Tower Takedown', goal: 'Knock the tower down with at most 3 balls or bombs. Every fallen crate scores.', budget: 70 },
    { id: 3, name: 'Launch the Cart', goal: 'Build a cart with wheels and roll it past the flag at the far right.', budget: 80 }
  ];

  function buildScene(world) {
    // Ground: left plateau, right plateau, pit between them (the gap).
    world.addSegment(0, 372, 520, 372, 0.3);
    world.addSegment(760, 372, 1280, 372, 0.3);
    // Pit walls and floor (balls that fall in are lost, not stuck forever).
    world.addSegment(520, 372, 520, 400, 0.2);
    world.addSegment(760, 372, 760, 400, 0.2);
    world.addSegment(520, 400, 760, 400, 0.2);
    // Launch ramp on the left plateau.
    world.addSegment(180, 372, 330, 300, 0.15);
    world.addSegment(330, 300, 360, 300, 0.15);
    // Flag post at the far right.
    world.addSegment(1150, 372, 1150, 250, 0.1);
  }

  // Build the fixed set-dressing for a challenge: tower crates, starter balls, flag.
  function setupChallenge(world, parts, challengeId, rng) {
    const spawned = { balls: [], towerBoxes: [], cartHint: false };
    if (challengeId === 1) {
      // Three steel balls queued on the left plateau, ready to roll.
      for (let i = 0; i < 3; i++) {
        const b = Parts.buildBall(world, 70 + i * 44, 340);
        b.points[0].radius = 15;
        spawned.balls.push(b.points[0]);
        parts.push(b);
      }
    } else if (challengeId === 2) {
      // A tower of crates on the right plateau: 3 wide, 4 tall, slightly askew.
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 3; col++) {
          const x = 1000 + col * 66 + (row % 2 ? 8 : -4) + (rng() - 0.5) * 4;
          const y = 340 - row * 62;
          const box = Parts.buildBox(world, x, y);
          spawned.towerBoxes.push({ box: box, startY: y, fallen: false });
          parts.push(box);
        }
      }
      // One free ball to start the fun.
      const b = Parts.buildBall(world, 120, 330);
      spawned.balls.push(b.points[0]);
      parts.push(b);
    } else if (challengeId === 3) {
      // A starter beam + hint: the player adds wheels to make a cart.
      const beam = Parts.buildBeam(world, 90, 330, 210, 330, { strong: true, width: 9 });
      if (beam) parts.push(beam);
      spawned.cartHint = true;
    }
    return spawned;
  }

  // Check win/fail for the active challenge. Returns {won, score, detail} or null.
  function checkChallenge(state) {
    const id = state.challengeId;
    if (id === 0) return null;
    if (id === 1) {
      let crossed = 0;
      for (const b of state.spawned.balls) {
        if (b.x > 800 && b.y > 300) crossed++;
      }
      if (crossed >= 3) return { won: true, score: 100, detail: 'All 3 balls crossed the bridge!' };
      return null;
    }
    if (id === 2) {
      let fallen = 0;
      for (const t of state.spawned.towerBoxes) {
        const c = t.box.extras.corners;
        const cy = (c[0].y + c[1].y + c[2].y + c[3].y) / 4;
        const cx = (c[0].x + c[1].x + c[2].x + c[3].x) / 4;
        if (!t.fallen && (cy > t.startY + 40 || Math.abs(cx - 1000 - 66) > 140)) { t.fallen = true; }
        if (t.fallen) fallen++;
      }
      state.towerFallen = fallen;
      if (fallen >= 10) return { won: true, score: 60 + fallen * 4, detail: fallen + ' of 12 crates toppled!' };
      return null;
    }
    if (id === 3) {
      for (const p of state.world.points) {
        if (p.x > 1150 && p.y > 300 && p.y < 400) {
          return { won: true, score: 100, detail: 'The cart reached the flag!' };
        }
      }
      return null;
    }
    return null;
  }

  function newState(challengeId) {
    return {
      challengeId: challengeId,
      mode: 'build', // 'build' | 'play'
      score: 0,
      spent: 0,
      ballsUsed: 0,
      won: false,
      winDetail: '',
      banner: '',
      bannerTimer: 0,
      towerFallen: 0,
      spawned: null,
      world: null
    };
  }

  global.TumbleWorld = {
    CHALLENGES: CHALLENGES,
    buildScene: buildScene,
    setupChallenge: setupChallenge,
    checkChallenge: checkChallenge,
    newState: newState
  };
})(typeof window !== 'undefined' ? window : globalThis);
