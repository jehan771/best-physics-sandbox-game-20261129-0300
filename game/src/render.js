// Tumbleworks renderer: everything drawn on one 1280x480 canvas — sky, ground,
// textured parts, motion trails, stress glow, particles, HUD and toolbar.
(function (global) {
  'use strict';

  const W = 1280, H = 480, PLAY_BOTTOM = 400, TOOL_TOP = 400;

  function woodPattern(ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, 10);
    g.addColorStop(0, '#c98f4e'); g.addColorStop(0.5, '#b07a3e'); g.addColorStop(1, '#96642c');
    return g;
  }

  function drawSky(ctx, t) {
    const sky = ctx.createLinearGradient(0, 0, 0, PLAY_BOTTOM);
    sky.addColorStop(0, '#7ec8f2'); sky.addColorStop(0.6, '#bfe6f7'); sky.addColorStop(1, '#ffe9b8');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, PLAY_BOTTOM);
    // Sun
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath(); ctx.arc(1140, 62, 30, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,217,77,0.35)';
    ctx.beginPath(); ctx.arc(1140, 62, 44, 0, Math.PI * 2); ctx.fill();
    // Drifting clouds
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    const clouds = [[140, 70, 90], [480, 46, 120], [820, 90, 80]];
    for (const c of clouds) {
      const cx = ((c[0] + t * 0.06) % 1400) - 60;
      ctx.beginPath();
      ctx.ellipse(cx, c[1], c[2] / 2, 16, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 30, c[1] + 6, c[2] / 3, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Distant hills
    ctx.fillStyle = '#8fc97e';
    ctx.beginPath(); ctx.moveTo(0, 372);
    ctx.quadraticCurveTo(200, 300, 420, 372); ctx.quadraticCurveTo(640, 316, 900, 372);
    ctx.quadraticCurveTo(1100, 320, 1280, 372); ctx.lineTo(1280, 400); ctx.lineTo(0, 400); ctx.closePath(); ctx.fill();
  }

  function drawGround(ctx) {
    // Left + right plateaus with plank texture; the pit between them stays open.
    ctx.fillStyle = '#7a5230';
    ctx.fillRect(0, 372, 520, 28);
    ctx.fillRect(760, 372, 520, 28);
    ctx.fillStyle = '#96642c';
    ctx.fillRect(0, 372, 520, 6);
    ctx.fillRect(760, 372, 520, 6);
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 2;
    for (let x = 20; x < 520; x += 52) { ctx.beginPath(); ctx.moveTo(x, 372); ctx.lineTo(x, 400); ctx.stroke(); }
    for (let x = 780; x < 1280; x += 52) { ctx.beginPath(); ctx.moveTo(x, 372); ctx.lineTo(x, 400); ctx.stroke(); }
    // Pit walls
    ctx.fillStyle = '#5d3d22';
    ctx.fillRect(520, 372, 8, 28); ctx.fillRect(752, 372, 8, 28);
    // Ramp
    ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 10; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(180, 372); ctx.lineTo(330, 300); ctx.lineTo(360, 300); ctx.stroke();
    ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(180, 372); ctx.lineTo(330, 300); ctx.stroke();
    // Flag
    ctx.strokeStyle = '#333'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(1150, 372); ctx.lineTo(1150, 250); ctx.stroke();
    ctx.fillStyle = '#e63946';
    ctx.beginPath(); ctx.moveTo(1150, 250); ctx.lineTo(1200, 262); ctx.lineTo(1150, 276); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('FLAG', 1154, 268);
    // Gap warning
    ctx.fillStyle = 'rgba(230,57,70,0.9)'; ctx.font = 'bold 15px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('▼ THE GAP ▼', 640, 396);
  }

  function drawStick(ctx, s) {
    if (s.broken) return;
    const a = s.a, b = s.b;
    let color = s.color;
    if (s.type === 'rod' && s.strain > 0.15) {
      // Stress glow: wood turns red as it nears breaking.
      const k = Math.min(1, (s.strain - 0.15) / 0.25);
      color = k > 0.6 ? '#e63946' : '#e07b2e';
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = s.width;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    if (s.type === 'rod' && s.width >= 6) {
      ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(a.x, a.y - 1.5); ctx.lineTo(b.x, b.y - 1.5); ctx.stroke();
    }
    if (s.type === 'spring') {
      // Coil zigzag over the straight line.
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      const dx = b.x - a.x, dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len, ny = dx / len;
      ctx.strokeStyle = '#e8b13c'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(a.x, a.y);
      for (let i = 1; i < 6; i++) {
        const t = i / 6;
        const off = (i % 2 === 0 ? -1 : 1) * 7;
        ctx.lineTo(a.x + dx * t + nx * off, a.y + dy * t + ny * off);
      }
      ctx.lineTo(b.x, b.y); ctx.stroke();
      void mx; void my;
    }
    // Joint dots
    ctx.fillStyle = '#5d3d22';
    ctx.beginPath(); ctx.arc(a.x, a.y, 3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(b.x, b.y, 3, 0, Math.PI * 2); ctx.fill();
  }

  function drawPart(ctx, part, t) {
    const k = part.kind;
    if (k === 'wheel') {
      const c = part.extras.center;
      const ang = (part.extras.angle || 0);
      ctx.fillStyle = '#222';
      ctx.beginPath(); ctx.arc(c.x, c.y, part.extras.radius + 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#444';
      ctx.beginPath(); ctx.arc(c.x, c.y, part.extras.radius - 3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ddd'; ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) {
        const a = ang + (i / 4) * Math.PI * 2;
        ctx.beginPath(); ctx.moveTo(c.x, c.y);
        ctx.lineTo(c.x + Math.cos(a) * (part.extras.radius - 2), c.y + Math.sin(a) * (part.extras.radius - 2)); ctx.stroke();
      }
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath(); ctx.arc(c.x, c.y, 4, 0, Math.PI * 2); ctx.fill();
      return;
    }
    if (k === 'ball') {
      const p = part.extras.center;
      const g = ctx.createRadialGradient(p.x - 5, p.y - 6, 2, p.x, p.y, 18);
      g.addColorStop(0, '#ff8a8a'); g.addColorStop(1, '#c22e2e');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x, p.y, 16, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#7d1d1d'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath(); ctx.arc(p.x - 5, p.y - 6, 4, 0, Math.PI * 2); ctx.fill();
      return;
    }
    if (k === 'bomb') {
      const p = part.extras.center;
      const bomb = part.extras.bomb;
      const blink = bomb && !bomb.done && bomb.timer < 30 && (Math.floor(t / 6) % 2 === 0);
      ctx.fillStyle = blink ? '#ff5a1f' : '#222';
      ctx.beginPath(); ctx.arc(p.x, p.y, 12, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#888'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(p.x, p.y - 12); ctx.lineTo(p.x + 4, p.y - 20); ctx.stroke();
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath(); ctx.arc(p.x + 4, p.y - 21, 3, 0, Math.PI * 2); ctx.fill();
      return;
    }
    if (k === 'fan') {
      const f = part.extras.fan;
      ctx.fillStyle = '#3e7cb1';
      ctx.beginPath(); ctx.arc(f.x, f.y, 13, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        const a = t * 0.25 + (i / 3) * Math.PI * 2;
        ctx.beginPath(); ctx.moveTo(f.x, f.y);
        ctx.lineTo(f.x + Math.cos(a) * 10, f.y + Math.sin(a) * 10); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(62,124,177,0.16)';
      ctx.beginPath(); ctx.ellipse(f.x + f.dir * 60, f.y, 55, 20, 0, 0, Math.PI * 2); ctx.fill();
      return;
    }
    if (k === 'magnet') {
      const m = part.extras.magnet;
      ctx.fillStyle = '#b13e7c';
      ctx.beginPath(); ctx.arc(m.x, m.y, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('M', m.x, m.y + 5);
      ctx.strokeStyle = 'rgba(177,62,124,0.35)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(m.x, m.y, 26, 0, Math.PI * 2); ctx.stroke();
      return;
    }
    if (k === 'box') {
      const c = part.extras.corners;
      ctx.fillStyle = '#c98f4e';
      ctx.beginPath();
      ctx.moveTo(c[0].x, c[0].y); ctx.lineTo(c[1].x, c[1].y); ctx.lineTo(c[2].x, c[2].y); ctx.lineTo(c[3].x, c[3].y);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#8a5a28'; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(c[0].x, c[0].y); ctx.lineTo(c[2].x, c[2].y); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(c[1].x, c[1].y); ctx.lineTo(c[3].x, c[3].y); ctx.stroke();
      return;
    }
    // beam / plank / spring / rope / anchor: sticks carry the look
    if (k === 'anchor') {
      const p = part.extras.pinned;
      ctx.fillStyle = '#666';
      ctx.beginPath(); ctx.arc(p.x, p.y, 7, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, Math.PI * 2); ctx.stroke();
    }
  }

  function drawParticles(ctx, particles) {
    for (const pt of particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawTrails(ctx, world) {
    // Motion trails for fast-moving balls/wheels.
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2;
    for (const p of world.points) {
      if (p.radius < 12) continue;
      const vx = p.x - p.px, vy = p.y - p.py;
      if (Math.hypot(vx, vy) > 4) {
        ctx.beginPath(); ctx.moveTo(p.x - vx * 3, p.y - vy * 3); ctx.lineTo(p.x, p.y); ctx.stroke();
      }
    }
  }

  function drawGhost(ctx, ghost) {
    if (!ghost) return;
    ctx.save();
    ctx.globalAlpha = 0.65;
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
    if (ghost.kind === 'drag') {
      ctx.beginPath(); ctx.moveTo(ghost.x1, ghost.y1); ctx.lineTo(ghost.x2, ghost.y2); ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(ghost.x1, ghost.y1, 5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(ghost.x2, ghost.y2, 5, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.beginPath(); ctx.arc(ghost.x2, ghost.y2, ghost.r || 16, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
    // Snap grid dots in build mode
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (let x = 40; x < 1280; x += 40) for (let y = 80; y < 400; y += 40) ctx.fillRect(x, y, 2, 2);
  }

  function drawHud(ctx, state, challenge) {
    ctx.fillStyle = 'rgba(20,30,48,0.92)';
    ctx.fillRect(0, 0, W, 44);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd23e'; ctx.font = 'bold 22px sans-serif';
    ctx.fillText('TUMBLEWORKS', 14, 29);
    ctx.fillStyle = '#fff'; ctx.font = '13px sans-serif';
    let goal = challenge.name + '  —  ' + challenge.goal;
    if (goal.length > 78) goal = goal.slice(0, 77) + '…';
    ctx.fillText(goal, 196, 28);
    ctx.textAlign = 'right';
    ctx.fillStyle = state.mode === 'play' ? '#7dffa8' : '#ffd23e';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(state.mode === 'play' ? '▶ PLAYING' : '✎ BUILD', 1010, 28);
    ctx.fillStyle = '#fff';
    ctx.fillText('Score ' + state.score + '   $' + Math.max(0, challenge.budget - state.spent) + ' left', 1270, 28);
    ctx.textAlign = 'left';
  }

  function drawToolbar(ctx, tools, selected, challenge) {
    ctx.fillStyle = '#1d2b3a';
    ctx.fillRect(0, TOOL_TOP, W, 80);
    ctx.fillStyle = '#2c3e52';
    ctx.fillRect(0, TOOL_TOP, W, 3);
    const bw = 82, bh = 62, gap = 6, x0 = 8, y0 = TOOL_TOP + 9;
    tools.forEach(function (key, i) {
      const def = global.TumbleParts.PARTS[key];
      const x = x0 + i * (bw + gap);
      const sel = key === selected;
      ctx.fillStyle = sel ? '#ffd23e' : '#33475e';
      ctx.beginPath(); ctx.roundRect(x, y0, bw, bh, 8); ctx.fill();
      if (sel) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke(); }
      ctx.fillStyle = sel ? '#222' : '#fff';
      ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(def.name, x + bw / 2, y0 + 20);
      ctx.font = '11px sans-serif';
      ctx.fillStyle = sel ? '#333' : '#bcd';
      ctx.fillText('$' + def.cost + '  [' + def.key + ']', x + bw / 2, y0 + 40);
      ctx.fillStyle = sel ? '#333' : '#8fa8bf';
      ctx.font = '10px sans-serif';
      ctx.fillText(key === 'beam' ? 'drag to span' : key === 'erase' ? 'click a part' : key === 'anchor' ? 'pin a joint' : 'click to place', x + bw / 2, y0 + 55);
    });
    // Play / reset buttons at the right end
    const bx = x0 + tools.length * (bw + gap) + 4;
    ctx.fillStyle = '#2fae5f';
    ctx.beginPath(); ctx.roundRect(bx, y0, 66, bh, 8); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('▶ PLAY', bx + 33, y0 + 26);
    ctx.font = '11px sans-serif'; ctx.fillText('[Space]', bx + 33, y0 + 46);
    ctx.fillStyle = '#8a5a28';
    ctx.beginPath(); ctx.roundRect(bx + 72, y0, 60, bh, 8); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 13px sans-serif';
    ctx.fillText('RESET', bx + 102, y0 + 26);
    ctx.font = '11px sans-serif'; ctx.fillText('[R]', bx + 102, y0 + 46);
    ctx.textAlign = 'left';
    void challenge;
  }

  function drawBanner(ctx, state) {
    if (!state.banner || state.bannerTimer <= 0) return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, state.bannerTimer / 20);
    ctx.fillStyle = 'rgba(20,30,48,0.88)';
    ctx.beginPath(); ctx.roundRect(340, 130, 600, 110, 14); ctx.fill();
    ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = '#ffd23e'; ctx.font = 'bold 34px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(state.banner, 640, 178);
    ctx.fillStyle = '#fff'; ctx.font = '18px sans-serif';
    ctx.fillText(state.winDetail || 'Nice building!', 640, 210);
    ctx.restore();
    ctx.textAlign = 'left';
  }

  function render(ctx, game) {
    const t = game.frame || 0;
    drawSky(ctx, t);
    drawGround(ctx);
    drawTrails(ctx, game.world);
    for (const s of game.world.sticks) drawStick(ctx, s);
    for (const part of game.parts) drawPart(ctx, part, t);
    drawParticles(ctx, game.world.particles);
    drawGhost(ctx, game.ghost);
    drawHud(ctx, game.state, game.challenge);
    drawToolbar(ctx, global.TumbleParts.TOOL_ORDER, game.tool, game.challenge);
    drawBanner(ctx, game.state);
    // Hint line
    if (game.state.mode === 'build' && !game.state.won) {
      ctx.fillStyle = 'rgba(20,30,48,0.75)';
      ctx.beginPath(); ctx.roundRect(14, 52, 560, 26, 8); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = '14px sans-serif'; ctx.textAlign = 'left';
      ctx.fillText('Pick a part below, drag to build, then press PLAY.  Keys 1–0 select, C = challenge.', 24, 70);
    }
  }

  global.TumbleRender = {
    W: W, H: H, render: render, drawHud: drawHud, drawToolbar: drawToolbar,
    woodPattern: woodPattern
  };
})(typeof window !== 'undefined' ? window : globalThis);
