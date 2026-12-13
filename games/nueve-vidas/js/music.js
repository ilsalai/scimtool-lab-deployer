/* Nueve Vidas · música procedural con WebAudio (sin archivos).
 * Un secuenciador por pasos de semicorchea programa las notas con unos
 * instantes de adelanto. Cada estilo tiene tonalidad, progresión, tempo e
 * instrumentos; la intensidad (0 calma, 1 oleada, 2 jefe) suma capas.
 *
 * El motivo de la Rueda son nueve notas que suenan en todos los estilos: en
 * mayor del lado de los gatos, en menor del lado de los roedores. Es la misma
 * melodía desde los dos bandos, como las almas que la pelean. */
(function () {
  const TD = (globalThis.TD = globalThis.TD || {});

  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

  const SCALES = {
    major: [0, 2, 4, 5, 7, 9, 11],
    minor: [0, 2, 3, 5, 7, 8, 10],
    dorian: [0, 2, 3, 5, 7, 9, 10],
    mixolydian: [0, 2, 4, 5, 7, 9, 10],
  };

  /** Nueve grados de la escala: el motivo de la Rueda. */
  const RUEDA = [0, 2, 4, 5, 4, 2, 1, 0, 4];
  /** Dónde cae cada una de sus nueve notas dentro de dos compases (32 semicorcheas) y cuánto dura. */
  const RUEDA_AT = [0, 4, 8, 10, 12, 16, 20, 24, 28];
  const RUEDA_LEN = [4, 4, 2, 2, 4, 4, 4, 4, 4];

  /* Estilos.
   *  root: nota MIDI de la tónica; chords: grado (0-6) del acorde de cada compás;
   *  lead: instrumento de la melodía; bass: 'pulse' | 'walk' | 'syncopa' | 'drone';
   *  bright: apertura de los filtros (0 oscuro, 1 brillante). */
  const STYLES = {
    menu:     { bpm: 68, root: 52, scale: 'minor', chords: [0, 5, 2, 6], lead: 'bell', bass: 'drone', bright: 0.55 },
    gatos:    { bpm: 92, root: 50, scale: 'major', chords: [0, 5, 3, 4], lead: 'pluck', bass: 'walk', bright: 0.8 },
    roedores: { bpm: 104, root: 45, scale: 'dorian', chords: [0, 3, 6, 4], lead: 'marimba', bass: 'syncopa', bright: 0.75 },
    noche:    { bpm: 84, root: 47, scale: 'minor', chords: [0, 5, 3, 4], lead: 'pluck', bass: 'pulse', bright: 0.4 },
    invierno: { bpm: 76, root: 52, scale: 'minor', chords: [0, 3, 5, 4], lead: 'bell', bass: 'drone', bright: 0.45 },
    rueda:    { bpm: 60, root: 48, scale: 'minor', chords: [0, 5, 3, 4], lead: 'bell', bass: 'drone', bright: 0.35 },
  };

  /* -------------------------------------------------------- teoría mínima */
  function degreeToMidi(st, degree, octave = 0) {
    const sc = SCALES[st.scale];
    const o = Math.floor(degree / 7);
    const d = ((degree % 7) + 7) % 7;
    return st.root + sc[d] + 12 * (o + octave);
  }
  function chordMidis(st, chordDeg, octave = 0) {
    return [0, 2, 4].map((k) => degreeToMidi(st, chordDeg + k, octave));
  }

  /* ------------------------------------------------------- instrumentos */
  const noiseCache = new WeakMap();
  function noiseBuffer(ctx) {
    let b = noiseCache.get(ctx);
    if (!b) {
      b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.5), ctx.sampleRate);
      const d = b.getChannelData(0);
      let s = 12345;
      for (let i = 0; i < d.length; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; d[i] = (s / 0x3fffffff) - 1; }
      noiseCache.set(ctx, b);
    }
    return b;
  }

  function env(ctx, t, attack, peak, decay, end = 0.0001) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(end, t + attack + decay);
    return g;
  }

  function osc(ctx, type, f, t, stop) {
    const o = ctx.createOscillator();
    o.type = type; o.frequency.setValueAtTime(f, t);
    o.start(t); o.stop(stop);
    return o;
  }

  const VOICES = {
    /** Cuerda pulsada: triángulo con un armónico cuadrado que se apaga rápido. */
    pluck(ctx, out, f, t, dur, vel, st) {
      const end = t + dur * 1.6 + 0.05;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
      lp.frequency.setValueAtTime(900 + 2600 * st.bright, t); lp.frequency.exponentialRampToValueAtTime(380 + 400 * st.bright, t + dur);
      const g = env(ctx, t, 0.004, 0.32 * vel, dur * 1.5);
      osc(ctx, 'triangle', f, t, end).connect(lp);
      const o2 = osc(ctx, 'square', f * 2, t, end); const g2 = env(ctx, t, 0.002, 0.05 * vel, 0.08); o2.connect(g2); g2.connect(lp);
      lp.connect(g); g.connect(out);
    },
    /** Marimba: seno con un parcial agudo que muere enseguida. */
    marimba(ctx, out, f, t, dur, vel) {
      const end = t + 0.6;
      const g = env(ctx, t, 0.003, 0.34 * vel, 0.45);
      osc(ctx, 'sine', f, t, end).connect(g);
      const g2 = env(ctx, t, 0.002, 0.12 * vel, 0.06);
      osc(ctx, 'sine', f * 4, t, end).connect(g2); g2.connect(out);
      g.connect(out);
    },
    /** Campana: parciales inarmónicos con caída larga. */
    bell(ctx, out, f, t, dur, vel) {
      const end = t + 2.4;
      const g = env(ctx, t, 0.005, 0.2 * vel, 2.1);
      osc(ctx, 'sine', f, t, end).connect(g);
      const g2 = env(ctx, t, 0.004, 0.08 * vel, 1.2);
      osc(ctx, 'sine', f * 2.76, t, end).connect(g2); g2.connect(out);
      const g3 = env(ctx, t, 0.003, 0.04 * vel, 0.5);
      osc(ctx, 'sine', f * 5.4, t, end).connect(g3); g3.connect(out);
      g.connect(out);
    },
    /** Colchón: dos sierras desafinadas detrás de un pasabajos, entrada y salida lentas. */
    pad(ctx, out, f, t, dur, vel, st) {
      const end = t + dur + 0.9;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(420 + 900 * st.bright, t); lp.Q.value = 0.4;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.045 * vel, t + 0.45);
      g.gain.setValueAtTime(0.045 * vel, t + dur);
      g.gain.exponentialRampToValueAtTime(0.0001, end);
      for (const det of [-7, 7]) { const o = osc(ctx, 'sawtooth', f, t, end); o.detune.setValueAtTime(det, t); o.connect(lp); }
      lp.connect(g); g.connect(out);
    },
    bass(ctx, out, f, t, dur, vel) {
      const end = t + dur + 0.08;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(420, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.3 * vel, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.12 * vel, t + Math.min(dur, 0.25));
      g.gain.exponentialRampToValueAtTime(0.0001, end);
      osc(ctx, 'triangle', f, t, end).connect(lp);
      lp.connect(g); g.connect(out);
    },
    kick(ctx, out, t, vel) {
      const o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.13);
      const g = env(ctx, t, 0.002, 0.5 * vel, 0.24);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.3);
    },
    hat(ctx, out, t, vel) {
      const s = ctx.createBufferSource(); s.buffer = noiseBuffer(ctx);
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7000;
      const g = env(ctx, t, 0.001, 0.07 * vel, 0.04);
      s.connect(hp); hp.connect(g); g.connect(out); s.start(t, Math.random() * 0.4); s.stop(t + 0.06);
    },
    snare(ctx, out, t, vel) {
      const s = ctx.createBufferSource(); s.buffer = noiseBuffer(ctx);
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1900; bp.Q.value = 0.7;
      const g = env(ctx, t, 0.001, 0.16 * vel, 0.13);
      s.connect(bp); bp.connect(g); g.connect(out); s.start(t, Math.random() * 0.3); s.stop(t + 0.16);
      const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(190, t); o.frequency.exponentialRampToValueAtTime(120, t + 0.08);
      const g2 = env(ctx, t, 0.001, 0.09 * vel, 0.08); o.connect(g2); g2.connect(out); o.start(t); o.stop(t + 0.12);
    },
  };

  /* ----------------------------------------------------- composición */
  /** Variación de la frase: un paseo por las notas del acorde, determinista según el número de vuelta. */
  function variation(st, loop, bar0) {
    const rnd = TD.util.rng(0x9e37 + loop * 131 + bar0 * 17);
    const notes = [];
    let deg = 4;
    for (let s = 0; s < 32; s += 2) {
      if (rnd() < (s % 8 === 0 ? 0.92 : 0.5)) {
        const chord = st.chords[(bar0 + (s >> 4)) % 4];
        const tones = [chord, chord + 2, chord + 4, chord + 7];
        // se acerca a una nota del acorde, con pasos cortos
        const target = tones.reduce((best, x) => (Math.abs(x - deg) < Math.abs(best - deg) ? x : best), tones[0]);
        deg = rnd() < 0.7 ? target : deg + (rnd() < 0.5 ? 1 : -1);
        deg = Math.max(-1, Math.min(9, deg));
        notes.push({ at: s, deg, len: rnd() < 0.3 ? 4 : 2 });
      }
    }
    return notes;
  }

  /** Programa un paso (semicorchea) del estilo `st` en el instante `t`. */
  function scheduleStep(ctx, out, st, step, t, intensity) {
    const spb = 60 / st.bpm / 4; // segundos por semicorchea
    const bar = Math.floor(step / 16) % 4, s16 = step % 16, loop = Math.floor(step / 64);
    const chord = st.chords[bar];
    const v = VOICES;

    // colchón: un acorde por compás
    if (s16 === 0) for (const m of chordMidis(st, chord, 0)) v.pad(ctx, out, mtof(m), t, spb * 16, intensity >= 1 ? 0.9 : 1, st);

    // bajo
    const root = mtof(degreeToMidi(st, chord, -1));
    const fifth = mtof(degreeToMidi(st, chord + 4, -1));
    if (st.bass === 'drone') { if (s16 === 0) v.bass(ctx, out, root, t, spb * 15, 0.8); }
    else if (st.bass === 'walk') {
      if (s16 === 0 || s16 === 8) v.bass(ctx, out, root, t, spb * 6, 1);
      if (intensity >= 1 && s16 === 14) v.bass(ctx, out, fifth, t, spb * 2, 0.8);
    } else if (st.bass === 'syncopa') {
      if (s16 === 0 || s16 === 6 || s16 === 10) v.bass(ctx, out, s16 === 6 ? fifth : root, t, spb * 3, 1);
    } else if (s16 % 4 === 0) v.bass(ctx, out, root, t, spb * 3, intensity >= 1 ? 1 : 0.7);

    // melodía: frase A = la Rueda, frase B = variación
    const phraseStep = step % 32, phraseIdx = Math.floor(step / 32) % 2;
    const lead = v[st.lead];
    const leadVel = intensity >= 1 ? 1 : 0.75;
    if (intensity >= 1 || loop % 2 === 0 || phraseIdx === 0) {
      if (phraseIdx === 0) {
        const i = RUEDA_AT.indexOf(phraseStep);
        if (i >= 0) {
          const m = degreeToMidi(st, RUEDA[i], 1);
          lead(ctx, out, mtof(m), t, spb * RUEDA_LEN[i], leadVel, st);
          if (intensity >= 2) lead(ctx, out, mtof(m + 12), t, spb * RUEDA_LEN[i], 0.4, st);
        }
      } else {
        for (const n of variation(st, loop, bar - (bar % 2))) {
          if (n.at === phraseStep) lead(ctx, out, mtof(degreeToMidi(st, n.deg, 1)), t, spb * n.len, leadVel * 0.85, st);
        }
      }
    }

    // percusión, solo con oleada
    if (intensity >= 1) {
      if (s16 === 0 || s16 === 8 || (st.bass === 'syncopa' && s16 === 10)) v.kick(ctx, out, t, 1);
      if (s16 % 2 === 0) v.hat(ctx, out, t, s16 % 4 === 0 ? 1 : 0.6);
      if (intensity >= 2) {
        if (s16 === 4 || s16 === 12) v.snare(ctx, out, t, 1);
        if (s16 % 2 === 1) v.hat(ctx, out, t, 0.45);
      }
    }
  }

  /* --------------------------------------------------------- reproductor */
  const LOOKAHEAD = 0.18;
  const KEY = 'nueveVidas.music';

  const music = {
    enabled: (() => { try { return localStorage.getItem(KEY) !== '0'; } catch (e) { return true; } })(),
    styleId: null,
    intensity: 0,
    step: 0,
    nextTime: 0,
    bus: null,
    timer: null,
    STYLES, RUEDA,

    /** Elige qué suena. Cambiar de estilo hace un fundido corto; repetir el mismo no hace nada. */
    play(styleId, intensity = this.intensity) {
      if (!STYLES[styleId]) styleId = 'menu';
      this.intensity = intensity;
      if (this.styleId === styleId && this.bus) return;
      this.styleId = styleId;
      this._restart();
    },
    setIntensity(n) { this.intensity = Math.max(0, Math.min(2, n | 0)); },
    toggle() {
      this.enabled = !this.enabled;
      try { localStorage.setItem(KEY, this.enabled ? '1' : '0'); } catch (e) { /* sin almacenamiento */ }
      if (this.enabled) this._restart(); else this._fadeOut();
      return this.enabled;
    },
    /** Se llama cuando el audio queda desbloqueado por un gesto del jugador. */
    resume() { if (this.enabled && this.styleId && !this.bus) this._restart(); },
    /** Corta la música sin cambiar la preferencia (por ejemplo, al silenciar todo el sonido). */
    silence() { this._fadeOut(); },

    _ctx() { const a = TD.audio; return a && a.ctx && a.ctx.state === 'running' && a.enabled ? a.ctx : null; },
    _fadeOut() {
      const ctx = TD.audio && TD.audio.ctx;
      if (this.bus && ctx) {
        const g = this.bus.gain, now = ctx.currentTime;
        g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(0.0001, now + 1.2);
        const old = this.bus; setTimeout(() => { try { old.disconnect(); } catch (e) { /* ya desconectado */ } }, 1500);
      }
      this.bus = null;
      if (this.timer) { clearInterval(this.timer); this.timer = null; }
    },
    _restart() {
      this._fadeOut();
      const ctx = this._ctx();
      if (!ctx || !this.enabled || !this.styleId) return;
      const bus = ctx.createGain();
      bus.gain.setValueAtTime(0.0001, ctx.currentTime);
      bus.gain.linearRampToValueAtTime(0.55, ctx.currentTime + 1.5);
      bus.connect(TD.audio.master);
      this.bus = bus;
      this.step = 0;
      this.nextTime = ctx.currentTime + 0.1;
      this.timer = setInterval(() => this._tick(), 40);
    },
    _tick() {
      const ctx = this._ctx();
      if (!ctx || !this.bus) return;
      const st = STYLES[this.styleId];
      const spb = 60 / st.bpm / 4;
      // si la pestaña estuvo dormida, no se intenta recuperar lo perdido
      if (this.nextTime < ctx.currentTime - 0.5) this.nextTime = ctx.currentTime + 0.05;
      while (this.nextTime < ctx.currentTime + LOOKAHEAD) {
        try { scheduleStep(ctx, this.bus, st, this.step, this.nextTime, this.intensity); } catch (e) { /* una nota fallida no debe parar la música */ }
        this.step++;
        this.nextTime += spb;
      }
    },

    /** Para pruebas: programa `seconds` de un estilo en cualquier contexto (por ejemplo, un OfflineAudioContext). */
    renderInto(ctx, out, styleId, intensity, seconds) {
      const st = STYLES[styleId];
      const spb = 60 / st.bpm / 4;
      for (let step = 0, t = 0.05; t < seconds; step++, t += spb) {
        scheduleStep(ctx, out, st, step, t, typeof intensity === 'function' ? intensity(t) : intensity);
      }
    },
  };

  TD.music = music;
})();
