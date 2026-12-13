/* Nueve Vidas · escenas de los menús.
 * Detrás de cada pantalla hay un telón de pixel art pintado por código:
 *   - el diorama del título: el muro, la base del bando, los suyos en primer
 *     plano y los otros asomando; al atardecer si eres gato, de noche si eres roedor;
 *   - la Rueda: el molino a orillas del río, con su esfera de dos mitades
 *     (gato y roedor) y nueve faroles, uno por oportunidad;
 *   - el sendero del mapa de niveles.
 * Los telones se dibujan en pequeño (unos 320×200 píxeles de arte) y el CSS los
 * amplía por un factor entero. Se animan a diez cuadros por segundo con un
 * único temporizador, que se detiene al cerrar la pantalla, al ocultarse la
 * página o si el sistema pide menos movimiento. */
(function () {
  const TD = (globalThis.TD = globalThis.TD || {});
  const { Px, hex, tone, mix, hash2, vnoise, pack, ramp } = TD.px;
  const SPR = TD.sprites;
  const { clamp } = TD.util;
  const A = TD.menuArt, PAL = A.PAL;
  const TAU = Math.PI * 2;
  const cols = (a) => a.map((c) => hex(c));
  const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]].map((r) => r.map((v) => (v + 0.5) / 16));

  const SKY = {
    ocaso: cols(['#262347', '#3d2c62', '#6d3868', '#a8485a', '#dc6e42', '#f6a846', '#ffd98a']),
    noche: cols(['#060a1c', '#0a1330', '#0f2146', '#143652', '#1d5560', '#3a8a74']),
    rueda: cols(['#07061a', '#0f0c2c', '#1c1442', '#2e1d58', '#4a2a6a', '#6a3a70']),
    albaGatos: cols(['#141033', '#2a1c52', '#5a2f6a', '#a84a62', '#e8824a', '#ffd08a']),
    albaRoedores: cols(['#08122a', '#0f2444', '#17425a', '#2a6f6c', '#5fae82', '#c9f0a8']),
  };
  const STONE = cols(['#b7bcc2', '#9aa0a7', '#7d838b', '#5f656e', '#3f444c']);
  const GRASS = cols(['#3d7a3b', '#4f9343', '#63a94f', '#7fbf5e']);
  const WHEAT = cols(['#a17d2c', '#c19a3a', '#d9b44c', '#efd06b']);
  const DIRT = cols(['#6d5234', '#a98458', '#c29f6e', '#d7b988']);
  const IVY = cols(['#2c5a2e', '#3f7f3c', '#5fa04a', '#86c463']);

  /* ------------------------------------------------------------- utilidades */
  function tinted(cv, rgba) {
    const c = document.createElement('canvas');
    c.width = cv.width; c.height = cv.height;
    const x = c.getContext('2d');
    x.drawImage(cv, 0, 0);
    x.globalCompositeOperation = 'source-atop';
    x.fillStyle = rgba; x.fillRect(0, 0, c.width, c.height);
    return c;
  }
  const tintCache = new Map();
  /** El lienzo de un sprite teñido (la luz de la escena). `tint` nulo devuelve el original. */
  function lit(spr, tint) {
    if (!tint) return spr.cv;
    const k = spr.key + '|' + tint;
    let c = tintCache.get(k);
    if (!c) { c = tinted(spr.cv, tint); tintCache.set(k, c); }
    return c;
  }
  const bboxOf = (spr) => spr.bbox || (spr.bbox = spr.px.bbox());
  /** Dibuja un sprite con su origen (los pies) en (x, y). */
  function put(ctx, spr, x, y, tint, flip) {
    x = Math.round(x); y = Math.round(y);
    const cv = lit(spr, tint);
    if (flip) { ctx.save(); ctx.translate(x, y); ctx.scale(-1, 1); ctx.drawImage(cv, -spr.ox, -spr.oy); ctx.restore(); } else ctx.drawImage(cv, x - spr.ox, y - spr.oy);
  }
  /** Dibuja solo las `rows` filas de arriba del sprite, apoyadas en la línea y: alguien que asoma. */
  function peek(ctx, spr, x, y, rows, tint) {
    const b = bboxOf(spr);
    rows = Math.round(clamp(rows, 0, b.h));
    if (rows <= 0) return;
    ctx.drawImage(lit(spr, tint), 0, b.y, spr.w, rows, Math.round(x) - spr.ox, Math.round(y) - rows, spr.w, rows);
  }
  /** Oscurece lo ya pintado dentro de una elipse (la sombra de un objeto en el suelo). */
  function shadow(p, cx, cy, rx, ry, k = -0.26) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const q = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2;
      if (q > 1) continue;
      const c = p.get(x, y);
      if (c) p.set(x, y, tone(c, k));
    }
  }
  const stamp = (p, spr, x, y, flip) => p.blit(spr.px, Math.round(x) - spr.ox, Math.round(y) - spr.oy, flip);

  /** Cielo en franjas: cada color es plano y se funde con el siguiente con una trama corta. */
  function paintSky(p, h, stops) {
    const n = stops.length - 1;
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
      const t = Math.min(0.9999, y / h) * n, i = Math.floor(t), f = clamp((t - i - 0.3) / 0.4, 0, 1);
      p.set(x, y, f > BAYER[y & 3][x & 3] ? stops[i + 1] : stops[i]);
    }
  }
  /** Disco con halo tramado (el sol o la luna). */
  function orb(p, cx, cy, r, core, low, halo) {
    for (let y = cy - r - 10; y <= cy + r + 10; y++) for (let x = cx - r - 10; x <= cx + r + 10; x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d <= r) p.set(x, y, y > cy + r * 0.35 ? low : core);
      else if (d <= r + 9) { const k = 1 - (d - r) / 9; if (k * 0.9 > BAYER[y & 3][x & 3]) p.set(x, y, mix(p.get(x, y), halo, 0.4 + k * 0.3)); }
    }
  }
  /** Una nube: varios bultos sobre una base plana. cols: [luz, cuerpo, sombra]. */
  function cloud(seed, w, c) {
    const p = new Px(w + 8, 22).origin(4, 19), r = { l2: c[0], l1: c[0], m: c[1], d1: c[2], d2: c[2] };
    const n = 3 + Math.floor(hash2(seed, 1, 3) * 3);
    for (let i = 0; i < n; i++) {
      const cx = ((i + 0.5) / n) * w, rx = w / n * (0.8 + hash2(seed, i, 4) * 0.5), ry = 4 + hash2(seed, i, 5) * 5 * (1 - Math.abs(i - (n - 1) / 2) / n);
      p.ellipse(cx, -ry * 0.55, rx, ry, r, { hi: 0.3, lo: -0.5 });
    }
    for (let x = -4; x < w + 4; x++) for (let y = 1; y < 4; y++) p.set(x, y, 0);   // base plana
    for (let x = 0; x < w; x++) if (p.get(x, 0)) p.set(x, 0, c[2]);
    return p.toCanvas();
  }

  /** Ruinas a lo lejos: edificios rotos con ventanas por las que se ve el cielo y árboles en las azoteas. */
  function skyline(p, base, col, rnd, maxH, tree, gap) {
    let x = -6;
    while (x < p.w + 4) {
      const w = 8 + Math.floor(rnd() * 13), h = 8 + Math.floor(rnd() * maxH);
      const open = gap && x < gap[1] && x + w > gap[0];        // aquí no se construye: por este hueco se ve el sol
      if (rnd() < 0.8 && !open) {
        p.rect(x, base - h, w, h + 2, col);
        const cut = Math.floor(rnd() * 3), side = rnd() < 0.5;
        for (let k = 0; k < cut * 2; k++) { const cw = Math.max(1, Math.floor(w / 2) - k * 2); p.rect(side ? x : x + w - cw, base - h + k, cw, 1, 0); }
        if (w >= 10 && h >= 16) for (let wy = base - h + 5; wy < base - 5; wy += 6) for (let wx = x + 2; wx < x + w - 3; wx += 4) if (rnd() < 0.5) p.rect(wx, wy, 2, 3, 0);
        const top = rnd();
        if (top < 0.3) { const tx = x + 2 + rnd() * (w - 4), r = 3 + rnd() * 3; p.ellipse(tx, base - h - r + 1, r + 1, r, tree); }
        else if (top < 0.5) p.line(x + w / 2, base - h, x + w / 2 + (rnd() < 0.5 ? -3 : 3), base - h - 6 - rnd() * 6, col);
      }
      x += w + Math.floor(rnd() * 8) - 1;
    }
  }

  /** El muro: sillares en hiladas, albardilla con mellas, base en sombra. */
  function paintWall(p, wt, wb, seed, gapAt) {
    const W = p.w, st = STONE;
    for (let y = wt; y <= wb; y++) for (let x = 0; x < W; x++) {
      const ry = y - wt, row = Math.floor(ry / 6), ly = ry % 6, xo = (row & 1) * 7, bx = (x + xo) % 14;
      const v = hash2(Math.floor((x + xo) / 14), row, seed);
      let c = v < 0.28 ? st[2] : v < 0.82 ? st[1] : st[0];
      if (ly === 5 || bx === 13) c = st[4];
      else if (ly === 0 || bx === 0) c = tone(c, 0.16);
      if (hash2(x, y, seed + 3) > 0.985) c = st[3];
      if (ry > 15) c = tone(c, -0.14);
      p.set(x, y, c);
    }
    for (let x = 0; x < W; x++) {
      const n = vnoise(x, 0, 11, seed + 7);
      if (n <= 0.72) { p.set(x, wt - 3, st[0]); p.set(x, wt - 2, st[1]); p.set(x, wt - 1, st[3]); if ((x + 3) % 9 === 0) { p.set(x, wt - 3, st[3]); p.set(x, wt - 2, st[3]); } }
      else if (n > 0.84) { p.set(x, wt, 0); p.set(x, wt + 1, 0); if (n > 0.9) p.set(x, wt + 2, 0); }
    }
    if (gapAt != null) for (let x = gapAt - 9; x <= gapAt + 9; x++) { const d = Math.abs(x - gapAt), top = wt - 3 + Math.round((9 - d) * 0.4 + hash2(x, 2, seed) * 5); for (let y = wt - 3; y < Math.min(wb, top + (d < 6 ? 40 : 6)); y++) p.set(x, y, 0); }
  }
  function ivy(p, x, y, len, seed) {
    for (let i = 0; i < len; i++) {
      const xx = x + Math.round(Math.sin(i * 0.9 + seed) * 1.2), yy = y + i;
      p.set(xx, yy, IVY[1]);
      if (hash2(i, seed, 5) < 0.62) p.set(xx + (i & 1 ? 1 : -1), yy, IVY[i % 3 ? 2 : 3]);
    }
    p.ellipse(x, y, 3.4, 2.2, IVY[2]); p.set(x - 1, y - 1, IVY[3]); p.set(x + 1, y, IVY[0]);
  }

  function paintGround(p, gy, pal, wheat, seed) {
    for (let y = gy; y < p.h; y++) for (let x = 0; x < p.w; x++) {
      let c;
      if (wheat) {
        const n = vnoise(x, y / 2.6, 5, seed) * 0.5 + vnoise(x, y, 19, seed + 1) * 0.5;
        c = n < 0.36 ? pal[1] : n < 0.72 ? pal[2] : pal[3];
        const stalk = hash2(x, (y / 6) | 0, seed + 5);
        if (stalk < 0.07) c = pal[0]; else if (stalk > 0.93 && hash2(x, y, seed + 6) < 0.45) c = tone(pal[3], 0.25);
      } else {
        const n = vnoise(x, y, 17, seed) * 0.66 + vnoise(x, y, 6, seed + 1) * 0.34;
        c = n < 0.38 ? pal[1] : n < 0.7 ? pal[2] : pal[3];
        const h = hash2(x, y, seed + 5);
        if (h < 0.013) c = tone(pal[3], 0.12); else if (h > 0.992) c = pal[0];
      }
      const d = y - gy;
      if (d < 2) c = tone(c, -0.32); else if (d < 5) c = tone(c, -0.15);
      p.set(x, y, c);
    }
  }
  /** Camino de tierra a lo largo de una curva (tres puntos de control), hundido: pared oscura arriba. */
  function paintPath(p, a, c, b, half, seed) {
    const pts = [];
    for (let i = 0; i <= 28; i++) { const t = i / 28, u = 1 - t; pts.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]); }
    const x0 = Math.floor(Math.min(a[0], b[0], c[0]) - half - 3), x1 = Math.ceil(Math.max(a[0], b[0], c[0]) + half + 3);
    const y0 = Math.floor(Math.min(a[1], b[1], c[1]) - half - 3), y1 = Math.ceil(Math.max(a[1], b[1], c[1]) + half + 3);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (!p.get(x, y)) continue;
      let best = 1e9, by = 0;
      for (const q of pts) { const d = Math.hypot(x - q[0], (y - q[1]) * 1.7); if (d < best) { best = d; by = q[1]; } }
      best += (vnoise(x, y, 5, seed) - 0.5) * 2.4;
      if (best > half + 1.2) continue;
      if (best > half) { if (y < by) p.set(x, y, DIRT[0]); continue; }
      const n = vnoise(x, y, 9, seed + 2) * 0.6 + vnoise(x, y, 4, seed + 3) * 0.4;
      let col = n < 0.3 ? DIRT[1] : n < 0.74 ? DIRT[2] : DIRT[3];
      if (best > half - 1.3 && y < by) col = tone(col, -0.25);
      if (hash2(x, y, seed + 4) < 0.012) col = tone(DIRT[3], 0.2);
      p.set(x, y, col);
    }
  }
  /** Primer plano: hierba alta (o espigas) que enmarca la escena desde el borde de abajo. */
  function paintBlades(p, pal, seed, ears) {
    const W = p.w, Hh = p.h;
    for (let x = -2; x < W + 2; x++) {
      if (hash2(x, 3, seed) < 0.34) continue;
      const edge = Math.min(x, W - 1 - x) / W;
      const h0 = 4 + hash2(x, 1, seed) * 9 + Math.max(0, 0.17 - edge) * 120 * hash2(x, 2, seed);
      const lean = (hash2(x, 4, seed) - 0.5) * 6, c = hash2(x, 5, seed) < 0.5 ? pal[0] : pal[1];
      let xx = x;
      for (let i = 0; i < h0; i++) {
        xx = Math.round(x + (lean * i * i) / (h0 * h0));
        p.set(xx, Hh - 1 - i, i > h0 - 3 ? pal[2] : c);
        if (i < h0 * 0.5) p.set(xx + 1, Hh - 1 - i, c);
      }
      if (ears && h0 > 9 && hash2(x, 6, seed) < 0.6) { const ty = Hh - 1 - Math.round(h0); p.rect(xx - 1, ty - 4, 2, 5, ears[0]); p.set(xx - 1, ty - 5, ears[1]); p.set(xx, ty - 3, ears[1]); }
    }
  }
  /** El poste alto del vigía. */
  function tallPost() {
    return SPR.get('menu|poste', () => {
      const p = new Px(28, 64).origin(14, 58);
      const wood = ramp(hex('#8a6238')), dark = ramp(hex('#5e4027'));
      p.rect(-3, -44, 6, 45, dark.m); p.rect(-3, -44, 2, 45, dark.l1); p.rect(2, -44, 1, 45, dark.d1);
      for (const y of [-33, -18, -6]) p.rect(-3, y, 6, 1, dark.d1);
      p.line(-3, -27, 2, -24, hex('#c8b089')); p.line(-3, -26, 2, -23, hex('#9a8460'));   // una cuerda vieja
      p.ellipse(0, -1, 7, 2.6, ramp(hex('#7d6a4a')));
      p.ellipse(0, -45, 9, 3.2, wood); p.ellipse(0, -46, 7.4, 2, wood.l1, { over: true });
      for (const [x, y] of [[-7, -2], [6, -3], [-4, -4]]) { p.set(x, y, hex('#6f9a4c')); p.set(x, y - 1, hex('#8fc46f')); }
      p.outline();
      return { px: p, seatY: -46 };
    });
  }
  /** Banderines de fiesta entre dos puntos (la guerra ganada). */
  function bunting(p, x0, y0, x1, y1, colors) {
    const n = Math.max(4, Math.round(Math.abs(x1 - x0) / 9));
    for (let i = 0; i <= n * 4; i++) { const t = i / (n * 4); p.set(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * 7, hex('#3a2616')); }
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, x = Math.round(x0 + (x1 - x0) * t), y = Math.round(y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * 7) + 1, c = colors[i % colors.length];
      p.poly([[x - 3, y], [x + 4, y], [x + 0.5, y + 6]], c); p.set(x - 2, y, tone(c, 0.3)); p.set(x - 1, y, tone(c, 0.3));
    }
  }

  /* ---------------------------------------------------------------- diorama */
  const NAT = { gatos: null, roedores: 'rgba(8,24,52,0.54)' };            // luz general sobre lo que no ilumina el fuego
  const FAR_TINT = { gatos: 'rgba(70,24,60,0.42)', roedores: 'rgba(4,10,26,0.82)' }; // los que están a contraluz sobre el muro

  /** Construye el diorama del título para un bando.
   *  o: { faction, look, fiesta, avoid }. `avoid` son los rectángulos (en píxeles de arte) que tapa la
   *  interfaz: la escena acomoda a sus protagonistas en lo que queda a la vista.
   *  Devuelve { draw(ctx, t), animated, glow } con todo lo fijo ya pintado. */
  function buildDiorama(W, H, o) {
    const cats = o.faction !== 'roedores';
    const seed = cats ? 71 : 113, rnd = TD.util.rng(seed);
    const X = (f) => Math.round(W * f);
    const G = Math.round(clamp(H * 0.3, 56, 100)), gy = H - G, wt = gy - 22;
    const tint = NAT[cats ? 'gatos' : 'roedores'], far = FAR_TINT[cats ? 'gatos' : 'roedores'];
    // ¿Queda a la vista la franja [x0, x1] × [y0, y1]? Y el primer candidato que cumple (o el primero, si ninguno).
    const avoid = o.avoid || [];
    const clear = (x0, y0, x1, y1) => x0 >= 2 && x1 <= W - 2 && !avoid.some((a) => x0 < a[2] && x1 > a[0] && y0 < a[3] && y1 > a[1]);
    const taken = [];
    const place = (fracs, half, y0, y1, gap) => {
      const ok = (x) => clear(x - half, y0, x + half, y1) && taken.every((t) => Math.abs(t - x) >= gap);
      const x = fracs.map(X).find(ok);
      taken.push(x == null ? X(fracs[0]) : x);
      return taken[taken.length - 1];
    };

    // --- cielo
    const sky = new Px(W, H);
    paintSky(sky, gy + 2, cats ? SKY.ocaso : SKY.noche);
    // Primero los protagonistas (el vigía en su poste, o el fuego de la Colonia) y la base; después el sol
    // con su gato a contraluz, o la luna, donde se vean.
    const heroX = cats ? place([0.1, 0.13, 0.07, 0.2, 0.28, 0.9], 13, gy - 34, gy + 6, 0) : place([0.8, 0.86, 0.74, 0.66, 0.58, 0.3, 0.2], 44, gy + 4, gy + 44, 0);
    const baseX = cats ? place([0.845, 0.9, 0.78, 0.7, 0.6, 0.5, 0.4, 0.3], 21, gy - 22, gy + 28, 52) : place([0.165, 0.1, 0.24, 0.32, 0.42, 0.9], 23, gy + 2, gy + 30, 70);
    let sunX, sunY;
    if (cats) { sunX = place([0.62, 0.3, 0.72, 0.5, 0.22, 0.4, 0.82, 0.16], 15, wt - 24, wt + 2, 27); sunY = gy - 34; }
    else {
      const spots = [[0.27, 0.3], [0.12, 0.3], [0.86, 0.28], [0.5, 0.5], [0.2, 0.62], [0.8, 0.62], [0.08, 0.62], [0.92, 0.5]];
      const s = spots.find(([fx, fy]) => clear(X(fx) - 18, gy * fy - 18, X(fx) + 18, gy * fy + 18)) || spots[0];
      sunX = X(s[0]); sunY = Math.round(clamp(gy * s[1], 24, gy - 40));
    }
    const stars = [];
    if (cats) orb(sky, sunX, sunY, 17, hex('#fff6cf'), hex('#ffe39a'), hex('#ffe9b0'));
    else {
      orb(sky, sunX, sunY, 11, hex('#f2fbdc'), hex('#dcecc4'), hex('#8fd0b0'));
      for (const [dx, dy, r] of [[-4, -3, 2.2], [3, 2, 1.6], [-1, 5, 1.2], [4, -5, 1]]) sky.ellipse(sunX + dx, sunY + dy, r, r, hex('#c9dcb2'));
    }
    const nStars = cats ? 14 : Math.round(W * gy / 520);
    for (let i = 0; i < nStars; i++) {
      const x = Math.floor(rnd() * W), y = Math.floor(rnd() * gy * (cats ? 0.3 : 0.78));
      if (Math.hypot(x - sunX, y - sunY) < 24) continue;
      const big = rnd() < 0.16;
      sky.set(x, y, hex(cats ? '#c9a8d8' : big ? '#ffffff' : '#a9c4e8'));
      if (!cats) stars.push({ x, y, ph: rnd() * TAU, big });
    }
    // --- nubes
    const cc = cats ? cols(['#ffc98f', '#e0796a', '#8a4a78']) : cols(['#3f6f7c', '#1c3f58', '#10283f']);
    const clouds = [];
    for (let i = 0; i < 5; i++) {
      const w = 26 + Math.floor(rnd() * 34);
      clouds.push({ cv: cloud(seed + i, w, cc), w, x: rnd() * (W + 80), y: Math.round(12 + rnd() * Math.max(10, gy - 84)), v: 1.2 + rnd() * 1.8 });
    }
    // --- lo lejano: las ruinas de los Bípedos y una línea de árboles
    const back = new Px(W, H);
    const fr = TD.util.rng(seed + 5);
    const sunGap = cats ? [sunX - 21, sunX + 21] : null;
    skyline(back, wt + 2, hex(cats ? '#cf8a5c' : '#12324c'), fr, Math.min(44, gy * 0.34), hex(cats ? '#b06f4a' : '#0f2b40'), sunGap);
    skyline(back, wt + 2, hex(cats ? '#8f4f5e' : '#0b2238'), fr, Math.min(30, gy * 0.22), hex(cats ? '#6f3a52' : '#081a2c'), sunGap);
    const leaf = { l2: hex(cats ? '#7a4a4f' : '#11303a'), l1: hex(cats ? '#7a4a4f' : '#11303a'), m: hex(cats ? '#55324a' : '#0a2030'), d1: hex(cats ? '#3f2540' : '#071624'), d2: hex(cats ? '#3f2540' : '#071624') };
    for (let x = -4; x < W + 8; x += 7 + Math.floor(fr() * 9)) if (fr() < 0.7 && !(sunGap && x > sunGap[0] - 4 && x < sunGap[1] + 4)) { const r = 5 + fr() * 5; back.ellipse(x, wt - 1 - fr() * 4, r + 1, r, leaf, { hi: 0.3 }); }

    // --- el mundo: muro, suelo, camino y lo que no se mueve
    const land = new Px(W, H);
    const gapX = cats ? null : place([0.42, 0.5, 0.34, 0.58, 0.26, 0.66], 17, wt - 4, gy + 6, 40);
    paintWall(land, wt, gy + 2, seed, gapX);
    // Al atardecer el sol queda detrás: la cara del muro que vemos está a contraluz.
    if (cats) for (let y = wt - 3; y <= gy + 2; y++) for (let x = 0; x < W; x++) { const c = land.get(x, y); if (c) land.set(x, y, mix(c, hex('#5a3350'), 0.3)); }
    for (let i = 0; i < Math.round(W / 46); i++) ivy(land, Math.round((i + 0.2 + fr() * 0.6) * 46), wt - 2, 5 + Math.floor(fr() * 12), seed + i);
    paintGround(land, gy + 3, cats ? GRASS : WHEAT, !cats, seed);
    const base = cats ? { x: baseX, y: gy + 26 } : { x: baseX, y: gy + 30 };
    // La madriguera de los roedores cae a medio camino entre el poste y la Despensa.
    const hole = cats ? { x: Math.round(heroX + (baseX - heroX) * 0.36), y: gy + 44 } : { x: gapX, y: gy + 5 };
    if (cats) paintPath(land, [hole.x, hole.y - 2], [Math.round((hole.x + base.x) / 2), gy + 54], [base.x - 4 * Math.sign(base.x - hole.x), base.y + 2], 5, seed);
    else paintPath(land, [hole.x, hole.y + 2], [Math.round(hole.x + (base.x - hole.x) * 0.2), gy + 46], [base.x + 6 * Math.sign(hole.x - base.x), base.y + 3], 5, seed);
    if (cats) for (let i = 0; i < Math.round(W * G / 420); i++) {   // flores
      const x = Math.floor(fr() * W), y = gy + 8 + Math.floor(fr() * (G - 12));
      if (!GRASS.includes(land.get(x, y)) || !GRASS.includes(land.get(x + 1, y)) || !GRASS.includes(land.get(x, y + 2))) continue;
      const c = hex(['#fff6da', '#f7c4d8', '#f9d868'][Math.floor(fr() * 3)]);
      land.set(x - 1, y, c); land.set(x + 1, y, c); land.set(x, y - 1, c); land.set(x, y + 1, c); land.set(x, y, hex('#f2b233')); land.set(x, y + 2, GRASS[0]);
    }
    const exitSpr = SPR.get(`exit|${cats ? 'despensa' : 'granero'}`, () => SPR.exit(cats ? 'despensa' : 'granero', TD.factions[cats ? 'gatos' : 'roedores'].color));
    const tree = (sd, t) => SPR.get(`tree|${sd}|${t}`, () => SPR.tree(sd, t));
    const bush = (sd, t) => SPR.get(`bush|${sd}|${t}`, () => SPR.bush(sd, t));
    const fixed = [];   // { spr, x, y, flip, sh: [rx, ry] }
    // Lo demás se reparte por donde no estorba a los protagonistas.
    const apart = (x, d) => Math.abs(x - heroX) >= d && Math.abs(x - base.x) >= d && Math.abs(x - hole.x) >= d - 6 && (!cats || Math.abs(x - sunX) >= 24);
    const dress = (spr, fracs, y, sh, d, flip) => { const x = fracs.map(X).find((v) => apart(v, d)); if (x != null) fixed.push({ spr, x, y, sh, flip }); };
    if (cats) {
      fixed.push({ spr: tree(3, 'verde'), x: Math.min(X(0.03), heroX - 30), y: gy + 14, sh: [13, 4] }, { spr: tree(5, 'verde'), x: Math.max(X(0.975), base.x + 40), y: gy + 12, sh: [13, 4] });
      dress(SPR.get('rubble|2', () => SPR.rubble(2)), [0.54, 0.44, 0.64, 0.34], gy + 9, [12, 3], 30);
      dress(SPR.get('lamp|1|0', () => SPR.lamp(1, false)), [0.255, 0.4, 0.5, 0.7], gy + 8, [5, 2], 22);
      dress(bush(1, 'verde'), [0.2, 0.3, 0.48, 0.66], gy + 20, [10, 3], 26);
      dress(bush(3, 'verde'), [0.93, 0.07, 0.56], gy + 40, [10, 3], 30);
      if (W > 300) dress(SPR.get('car|1', () => SPR.car(1)), [0.705, 0.6, 0.48, 0.36], gy + 12, [22, 4], 46, true);
      fixed.push({ spr: SPR.get('spawn|burrow', () => SPR.spawn('burrow')), x: hole.x, y: hole.y, ground: true });
      fixed.push({ spr: exitSpr, x: base.x, y: base.y, sh: [20, 5] });
    } else {
      fixed.push({ spr: SPR.get('spawn|breach', () => SPR.spawn('breach')), x: hole.x, y: hole.y, sh: [16, 3] });
      fixed.push({ spr: tree(2, 'dorado'), x: X(0.985), y: gy + 10, sh: [13, 4] }, { spr: tree(4, 'dorado'), x: X(0.02), y: gy + 8, sh: [13, 4] });
      fixed.push({ spr: SPR.get('sacks|1', () => SPR.sacks(1)), x: base.x + (base.x < W / 2 ? 43 : -43), y: gy + 30, sh: [14, 3] });
      dress(bush(2, 'dorado'), [0.52, 0.62, 0.36, 0.7], gy + 14, [10, 3], 34);
      fixed.push({ spr: SPR.get('rubble|4', () => SPR.rubble(4)), x: gapX + 22, y: gy + 9, sh: [12, 3] });
      fixed.push({ spr: exitSpr, x: base.x, y: base.y, sh: [22, 5] });
    }
    fixed.sort((a, b) => (a.ground ? -1e6 : a.y) - (b.ground ? -1e6 : b.y));
    for (const f of fixed) { if (f.sh) shadow(land, f.x + 3, f.y, f.sh[0], f.sh[1]); stamp(land, f.spr, f.x, f.y, f.flip); }
    if (o.fiesta) bunting(land, X(0.1), wt - 26, X(0.9), wt - 30, cats ? [PAL.ambar[2], PAL.oro[1], PAL.rojo[1]] : [PAL.verde[2], PAL.oro[1], hex('#4fa3e0')]);

    const front = new Px(W, H);
    paintBlades(front, cats ? cols(['#1f4a2a', '#2c6a36', '#63a94f']) : cols(['#6b5420', '#8a6c28', '#c19a3a']), seed + 9, cats ? null : cols(['#d9b44c', '#efd06b']));

    const skyCv = sky.toCanvas(), backCv = back.toCanvas();
    const landCv = tint ? tinted(land.toCanvas(), tint) : tinted(land.toCanvas(), 'rgba(255,140,70,0.10)');
    const frontCv = tinted(front.toCanvas(), cats ? 'rgba(40,14,50,0.42)' : 'rgba(6,14,34,0.72)');

    // --- los que viven en la escena
    const post = tallPost();
    const hero = cats ? { x: heroX, y: gy + 36 } : { x: heroX, y: gy + 42 };
    const look = (o.look && SPR.SPECIES[o.look] && SPR.SPECIES[o.look].kind === (cats ? 'cat' : 'rodent')) ? o.look : (cats ? 'tabby' : 'mouse');
    // Los gatos del muro: uno justo delante del sol; los demás, donde se vean.
    const wallCats = [];
    const onWall = (lk, fracs) => {
      const ok = (x) => clear(x - 12, wt - 24, x + 12, wt) && wallCats.every((c) => Math.abs(c.x - x) >= 30) && Math.abs(x - heroX) >= (cats ? 26 : 0) && (gapX == null || Math.abs(x - gapX) >= 26);
      const x = fracs.map(X).find(ok);
      if (x != null) wallCats.push({ look: lk, x, ph: wallCats.length * 2.1 + 0.4, k: SPR.SPECIES[lk].size || 1, flip: x > W / 2 });
    };
    if (cats) {
      wallCats.push({ look: 'black', x: sunX + 1, tint: 'rgba(40,12,44,0.62)', ph: 0.4, k: 1 });
      onWall('grey', [0.33, 0.44, 0.24, 0.56, 0.68, 0.9]);
      onWall('calico', [0.8, 0.9, 0.7, 0.5, 0.18]);
      if (o.fiesta) { onWall('white', [0.47, 0.57, 0.38, 0.7]); onWall('siamese', [0.2, 0.28, 0.94, 0.06]); }
    } else {
      onWall('tabby', [0.2, 0.12, 0.3, 0.06]); onWall('black', [0.585, 0.66, 0.5, 0.9]); onWall('siamese', [0.73, 0.8, 0.94, 0.34]);
      if (o.fiesta) onWall('grey', [0.9, 0.06, 0.48]);
    }
    const occl = bush(cats ? 4 : 0, cats ? 'verde' : 'dorado');
    // Los que asoman: en la madriguera, tras una mata y en la hierba del primer plano.
    const mid = Math.round((hole.x + base.x) / 2), lowX = [0.47, 0.3, 0.62, 0.2, 0.74].map(X).find((x) => clear(x - 10, H - 22, x + 10, H - 2)) || X(0.47);
    const peekers = cats
      ? [{ look: 'mouse', x: hole.x, y: hole.y - 3, rows: 13, len: 7.5, ph: 1 }, { look: 'squirrel', x: mid + 6, y: gy + 30, rows: 15, len: 11, ph: 5, cover: { spr: occl, x: mid + 6, y: gy + 42 } }, { look: 'rat', x: lowX, y: H - 5, rows: 14, len: 9.5, ph: 3.2 }]
      : [{ look: 'mouse', x: mid, y: gy + 36, rows: 12, len: 8, ph: 2, cover: { spr: occl, x: mid, y: gy + 48 } }, { look: 'hamster', x: lowX, y: H - 5, rows: 13, len: 10.5, ph: 6 }];
    const fog = SPR.baseSprite('fogata', 0);
    const units = cats ? [] : [
      { def: TD.towers.silbadora, base: 'mound', x: hero.x + 40, y: gy + 34, ph: 0.7 },
      { def: TD.towers.hondera, base: 'stump', x: hero.x - 40, y: gy + 36, ph: 2.9, flip: true },
    ].filter((u) => u.def);
    const motes = [];
    for (let i = 0; i < (cats ? 16 : 20); i++) motes.push({ x: rnd() * W, y: gy - 30 + rnd() * (G + 26), ph: rnd() * TAU, sp: 0.5 + rnd() });
    const eyeGlow = cats ? null : '#e9ff9c';

    function draw(ctx, t) {
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(skyCv, 0, 0);
      // estrellas que titilan
      for (const s of stars) { const a = 0.5 + 0.5 * Math.sin(t * (s.big ? 1.3 : 2.1) + s.ph); if (a > 0.82) { ctx.fillStyle = '#ffffff'; ctx.fillRect(s.x, s.y, 1, 1); if (s.big) { ctx.fillStyle = 'rgba(190,215,255,0.7)'; ctx.fillRect(s.x - 1, s.y, 3, 1); ctx.fillRect(s.x, s.y - 1, 1, 3); } } }
      for (const c of clouds) { const x = ((c.x + c.v * t) % (W + c.w + 40)) - c.w - 20; ctx.drawImage(c.cv, Math.round(x), c.y); }
      ctx.drawImage(backCv, 0, 0);
      ctx.drawImage(landCv, 0, 0);
      // los gatos del muro: cola que se mece, parpadeo de vez en cuando
      for (const c of wallCats) {
        const sway = Math.round(Math.sin(t * 1.3 + c.ph)), blink = (t + c.ph * 3) % 5.3 < 0.16;
        const spr = SPR.sitSprite(c.look, { sway, blink });
        put(ctx, spr, c.x, wt - 3, c.tint || far, c.flip);
        if (eyeGlow && !blink) {
          const k = c.k, hy = Math.round(-15.5 * k), ey = Math.round(hy - 1.6 * k), gap = Math.max(2, Math.round(2.6 * k));
          ctx.fillStyle = eyeGlow;
          ctx.fillRect(c.x - gap - 2, wt - 3 + ey, 2, 2); ctx.fillRect(c.x + gap, wt - 3 + ey, 2, 2);
        }
      }
      // los que asoman: suben, miran, se esconden
      for (const p of peekers) {
        const u = (t + p.ph) % p.len, up = p.len - 3.1;
        const f = u < up ? 0 : u < up + 0.3 ? (u - up) / 0.3 : u < p.len - 0.25 ? 1 : (p.len - u) / 0.25;
        if (f > 0) peek(ctx, SPR.sitSprite(p.look, { blink: f === 1 && (u - up) % 1.4 < 0.14 }), p.x, p.y, p.rows * f, tint);
        if (p.cover) put(ctx, p.cover.spr, p.cover.x, p.cover.y, tint);
      }
      if (cats) {
        // el vigía en su poste, contra el cielo
        put(ctx, post, hero.x, hero.y);
        const sway = Math.round(Math.sin(t * 1.1)), blink = t % 4.6 < 0.16;
        put(ctx, SPR.sitSprite(look, { sway, blink }), hero.x, hero.y + post.seatY);
      } else {
        // el fuego y los suyos: lo único con color en la noche
        const flick = 0.82 + 0.18 * Math.sin(t * 9) * Math.sin(t * 5.3);
        const g = ctx.createRadialGradient(hero.x + 6, hero.y - 6, 2, hero.x + 6, hero.y - 6, 58);
        g.addColorStop(0, `rgba(255,170,80,${0.42 * flick})`); g.addColorStop(0.5, `rgba(255,120,50,${0.16 * flick})`); g.addColorStop(1, 'rgba(255,120,50,0)');
        ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(hero.x - 60, hero.y - 64, 130, 100); ctx.globalCompositeOperation = 'source-over';
        const warm = 'rgba(255,120,40,0.13)';
        for (const un of units) {
          const b = SPR.baseSprite(un.def.base, 0), dip = Math.floor(t * 1.1 + un.ph) % 2, sway = Math.round(Math.sin(t * 1.2 + un.ph));
          const blink = (t + un.ph * 2) % 4.9 < 0.16;
          put(ctx, b, un.x, un.y, warm);
          put(ctx, blink ? TD.poses.unit(un.def, 0, 'blink') : TD.poses.unit(un.def, 0, 'idle', dip, sway), un.x + (un.flip ? -1 : 1) * (b.seatX || 0), un.y + (b.seatY || 0), warm, un.flip);
        }
        const fire = SPR.baseSprite('fogata', Math.floor(t * 8) % 3);
        put(ctx, fire, hero.x, hero.y);
        put(ctx, SPR.sitSprite(look, { sway: Math.round(Math.sin(t * 1.1)), blink: t % 4.6 < 0.16 }), hero.x + fog.seatX, hero.y + fog.seatY, warm);
      }
      ctx.drawImage(frontCv, 0, 0);
      // polen al sol, o luciérnagas
      ctx.globalCompositeOperation = 'lighter';
      for (const m of motes) {
        const x = (m.x + Math.sin(t * 0.5 * m.sp + m.ph) * 7 + t * (cats ? 2.2 : 0.6) * m.sp) % W, y = m.y + Math.cos(t * 0.4 * m.sp + m.ph) * 5 - (cats ? ((t * 1.4 * m.sp) % 24) : 0);
        const a = cats ? 0.35 + 0.3 * Math.sin(t * 1.7 + m.ph) : Math.max(0, Math.sin(t * 1.3 * m.sp + m.ph));
        if (a <= 0.05) continue;
        ctx.fillStyle = cats ? `rgba(255,236,170,${a})` : `rgba(206,255,120,${a})`;
        ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
        if (!cats && a > 0.7) { ctx.fillStyle = `rgba(150,230,90,${a * 0.35})`; ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3); }
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    return { draw, animated: true, glow: { x: sunX / W, y: sunY / H, rgb: cats ? '255,196,120' : '150,220,190' } };
  }

  /* --------------------------------------------------------------- la Rueda */
  const R = 50, RD = 31, PADS = 16, SPOKES = 8, SUB = 8;
  let wheelFrames = null;
  /** La rueda de agua en SUB posiciones de giro (después se repite: las paletas son iguales). */
  function waterWheel() {
    if (wheelFrames) return wheelFrames;
    wheelFrames = [];
    const wood = PAL.roble, N = 2 * R + 16, c = N / 2;
    for (let f = 0; f < SUB; f++) {
      const phi = (f / SUB) * (TAU / PADS), p = new Px(N, N);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const dx = x + 0.5 - c, dy = y + 0.5 - c, r = Math.hypot(dx, dy);
        if (r > R + 7) continue;
        const a = Math.atan2(dy, dx) - phi;
        const arc = (n) => { const k = (((a / (TAU / n)) % 1) + 1) % 1; return Math.min(k, 1 - k) * (TAU / n) * r; };
        let col = 0;
        if (r <= R - 4 && r >= 5 && arc(SPOKES) <= 1.4) col = dx + dy < 0 ? wood[2] : wood[3];
        if (r <= R && r >= R - 5) col = r > R - 1.1 || r < R - 3.9 ? wood[4] : dy < -R * 0.35 ? wood[1] : dy > R * 0.45 ? wood[3] : wood[2];
        if (r <= R + 6.5 && r >= R - 7 && arc(PADS) <= 1.7) col = arc(PADS) > 0.9 ? wood[4] : dy < 0 ? wood[2] : wood[3];
        if (r <= 6.5) col = r > 5.2 ? wood[5] : r < 2.2 ? PAL.hierro[1] : wood[3];
        if (col) p.set(x, y, col);
      }
      p.outline(0.62);
      wheelFrames.push(p.toCanvas());
    }
    return wheelFrames;
  }
  /** La esfera: dos mitades que se persiguen, una de cada bando. theta = 0 deja arriba la de los gatos. */
  function dial(theta) {
    const N = 2 * RD + 8, c = N / 2, p = new Px(N, N), O = PAL.oro;
    const cs = Math.cos(-theta), sn = Math.sin(-theta), h = RD / 2;
    const side = (dx, dy) => { const u = dx * cs - dy * sn, v = dx * sn + dy * cs; return Math.hypot(u, v + h) <= h ? 1 : Math.hypot(u, v - h) <= h ? 0 : u < 0 ? 0 : 1; };
    const CAT = cols(['#c9853a', '#a8642a', '#7f4a1e']), ROD = cols(['#6fa052', '#4f7f3a', '#375c2a']);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const dx = x + 0.5 - c, dy = y + 0.5 - c, r = Math.hypot(dx, dy);
      if (r > RD + 3) continue;
      if (r > RD) { const v = (dx * -0.6 + dy * -0.8) / r; p.set(x, y, r > RD + 2.1 ? O[5] : v > 0.4 ? O[0] : v > -0.2 ? O[2] : O[4]); continue; }
      const s = side(dx, dy), pal = s ? CAT : ROD;
      const edge = side(dx + 1, dy) !== s || side(dx, dy + 1) !== s || r > RD - 1;
      const n = vnoise(x, y, 6, 77);
      p.set(x, y, edge ? hex('#2a1a10') : dx + dy < -RD * 0.5 ? pal[0] : n < 0.3 ? pal[2] : pal[1]);
    }
    return p.toCanvas();
  }
  const bustCache = new Map();
  /** Cabeza de una especie para la esfera. mode: 'color', 'gris' (lo que fuiste) o 'sombra' (lo que no conoces). */
  function bust(look, mode) {
    const key = look + '|' + mode;
    let c = bustCache.get(key);
    if (c) return c;
    const spr = SPR.sitSprite(SPR.SPECIES[look] ? look : 'tabby', {}), b = bboxOf(spr);
    c = document.createElement('canvas'); c.width = 26; c.height = 24;
    const x = c.getContext('2d');
    x.drawImage(spr.cv, spr.ox - 13, b.y, 26, 24, 0, 0, 26, 24);
    if (mode !== 'color') {
      const img = x.getImageData(0, 0, 26, 24), d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        if (!d[i + 3]) continue;
        const l = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
        if (mode === 'gris') { d[i] = l * 0.62 + 34; d[i + 1] = l * 0.6 + 32; d[i + 2] = l * 0.66 + 44; }
        else { d[i] = 26; d[i + 1] = 18; d[i + 2] = 24; d[i + 3] = 200; }
      }
      x.putImageData(img, 0, 0);
    }
    bustCache.set(key, c);
    return c;
  }
  const LANTERN = ['.ddd.', 'dyyyd', 'dyhyd', 'dyyyd', '.ddd.'];
  const lanternCache = new Map();
  function lantern(kind) {
    let c = lanternCache.get(kind);
    if (!c) {
      const F = kind === 'off' ? null : PAL[A.FACTION_PAL[kind]];
      c = A.stamp(LANTERN, F ? { d: hex('#2a1a10'), y: F[1], h: hex('#fffbe6') } : { d: hex('#1c1620'), y: hex('#3b3644'), h: hex('#4a4454') }).toCanvas();
      lanternCache.set(kind, c);
    }
    return c;
  }
  // La esfera recuerda dónde quedó entre una pantalla y la siguiente: así se la ve girar al despertar.
  const wheelState = { theta: null };

  /** El molino de noche (o al alba, si acabas de nacer).
   *  o: { faction: bando que queda arriba, top: aspecto de arriba, bottom: aspecto de abajo o null,
   *       lit: faroles encendidos (0-9), dawn: amanece, dead: el de arriba se apagó }.
   *  Si la esfera quedó del otro lado en la pantalla anterior, llega dando media vuelta. */
  function buildWheel(W, H, o, reduced) {
    const cats = o.faction !== 'roedores', seed = 207, rnd = TD.util.rng(seed);
    const wide = W >= H * 1.15;
    const cx = wide ? Math.round(clamp(W * 0.27, R + 12, W / 2)) : Math.round(W / 2);
    const cy = wide ? Math.round(clamp(H * 0.5, R + 16, H - R)) : Math.round(clamp(H * 0.33, R + 14, H * 0.4));
    const wy = cy + R - 9;                                      // línea del agua
    const bank = Math.max(wy + 22, H - Math.round(clamp(H * 0.12, 16, 40)));
    const stops = o.dawn ? (cats ? SKY.albaGatos : SKY.albaRoedores) : SKY.rueda;
    const sky = new Px(W, H);
    paintSky(sky, wy, stops);
    const stars = [];
    for (let i = 0; i < Math.round(W * wy / (o.dawn ? 900 : 380)); i++) {
      const x = Math.floor(rnd() * W), y = Math.floor(rnd() * wy * (o.dawn ? 0.45 : 0.85)), big = rnd() < 0.14;
      sky.set(x, y, hex(big ? '#ffffff' : '#b8a8e0'));
      stars.push({ x, y, ph: rnd() * TAU, big });
    }
    if (!o.dawn) { const mx = wide ? Math.round(W * 0.7) : Math.round(W * 0.8), my = Math.round(clamp(H * 0.14, 16, 46)); orb(sky, mx, my, 8, hex('#efe6ff'), hex('#cfc3ee'), hex('#8a78c8')); sky.ellipse(mx + 3, my - 2, 7, 7, stops[0]); }
    // orilla de enfrente: árboles y el molino de piedra, detrás de la rueda
    const far = hex(o.dawn ? (cats ? '#3a1f44' : '#0f2c3c') : '#120e2a');
    const land = new Px(W, H);
    for (let x = -4; x < W + 8; x += 6 + Math.floor(rnd() * 8)) { const r = 5 + rnd() * 7; land.ellipse(x, wy - 3 - rnd() * 5, r + 2, r, far); }
    land.rect(0, wy - 4, W, 5, far);
    const mill = { x0: cx - R - 4, x1: cx + R + 40, top: cy - R - 12 };
    const stone = cols(o.dawn ? (cats ? ['#8a6a78', '#6f5266', '#553e54', '#3f2c42'] : ['#5f8a8a', '#487272', '#365a5e', '#27444a']) : ['#4a4470', '#3a3560', '#2c2850', '#1f1c3c']);
    for (let y = mill.top; y <= wy; y++) for (let x = mill.x0; x <= mill.x1; x++) {
      const ry = y - mill.top, row = Math.floor(ry / 7), xo = (row & 1) * 6, bx = (x - mill.x0 + xo) % 13;
      const v = hash2(Math.floor((x - mill.x0 + xo) / 13), row, seed);
      let c = v < 0.3 ? stone[2] : v < 0.8 ? stone[1] : stone[0];
      if (ry % 7 === 6 || bx === 12) c = stone[3];
      land.set(x, y, c);
    }
    const roof = hex(o.dawn ? (cats ? '#5a2e3c' : '#1f3f44') : '#241c40'), roofL = tone(roof, 0.25);
    land.poly([[mill.x0 - 6, mill.top], [mill.x1 + 6, mill.top], [mill.x1 - 14, mill.top - 22], [mill.x0 + 14, mill.top - 22]], roof);
    for (let y = mill.top - 22; y < mill.top; y += 4) for (let x = mill.x0 - 6; x < mill.x1 + 6; x++) if (land.get(x, y) === roof && (x + y) % 3) land.set(x, y, roofL);
    land.rect(mill.x0 - 6, mill.top, mill.x1 - mill.x0 + 12, 2, tone(roof, -0.3));
    const win = { x: mill.x1 - 22, y: cy - 20 };
    land.rect(win.x - 1, win.y - 1, 12, 15, stone[3]); land.rect(win.x, win.y, 10, 13, hex('#ffc66a')); land.rect(win.x + 4, win.y, 2, 13, stone[3]); land.rect(win.x, win.y + 6, 10, 1, stone[3]);
    land.rect(win.x, win.y, 4, 6, hex('#ffe3a0'));
    // agua y orilla cercana
    const water = new Px(W, H);
    const wc = cols(o.dawn ? (cats ? ['#3a2450', '#5a3460', '#8a4a66', '#e8a070'] : ['#0f2c44', '#174a5a', '#2a6f6c', '#9fe0b0']) : ['#0c0a26', '#151238', '#221a4c', '#6a5aa8']);
    for (let y = wy; y < H; y++) for (let x = 0; x < W; x++) {
      const n = vnoise(x / 5, y - wy, 2.4, seed + 4), deep = (y - wy) / Math.max(1, H - wy);
      water.set(x, y, n + deep * 0.3 < 0.62 ? wc[1] : n > 0.86 - deep * 0.1 ? wc[2] : wc[0]);
    }
    const front = new Px(W, H);
    const bankC = hex(o.dawn ? (cats ? '#2a1830' : '#0c2228') : '#0c0a1e');
    for (let x = 0; x < W; x++) { const top = bank + Math.round(vnoise(x, 0, 23, seed + 6) * 7); for (let y = top; y < H; y++) front.set(x, y, bankC); }
    paintBlades(front, [bankC, tone(bankC, 0.2), tone(bankC, 0.45)], seed + 8, [tone(bankC, 0.3), tone(bankC, 0.55)]);
    const skyCv = sky.toCanvas(), landCv = land.toCanvas(), waterCv = water.toCanvas(), frontCv = front.toCanvas();
    const frames = waterWheel(), N = 2 * R + 16, DN = 2 * RD + 8;

    // --- la esfera y sus faroles
    const target = cats ? 0 : Math.PI;
    const from = wheelState.theta != null && !reduced && Math.abs(wheelState.theta - target) > 0.01 ? target - Math.PI : target;
    wheelState.theta = target;
    let t0 = null;                                              // cuándo se pintó el primer cuadro
    const litN = clamp(o.lit == null ? 9 : o.lit, 0, 9);
    const dialCache = new Map();
    const dialAt = (th) => { const k = Math.round(th * 40) / 40; let c = dialCache.get(k); if (!c) { c = dial(k); dialCache.set(k, c); } return c; };
    const topLook = o.top || (cats ? 'tabby' : 'mouse'), botLook = o.bottom || (cats ? 'mouse' : 'tabby');
    const glowRgb = cats ? '255,190,100' : '170,240,120';

    function draw(ctx, t) {
      if (t0 == null) t0 = t;
      const e = t - t0;
      // la esfera gira media vuelta en dos segundos y medio; después se encienden los faroles, de a uno
      const turn = from === target ? 1 : clamp((e - 0.5) / 2.6, 0, 1), ease = 1 - Math.pow(1 - turn, 3);
      const theta = from + (target - from) * ease;
      const litNow = reduced ? litN : Math.floor(clamp((e - (from === target ? 0.4 : 3.2)) / 0.14, 0, litN));
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = false;
      ctx.drawImage(skyCv, 0, 0);
      for (const s of stars) { const a = 0.5 + 0.5 * Math.sin(t * (s.big ? 1.2 : 2) + s.ph); if (a > 0.8) { ctx.fillStyle = '#ffffff'; ctx.fillRect(s.x, s.y, 1, 1); if (s.big) { ctx.fillStyle = 'rgba(200,190,255,0.6)'; ctx.fillRect(s.x - 1, s.y, 3, 1); ctx.fillRect(s.x, s.y - 1, 1, 3); } } }
      ctx.drawImage(landCv, 0, 0);
      // luz de la ventana
      const wg = ctx.createRadialGradient(win.x + 5, win.y + 6, 1, win.x + 5, win.y + 6, 26);
      wg.addColorStop(0, 'rgba(255,190,100,0.4)'); wg.addColorStop(1, 'rgba(255,190,100,0)');
      ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = wg; ctx.fillRect(win.x - 22, win.y - 22, 56, 56); ctx.globalCompositeOperation = 'source-over';
      // la rueda de agua nunca se detiene
      ctx.drawImage(frames[Math.floor(t * 5) % SUB], cx - N / 2, cy - N / 2);
      ctx.drawImage(dialAt(theta), cx - DN / 2, cy - DN / 2);
      // las dos cabezas, siempre derechas, cada una en su mitad
      const h = RD / 2, ax = Math.sin(theta) * h, ay = -Math.cos(theta) * h;
      const settled = turn >= 1;
      const catLook = cats ? topLook : botLook, rodLook = cats ? botLook : topLook;
      const modeOf = (isTop) => (isTop ? (o.dead ? 'gris' : settled ? 'color' : 'gris') : (o.bottom ? 'gris' : 'sombra'));
      ctx.drawImage(bust(catLook, modeOf(cats)), Math.round(cx + ax - 13), Math.round(cy + ay - 12));
      ctx.drawImage(bust(rodLook, modeOf(!cats)), Math.round(cx - ax - 13), Math.round(cy - ay - 12));
      // nueve faroles alrededor de la esfera
      for (let i = 0; i < 9; i++) {
        const a = theta - Math.PI / 2 + (i * TAU) / 9, lx = Math.round(cx + Math.cos(a) * (RD + 8)), ly = Math.round(cy + Math.sin(a) * (RD + 8));
        const on = i < litNow;
        ctx.drawImage(lantern(on ? (cats ? 'gatos' : 'roedores') : 'off'), lx - 2, ly - 2);
        if (on) {
          const fl = 0.75 + 0.25 * Math.sin(t * 7 + i * 1.7);
          const g = ctx.createRadialGradient(lx + 0.5, ly + 0.5, 0.5, lx + 0.5, ly + 0.5, 9);
          g.addColorStop(0, `rgba(${glowRgb},${0.5 * fl})`); g.addColorStop(1, `rgba(${glowRgb},0)`);
          ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(lx - 9, ly - 9, 19, 19); ctx.globalCompositeOperation = 'source-over';
        }
      }
      // el agua tapa lo que queda sumergido; reflejos que tiemblan
      ctx.globalAlpha = 0.86; ctx.drawImage(waterCv, 0, 0); ctx.globalAlpha = 1;
      for (let i = 0; i < 26; i++) {
        const y = wy + 2 + ((i * 7) % Math.max(8, bank - wy)), x = (hash2(i, 3, seed) * W + t * (6 + (i % 5) * 2)) % W, len = 3 + (i % 4) * 2;
        ctx.fillStyle = `rgba(${o.dawn ? (cats ? '255,200,150' : '190,255,210') : '150,130,230'},${0.18 + 0.14 * Math.sin(t * 2 + i)})`;
        ctx.fillRect(Math.round(x), y, len, 1);
      }
      if (litNow > 0) for (let i = 0; i < 7; i++) {   // la luz de los faroles en el río
        const x = cx - 30 + i * 10 + Math.round(Math.sin(t * 2.2 + i) * 1.5), y = wy + 4 + (i % 3) * 5;
        ctx.fillStyle = `rgba(${glowRgb},${(0.1 + 0.1 * Math.sin(t * 3 + i * 2)) * (litNow / 9)})`;
        ctx.fillRect(x, y, 5, 1); ctx.fillRect(x + 1, y + 3, 3, 1);
      }
      ctx.fillStyle = 'rgba(255,200,120,0.16)'; ctx.fillRect(win.x, wy + 3, 9, 1); ctx.fillRect(win.x + 2, wy + 7, 6, 1);
      // salpicaduras donde las paletas entran al agua
      for (let i = 0; i < 5; i++) { const ph = (t * 1.6 + i * 0.37) % 1; ctx.fillStyle = `rgba(235,240,255,${0.55 * (1 - ph)})`; ctx.fillRect(Math.round(cx - R + 6 + i * 4 + ph * 3), Math.round(wy - 1 - Math.sin(ph * Math.PI) * 4), 1, 1); }
      ctx.drawImage(frontCv, 0, 0);
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 10; i++) {
        const a = Math.max(0, Math.sin(t * (0.8 + (i % 3) * 0.3) + i * 2.3));
        if (a < 0.1) continue;
        const x = (hash2(i, 1, seed) * W + Math.sin(t * 0.4 + i) * 9) % W, y = bank - 14 + hash2(i, 2, seed) * 22 + Math.cos(t * 0.5 + i) * 4;
        ctx.fillStyle = `rgba(${glowRgb},${a * 0.8})`; ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    return { draw, animated: true, glow: { x: cx / W, y: cy / H, rgb: o.dead ? '120,100,200' : glowRgb }, wheel: { x: cx / W, y: cy / H, wide } };
  }

  /* ------------------------------------------------------ el sendero del mapa */
  const INK = cols(['#8a6a3f', '#a88556', '#c4a877']);
  /** Garabatos de tinta para rellenar el mapa: árboles, lomas, piedras, pájaros. */
  const DOODLES = [
    ['..a..', '.aaa.', 'aaaaa', '.aaa.', '..b..', '..b..'],
    ['...aa....', '.aa..aa..', 'a......aa'],
    ['.a..a.', 'a.aa.a'],
    ['..aa..', '.abba.', 'abbbba'],
    ['a...a', '.a.a.', '..a..'],
    ['.a.a.a.', 'aaaaaaa', '.a.a.a.'],
  ];
  function drawTrail(sheet) {
    const cv = sheet.querySelector('canvas.map-trail');
    if (!cv) return;
    // Un píxel de este lienzo mide lo que los demás dibujos: --u, por la ampliación si las medidas no la traen ya.
    const u = (parseFloat(getComputedStyle(sheet).getPropertyValue('--u')) || 2) * (zoom() / rectScale());
    const box = cv.getBoundingClientRect();
    const W = Math.max(1, Math.round(box.width / u)), Hh = Math.max(1, Math.round(box.height / u));
    if (cv.width !== W || cv.height !== Hh) { cv.width = W; cv.height = Hh; }
    const p = new Px(W, Hh);
    const rectOf = (el, pad) => { const r = el.getBoundingClientRect(); return [(r.left - box.left) / u - pad, (r.top - box.top) / u - pad, (r.right - box.left) / u + pad, (r.bottom - box.top) / u + pad]; };
    const boxes = [];   // lo que el sendero y los garabatos no pisan: el dibujo y el texto de cada estación
    const stations = [...sheet.querySelectorAll('.station')].map((el) => {
      const picEl = el.querySelector('.st-pic') || el, pic = picEl.getBoundingClientRect(), body = el.querySelector('.lc-body');
      boxes.push(rectOf(picEl, 5));
      if (body) for (const line of body.children) boxes.push(rectOf(line, 3));   // renglón a renglón: a los lados del texto se puede pasar
      return { x: (pic.left + pic.width / 2 - box.left) / u, y: (pic.top + pic.height / 2 - box.top) / u, locked: el.classList.contains('locked') };
    });
    const blocked = (x, y, pad) => boxes.some((b) => x > b[0] - pad && x < b[2] + pad && y > b[1] - pad && y < b[3] + pad);
    // garabatos, donde no estorban
    const rnd = TD.util.rng(W * 31 + Hh);
    for (let i = 0; i < Math.round(W * Hh / 1500); i++) {
      const d = DOODLES[Math.floor(rnd() * DOODLES.length)], x = Math.floor(8 + rnd() * (W - 20)), y = Math.floor(8 + rnd() * (Hh - 18));
      if (blocked(x + 3, y + 2, 5)) continue;
      const c = INK[1 + Math.floor(rnd() * 2)];
      d.forEach((row, j) => { for (let k = 0; k < row.length; k++) if (row[k] !== '.') p.set(x + k, y + j, row[k] === 'b' ? INK[0] : c); });
    }
    // el sendero: entra por el borde, pasa por cada estación y sigue más allá de la última (quedan capítulos).
    // Lo ya andado lleva huellas del color del bando; lo que falta, puntos de tinta.
    const acc = hex(getComputedStyle(sheet).getPropertyValue('--accent-deep').trim() || '#9c4f0a');
    const print = (x, y, c) => { p.rect(x - 1, y, 3, 3, c); p.set(x - 2, y - 2, c); p.set(x, y - 2, c); p.set(x + 2, y - 2, c); };
    const pts = [];
    if (stations.length) {
      pts.push({ x: 3, y: stations[0].y, walked: true });
      for (const s of stations) pts.push({ x: s.x, y: s.y, walked: !s.locked });
      pts.push({ x: W - 4, y: stations[stations.length - 1].y, walked: false });
    }
    let dist = 0;
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1], len = Math.hypot(b.x - a.x, b.y - a.y), walked = b.walked;
      const bend = (i % 2 ? -1 : 1) * Math.min(12, len * 0.12), nx = -(b.y - a.y) / (len || 1), ny = (b.x - a.x) / (len || 1);
      for (let d = 0; d < len; d += 1) {
        const t = d / len, k = Math.sin(t * Math.PI) * bend, x = Math.round(a.x + (b.x - a.x) * t + nx * k), y = Math.round(a.y + (b.y - a.y) * t + ny * k);
        dist += 1;
        if (blocked(x, y, 1)) continue;
        if (walked) { if (dist % 3 === 0) p.set(x, y, INK[2]); if (dist % 10 === 0) { const side = (dist / 10) % 2 ? 3 : -3; print(Math.round(x + nx * side), Math.round(y + ny * side), acc); } }
        else if (dist % 7 < 2) p.rect(x, y, 2, 2, INK[0]);
      }
    }
    // abajo a la izquierda, si hay sitio: el río y el Molino, donde gira la Rueda
    const mx = 10, my = Hh - 30, free = [[0, 0], [78, 0], [0, 22], [78, 22], [40, 10]].every(([dx, dy]) => !blocked(mx + dx, my + dy, 4));
    if (free && W > 200 && TD.font) {
      for (let i = 0; i < 3; i++) for (let x = 0; x < 66 - i * 8; x++) p.set(mx + x + i * 5, my + 16 + i * 4 + Math.round(Math.sin((x + i * 6) / 3.6) * 1.3), INK[1 + (i & 1)]);
      p.blit(A.wheelIcon(5), mx + 4, my + 2);
      TD.font.draw(p, 'el Molino', mx + 20, my - 1, INK[0]);
    }
    // rosa de los vientos en una esquina libre
    const rx = W - 16, ry = Hh - 16;
    if (!blocked(rx, ry, 10)) {
      for (let i = -9; i <= 9; i++) { p.set(rx + i, ry, INK[1]); p.set(rx, ry + i, INK[1]); if (Math.abs(i) < 6) { p.set(rx + i, ry + i, INK[2]); p.set(rx + i, ry - i, INK[2]); } }
      p.poly([[rx - 2, ry], [rx + 0.5, ry - 11], [rx + 3, ry]], INK[0]); p.ellipse(rx + 0.5, ry + 0.5, 2.5, 2.5, INK[0]);
    }
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, W, Hh);
    ctx.drawImage(p.toCanvas(), 0, 0);
  }

  /* ------------------------------------------------------- gestor de escenas */
  const T0 = (globalThis.performance ? performance.now() : Date.now());
  const now = () => ((globalThis.performance ? performance.now() : Date.now()) - T0) / 1000;
  const mq = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  const reduced = () => !!(mq && mq.matches);
  let st = null;          // la escena montada
  const dioramas = [];    // dioramas ya pintados, del más viejo al más reciente
  let timer = 0, resizeTimer = 0;

  /** Ampliación de la interfaz de los menús en monitores grandes (--z en css/menus.css). */
  function zoom() {
    const ov = document.getElementById('overlay');
    return (ov && parseFloat(getComputedStyle(ov).getPropertyValue('--z'))) || 1;
  }
  // Según el navegador, las medidas de algo ampliado con `zoom` vienen en píxeles de pantalla o divididas
  // por la ampliación. Se averigua una vez, con una caja de prueba.
  let zoomDivides = null;
  function rectScale() {
    const z = zoom();
    if (z === 1) return 1;
    if (zoomDivides == null) {
      const probe = document.createElement('div');
      probe.style.cssText = 'position:absolute;left:0;top:0;width:10px;height:10px;zoom:2;visibility:hidden';
      document.body.appendChild(probe);
      zoomDivides = probe.getBoundingClientRect().width < 15;
      probe.remove();
    }
    return zoomDivides ? z : 1;
  }
  /** Lo que la interfaz tapa del telón, en píxeles de arte: la hoja entera o, si la pantalla ocupa todo, sus piezas. */
  function covered() {
    const { ov, cv, K } = st, sc = ov.querySelector('.screen');
    if (!sc) return [];
    const k = rectScale(), rect = (el) => { const r = el.getBoundingClientRect(); return { left: r.left * k, top: r.top * k, right: r.right * k, bottom: r.bottom * k, width: r.width * k, height: r.height * k }; };
    const ob = ov.getBoundingClientRect(), r0 = rect(sc);
    const left = ob.left + (parseFloat(cv.style.left) || 0), top = ob.top + ov.clientHeight - cv.height * K;
    const whole = r0.width > ob.width * 0.9 && r0.height > ob.height * 0.9;
    return (whole ? [...sc.children] : [sc]).map(rect).filter((r) => r.width > 0 && r.height > 0)
      .map((r) => [Math.floor((r.left - left) / K) - 2, Math.floor((r.top - top) / K) - 2, Math.ceil((r.right - left) / K) + 2, Math.ceil((r.bottom - top) / K) + 2]);
  }
  function build() {
    const { ov, o } = st;
    const vw = ov.clientWidth || innerWidth, vh = ov.clientHeight || innerHeight;
    const K = clamp(Math.round(Math.min(vw / 320, vh / 190)), 2, 8);
    const W = Math.ceil(vw / K), H = Math.ceil(vh / K);
    st.K = K;
    st.cv.width = W; st.cv.height = H;
    st.cv.style.width = W * K + 'px'; st.cv.style.height = H * K + 'px';
    st.cv.style.left = Math.floor((vw - W * K) / 2) + 'px';        // centrado, sin medios píxeles
    if (o.scene === 'rueda') st.scene = buildWheel(W, H, o, reduced());
    else {
      // Pintar un diorama cuesta decenas de milisegundos: los últimos se guardan. El telón quieto de las
      // pantallas secundarias (atenuado, casi tapado) aprovecha cualquiera del mismo bando y tamaño.
      const avoid = covered(), base = `${W}x${H}|${o.faction}|${o.look || ''}|${o.fiesta ? 1 : 0}|`;
      st.avoidKey = avoid.join(';');
      let hit = dioramas.find((d) => (o.still ? d.key.startsWith(base) : d.key === base + st.avoidKey));
      if (!hit) { hit = { key: base + st.avoidKey, scene: buildDiorama(W, H, { ...o, avoid }) }; if (dioramas.length >= 4) dioramas.shift(); }
      else dioramas.splice(dioramas.indexOf(hit), 1);
      dioramas.push(hit);
      st.scene = hit.scene;
    }
    const g = st.scene.glow;
    st.wrap.style.setProperty('--glow-x', (g.x * 100).toFixed(1) + '%');
    st.wrap.style.setProperty('--glow-y', (g.y * 100).toFixed(1) + '%');
    st.wrap.style.setProperty('--glow-rgb', g.rgb);
    ov.style.setProperty('--k', K);
    frame();
  }
  function frame() { if (st && st.scene) st.scene.draw(st.ctx, st.o.still ? 2.5 : now()); }
  function tick() {
    if (!st || !st.cv.isConnected || st.ov.classList.contains('hidden')) { unmount(); return; }
    frame();
    if (st.sheen) st.sheen();
  }
  const wantsMotion = () => !!(st && st.scene && st.scene.animated && !st.o.still && !reduced() && !document.hidden);
  function sync() {
    const run = wantsMotion();
    if (run && !timer) timer = setInterval(tick, 100);
    else if (!run && timer) { clearInterval(timer); timer = 0; }
  }
  function onResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      resizeTimer = 0;
      // El mapa reparte sus estaciones según la ventana: se vuelve a armar entero.
      if (TD.ui && TD.ui.screen === 'levels') { TD.ui.showLevels(); return; }
      if (st) { build(); sync(); }
      if (trailSheet) drawTrail(trailSheet);
    }, 140);
  }
  /** La interfaz cambió de tamaño (llegó la letra, se partió un renglón): si tapa otra cosa, la escena se reacomoda. */
  function onLayout() {
    if (!st || st.o.scene !== 'diorama' || resizeTimer) return;
    if (covered().join(';') !== st.avoidKey) { build(); sync(); }
  }
  function onChange() { if (st) { sync(); if (!timer) frame(); } }

  let trailSheet = null, trailObs = null, layoutObs = null;
  function watchTrail(ov) {
    trailSheet = ov.querySelector('.map-land');
    if (!trailSheet) return;
    try { drawTrail(trailSheet); } catch (e) { trailSheet = null; return; }   // sin sendero el mapa se usa igual
    // La letra propia y las viñetas llegan un instante después y mueven las estaciones: se vuelve a trazar.
    if (typeof ResizeObserver === 'function') { trailObs = new ResizeObserver(() => { if (trailSheet) drawTrail(trailSheet); }); trailObs.observe(trailSheet); for (const s of trailSheet.querySelectorAll('.station')) trailObs.observe(s); }
  }

  /** Rótulo del título: cada tanto lo cruza un destello. Lo mueve el mismo temporizador de la escena. */
  function logoSheen(ov) {
    const cv = ov.querySelector('canvas[data-art="logo"]');
    if (!cv) return null;
    let last = -1;
    return () => {
      const u = now() % 6.5, x = u < 1.3 ? Math.round((u / 1.3) * (A.LOGO_SIZE.w + 30)) - 20 : null;
      if (x === last) return;
      last = x;
      A.paintLogo(cv, cv.dataset.faction, x);
    };
  }

  /** Monta el telón de una pantalla. o.scene: 'diorama' | 'rueda' | 'tablero' (se ve la partida) | nada. */
  function mount(ov, name, o = {}) {
    unmount();
    const sc0 = ov.querySelector('.screen');
    if (sc0 && ov.dataset.screen !== name) sc0.classList.add('entra');
    ov.dataset.screen = name;
    ov.dataset.scene = o.scene || 'ninguna';
    if (o.still) ov.dataset.veil = '1'; else delete ov.dataset.veil;   // telón quieto: va atenuado
    watchTrail(ov);
    addEventListener('resize', onResize);
    if (o.scene !== 'diorama' && o.scene !== 'rueda') return;
    const wrap = document.createElement('div');
    wrap.className = 'backdrop';
    wrap.setAttribute('aria-hidden', 'true');
    const cv = document.createElement('canvas');
    wrap.appendChild(cv);
    wrap.appendChild(document.createElement('i'));
    ov.appendChild(wrap);                                         // después de la pantalla: sigue siendo el primer hijo
    st = { ov, wrap, cv, ctx: cv.getContext('2d'), name, o, scene: null, K: 2, sheen: null };
    try { build(); } catch (e) { if (globalThis.console) console.warn('menu-scenes: no se pudo pintar el telón', e); wrap.remove(); st = null; return; }
    st.sheen = o.still ? null : logoSheen(ov);
    sync();
    if (o.scene === 'diorama' && typeof ResizeObserver === 'function') {
      layoutObs = new ResizeObserver(onLayout);
      const sc = ov.querySelector('.screen');
      if (sc) { layoutObs.observe(sc); for (const el of sc.children) layoutObs.observe(el); }
    }
    document.addEventListener('visibilitychange', onChange);
    if (mq && mq.addEventListener) mq.addEventListener('change', onChange);
  }
  /** Desmonta el telón y detiene todo lo que estuviera animándose. */
  function unmount() {
    if (timer) { clearInterval(timer); timer = 0; }
    if (resizeTimer) { clearTimeout(resizeTimer); resizeTimer = 0; }
    if (trailObs) { trailObs.disconnect(); trailObs = null; }
    if (layoutObs) { layoutObs.disconnect(); layoutObs = null; }
    trailSheet = null;
    removeEventListener('resize', onResize);
    document.removeEventListener('visibilitychange', onChange);
    if (mq && mq.removeEventListener) mq.removeEventListener('change', onChange);
    if (st) { st.wrap.remove(); st = null; }
  }

  TD.menuScenes = { mount, unmount, buildDiorama, buildWheel, drawTrail, zoom, get running() { return !!timer; }, get mounted() { return st ? st.o.scene : null; } };
})();
