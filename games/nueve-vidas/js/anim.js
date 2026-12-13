/* Nueve Vidas · animación de combate.
 * Lo que hace que un golpe se sienta: la anticipación antes de disparar, el
 * salto del cuerpo a cuerpo con su zarpazo, el estampón de la catapulta, el
 * retroceso del que recibe, la sacudida de la pantalla y una pausa de impacto
 * de unas centésimas de segundo.
 *
 * Todo es visual. El motor solo deja pistas: tw.engaged (está por atacar),
 * tw.anim (1 → 0 tras atacar), tw.leapX/Y (a dónde saltó), e.hitFlash,
 * e.hitFrom*, e.hitPower y los efectos de game.effects. */
(function () {
  const TD = (globalThis.TD = globalThis.TD || {});
  const TILE = TD.TILE, ART = TD.ART, S = ART / TILE, TAU = Math.PI * 2;
  const { clamp } = TD.util;
  const { hash2 } = TD.px;
  const SPR = TD.sprites;

  /* ------------------------------------------------ ajustes del jugador */
  const SHAKE_KEY = 'nueveVidas.shake';
  function reducedMotion() { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  function loadShake() {
    try { const v = localStorage.getItem(SHAKE_KEY); if (v === '0' || v === '1') return v === '1'; } catch (e) { /* sin almacenamiento */ }
    return !reducedMotion();
  }
  const settings = { shake: loadShake() };
  function setShake(on) { settings.shake = !!on; try { localStorage.setItem(SHAKE_KEY, on ? '1' : '0'); } catch (e) { /* sin almacenamiento */ } }

  /* -------------------------------------- sacudida y pausa de impacto */
  // Van en tiempo real (no en tiempo de juego): siguen corriendo durante la pausa de impacto.
  const now = () => (globalThis.performance ? performance.now() : Date.now()) / 1000;
  const jolt = { amp: 0, dur: 1, until: 0, freezeUntil: 0, lastFreeze: -9, lastHit: -9, lastAmp: 0 };

  /** Sacude el tablero `amp` píxeles de arte durante `dur` segundos (si el jugador no la apagó).
   *  Los golpes corrientes (menos de 2.5) van con mesura: uno cada 0.35 s como mucho, salvo que llegue
   *  uno más fuerte, y duran menos cuanto más rápido corre la partida. Si no, a ×3 sería un temblor
   *  continuo. Lo que de verdad pesa (una fuga, la caída de un jefe) pasa siempre. */
  function shake(amp, dur = 0.22, speed = 1) {
    if (!settings.shake) return;
    const n = now(), left = n < jolt.until ? jolt.amp * ((jolt.until - n) / jolt.dur) ** 2 : 0;
    if (amp < left) return;
    if (amp < 2.5) {
      if (n - jolt.lastHit < 0.35 && amp <= jolt.lastAmp) return;
      jolt.lastHit = n; jolt.lastAmp = amp; dur /= Math.max(1, speed);
    }
    jolt.amp = amp; jolt.dur = dur; jolt.until = n + dur;
  }
  /** Desplazamiento de este cuadro, en píxeles de arte enteros (o null). */
  function shakeOffset() {
    const n = now();
    if (n >= jolt.until) return null;
    const f = ((jolt.until - n) / jolt.dur) ** 2, a = jolt.amp * f;
    // vaivén rápido y que se apaga: se lee como golpe, no como temblor
    return [Math.round(Math.sin(n * 97) * a), Math.round(Math.cos(n * 71) * a * 0.6)];
  }
  /** Congela el juego `sec` segundos. Nunca dos seguidas: el combate no debe sentirse lento. */
  function freeze(sec, speed = 1) {
    if (!settings.shake || speed >= 3) return;
    const n = now();
    if (n - jolt.lastFreeze < 0.4) return;
    jolt.lastFreeze = n;
    jolt.freezeUntil = Math.max(jolt.freezeUntil, n + sec / speed);
  }
  const frozen = () => now() < jolt.freezeUntil;
  /** Golpe seco en la mano (donde el aparato vibra): solo para lo que de verdad pesa. */
  function thump(ms = 18) {
    if (!settings.shake) return;
    try {
      // En la app vibra el motor háptico del teléfono, con su propia mesura (js/nativo.js); en la web, el navegador.
      if (TD.nativo && TD.nativo.activo) TD.nativo.vibrar(ms > 25 ? 'fuerte' : 'medio');
      else if (globalThis.navigator && navigator.vibrate) navigator.vibrate(ms);
    } catch (e) { /* sin vibración */ }
  }

  /* ------------------------------------------------------ curvas */
  const easeOut = (x) => 1 - (1 - x) * (1 - x);
  const easeInOut = (x) => (x < 0.5 ? 2 * x * x : 1 - ((-2 * x + 2) ** 2) / 2);

  /* ------------------------------------------- postura de una unidad */
  const memos = new WeakMap();
  function memo(r, tw) {
    let m = memos.get(tw);
    if (!m || m.r !== r) { m = { r, born: r.t, level: tw.level, lvT: -9 }; memos.set(tw, m); }
    if (m.level !== tw.level) { m.level = tw.level; m.lvT = r.t; }
    return m;
  }

  /** Qué cuadro mostrar y dónde: salto, retroceso, caída al construir, brinco al mejorar.
   *  dx, dy: desplazamiento del cuerpo (px de arte); arc: altura del salto (ya incluida en dy);
   *  lift: 0 en el asiento, 1 en el suelo junto al enemigo; sx, sy: estirar y aplastar; flash: destello blanco. */
  function towerPose(r, tw, t) {
    const def = tw.def, m = memo(r, tw);
    let state = 'idle', dx = 0, dy = 0, arc = 0, lift = 0, sx = 1, sy = 1, flash = 0, dip = 0, sway = 0;

    if (def.attack === 'melee' && tw.anim > 0) {
      // Salto: sale en arco, cae sobre el enemigo, aguanta el zarpazo y vuelve a su roca.
      const ph = 1 - tw.anim; // 0 → 1 en un tercio de segundo
      const vx = (tw.leapX - tw.x) * S, vy = (tw.leapY - tw.y) * S, d = Math.hypot(vx, vy) || 1;
      const reach = Math.max(0, Math.min(d - 7, 30)) / d; // aterriza justo delante
      let k;
      if (ph < 0.27) { const u = ph / 0.27; k = easeOut(u); arc = Math.sin(u * Math.PI) * 8; sx = 0.92; sy = 1.1; }
      else if (ph < 0.46) { k = 1; const u = (ph - 0.27) / 0.19; sx = 1.12 - 0.12 * u; sy = 0.86 + 0.14 * u; }
      else { const u = (ph - 0.46) / 0.54; k = 1 - easeInOut(u); arc = Math.sin(u * Math.PI) * 6; }
      state = ph < 0.75 ? 'pounce' : 'windup';
      lift = k; dx = vx * reach * k; dy = vy * reach * k - arc;
    } else if (tw.anim > 0.55) {
      state = 'strike';
      const rec = (tw.anim - 0.55) / 0.45; // retroceso de un píxel y un leve aplastón
      if (def.base !== 'catapult') dx = -(tw.facing < 0 ? -1 : 1) * Math.round(rec);
      sx = 1 + 0.06 * rec; sy = 1 - 0.06 * rec;
    } else if (tw.engaged) state = 'windup';
    else if (def.attack === 'heat' && !tw.lit) state = 'windup'; // apagada: con la herramienta en alto, a ver si vuelve a prender

    if (r.game.state === 'victory' && state !== 'pounce') {
      // Ganaron: brincan con los brazos en alto, cada una con su equipo (js/poses.js → 'cheer').
      const hop = Math.abs(Math.sin(t * 7 + tw.seed * 3));
      state = hop > 0.25 ? 'cheer' : 'idle';
      dy -= hop * 5;
      sx *= 1 - 0.05 * hop; sy *= 1 + 0.07 * hop; // se estiran al subir
    }
    if (state === 'idle') {
      dip = Math.floor(t * 1.4 + tw.seed) % 2;
      sway = [0, 1, 0, -1][Math.floor(t * 1.1 + tw.seed * 0.7) % 4];
      if (((t * 0.6 + tw.seed * 1.7) % 3.9) < 0.14) state = 'blink';
    }

    // Recién construida: cae desde arriba y se aplasta al tocar el asiento.
    const age = r.t - m.born;
    if (age < 0.42) {
      const p = age / 0.42;
      if (p < 0.55) dy -= (1 - easeOut(p / 0.55)) * 22;
      else { const u = (p - 0.55) / 0.45; sx *= 1 + 0.16 * (1 - u); sy *= 1 - 0.18 * (1 - u); }
    }
    // Recién mejorada: brinca y destella.
    const up = r.t - m.lvT;
    if (up < 0.4) {
      const u = up / 0.4;
      dy -= Math.sin(u * Math.PI) * 5;
      flash = Math.max(flash, 1 - u * 1.6);
    }

    // El asiento de las que dan calor es su fuego: tres cuadros de llama (al rojo vivo en el nivel 3,
    // con la brasa que la nieve no apaga), o las brasas frías si la nieve lo apagó.
    const heat = def.attack === 'heat';
    const fr = heat ? (tw.lit ? (tw.stats.ember ? 'e' : '') + (Math.floor(t * 8 + tw.seed) % 3) : 'off') : def.base === 'catapult' && tw.anim > 0.45 ? 1 : 0;
    const base = SPR.baseSprite(def.base, fr);
    const unit = TD.poses.unit(def, tw.level, state, dip, sway);
    const flip = tw.facing < 0 && def.base !== 'catapult' && !heat; // el fuego queda siempre a su derecha
    return { base, unit, flip, state, dx, dy, arc, lift, sx, sy, flash: Math.max(0, flash) };
  }

  /** De dónde sale el disparo de esta unidad, en píxeles de arte del tablero. */
  function muzzle(tw) {
    const def = tw.def, ax = Math.round(tw.x * S), ay = Math.round(tw.y * S) + 9;
    const base = SPR.baseSprite(def.base, 1);
    if (def.base === 'catapult') return { x: ax + 6, y: ay - 18 };
    const spr = TD.poses.unit(def, tw.level, 'strike');
    const tip = spr.tip || [0, -14], flip = tw.facing < 0;
    return { x: ax + base.seatX + (flip ? -tip[0] : tip[0]), y: ay + base.seatY + tip[1] };
  }

  /* ------------------------------------------------ reacción al golpe */
  const STILL = { dx: 0, dy: 0, sx: 1, sy: 1 };
  /** Retroceso y aplastón del enemigo golpeado. */
  function enemyKick(e) {
    if (!(e.hitFlash > 0) || e.hitFromX == null) return STILL;
    const f = clamp(e.hitFlash / 0.12, 0, 1), pw = e.hitPower || 0.3, heavy = e.def.boss ? 0.35 : 1;
    const vx = e.x - e.hitFromX, vy = e.y - e.hitFromY, d = Math.hypot(vx, vy) || 1;
    const a = (1 + 3.2 * pw) * f * f * heavy;
    return { dx: Math.round((vx / d) * a), dy: Math.round((vy / d) * a * 0.6), sx: 1 + 0.14 * f * pw * heavy, sy: 1 - 0.16 * f * pw * heavy };
  }

  /* ------------------------------------------------- pinceles de píxel */
  function dotter(ctx, ax, ay) {
    return (x, y, s, color) => { ctx.fillStyle = color; ctx.fillRect(Math.round(ax + x - s / 2), Math.round(ay + y - s / 2), s, s); };
  }
  /** Trazo grueso y afilado en las puntas a lo largo de una Bézier cuadrática. */
  function stroke(dot, x0, y0, cx, cy, x1, y1, upto, wMax, core, edge) {
    const n = 22, last = Math.round(n * upto);
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i <= last; i++) {
      const u = i / n, v = 1 - u;
      const x = v * v * x0 + 2 * v * u * cx + u * u * x1, y = v * v * y0 + 2 * v * u * cy + u * u * y1;
      const w = Math.max(1, Math.round(wMax * Math.sin(Math.PI * Math.min(1, u * 1.05))));
      if (pass === 0) dot(x, y, w + 2, edge); else dot(x, y, w, core);
    }
  }

  /** Lo que sale del arma en el momento del disparo: ondas, soplido, chasquido, polvo. */
  function launch(r, ctx, tw, st, ux, uy) {
    if (tw.anim <= 0.4 || st.state === 'pounce' || st.state === 'cheer') return;
    const gear = (tw.def.art || {}).gear, p = 1 - (tw.anim - 0.4) / 0.6; // 0 → 1
    const tip = st.unit.tip;
    r.artT(ctx);
    if (gear === 'catapulta') { // polvo a los pies de la catapulta
      const dot = dotter(ctx, Math.round(tw.x * S) + 4, Math.round(tw.y * S) + 9);
      ctx.globalAlpha = 1 - p;
      for (let i = 0; i < 6; i++) { const a = Math.PI + (i / 5) * Math.PI; dot(Math.cos(a) * (4 + 8 * p), Math.sin(a) * 2 * p - 1, 2, i % 2 ? '#d8c8a8' : '#b8a888'); }
      ctx.globalAlpha = 1;
      return;
    }
    if (!tip) return;
    const dir = st.flip ? -1 : 1, x = ux + dir * tip[0], y = uy + tip[1];
    const dot = dotter(ctx, x, y);
    ctx.globalAlpha = 1 - p * p;
    if (gear === 'megafono' || gear === 'silbato') {
      // ondas de sonido: tres arcos que se abren hacia adelante
      const col = gear === 'silbato' ? '#ffe37a' : '#ffffff';
      for (let k = 0; k < 3; k++) {
        const rad = 3 + k * 4 + p * 7;
        for (let a = -0.9; a <= 0.9; a += 0.3) dot(dir * Math.cos(a) * rad, Math.sin(a) * rad * 1.1, k === 0 ? 2 : 1, col);
      }
    } else if (gear === 'cerbatana' || gear === 'pajita') {
      for (let i = 0; i < 4; i++) dot(dir * (2 + p * 6 + i * 1.5), (i % 2 ? -1 : 1) * (1 + p * 3), 2, i % 2 ? '#e8e4dc' : '#c8c2b6');
    } else if (gear === 'honda') {
      dot(dir * 1, -1, 3, '#ffffff'); dot(dir * (3 + p * 4), -2 - p * 2, 1, '#fff3b0'); dot(dir * (3 + p * 4), 1 + p * 2, 1, '#fff3b0');
    }
    ctx.globalAlpha = 1;
  }

  /* ------------------------------------------- estelas de proyectiles */
  /** Posición dibujada del proyectil: arranca en el arma y se suma a su trayectoria real. */
  function projectilePos(r, p) {
    let ax = p.x * S, ay = p.y * S;
    if (p._mx === undefined) {
      const m = p.tower ? muzzle(p.tower) : { x: ax, y: ay };
      p._mx = m.x - ax; p._my = m.y - ay;
    }
    const f = clamp(1 - (p.travel * S) / 14, 0, 1);
    return { x: ax + p._mx * f, y: ay + p._my * f };
  }
  function trail(r, ctx, p, x, y) {
    const vx = p.tx - p.x, vy = p.ty - p.y, d = Math.hypot(vx, vy) || 1, ux = vx / d, uy = vy / d;
    r.artT(ctx);
    const dot = dotter(ctx, x, y);
    if (p.kind === 'dardo') {
      ctx.globalAlpha = 0.85;
      for (let i = 1; i <= 7; i++) { ctx.globalAlpha = 0.8 * (1 - i / 8); dot(-ux * i * 1.3, -uy * i * 1.3, 1, '#ffffff'); }
    } else if (!p.lob) {
      for (let i = 1; i <= 3; i++) { ctx.globalAlpha = 0.5 * (1 - i / 4); dot(-ux * i * 2.6, -uy * i * 2.6, 2, p.kind === 'bellota' ? '#e6c08a' : '#e8e8e8'); }
    }
    ctx.globalAlpha = 1;
  }
  /** Rastro de olor de las municiones podridas (sardinas pasadas, nueces viejas). */
  function stink(r, ctx, p, x, y, t) {
    r.artT(ctx);
    const dot = dotter(ctx, x, y), col = p.kind === 'nuez' ? '#a08a5a' : '#a8d070';
    for (let i = 0; i < 3; i++) {
      ctx.globalAlpha = 0.45 - i * 0.12;
      dot(Math.sin(t * 7 + i * 2) * 2 - (p.tx > p.x ? 1 : -1) * (3 + i * 3), 2 + i * 2, 2, col);
    }
    ctx.globalAlpha = 1;
  }

  /* ---------------------------------------------------------- efectos */
  /** Dibuja los efectos de combate. Devuelve false si el tipo no es suyo. */
  function drawEffect(r, ctx, fx) {
    const p = clamp(fx.age / fx.life, 0, 1);
    const ax = fx.x * S, ay = fx.y * S;
    const dot = dotter(ctx, ax, ay);
    switch (fx.type) {
      case 'slash': { // el zarpazo: tres arañazos que se trazan en un instante y se apagan
        const dir = fx.dir || 1, sweep = clamp(p / 0.28, 0, 1), fade = p < 0.28 ? 1 : 1 - (p - 0.28) / 0.72;
        if (p < 0.18) { // destello del impacto
          ctx.globalAlpha = 1 - p / 0.18;
          for (let i = -9; i <= 9; i++) { const w = Math.abs(i) < 3 ? 3 : Math.abs(i) < 6 ? 2 : 1; dot(i, -7, w, '#ffffff'); dot(0, -7 + i, w, '#ffffff'); }
          for (let i = -4; i <= 4; i++) { dot(i, -7 + i, 1, '#fff3b0'); dot(i, -7 - i, 1, '#fff3b0'); }
        }
        ctx.globalAlpha = fade;
        if (fx.faction === 'roedores') { // púas: un erizo de líneas que se clavan
          for (let i = 0; i < 9; i++) {
            const a = (i / 9) * TAU + 0.3, len = 4 + 9 * easeOut(sweep);
            for (let k = 2; k < len; k++) dot(Math.cos(a) * k, -6 + Math.sin(a) * k * 0.8, k > len - 3 ? 1 : 2, k > len - 3 ? '#fff6e0' : '#e6d9be');
          }
        } else {
          const nx = -0.62, ny = 0.78; // perpendicular al trazo
          for (let c = -1; c <= 1; c++) {
            const o = c * 5;
            stroke(dot, (-15 + o * nx) * dir, -23 + o * ny, (7 + o * nx) * dir, -19 + o * ny, (15 + o * nx) * dir, 4 + o * ny,
              sweep, 3 * fade + 0.8, '#ffffff', fx.faction === 'gatos' ? '#ff9d2e' : '#9fe36b');
          }
        }
        // pelos y polvo que salen volando hacia adelante
        ctx.globalAlpha = 1 - p;
        for (let i = 0; i < 7; i++) {
          const h = hash2(i, Math.round(fx.x), 31), a = -0.9 + h * 1.8;
          dot((fx.dir || 1) * Math.cos(a) * (5 + 16 * p), -6 + Math.sin(a) * 10 * p + 14 * p * p, i % 3 ? 1 : 2, i % 2 ? '#f4efe2' : '#cfc7b6');
        }
        ctx.globalAlpha = 1;
        return true;
      }
      case 'splash': { // el estampón: destello, onda en el suelo, polvo y esquirlas
        const rad = fx.radius * S, nut = fx.kind === 'nuez';
        const bits = nut ? ['#7a4f28', '#c89a5e'] : ['#9fb6c4', '#eef6ff'], dust = nut ? '#cdb48a' : '#c9dc7a';
        if (p < 0.2) {
          ctx.globalAlpha = 1 - p / 0.2;
          ctx.fillStyle = '#fff6d0'; ctx.beginPath(); ctx.ellipse(ax, ay - 2, rad * 0.55, rad * 0.34, 0, 0, TAU); ctx.fill();
        }
        const w = rad * (0.3 + 0.95 * easeOut(p));
        ctx.globalAlpha = (1 - p) * 0.95; ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(ax, ay, w, w * 0.45, 0, 0, TAU); ctx.stroke();
        ctx.globalAlpha = (1 - p) * 0.5; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(ax, ay, w * 0.7, w * 0.3, 0, 0, TAU); ctx.stroke();
        for (let i = 0; i < 12; i++) { // nube de polvo baja: bolas que se abren, suben un poco y se deshacen
          const h = hash2(i, Math.round(fx.x), 23), a = (i / 12) * TAU + h * 0.5, d = rad * (0.2 + 0.75 * easeOut(p));
          const rr = (2.5 + h * 3) * (1 - p * 0.5);
          ctx.globalAlpha = (1 - p) * 0.75;
          ctx.fillStyle = i % 3 ? dust : '#f2ead8';
          ctx.beginPath(); ctx.arc(Math.round(ax + Math.cos(a) * d), Math.round(ay + Math.sin(a) * d * 0.42 - 5 * p - h * 3 * p), rr, 0, TAU); ctx.fill();
        }
        ctx.globalAlpha = 1 - p * p;
        for (let i = 0; i < 12; i++) { // esquirlas en parábola
          const h = hash2(i, Math.round(fx.x * 3 + fx.y), 17), a = (i / 12) * TAU + h;
          const v = 10 + h * 14, x = Math.cos(a) * v * p * 1.3, y = Math.sin(a) * v * 0.45 * p - (26 * p - 34 * p * p) * (0.6 + h);
          dot(x, y - 2, i % 3 ? 2 : 1, bits[i % 2]);
        }
        ctx.globalAlpha = 1;
        return true;
      }
      case 'hit': { // impacto de proyectil
        const big = fx.kind === 'dardo';
        ctx.globalAlpha = 1 - p;
        const n = big ? 8 : 5, rr = (big ? 3 : 2) + p * (big ? 9 : 6);
        for (let i = 0; i < n; i++) { const a = (i / n) * TAU + 0.4; dot(Math.cos(a) * rr, -5 + Math.sin(a) * rr, big && i % 2 ? 1 : 2, '#ffffff'); }
        if (p < 0.4) { dot(0, -5, big ? 4 : 3, '#fff3b0'); if (big) for (let i = -5; i <= 5; i++) dot(i * 1.4, -5, 1, '#ffd0e0'); }
        if (!big) for (let i = 0; i < 2; i++) dot((i ? 3 : -3) + (i ? 2 : -2) * p, -5 + 12 * p * p, 1, fx.kind === 'bellota' ? '#a86b34' : '#a7adb3');
        ctx.globalAlpha = 1;
        return true;
      }
      case 'ko': { // el caído sale despedido en contra del golpe, girando, y se desvanece
        if (fx.hidden) return true;
        // Sale volando tal como iba vestido: mismo casco, misma bufanda, mismo saco.
        const def = TD.enemies && TD.enemies[fx.enemy];
        let look = fx.look, spr;
        if (def && TD.walkers) spr = TD.walkers.sprite(def, 1, look, !!fx.loot || !!fx.snow);
        else { if (fx.loot && SPR.SPECIES[look + '_loot']) look += '_loot'; spr = SPR.walkSprite(look, 1); }
        if (fx.age < 0) { // el zarpazo que lo mató aún no cae: sigue en pie un instante
          r.blit(ctx, spr.cv, spr, Math.round(ax), Math.round(ay) + 5, fx.face < 0);
          return true;
        }
        let vx = fx.fromX != null ? fx.x - fx.fromX : -fx.face, vy = fx.fromY != null ? fx.y - fx.fromY : 0;
        const d = Math.hypot(vx, vy) || 1; vx /= d; vy /= d;
        const far = (fx.boss ? 5 : 18) * easeOut(p), up = Math.sin(p * Math.PI) * (fx.boss ? 3 : 13);
        const x = Math.round(ax + vx * far), y = Math.round(ay + 5 + vy * far * 0.5 - up);
        const K = r.K, piv = 8;
        ctx.globalAlpha = p < 0.55 ? 1 : 1 - (p - 0.55) / 0.45;
        ctx.setTransform(K, 0, 0, K, (x + r.ox) * K, (y - piv + r.oy) * K);
        ctx.rotate((vx >= 0 ? 1 : -1) * p * (fx.boss ? 0.45 : 2.8));
        ctx.scale(fx.face < 0 ? -1 : 1, 1);
        ctx.drawImage(spr.cv, -spr.ox, -spr.oy + piv);
        if (p < 0.3) { ctx.globalAlpha = 1 - p / 0.3; ctx.drawImage(SPR.mask(spr, 'white', 0xffffffff), -spr.ox, -spr.oy + piv); }
        // estrellitas del golpe
        r.artT(ctx);
        ctx.globalAlpha = 1 - p;
        for (let i = 0; i < 3; i++) {
          const a = p * 9 + i * 2.1;
          dot(vx * far + Math.cos(a) * 7, -16 - up + Math.sin(a) * 3, 2, i % 2 ? '#fff3b0' : '#f1c74c');
        }
        ctx.globalAlpha = 1;
        return true;
      }
      case 'sparkle': { // brillos dorados al mejorar
        for (let i = 0; i < 10; i++) {
          const h = hash2(i, Math.round(fx.x), 5), x = (h - 0.5) * 22, y = -4 - p * (14 + h * 12) - i % 3 * 3;
          ctx.globalAlpha = (1 - p) * (0.6 + 0.4 * Math.sin(p * 20 + i));
          dot(x, y, 1, '#fff3b0'); if (i % 3 === 0) { dot(x - 1, y, 1, '#f1c74c'); dot(x + 1, y, 1, '#f1c74c'); dot(x, y - 1, 1, '#f1c74c'); dot(x, y + 1, 1, '#f1c74c'); }
        }
        ctx.globalAlpha = 1;
        return true;
      }
      default: return false;
    }
  }

  /* ------------------------------------------------- manchas y viñetas */
  /** Mancha que deja un estampón en el suelo y que se va borrando. */
  function drawMark(ctx, fx, S) {
    const p = clamp(fx.age / fx.life, 0, 1), ax = fx.x * S, ay = fx.y * S, rad = fx.radius * S;
    const col = fx.kind === 'nuez' ? '58,40,22' : '74,92,40';
    ctx.globalAlpha = 0.55 * (1 - p * p);
    for (let i = 0; i < 9; i++) {
      const h = hash2(i, Math.round(fx.x + fx.y), 7), a = (i / 9) * TAU + h, d = rad * (0.15 + 0.5 * h);
      ctx.fillStyle = `rgb(${col})`;
      ctx.beginPath(); ctx.ellipse(Math.round(ax + Math.cos(a) * d), Math.round(ay + Math.sin(a) * d * 0.45), 2.5 + h * 3.5, 1.2 + h * 1.8, 0, 0, TAU); ctx.fill();
    }
    ctx.beginPath(); ctx.ellipse(Math.round(ax), Math.round(ay), rad * 0.32, rad * 0.15, 0, 0, TAU); ctx.fill();
  }

  // Viñetas de cómic para los golpes grandes. Pocas: una a la vez, para que no ensucien.
  const powAt = new WeakMap(); // por partida, en tiempo de juego
  const POW_WORDS = { gatos: ['¡ZAS!', '¡ZAAS!'], roedores: ['¡PAF!', '¡CRAC!'], sardina: ['¡PLAF!', '¡SPLASH!'], nuez: ['¡CRAC!', '¡PUM!'], jefe: ['¡KAPUM!'] };
  function pow(game, x, y, kind) {
    const n = game.time || 0, last = powAt.get(game);
    if (kind !== 'jefe' && last != null && n - last < 0.8) return;
    powAt.set(game, n);
    const words = POW_WORDS[kind] || POW_WORDS.gatos;
    const word = words[Math.floor(Math.random() * words.length)];
    // Arriba y a un lado del golpe, para no tapar el zarpazo ni al que lo recibe.
    game.addEffect({ type: 'pow', x: x + (kind === 'jefe' ? 0 : 14), y: y - 30, text: word, kind, life: kind === 'jefe' ? 0.9 : 0.5, tilt: (Math.random() - 0.5) * 0.3 });
  }
  /** Estrella dentada con la palabra, nítida (se dibuja en píxeles de pantalla). */
  function drawPow(ctx, fx, x, y, K) {
    const p = clamp(fx.age / fx.life, 0, 1);
    const pop = p < 0.18 ? 0.5 + (p / 0.18) * 0.7 : p < 0.3 ? 1.2 - ((p - 0.18) / 0.12) * 0.2 : 1;
    const big = fx.kind === 'jefe' ? 1.5 : 1, r = 9.5 * K * pop * big;
    ctx.setTransform(1, 0, 0, 1, x, y - p * 6 * K);
    ctx.rotate(fx.tilt || 0);
    ctx.globalAlpha = p > 0.75 ? 1 - (p - 0.75) / 0.25 : 1;
    const fill = fx.kind === 'sardina' ? '#d9f27a' : fx.kind === 'roedores' || fx.kind === 'nuez' ? '#ffd45a' : '#ffe14a';
    ctx.beginPath();
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * TAU, rr = i % 2 ? r * 0.62 : r * (0.95 + 0.12 * Math.sin(i * 7.3));
      ctx.lineTo(Math.cos(a) * rr * 1.35, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.lineWidth = 1.6 * K; ctx.strokeStyle = '#2a1018'; ctx.fillStyle = fill;
    ctx.fill(); ctx.stroke();
    ctx.font = `900 ${Math.round(6.2 * K * pop * big)}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 1.4 * K; ctx.strokeStyle = '#2a1018'; ctx.strokeText(fx.text, 0, K * 0.4);
    ctx.fillStyle = fx.kind === 'sardina' ? '#3f6a1a' : '#c8202f'; ctx.fillText(fx.text, 0, K * 0.4);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1;
  }

  TD.anim = { settings, setShake, shake, shakeOffset, freeze, frozen, thump, towerPose, muzzle, enemyKick, launch, projectilePos, trail, stink, drawEffect, drawMark, pow, drawPow };
})();
