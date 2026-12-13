/* Nueve Vidas · sonido sintetizado con WebAudio (sin archivos). */
(function () {
  const TD = (globalThis.TD = globalThis.TD || {});

  function tone(ctx, dest, { type = 'sine', f0 = 440, f1 = f0, t0, dur = 0.1, vol = 0.5, attack = 0.005 }) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(20, f0), t0);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(dest);
    o.start(t0); o.stop(t0 + dur + 0.03);
  }

  /* Un segundo de ruido blanco por contexto, que sirve para todos los golpes: cada uno toma un tramo
   * distinto y la caída la pone la ganancia. Antes se llenaba un búfer nuevo en cada impacto, y en
   * una oleada cargada eso es basura de memoria varias veces por segundo. */
  const ruidos = new WeakMap();
  function ruido(ctx) {
    let b = ruidos.get(ctx);
    if (!b) {
      b = ctx.createBuffer(1, Math.floor(ctx.sampleRate), ctx.sampleRate);
      const d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      ruidos.set(ctx, b);
    }
    return b;
  }

  function noise(ctx, dest, { t0, dur = 0.1, vol = 0.3, filter = 1200, type = 'lowpass' }) {
    const buf = ruido(ctx);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const flt = ctx.createBiquadFilter(); flt.type = type; flt.frequency.value = filter;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.linearRampToValueAtTime(0, t0 + dur);
    src.connect(flt); flt.connect(g); g.connect(dest);
    src.start(t0, Math.random() * Math.max(0, buf.duration - dur), dur);
  }

  const SOUNDS = {
    shoot: (c, d, t) => tone(c, d, { type: 'triangle', f0: 900, f1: 350, t0: t, dur: 0.07, vol: 0.22 }),
    lob: (c, d, t) => noise(c, d, { t0: t, dur: 0.18, vol: 0.16, filter: 900 }),
    hit: (c, d, t) => noise(c, d, { t0: t, dur: 0.04, vol: 0.12, filter: 2500, type: 'highpass' }),
    splash: (c, d, t) => { noise(c, d, { t0: t, dur: 0.25, vol: 0.28, filter: 700 }); tone(c, d, { type: 'sine', f0: 200, f1: 80, t0: t, dur: 0.2, vol: 0.28 }); },
    pounce: (c, d, t) => { noise(c, d, { t0: t, dur: 0.12, vol: 0.28, filter: 1500 }); tone(c, d, { type: 'square', f0: 160, f1: 90, t0: t, dur: 0.1, vol: 0.12 }); },
    pulse: (c, d, t) => { tone(c, d, { type: 'sine', f0: 520, f1: 760, t0: t, dur: 0.18, vol: 0.22 }); tone(c, d, { type: 'sine', f0: 760, f1: 420, t0: t + 0.18, dur: 0.25, vol: 0.22 }); },
    kill: (c, d, t) => tone(c, d, { type: 'square', f0: 600, f1: 1000, t0: t, dur: 0.08, vol: 0.1 }),
    leak: (c, d, t) => { tone(c, d, { type: 'sawtooth', f0: 300, f1: 110, t0: t, dur: 0.35, vol: 0.28 }); noise(c, d, { t0: t, dur: 0.3, vol: 0.2, filter: 400 }); },
    build: (c, d, t) => { noise(c, d, { t0: t, dur: 0.08, vol: 0.3, filter: 600 }); tone(c, d, { type: 'sine', f0: 220, f1: 180, t0: t, dur: 0.1, vol: 0.22 }); },
    upgrade: (c, d, t) => [523, 659, 784].forEach((f, i) => tone(c, d, { type: 'triangle', f0: f, t0: t + i * 0.07, dur: 0.14, vol: 0.22 })),
    sell: (c, d, t) => [660, 440].forEach((f, i) => tone(c, d, { type: 'triangle', f0: f, t0: t + i * 0.08, dur: 0.12, vol: 0.2 })),
    wave: (c, d, t) => { noise(c, d, { t0: t, dur: 0.3, vol: 0.32, filter: 300 }); tone(c, d, { type: 'sine', f0: 110, f1: 70, t0: t, dur: 0.35, vol: 0.35 }); },
    bonus: (c, d, t) => [880, 1175].forEach((f, i) => tone(c, d, { type: 'sine', f0: f, t0: t + i * 0.06, dur: 0.1, vol: 0.18 })),
    victory: (c, d, t) => [523, 659, 784, 1047].forEach((f, i) => tone(c, d, { type: 'triangle', f0: f, t0: t + i * 0.12, dur: 0.3, vol: 0.25 })),
    defeat: (c, d, t) => [392, 311, 233].forEach((f, i) => tone(c, d, { type: 'sawtooth', f0: f, f1: f * 0.97, t0: t + i * 0.25, dur: 0.45, vol: 0.2 })),
    wheel: (c, d, t) => [196, 247, 294, 392, 494].forEach((f, i) => tone(c, d, { type: 'sine', f0: f, t0: t + i * 0.18, dur: 0.6, vol: 0.22 })),
    steal: (c, d, t) => [1175, 880, 660].forEach((f, i) => tone(c, d, { type: 'triangle', f0: f, t0: t + i * 0.07, dur: 0.12, vol: 0.2 })),
    recover: (c, d, t) => [660, 880, 1175, 1568].forEach((f, i) => tone(c, d, { type: 'sine', f0: f, t0: t + i * 0.05, dur: 0.12, vol: 0.2 })),
    summon: (c, d, t) => tone(c, d, { type: 'square', f0: 200, f1: 400, t0: t, dur: 0.2, vol: 0.12 }),
    error: (c, d, t) => tone(c, d, { type: 'square', f0: 200, f1: 150, t0: t, dur: 0.1, vol: 0.12 }),
    click: (c, d, t) => tone(c, d, { type: 'sine', f0: 700, f1: 500, t0: t, dur: 0.04, vol: 0.1 }),
    // armas: cada una suena a lo que es
    snap: (c, d, t) => { tone(c, d, { type: 'triangle', f0: 1400, f1: 300, t0: t, dur: 0.05, vol: 0.24 }); noise(c, d, { t0: t, dur: 0.03, vol: 0.12, filter: 3000, type: 'highpass' }); },
    blow: (c, d, t) => { noise(c, d, { t0: t, dur: 0.09, vol: 0.22, filter: 1800, type: 'bandpass' }); tone(c, d, { type: 'sine', f0: 1600, f1: 2400, t0: t + 0.02, dur: 0.06, vol: 0.08 }); },
    honk: (c, d, t) => { tone(c, d, { type: 'sawtooth', f0: 330, f1: 300, t0: t, dur: 0.22, vol: 0.13 }); tone(c, d, { type: 'square', f0: 495, f1: 450, t0: t, dur: 0.22, vol: 0.06 }); },
    whistle: (c, d, t) => { tone(c, d, { type: 'sine', f0: 2300, f1: 2500, t0: t, dur: 0.09, vol: 0.12 }); tone(c, d, { type: 'sine', f0: 2500, f1: 2350, t0: t + 0.1, dur: 0.14, vol: 0.12 }); },
    // golpes: el zarpazo rasga, el estampón retumba, el dardo se clava
    slash: (c, d, t) => { noise(c, d, { t0: t, dur: 0.11, vol: 0.34, filter: 2600, type: 'highpass' }); noise(c, d, { t0: t + 0.03, dur: 0.07, vol: 0.2, filter: 1800, type: 'bandpass' }); tone(c, d, { type: 'square', f0: 140, f1: 60, t0: t, dur: 0.09, vol: 0.16 }); },
    thud: (c, d, t) => { tone(c, d, { type: 'sine', f0: 120, f1: 38, t0: t, dur: 0.32, vol: 0.5 }); noise(c, d, { t0: t, dur: 0.3, vol: 0.3, filter: 500 }); noise(c, d, { t0: t + 0.04, dur: 0.18, vol: 0.12, filter: 2400, type: 'highpass' }); },
    pierce: (c, d, t) => { tone(c, d, { type: 'triangle', f0: 1800, f1: 600, t0: t, dur: 0.06, vol: 0.18 }); tone(c, d, { type: 'sine', f0: 90, f1: 50, t0: t, dur: 0.12, vol: 0.3 }); },
    // frío: la nieve que cae sobre un fuego sisea; el fuego que se atiza chisporrotea bajito
    hiss: (c, d, t) => { noise(c, d, { t0: t, dur: 0.5, vol: 0.22, filter: 3000, type: 'highpass' }); tone(c, d, { type: 'sine', f0: 300, f1: 120, t0: t, dur: 0.3, vol: 0.12 }); },
    crackle: (c, d, t) => [0, 0.07, 0.16].forEach((dt, i) => noise(c, d, { t0: t + dt, dur: 0.03, vol: i === 1 ? 0.07 : 0.05, filter: 1800, type: 'bandpass' })),
  };
  const THROTTLE = { shoot: 0.06, hit: 0.05, kill: 0.05, lob: 0.08, pounce: 0.08, splash: 0.1, pulse: 0.2, snap: 0.06, blow: 0.08, honk: 0.2, whistle: 0.2, slash: 0.07, thud: 0.12, pierce: 0.08 };

  const VIGIA = 300; // ms que se le dan al reloj del contexto para moverse después de pedirle que suene
  const reloj = () => (globalThis.performance ? performance.now() : Date.now());

  const audio = {
    ctx: null,
    master: null,
    enabled: (() => { try { return localStorage.getItem('nueveVidas.sound') !== '0'; } catch (e) { return true; } })(),
    last: {},
    _vigia: null,   // comprobación pendiente después de un resume()
    _muestra: null, // la última vez que se miró el reloj del contexto: { ctx, t, real }

    _crear() {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC) return false;
      try { this.ctx = new AC(); } catch (e) { this.ctx = null; return false; }
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.22;
      this.master.connect(this.ctx.destination);
      this.last = {};       // los tiempos anotados eran del reloj del contexto anterior
      this._muestra = null;
      return true;
    },
    /** Debe llamarse tras un gesto del usuario (los navegadores lo exigen). */
    unlock() {
      if (!this.ctx && !this._crear()) return;
      const ctx = this.ctx;
      // La música arranca en cuanto el navegador deja sonar algo. Safari puede dejar el contexto
      // "interrupted" (llamada, Siri, alarma): se reanuda en cualquier estado que no sea "running".
      const music = () => { if (this.ctx === ctx && TD.music) TD.music.resume(); };
      if (ctx.state !== 'running') {
        let p = null;
        try { p = ctx.resume(); } catch (e) { /* cerrado o roto: lo verá el vigía */ }
        if (p && p.then) p.then(music, () => {});
        this._vigilar();
      } else if (this._trabado()) this._renacer();
      else music();
    },
    /** Tras una llamada o al volver de segundo plano, WebKit puede dejar el contexto mudo para siempre:
     *  acepta el resume() y su reloj no avanza. Se le dan VIGIA ms; si sigue quieto, se cambia por uno nuevo. */
    _vigilar() {
      if (this._vigia) return;
      const ctx = this.ctx, t0 = ctx.currentTime;
      this._vigia = setTimeout(() => {
        this._vigia = null;
        if (this.ctx !== ctx || ctx.currentTime > t0) return;      // ya es otro, o ya camina
        if (globalThis.document && document.hidden) return;        // sigue oculto: no hay nada que oír
        // Uno que nunca sonó no está trabado: el navegador todavía espera un gesto del jugador,
        // y uno nuevo esperaría lo mismo.
        if (t0 > 0) this._renacer();
      }, VIGIA);
    },
    /** ¿Dice que suena, pero su reloj no se movió desde el toque anterior? */
    _trabado() {
      const ctx = this.ctx, real = reloj(), m = this._muestra;
      if (!m || m.ctx !== ctx || ctx.currentTime !== m.t) { this._muestra = { ctx, t: ctx.currentTime, real }; return false; }
      return m.t > 0 && real - m.real > VIGIA;
    },
    /** Cierra el contexto y abre otro. La música vuelve a empezar en el nuevo en cuanto suene. */
    _renacer() {
      const viejo = this.ctx;
      if (TD.music) TD.music.silence(); // sus nodos eran del contexto viejo
      if (this._vigia) { clearTimeout(this._vigia); this._vigia = null; }
      this.ctx = null; this.master = null;
      try { const p = viejo.close(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* ya estaba cerrado */ }
      if (this._crear()) this.unlock();
    },
    /** Al pasar a segundo plano: que no suene nada mientras no se ve. */
    suspend() {
      if (this._vigia) { clearTimeout(this._vigia); this._vigia = null; }
      if (this.ctx && this.ctx.state === 'running') {
        try { const p = this.ctx.suspend(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* nada */ }
      }
    },
    toggle() {
      this.enabled = !this.enabled;
      try { localStorage.setItem('nueveVidas.sound', this.enabled ? '1' : '0'); } catch (e) { /* sin almacenamiento */ }
      if (this.enabled) this.unlock();
      else if (TD.music) TD.music.silence();
      return this.enabled;
    },
    play(name) {
      if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const min = THROTTLE[name] || 0;
      if (min && this.last[name] != null && now - this.last[name] < min) return;
      this.last[name] = now;
      const fn = SOUNDS[name];
      if (fn) { try { fn(this.ctx, this.master, now); } catch (e) { /* un sonido fallido no debe romper el juego */ } }
    },
  };

  TD.audio = audio;
})();
