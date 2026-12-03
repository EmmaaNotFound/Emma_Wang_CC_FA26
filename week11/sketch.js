/* =====================================================================
   SUPERMASSIVE BLACKHOLE — scanned synthesis engine
   One file, loaded twice: as an AudioWorklet module (real-time audio)
   and as a classic script (trigger-shape preview + fallback engine).

   Model: N masses on a ring (or a string with fixed ends). The network
   evolves slowly at the "evolution" rate; a scan head reads its shape
   around the orbit at the note frequency. The shape IS the waveform.
   ===================================================================== */

const SBH_TAU = Math.PI * 2;
function sbhClamp(a, lo, hi) { return a < lo ? lo : a > hi ? hi : a; }

/* Trigger (hammer) shapes. Shared by the engine and the UI preview. */
function sbhTriggerShape(type, N, pos, width, custom, out, rnd) {
  rnd = rnd || Math.random;
  const w = 0.02 + width * 0.48;
  const cd = (u, p) => { let d = (u - p) % 1; if (d < -0.5) d += 1; else if (d >= 0.5) d -= 1; return d; };
  for (let i = 0; i < N; i++) {
    const u = i / N, d = cd(u, pos);
    let y = 0;
    switch (type) {
      case 0: { const s = w * 0.4; y = Math.exp(-0.5 * (d / s) * (d / s)); break; }            // Infall — gaussian
      case 1: y = Math.pow(Math.max(0, 1 - 2 * Math.abs(d)), 0.4 + width * 4); break;           // Pluck
      case 2: { const h = 1 + Math.round(width * 11); y = Math.sin(SBH_TAU * h * (u - pos)); break; } // Orbit — harmonic
      case 3: y = rnd() * 2 - 1; break;                                                          // Hawking burst — noise
      case 4: y = (i === ((Math.round(pos * N) % N) + N) % N) ? 1 : 0; break;                   // Singularity — one mass
      case 5: { const s = w * 0.3, d2 = cd(u, pos + 0.5);                                        // Twin jets — bipolar
        y = Math.exp(-0.5 * (d / s) * (d / s)) - Math.exp(-0.5 * (d2 / s) * (d2 / s)); break; }
      case 6: y = Math.abs(d) < w * 0.5 ? 1 : 0; break;                                          // Horizon slab — rectangle
      case 7: { const t = ((u - pos) % 1 + 1) % 1;                                               // Tidal spiral — chirp
        y = Math.sin(SBH_TAU * (t * 1.5 + t * t * (2 + width * 14))) * (1 - t); break; }
      case 8: y = custom ? custom[i] : 0; break;                                                 // Drawn
    }
    out[i] = y;
  }
  if (type === 3) {
    const passes = Math.round(width * 10), t = new Float32Array(N);
    for (let p = 0; p < passes; p++) {
      for (let i = 0; i < N; i++) t[i] = 0.25 * out[(i - 1 + N) % N] + 0.5 * out[i] + 0.25 * out[(i + 1) % N];
      for (let i = 0; i < N; i++) out[i] = t[i];
    }
  }
  let mx = 0;
  for (let i = 0; i < N; i++) mx = Math.max(mx, Math.abs(out[i]));
  if (mx > 1e-9) for (let i = 0; i < N; i++) out[i] /= mx;
  return out;
}

class SBHEngine {
  static defaults() {
    return {
      // core physics (normalised; mapped inside _step)
      topo: 0, mass: 0.4, stiff: 0.5, damp: 0.35, evo: 0.5,
      gravity: 0, nonlin: 0, spin: 0, lens: 0, massCurve: 0, radiation: 0,
      // trigger
      trigShape: 0, trigStrength: 1, trigPos: 0.25, trigWidth: 0.25, trigReset: 1,
      // feedback loop
      fbAmt: 0, fbDelay: 0, fbShift: 0, fbDrive: 0.2, fbTone: 0.3,
      // modulator
      lfoShape: 0, lfoRate: 0.5, lfoDepth: 0, lfoDest: 1, lfoRetrig: 0, envToLfo: 1, envAdd: 0,
      mA: 0.5, mD: 1, mS: 0.6, mR: 1.5,
      // amp envelope
      aA: 0.01, aD: 0.8, aS: 0.7, aR: 1.2,
      // filter + stereo
      fType: 0, cutoff: 8000, reso: 0.15, detune: 8, offset: 0, width: 1,
      // voicing
      mono: 0, glide: 0.05, level: 1,
    };
  }

  constructor(sr) {
    this.sr = sr; this.N = 64; this.H = 256; this.NV = 6;
    this.p = SBHEngine.defaults();
    this.seed = 0x9e3779b9 | 0;
    this.voices = [];
    for (let i = 0; i < this.NV; i++) this.voices.push(this._mkVoice());
    this.prof = new Float32Array(this.N); this._prof();
    this.custom = new Float32Array(this.N);
    sbhTriggerShape(0, this.N, 0.5, 0.3, null, this.custom);
    this.shape = new Float32Array(this.N);
    this.t1 = new Float32Array(this.N);
    this.stack = []; this.ctr = 0; this.last = null; this.lastNote = 48;
    this.lfoG = 0;
    this.scope = new Float32Array(1024); this.sw = 0;
  }

  rand() {
    let s = this.seed;
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
    this.seed = s;
    return (s >>> 0) / 4294967296;
  }

  _mkVoice() {
    const N = this.N, H = this.H;
    return {
      x: new Float32Array(N), v: new Float32Array(N), xp: new Float32Array(N), fb: new Float32Array(N),
      hx: new Float32Array(N * H), hv: new Float32Array(N * H), hw: 0,
      active: false, gate: false, note: 60, freq: 261.63, tgt: 261.63, vel: 1,
      phL: 0, phR: 0, acc: 0, mean: 0, meanPrev: 0,
      aSt: 0, aLv: 0, mSt: 0, mLv: 0, lfoPh: 0, lfoSH: 0, lfoDr: 0, age: 0, auto: 0,
      f1L: 0, f2L: 0, f1R: 0, f2R: 0, dxL: 0, dyL: 0, dxR: 0, dyR: 0,
    };
  }

  _prof() {
    const N = this.N, c = this.p.massCurve;
    for (let i = 0; i < N; i++) {
      const d = i / N - 0.5, g = Math.exp(-0.5 * (d / 0.12) * (d / 0.12));
      this.prof[i] = Math.pow(10, c * (g * 1.6 - 0.3));
    }
  }

  _clear(vo) {
    vo.x.fill(0); vo.v.fill(0); vo.xp.fill(0); vo.hx.fill(0); vo.hv.fill(0);
    vo.mean = vo.meanPrev = 0; vo.acc = 0;
  }

  _fresh(vo) {
    this._clear(vo);
    vo.aLv = 0; vo.mLv = 0; vo.phL = 0; vo.phR = 0;
    vo.f1L = vo.f2L = vo.f1R = vo.f2R = 0; vo.dxL = vo.dyL = vo.dxR = vo.dyR = 0;
  }

  _strike(vo, vel) {
    const p = this.p, N = this.N;
    sbhTriggerShape(p.trigShape | 0, N, p.trigPos, p.trigWidth, this.custom, this.shape, () => this.rand());
    const a = p.trigStrength * vel;
    let s = 0;
    for (let i = 0; i < N; i++) {
      let xi = sbhClamp(vo.x[i] + a * this.shape[i], -2.5, 2.5);
      vo.xp[i] = sbhClamp(vo.xp[i] + a * this.shape[i], -2.5, 2.5);
      vo.x[i] = xi; s += xi;
    }
    vo.mean = vo.meanPrev = s / N;
  }

  static mtof(n) { return 440 * Math.pow(2, (n - 69) / 12); }

  noteOn(note, vel) {
    const p = this.p;
    vel = vel == null ? 1 : vel;
    this.lastNote = note;
    let vo, legato = false;
    if (p.mono) {
      vo = this.voices[0];
      const ix = this.stack.indexOf(note); if (ix >= 0) this.stack.splice(ix, 1);
      this.stack.push(note);
      legato = vo.active && vo.gate;
      vo.tgt = SBHEngine.mtof(note);
      if (!vo.active) { this._fresh(vo); vo.freq = vo.tgt; }
      else if (p.trigReset) this._clear(vo);
    } else {
      const pool = this.voices;
      vo = pool.find(v => v.active && v.note === note) || pool.find(v => !v.active);
      if (!vo) {
        let best = null;
        for (const v of pool) if (!v.gate && (!best || v.age < best.age)) best = v;
        if (!best) for (const v of pool) if (!best || v.age < best.age) best = v;
        vo = best;
      }
      if (!vo.active) this._fresh(vo); else if (p.trigReset) this._clear(vo);
      vo.tgt = vo.freq = SBHEngine.mtof(note);
    }
    vo.note = note; vo.vel = vel;
    this._strike(vo, vel);
    if (!legato) {
      vo.aSt = 1; vo.mSt = 1;
      vo.lfoPh = p.lfoRetrig ? 0 : this.lfoG;
    }
    vo.auto = 0; vo.gate = true; vo.active = true; vo.age = ++this.ctr; this.last = vo;
  }

  noteOff(note) {
    if (this.p.mono) {
      const vo = this.voices[0];
      const ix = this.stack.indexOf(note); if (ix >= 0) this.stack.splice(ix, 1);
      if (vo.note !== note) return;
      if (this.stack.length) { vo.note = this.stack[this.stack.length - 1]; vo.tgt = SBHEngine.mtof(vo.note); }
      else if (vo.gate) { vo.gate = false; vo.aSt = 4; vo.mSt = 4; }
      return;
    }
    for (const vo of this.voices) if (vo.active && vo.gate && vo.note === note) { vo.gate = false; vo.aSt = 4; vo.mSt = 4; }
  }

  strikeAll(note) {
    let any = false;
    for (const vo of this.voices) if (vo.active && vo.gate) {
      this._strike(vo, 1); vo.aSt = 1; vo.mSt = 1; any = true;
    }
    if (!any) {
      this.noteOn(note != null ? note : this.lastNote, 1);
      if (this.last) this.last.auto = Math.round(this.sr * 0.6);
    }
  }

  panic() {
    for (const vo of this.voices) { vo.active = false; vo.gate = false; vo.aSt = 0; this._fresh(vo); }
    this.stack = [];
  }

  msg(m) {
    switch (m.t) {
      case 'p':
        this.p[m.k] = m.v;
        if (m.k === 'massCurve') this._prof();
        if (m.k === 'mono') this.panic();
        break;
      case 'all': {
        const wasMono = this.p.mono;
        Object.assign(this.p, m.p); this._prof();
        if (wasMono !== this.p.mono) this.panic();
        break;
      }
      case 'on': this.noteOn(m.n, m.v); break;
      case 'off': this.noteOff(m.n); break;
      case 'strike': this.strikeAll(m.n); break;
      case 'custom': this.custom.set(m.d); break;
      case 'panic': this.panic(); break;
    }
  }

  /* ---------- one evolution step of the mass–spring network ---------- */
  _step(vo, mod) {
    const p = this.p, N = this.N, H = this.H, x = vo.x, v = vo.v, dest = p.lfoDest;
    vo.xp.set(x); vo.meanPrev = vo.mean;

    const sN = sbhClamp(p.stiff + (dest === 1 ? mod * 0.5 : 0), 0, 1);
    const mN = sbhClamp(p.mass + (dest === 2 ? mod * 0.5 : 0), 0, 1);
    const dN = sbhClamp(p.damp + (dest === 3 ? mod * 0.5 : 0), 0, 1);
    const fbA = sbhClamp(p.fbAmt + (dest === 5 ? mod : 0), -1, 1);
    const spin = sbhClamp(p.spin + (dest === 7 ? mod : 0), -1, 1);
    const grav = sbhClamp(p.gravity + (dest === 8 ? mod : 0), -1, 1);

    const k = 0.001 * Math.pow(900, sN);            // spring stiffness
    const m = 0.25 * Math.pow(64, mN);              // base mass
    const d = 0.00001 * Math.pow(10000, dN);        // velocity loss per step
    const c = (grav >= 0 ? 1 : -1) * grav * grav * 0.15 + 0.00005; // gravity (centering); <0 = double well
    const beta = p.nonlin * p.nonlin * 12;          // FPU-style nonlinear springs
    const kl = (p.lens >= 0 ? 1 : -1) * p.lens * p.lens * 0.25;     // lensing: couples opposite masses
    const stiffSum = 4 * k * (1 + 1.2 * beta) + Math.abs(c) * (c < 0 ? 13 : 1) + 2 * Math.abs(kl);
    const invCap = 3.2 / stiffSum;                  // keeps the integrator stable
    const ring = p.topo === 0, half = N >> 1, prof = this.prof;

    // --- feedback loop: delayed, rotated, smoothed velocity field, Van der Pol limited ---
    const fb = vo.fb, fbOn = Math.abs(fbA) > 1e-4;
    if (fbOn) {
      const g = (fbA >= 0 ? 1 : -1) * fbA * fbA * 0.15;
      const delay = Math.round(p.fbDelay * (H - 2));
      const base = ((((vo.hw - 1 - delay) % H) + H) % H) * N;
      const sh = Math.round(p.fbShift * N);
      const X0 = 0.4 + p.fbDrive * 2.6, iX = 1 / (X0 * X0);
      const hx = vo.hx, hv = vo.hv;
      for (let i = 0; i < N; i++) {
        const j = base + (((i - sh) % N) + N) % N;
        const xd = hx[j], vd = hv[j];
        fb[i] = g > 0 ? g * vd * Math.max(-1, 1 - xd * xd * iX) : g * vd;
      }
      const passes = Math.round(p.fbTone * 6), t = this.t1;
      for (let q = 0; q < passes; q++) {
        for (let i = 0; i < N; i++) t[i] = 0.25 * (fb[(i - 1 + N) % N] + fb[(i + 1) % N]) + 0.5 * fb[i];
        fb.set(t);
      }
    }

    // --- forces → velocities (symplectic Euler) ---
    const noise = p.radiation * p.radiation * p.radiation * 0.002;
    for (let i = 0; i < N; i++) {
      const xi = x[i];
      const xl = i > 0 ? x[i - 1] : (ring ? x[N - 1] : 0);
      const xr = i < N - 1 ? x[i + 1] : (ring ? x[0] : 0);
      let dl = xl - xi, dr = xr - xi;
      if (beta > 0) { dl += beta * dl * dl * dl / (1 + dl * dl); dr += beta * dr * dr * dr / (1 + dr * dr); }
      let F = k * (dl + dr) - c * xi;
      if (c < 0) F += c * xi * xi * xi;
      if (kl !== 0) F += kl * (x[(i + half) % N] - xi);
      if (noise > 0) F += noise * (this.rand() * 2 - 1);
      let im = 1 / (m * prof[i]); if (im > invCap) im = invCap;
      let vi = (v[i] + F * im + (fbOn ? fb[i] : 0)) * (1 - d);
      if (vi > 1) vi = 1; else if (vi < -1) vi = -1;
      v[i] = vi;
    }

    // --- velocities → positions, soft wall at |x| = 1.5 … 2.5 ---
    for (let i = 0; i < N; i++) {
      let xi = x[i] + v[i];
      const a = xi < 0 ? -xi : xi;
      if (a > 1.5) { const s = 1.5 + Math.tanh(a - 1.5); xi = xi < 0 ? -s : s; v[i] *= 0.9; }
      x[i] = xi;
    }

    // --- frame dragging: the whole disk rotates (semi-Lagrangian advection) ---
    const shv = (spin >= 0 ? 1 : -1) * spin * spin * 0.2;
    if (Math.abs(shv) > 1e-5) { this._advect(x, shv, ring); this._advect(v, shv, ring); }

    const hb = vo.hw * N; vo.hx.set(x, hb); vo.hv.set(v, hb); vo.hw = (vo.hw + 1) % H;

    let sum = 0; for (let i = 0; i < N; i++) sum += x[i];
    if (sum !== sum) { this._clear(vo); return; }   // NaN guard
    vo.mean = sum / N;
  }

  _advect(a, s, ring) {
    const N = this.N, t = this.t1;
    const at = (j) => {
      if (ring) return a[((j % N) + N) % N];
      return (j < 0 || j >= N) ? 0 : a[j];
    };
    for (let i = 0; i < N; i++) {
      const src = i - s, j = Math.floor(src), f = src - j;
      const y0 = at(j - 1), y1 = at(j), y2 = at(j + 1), y3 = at(j + 2);
      t[i] = y1 + 0.5 * f * (y2 - y0 + f * (2 * y0 - 5 * y1 + 4 * y2 - y3 + f * (3 * (y1 - y2) + y3 - y0)));
    }
    a.set(t);
  }

  _g(vo, k, ring, P, fr) {
    k %= P; if (k < 0) k += P;
    let idx;
    if (ring) idx = k; else { if (k === 0) return 0; idx = k - 1; }
    const a = vo.xp[idx];
    return a + (vo.x[idx] - a) * fr;
  }

  /* scan head: Catmull-Rom read of the (time-interpolated) shape */
  _read(vo, ph, fr, ring, P) {
    const u = (ph - Math.floor(ph)) * P;
    const j = Math.floor(u), t = u - j;
    const y0 = this._g(vo, j - 1, ring, P, fr), y1 = this._g(vo, j, ring, P, fr);
    const y2 = this._g(vo, j + 1, ring, P, fr), y3 = this._g(vo, j + 2, ring, P, fr);
    return y1 + 0.5 * t * (y2 - y0 + t * (2 * y0 - 5 * y1 + 4 * y2 - y3 + t * (3 * (y1 - y2) + y3 - y0)));
  }

  /* ---------- audio render ---------- */
  process(L, R, n) {
    const p = this.p, sr = this.sr, N = this.N;
    for (let i = 0; i < n; i++) { L[i] = 0; R[i] = 0; }
    const tc = (t) => Math.exp(-6.9 / (Math.max(0.002, t) * sr));
    const aInc = 1 / (Math.max(0.0005, p.aA) * sr), aD = tc(p.aD), aR = tc(p.aR), aS = p.aS;
    const mInc = 1 / (Math.max(0.0005, p.mA) * sr), mD = tc(p.mD), mR = tc(p.mR), mS = p.mS;
    const lfoInc = p.lfoRate / sr;
    this.lfoG = (this.lfoG + lfoInc * n) % 1;
    const dest = p.lfoDest | 0, depth = p.lfoDepth * p.lfoDepth;
    const envAdd = (p.envAdd >= 0 ? 1 : -1) * p.envAdd * p.envAdd;
    const glideK = p.glide > 0.002 ? 1 - Math.exp(-1 / (p.glide * sr)) : 1;
    const ring = p.topo === 0, P = ring ? N : N + 1;
    const drSm = 1 - Math.exp(-p.lfoRate * 6 / sr);
    const stepInc = 15 * Math.pow(600, p.evo) / sr;
    const detR = Math.pow(2, p.detune / 2400);
    const ftype = p.fType | 0, kf = 2 - 1.96 * p.reso, lshape = p.lfoShape | 0;
    const wid = p.width, offs = p.offset, lvl = p.level;

    for (const vo of this.voices) {
      if (!vo.active) continue;
      let a1 = 0, a2 = 0, a3 = 0;
      for (let i = 0; i < n; i++) {
        // amp envelope
        switch (vo.aSt) {
          case 1: vo.aLv += aInc; if (vo.aLv >= 1) { vo.aLv = 1; vo.aSt = 2; } break;
          case 2: vo.aLv = aS + (vo.aLv - aS) * aD; if (vo.aLv - aS < 1e-4) { vo.aLv = aS; vo.aSt = 3; } break;
          case 3: vo.aLv = aS; if (aS < 1e-4) vo.aSt = 0; break;
          case 4: vo.aLv *= aR; if (vo.aLv < 1e-5) { vo.aLv = 0; vo.aSt = 0; } break;
        }
        if (vo.aSt === 0) { vo.active = false; vo.gate = false; break; }
        // mod envelope
        switch (vo.mSt) {
          case 1: vo.mLv += mInc; if (vo.mLv >= 1) { vo.mLv = 1; vo.mSt = 2; } break;
          case 2: vo.mLv = mS + (vo.mLv - mS) * mD; if (vo.mLv - mS < 1e-4) { vo.mLv = mS; vo.mSt = 3; } break;
          case 3: vo.mLv = mS; break;
          case 4: vo.mLv *= mR; break;
        }
        // LFO
        vo.lfoPh += lfoInc;
        if (vo.lfoPh >= 1) { vo.lfoPh -= 1; vo.lfoSH = this.rand() * 2 - 1; }
        const ph = vo.lfoPh;
        let lfo;
        switch (lshape) {
          case 0: lfo = Math.sin(SBH_TAU * ph); break;
          case 1: lfo = 4 * Math.abs(ph - 0.5) - 1; break;
          case 2: lfo = 1 - 2 * ph; break;
          case 3: lfo = ph < 0.5 ? 1 : -1; break;
          case 4: lfo = vo.lfoSH; break;
          default: vo.lfoDr += (vo.lfoSH - vo.lfoDr) * drSm; lfo = vo.lfoDr;
        }
        const mod = depth * lfo * (p.envToLfo ? vo.mLv : 1) + envAdd * vo.mLv;

        if (vo.auto > 0 && --vo.auto === 0 && vo.gate) { vo.gate = false; vo.aSt = 4; vo.mSt = 4; }
        vo.freq += (vo.tgt - vo.freq) * glideK;

        // evolve the network
        vo.acc += dest === 9 ? 15 * Math.pow(600, sbhClamp(p.evo + mod * 0.5, 0, 1)) / sr : stepInc;
        if (vo.acc >= 1) { vo.acc -= 1; if (vo.acc >= 1) vo.acc = 0.999; this._step(vo, mod); }
        const fr = vo.acc;

        // scan (two heads, detuned against each other)
        let f = vo.freq; if (dest === 0) f *= Math.pow(2, mod);
        const dr = dest === 6 ? Math.pow(2, (p.detune + mod * 50) / 2400) : detR;
        vo.phL += f * dr / sr; vo.phL -= Math.floor(vo.phL);
        vo.phR += f / dr / sr; vo.phR -= Math.floor(vo.phR);
        const mn = vo.meanPrev + (vo.mean - vo.meanPrev) * fr;
        let sL = this._read(vo, vo.phL, fr, ring, P) - mn;
        let sR = this._read(vo, vo.phR + offs, fr, ring, P) - mn;

        // filter (TPT state-variable)
        if (i === 0 || (dest === 4 && (i & 7) === 0)) {
          let fc = p.cutoff; if (dest === 4) fc *= Math.pow(2, mod * 5);
          fc = sbhClamp(fc, 20, sr * 0.45);
          const g = Math.tan(Math.PI * fc / sr);
          a1 = 1 / (1 + g * (g + kf)); a2 = g * a1; a3 = g * a2;
        }
        let v3 = sL - vo.f2L, v1 = a1 * vo.f1L + a2 * v3, v2 = vo.f2L + a2 * vo.f1L + a3 * v3;
        vo.f1L = 2 * v1 - vo.f1L; vo.f2L = 2 * v2 - vo.f2L;
        let yL = ftype === 0 ? v2 : ftype === 1 ? v1 * 1.6 : ftype === 2 ? sL - kf * v1 - v2 : sL - kf * v1;
        v3 = sR - vo.f2R; v1 = a1 * vo.f1R + a2 * v3; v2 = vo.f2R + a2 * vo.f1R + a3 * v3;
        vo.f1R = 2 * v1 - vo.f1R; vo.f2R = 2 * v2 - vo.f2R;
        let yR = ftype === 0 ? v2 : ftype === 1 ? v1 * 1.6 : ftype === 2 ? sR - kf * v1 - v2 : sR - kf * v1;

        // DC block
        const oL = yL - vo.dxL + 0.995 * vo.dyL; vo.dxL = yL; vo.dyL = oL;
        const oR = yR - vo.dxR + 0.995 * vo.dyR; vo.dxR = yR; vo.dyR = oR;

        const amp = vo.aLv * (0.35 + 0.65 * vo.vel) * 0.3 * lvl;
        const mid = (oL + oR) * 0.5, side = (oL - oR) * 0.5 * wid;
        L[i] += (mid + side) * amp; R[i] += (mid - side) * amp;
      }
    }
    for (let i = 0; i < n; i++) {
      L[i] = Math.tanh(L[i]); R[i] = Math.tanh(R[i]);
      this.scope[this.sw] = (L[i] + R[i]) * 0.5; this.sw = (this.sw + 1) & 1023;
    }
  }

  viz() {
    const vo = (this.last && this.last.active) ? this.last : this.voices.find(v => v.active);
    const x = new Float32Array(this.N); if (vo) x.set(vo.x);
    const sc = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) sc[i] = this.scope[(this.sw + i) & 1023];
    let n = 0; for (const v of this.voices) if (v.active) n++;
    return { x, sc, lvl: vo ? vo.aLv : 0, n, mean: vo ? vo.mean : 0 };
  }
}

/* AudioWorklet registration (ignored when loaded as a classic script) */
if (typeof AudioWorkletProcessor !== 'undefined' && typeof registerProcessor === 'function') {
  class SBHProcessor extends AudioWorkletProcessor {
    constructor() {
      super();
      this.e = new SBHEngine(sampleRate);
      this.c = 0;
      this.port.onmessage = (ev) => this.e.msg(ev.data);
    }
    process(inputs, outputs) {
      const o = outputs[0], L = o[0], R = o[1] || o[0];
      this.e.process(L, R, L.length);
      this.c += L.length;
      if (this.c >= 1536) { this.c = 0; const v = this.e.viz(); this.port.postMessage(v, [v.x.buffer, v.sc.buffer]); }
      return true;
    }
  }
  registerProcessor('supermassive-blackhole', SBHProcessor);
}

if (typeof module !== 'undefined' && module.exports) module.exports = { SBHEngine, sbhTriggerShape };