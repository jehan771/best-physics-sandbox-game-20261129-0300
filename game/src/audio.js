// Tumbleworks audio: all sounds synthesized with WebAudio. No audio files.
(function (global) {
  'use strict';
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function noiseBuffer(dur) {
    const c = ensure(); if (!c) return null;
    const buf = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  function playNoise(dur, freq, gain) {
    if (muted) return;
    const c = ensure(); if (!c) return;
    const src = c.createBufferSource();
    src.buffer = noiseBuffer(dur);
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
    const g = c.createGain();
    g.gain.setValueAtTime(gain, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    src.connect(f); f.connect(g); g.connect(c.destination);
    src.start();
  }

  function playTone(freq0, freq1, dur, type, gain) {
    if (muted) return;
    const c = ensure(); if (!c) return;
    const o = c.createOscillator(); o.type = type || 'sine';
    o.frequency.setValueAtTime(freq0, c.currentTime);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, freq1), c.currentTime + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(gain, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    o.connect(g); g.connect(c.destination);
    o.start(); o.stop(c.currentTime + dur);
  }

  function thud(hard) { playNoise(0.12, hard ? 500 : 300, hard ? 0.25 : 0.12); playTone(120, 60, 0.1, 'sine', 0.15); }
  function crack() { playNoise(0.18, 1800, 0.3); playTone(300, 90, 0.12, 'square', 0.08); }
  function boom() { playNoise(0.6, 900, 0.5); playTone(160, 30, 0.55, 'sine', 0.4); }
  function pop() { playTone(600, 900, 0.08, 'sine', 0.12); }
  function win() {
    if (muted) return;
    const c = ensure(); if (!c) return;
    [523, 659, 784, 1047].forEach(function (f, i) {
      setTimeout(function () { playTone(f, f, 0.22, 'triangle', 0.2); }, i * 110);
    });
  }

  global.TumbleAudio = {
    unlock: ensure, thud: thud, crack: crack, boom: boom, pop: pop, win: win,
    toggleMute: function () { muted = !muted; return muted; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
