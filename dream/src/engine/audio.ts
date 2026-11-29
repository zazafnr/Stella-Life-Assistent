// Ton: synthetische Klangkulisse (Wind, Blätter, Vögel, Wasser, Stadtsummen, Gemurmel), Effekte und räumliche Stimmen.
// Alles über THREE.AudioListener (eine AudioContext), damit Stimmen an Köpfen hängen können.
import * as THREE from 'three';

export type Zone = { park: number; lake: number; city: number; school: number; street: number };

function noiseBuffer(ctx: BaseAudioContext, seconds: number, brown = false): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
    }
  }
  return buf;
}

function impulse(ctx: BaseAudioContext, seconds: number, decay: number): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
  }
  return buf;
}

export class Audio {
  listener = new THREE.AudioListener();
  ctx = this.listener.context;
  master = this.ctx.createGain();
  amb = this.ctx.createGain();      // Kulisse (wird bei Gesprächen leiser)
  fx = this.ctx.createGain();
  voice = this.ctx.createGain();
  thought = this.ctx.createGain();
  private zoneGains: Record<keyof Zone, GainNode> = {} as never;
  private noise = noiseBuffer(this.ctx, 4);
  private brown = noiseBuffer(this.ctx, 6, true);
  private reverb = this.ctx.createConvolver();
  private birdTimer = 0;
  private duckLevel = 1;
  private duckTarget = 1;
  private started = false;
  birdSpots: THREE.Vector3[] = [];
  private scene: THREE.Scene;
  private pool: THREE.PositionalAudio[] = [];

  constructor(camera: THREE.Camera, scene: THREE.Scene) {
    this.scene = scene;
    camera.add(this.listener);
    // Lautstärke übernimmt THREE.AudioListener.gain; eigene Busse dahinter
    this.master.gain.value = 0;
    this.master.connect(this.listener.getInput());
    this.amb.connect(this.master); this.fx.connect(this.master); this.voice.connect(this.master);
    this.reverb.buffer = impulse(this.ctx, 1.8, 3.2);
    const wet = this.ctx.createGain(); wet.gain.value = 0.35;
    this.thought.connect(this.master);
    this.thought.connect(this.reverb); this.reverb.connect(wet); wet.connect(this.master);
    this.amb.gain.value = 0.9; this.fx.gain.value = 0.8; this.voice.gain.value = 1.0; this.thought.gain.value = 0.85;
  }

  async resume() { if (this.ctx.state !== 'running') await this.ctx.resume(); }

  fadeIn(seconds: number) {
    void this.resume();
    if (!this.started) this.startAmbience();
    const g = this.master.gain, t = this.ctx.currentTime;
    // ?mute in der Adresse: stumm (für Tests)
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(/[?&]mute\b/.test(location.search) ? 0 : 1, t + seconds);
  }
  fadeOut(seconds: number) {
    const g = this.master.gain, t = this.ctx.currentTime;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + seconds);
  }

  /** Kulisse leiser, solange jemand spricht */
  duck(on: boolean) { this.duckTarget = on ? 0.45 : 1; }

  private loop(buf: AudioBuffer, ...nodes: AudioNode[]): AudioBufferSourceNode {
    const s = this.ctx.createBufferSource();
    s.buffer = buf; s.loop = true; s.loopStart = Math.random();
    let last: AudioNode = s;
    for (const n of nodes) { last.connect(n); last = n; }
    s.start(0, Math.random() * buf.duration);
    return s;
  }

  private lfo(target: AudioParam, rate: number, depth: number, offset: number) {
    const o = this.ctx.createOscillator(); o.frequency.value = rate;
    const g = this.ctx.createGain(); g.gain.value = depth;
    target.value = offset;
    o.connect(g); g.connect(target); o.start();
  }

  private startAmbience() {
    this.started = true;
    const c = this.ctx;
    for (const z of ['park', 'lake', 'city', 'school', 'street'] as const) { const g = c.createGain(); g.gain.value = 0; g.connect(this.amb); this.zoneGains[z] = g; }
    // Wind: tiefes, langsam atmendes Rauschen (überall)
    { const f = c.createBiquadFilter(); f.type = 'lowpass'; this.lfo(f.frequency, 0.07, 220, 420);
      const g = c.createGain(); this.lfo(g.gain, 0.05, 0.05, 0.11); this.loop(this.brown, f, g, this.amb); }
    // Blätterrauschen (Park): Bandpass-Rauschen mit Böen
    { const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.6; this.lfo(f.frequency, 0.11, 900, 3200);
      const g = c.createGain(); this.lfo(g.gain, 0.13, 0.035, 0.05); this.loop(this.noise, f, g, this.zoneGains.park); }
    // Wasser am Ufer: gefiltertes Plätschern
    { const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 1.2;
      const g = c.createGain(); this.lfo(g.gain, 0.6, 0.06, 0.08); this.loop(this.noise, f, g, this.zoneGains.lake);
      const f2 = c.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = 300; const g2 = c.createGain(); this.lfo(g2.gain, 0.23, 0.08, 0.12); this.loop(this.brown, f2, g2, this.zoneGains.lake); }
    // Stadt: ferner, weicher Elektro-Verkehr (tiefes Summen) + Luftzug
    { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 54; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 160;
      const g = c.createGain(); g.gain.value = 0.018; o.connect(f); f.connect(g); g.connect(this.zoneGains.city); o.start();
      const f2 = c.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = 400; f2.Q.value = 0.4; const g2 = c.createGain(); this.lfo(g2.gain, 0.03, 0.03, 0.07); this.loop(this.brown, f2, g2, this.zoneGains.city); }
    // Gemurmel (Straße/Schulhof): Rauschen durch wechselnde Formant-Filter
    for (const zone of ['street', 'school'] as const) {
      const sum = c.createGain(); sum.gain.value = zone === 'school' ? 0.06 : 0.045; sum.connect(this.zoneGains[zone]);
      for (const [fq, rate] of [[520, 2.7], [1250, 3.4], [2400, 4.1]] as const) {
        const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 6; this.lfo(f.frequency, rate * 0.13, fq * 0.35, fq);
        const g = c.createGain(); this.lfo(g.gain, rate, 0.5, 0.5);
        this.loop(this.noise, f, g, sum);
      }
    }
  }

  /** Lautstärke der Zonen nach Spielerposition */
  setZones(z: Zone, dt: number) {
    if (!this.started) return;
    const t = this.ctx.currentTime;
    for (const k of Object.keys(z) as (keyof Zone)[]) this.zoneGains[k].gain.setTargetAtTime(z[k], t, 0.8);
    this.duckLevel += (this.duckTarget - this.duckLevel) * Math.min(1, dt * 3);
    this.amb.gain.setTargetAtTime(0.9 * this.duckLevel, t, 0.1);
    // Vögel: zufällige Rufe an Baumplätzen in der Nähe
    this.birdTimer -= dt;
    if (this.birdTimer <= 0) {
      this.birdTimer = 0.4 + Math.random() * (2.4 - z.park * 1.8);
      if (Math.random() < 0.35 + z.park * 0.6) this.bird();
    }
  }

  near = new THREE.Vector3();
  private bird() {
    const spots = this.birdSpots;
    if (!spots.length) return;
    const p = spots[Math.floor(Math.random() * spots.length)]!;
    if (p.distanceTo(this.near) > 70) return;
    const c = this.ctx, t = c.currentTime + 0.05;
    const pan = this.panner(p.clone().setY(p.y + 6 + Math.random() * 6));
    const kind = Math.floor(Math.random() * 3);
    const notes = kind === 0 ? 2 + Math.floor(Math.random() * 4) : kind === 1 ? 1 : 6 + Math.floor(Math.random() * 6);
    const base = 2600 + Math.random() * 2200;
    for (let i = 0; i < notes; i++) {
      const o = c.createOscillator(), g = c.createGain(), fm = c.createOscillator(), fmg = c.createGain();
      o.type = 'sine';
      const st = t + i * (kind === 2 ? 0.055 : 0.14 + Math.random() * 0.05);
      const len = kind === 2 ? 0.04 : 0.09 + Math.random() * 0.08;
      const f0 = base * (kind === 1 ? 1 : 0.9 + Math.random() * 0.3);
      o.frequency.setValueAtTime(f0, st);
      o.frequency.exponentialRampToValueAtTime(f0 * (kind === 1 ? 0.55 : 1.25), st + len);
      fm.frequency.value = 40 + Math.random() * 60; fmg.gain.value = f0 * 0.08; fm.connect(fmg); fmg.connect(o.frequency);
      g.gain.setValueAtTime(0, st); g.gain.linearRampToValueAtTime(0.16, st + 0.01); g.gain.exponentialRampToValueAtTime(0.001, st + len);
      o.connect(g); g.connect(pan);
      o.start(st); fm.start(st); o.stop(st + len + 0.02); fm.stop(st + len + 0.02);
    }
    setTimeout(() => pan.disconnect(), 3000);
  }

  /** PannerNode an einer Weltposition (für Einmal-Effekte) */
  panner(p: THREE.Vector3, bus: AudioNode = this.fx): PannerNode {
    const pn = this.ctx.createPanner();
    pn.panningModel = 'HRTF'; pn.distanceModel = 'inverse'; pn.refDistance = 2.5; pn.rolloffFactor = 1.1; pn.maxDistance = 200;
    pn.positionX.value = p.x; pn.positionY.value = p.y; pn.positionZ.value = p.z;
    pn.connect(bus);
    return pn;
  }

  // ── Effekte ──
  sparkle(p: THREE.Vector3) {
    const c = this.ctx, t = c.currentTime, out = this.panner(p);
    const notes = [1568, 2093, 2637, 3136, 4186];
    notes.forEach((f, i) => {
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.value = f;
      const st = t + i * 0.045;
      g.gain.setValueAtTime(0, st); g.gain.linearRampToValueAtTime(0.07, st + 0.01); g.gain.exponentialRampToValueAtTime(0.0005, st + 1.2);
      o.connect(g); g.connect(out); o.start(st); o.stop(st + 1.3);
    });
    setTimeout(() => out.disconnect(), 2000);
  }
  chime(p: THREE.Vector3) {
    const c = this.ctx, t = c.currentTime, out = this.panner(p);
    for (const [f, d] of [[1318, 0], [1760, 0.09]] as const) {
      const o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(0.12, t + d + 0.01); g.gain.exponentialRampToValueAtTime(0.0005, t + d + 0.6);
      o.connect(g); g.connect(out); o.start(t + d); o.stop(t + d + 0.7);
    }
    setTimeout(() => out.disconnect(), 1500);
  }
  tap(p: THREE.Vector3) {
    const c = this.ctx, t = c.currentTime, out = this.panner(p);
    const s = c.createBufferSource(); s.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 3500;
    const g = c.createGain(); g.gain.setValueAtTime(0.09, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.03);
    s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + 0.04);
    setTimeout(() => out.disconnect(), 500);
  }
  hydraulics(p: THREE.Vector3, seconds = 3.5) {
    const c = this.ctx, t = c.currentTime, out = this.panner(p);
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(70, t); o.frequency.linearRampToValueAtTime(95, t + seconds);
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 380;
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.2, t + 0.4); g.gain.setValueAtTime(0.2, t + seconds - 0.5); g.gain.linearRampToValueAtTime(0, t + seconds);
    o.connect(f); f.connect(g); g.connect(out); o.start(t); o.stop(t + seconds);
    const s = c.createBufferSource(); s.buffer = this.noise; const f2 = c.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = 1800; f2.Q.value = 3;
    const g2 = c.createGain(); g2.gain.setValueAtTime(0, t + seconds - 0.6); g2.gain.linearRampToValueAtTime(0.12, t + seconds - 0.5); g2.gain.exponentialRampToValueAtTime(0.0005, t + seconds);
    s.connect(f2); f2.connect(g2); g2.connect(out); s.start(t); s.stop(t + seconds);
    setTimeout(() => out.disconnect(), (seconds + 1) * 1000);
  }
  /** leises Plätschern am Ufer */
  splash(p: THREE.Vector3) {
    const c = this.ctx, t = c.currentTime, out = this.panner(p);
    for (let i = 0; i < 3; i++) {
      const s = c.createBufferSource(); s.buffer = this.noise;
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900 + Math.random() * 900; f.Q.value = 1.4;
      const g = c.createGain(); const st = t + i * 0.12 + Math.random() * 0.05;
      g.gain.setValueAtTime(0, st); g.gain.linearRampToValueAtTime(0.16, st + 0.02); g.gain.exponentialRampToValueAtTime(0.0005, st + 0.35);
      s.connect(f); f.connect(g); g.connect(out); s.start(st, Math.random() * 2); s.stop(st + 0.4);
    }
    setTimeout(() => out.disconnect(), 1500);
  }
  sip(p: THREE.Vector3) {
    const c = this.ctx, t = c.currentTime, out = this.panner(p);
    const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = 2900; const g = c.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.35);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.4);
    setTimeout(() => out.disconnect(), 800);
  }

  // ── Stimmen ──
  private cache = new Map<string, Promise<AudioBuffer | null>>();
  load(url: string): Promise<AudioBuffer | null> {
    let p = this.cache.get(url);
    if (!p) {
      p = fetch(url).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status))).then((b) => this.ctx.decodeAudioData(b)).catch(() => null);
      this.cache.set(url, p);
    }
    return p;
  }

  /** Stimme an einem Objekt (Kopf) abspielen; resolve beim Ende. Gedanken: nah, leise, mit Hall, ohne Raumposition. */
  play(buf: AudioBuffer, at: THREE.Object3D | null, kind: 'voice' | 'thought' | 'stella', onStart?: (when: number) => void): Promise<void> {
    return new Promise((done) => {
      if (kind === 'thought' || !at) {
        const s = this.ctx.createBufferSource(); s.buffer = buf;
        const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 5200;
        s.connect(f); f.connect(this.thought);
        s.onended = () => done();
        const when = this.ctx.currentTime + 0.02;
        s.start(when); onStart?.(when);
        return;
      }
      let pa = this.pool.pop();
      if (!pa) { pa = new THREE.PositionalAudio(this.listener); pa.setRefDistance(kind === 'stella' ? 2.2 : 3.2); pa.setRolloffFactor(1.25); pa.setDistanceModel('inverse'); pa.panner.panningModel = 'HRTF'; }
      pa.setVolume(kind === 'stella' ? 0.9 : 1);
      at.add(pa);
      pa.setBuffer(buf);
      pa.onEnded = () => { pa!.isPlaying = false; at.remove(pa!); this.pool.push(pa!); done(); };
      pa.play();
      onStart?.(this.ctx.currentTime);
    });
  }

  dispose() { this.fadeOut(0.3); setTimeout(() => { void this.ctx.close(); }, 600); }
}
