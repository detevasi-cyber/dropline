// Everything heard is synthesised: tyres on dirt, wind, freehub, suspension, impacts, cowbells.
export class Sound {
  constructor() { this.on = true; this.ac = null; }
  start() { // only ever called from a click or key press
    if (this.ac) { this.ac.resume?.().catch(() => {}); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; let a; try { a = this.ac = new C(); } catch { return; }
    const n = a.sampleRate * 3 | 0, b = this.noise = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0); let p = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; p = p * .6 + w * .4; d[i] = w * .5 + p * .7; } this.out = a.createGain(); this.out.gain.value = this.on ? .9 : 0; const c = this.all = a.createDynamicsCompressor(); this.out.connect(c).connect(a.destination);
    const loop = (type, f, q) => { const s = a.createBufferSource(); s.buffer = b; s.loop = true; const F = a.createBiquadFilter(); F.type = type; F.frequency.value = f; F.Q.value = q; const g = a.createGain(); g.gain.value = 0; s.connect(F).connect(g).connect(this.out); s.start(0, Math.random() * 2); return { s, F, g }; };
    this.wind = loop('bandpass', 500, .5); this.gust = loop('lowpass', 180, .7); this.tyre = loop('lowpass', 300, .8); this.grit = loop('bandpass', 2600, .7); this.skid = loop('bandpass', 1100, 1.6);
    const H = a.createBuffer(1, a.sampleRate / 20 | 0, a.sampleRate), h = H.getChannelData(0); for (const k of [0, .5]) { const o = h.length * k | 0; for (let i = 0; i < 160; i++) h[o + i] = Math.sin(i * 1.05) * Math.exp(-i / 22) + (Math.random() - .5) * Math.exp(-i / 9) * .7; } const s = this.hub = a.createBufferSource(); s.buffer = H; s.loop = true; this.hubG = a.createGain(); this.hubG.gain.value = 0; s.connect(this.hubG).connect(this.out); s.start();
  }
  tap() { if (!this.ac) return null; if (!this.pipe) this.all.connect(this.pipe = this.ac.createMediaStreamDestination()); return this.pipe.stream; } // what is heard, for a film
  mute(m) { this.on = !m; if (this.ac) this.out.gain.setTargetAtTime(m ? 0 : .9, this.ac.currentTime, .03); }
  set(g, v, t = .05) { g.setTargetAtTime(v, this.ac.currentTime, t); }
  update(o) { // o: speed, ground (0..1), slip, rough, coasting, soft
    if (!this.ac) return; const v = o.speed, w = Math.min(1, v / 20); this.set(this.wind.g.gain, .20 * w * w + (o.ground ? 0 : .05 * w)); this.set(this.wind.F.frequency, 350 + v * 42); this.set(this.gust.g.gain, .10 * w); this.set(this.tyre.g.gain, o.ground * (.05 + .42 * w) * (.6 + o.rough)); this.set(this.tyre.F.frequency, (o.soft ? 130 : 210) + v * 26 + o.rough * 260); this.set(this.grit.g.gain, o.ground * w * (o.soft ? .05 : .11)); this.set(this.grit.F.frequency, 1500 + v * 120); this.set(this.skid.g.gain, o.ground * Math.min(.32, o.slip * .30), .03);
    this.set(this.hubG.gain, o.coasting && v > 1 ? .035 + .02 * w : 0, .02); this.hub.playbackRate.setTargetAtTime(Math.max(.05, v / 2.34 * 54 / 40), this.ac.currentTime, .02);
  }
  burst(f, dur, vol, type = 'lowpass', q = .7) { const a = this.ac; if (!a) return; const s = a.createBufferSource(), F = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime; s.buffer = this.noise; F.type = type; F.frequency.setValueAtTime(f, t); F.frequency.exponentialRampToValueAtTime(Math.max(40, f * .35), t + dur); F.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(F).connect(g).connect(this.out); s.start(t, Math.random() * 2, dur + .05); }
  tone(f, dur, vol, type = 'sine', to = f) { const a = this.ac; if (!a) return; const o = a.createOscillator(), g = a.createGain(), t = a.currentTime; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g).connect(this.out); o.start(t); o.stop(t + dur + .02); }
  land(vn) { const k = Math.min(1, vn / 8); if (k < .12) return; this.burst(420 + 300 * k, .16 + .2 * k, .25 + .7 * k); this.tone(95, .20, .35 * k, 'sine', 42); if (k > .35) this.burst(3200, .05, .10 * k, 'bandpass', 3); }
  crash() { this.burst(900, .5, .9); this.tone(120, .35, .5, 'triangle', 35); [0, .13, .28].forEach(d => setTimeout(() => this.burst(2400, .09, .3, 'bandpass', 4), d * 1000)); }
  bell(v) { const a = this.ac; if (!a) return; const f = 520 + Math.random() * 420; for (const [m, g] of [[1, 1], [1.51, .6], [2.63, .35]]) this.tone(f * m, .16, v * g * .10, 'triangle'); }
  ui(ok = true) { this.tone(ok ? 660 : 330, .10, .10, 'triangle'); }
}
