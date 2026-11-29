// Tumbleworks input: mouse build (drag / click / weld), toolbar clicks,
// keyboard shortcuts. All coordinates are canvas coordinates (1280x480).
(function (global) {
  'use strict';

  function snap(v) { return Math.round(v / 20) * 20; }

  function attachInput(canvas, game) {
    let dragging = null; // {x1,y1} drag start for beam/spring/rope
    let mouse = { x: 0, y: 0 };

    function pos(e) {
      const r = canvas.getBoundingClientRect();
      return {
        x: (e.clientX - r.left) * (1280 / r.width),
        y: (e.clientY - r.top) * (480 / r.height)
      };
    }

    function toolbarHit(p) {
      if (p.y < 400) return null;
      const bw = 82, gap = 6, x0 = 8, y0 = 409;
      const tools = global.TumbleParts.TOOL_ORDER;
      for (let i = 0; i < tools.length; i++) {
        const x = x0 + i * (bw + gap);
        if (p.x >= x && p.x < x + bw && p.y >= y0 && p.y < y0 + 62) return { kind: 'tool', tool: tools[i] };
      }
      const bx = x0 + tools.length * (bw + gap) + 4;
      if (p.x >= bx && p.x < bx + 66 && p.y >= y0 && p.y < y0 + 62) return { kind: 'play' };
      if (p.x >= bx + 72 && p.x < bx + 132 && p.y >= y0 && p.y < y0 + 62) return { kind: 'reset' };
      return { kind: 'toolbar' };
    }

    canvas.addEventListener('mousedown', function (e) {
      global.TumbleAudio.unlock();
      const p = pos(e);
      mouse = p;
      const hit = toolbarHit(p);
      if (hit) {
        if (hit.kind === 'tool') { game.setTool(hit.tool); global.TumbleAudio.pop(); }
        else if (hit.kind === 'play') game.togglePlay();
        else if (hit.kind === 'reset') game.resetChallenge();
        return;
      }
      if (p.y >= 400) return;
      if (e.button === 2) { game.eraseAt(p.x, p.y); return; }
      const tool = game.tool;
      if (tool === 'beam' || tool === 'plank' || tool === 'spring' || tool === 'rope') {
        dragging = { x1: snap(p.x), y1: snap(p.y) };
        game.ghost = { kind: 'drag', x1: dragging.x1, y1: dragging.y1, x2: p.x, y2: p.y };
      } else {
        game.placeAt(tool, snap(p.x), snap(p.y));
      }
    });

    canvas.addEventListener('mousemove', function (e) {
      const p = pos(e);
      mouse = p;
      if (dragging) {
        game.ghost = { kind: 'drag', x1: dragging.x1, y1: dragging.y1, x2: snap(p.x), y2: snap(p.y) };
      } else if (game.state.mode === 'build' && p.y < 400) {
        const r = game.tool === 'ball' ? 16 : game.tool === 'wheel' ? 20 : 10;
        game.ghost = { kind: 'point', x1: 0, y1: 0, x2: snap(p.x), y2: snap(p.y), r: r };
      } else {
        game.ghost = null;
      }
    });

    canvas.addEventListener('mouseup', function (e) {
      if (!dragging) return;
      const p = pos(e);
      const x2 = snap(p.x), y2 = snap(p.y);
      const len = Math.hypot(x2 - dragging.x1, y2 - dragging.y1);
      if (len >= 24) game.placeDrag(game.tool, dragging.x1, dragging.y1, x2, y2);
      dragging = null;
      game.ghost = null;
    });

    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    canvas.addEventListener('mouseleave', function () { dragging = null; game.ghost = null; });

    window.addEventListener('keydown', function (e) {
      if (e.repeat) return;
      const k = e.key.toLowerCase();
      if (k === ' ') { e.preventDefault(); game.togglePlay(); }
      else if (k === 'r') game.resetChallenge();
      else if (k === 'c') game.nextChallenge();
      else if (k === 'm') global.TumbleAudio.toggleMute();
      else if (k === 'escape') game.resetChallenge();
      else {
        for (const key of global.TumbleParts.TOOL_ORDER) {
          if (global.TumbleParts.PARTS[key].key.toLowerCase() === k) game.setTool(key);
        }
      }
    });

    return { getMouse: function () { return mouse; } };
  }

  global.TumbleInput = { attachInput: attachInput, snap: snap };
})(typeof window !== 'undefined' ? window : globalThis);
