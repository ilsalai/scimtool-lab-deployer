/* Nueve Vidas · arte de los menús: el retablo.
 * Los menús son tablones, pergamino y marcos dorados, y todo se pinta aquí con
 * el mismo motor de pixel art del tablero (js/pixel.js). Al arrancar se
 * generan las texturas, los marcos de nueve piezas y los iconos, y se publican
 * como variables CSS (--px-...) que usa css/menus.css. También viven aquí el
 * rótulo «NUEVE VIDAS», las viñetas de los niveles (el plano de cada tablero
 * en miniatura, con su ruta y su luz) y los medallones de los retratos.
 *
 * Todo está en "píxeles de arte": el CSS lo amplía por un factor entero (--u)
 * con image-rendering: pixelated, así que nada se suaviza. */
(function () {
  const TD = (globalThis.TD = globalThis.TD || {});
  const { Px, hex, tone, mix, hash2, pack } = TD.px;
  const SPR = TD.sprites;

  const H = (arr) => arr.map((c) => hex(c));
  /* Paletas, de claro a oscuro. */
  const PAL = {
    tinta: hex('#2b1a0e'),
    pergamino: H(['#f7ecd0', '#f1e2bd', '#ead7aa', '#d9c08c', '#b89862', '#8a6a3f']),
    nogal: H(['#8a6038', '#6b4828', '#573a20', '#452d18', '#2c1c0f', '#1c110a']),
    roble: H(['#e3b877', '#cf9e5c', '#b98848', '#9c6f38', '#6e4a22', '#3a2616']),
    ambar: H(['#ffd98a', '#f8bd55', '#f1a53c', '#cf7f22', '#8f4f12', '#4a2508']),
    verde: H(['#d6f2a8', '#b6e283', '#9bd36b', '#6aa844', '#3f7429', '#1d3a12']),
    rojo: H(['#f0938a', '#d9544f', '#b8323a', '#8b2029', '#5a141b', '#2e070b']),
    oro: H(['#fff6c9', '#fbe08a', '#f1c74c', '#d9a02e', '#a06a17', '#5a3608']),
    hierro: H(['#d5dadf', '#9aa1a8', '#6a7179', '#444a51', '#25292e']),
  };
  const FACTION_PAL = { gatos: 'ambar', roedores: 'verde' };

  /** Ruido de valor que se repite cada (px, py) píxeles: las texturas hacen mosaico sin costura. */
  function pnoise(x, y, sx, sy, px, py, seed) {
    const nx = Math.max(1, Math.round(px / sx)), ny = Math.max(1, Math.round(py / sy));
    const fx = x / sx, fy = y / sy, x0 = Math.floor(fx), y0 = Math.floor(fy);
    let tx = fx - x0, ty = fy - y0;
    tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
    const h = (i, j) => hash2(((i % nx) + nx) % nx, ((j % ny) + ny) % ny, seed);
    const a = h(x0, y0), b = h(x0 + 1, y0), c = h(x0, y0 + 1), d = h(x0 + 1, y0 + 1);
    return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
  }

  /** Dibujo a partir de filas de letras; `pal` dice qué color es cada letra ('.' es vacío). */
  function stamp(rows, pal) {
    const h = rows.length, w = rows[0].length, p = new Px(w, h);
    rows.forEach((s, y) => { for (let x = 0; x < w; x++) { const c = pal[s[x]]; if (c) p.set(x, y, c); } });
    return p;
  }
  /** A cuántos píxeles (en cruz) está el borde de la forma: 1 es el propio borde. Tope `max`. */
  function ring(p, x, y, max) {
    for (let d = 1; d <= max; d++) {
      if (!p.get(x - d, y) || !p.get(x + d, y) || !p.get(x, y - d) || !p.get(x, y + d)) return d;
    }
    return max + 1;
  }

  /* -------------------------------------------------------------- texturas */
  /** Pergamino: tres tonos casi iguales en manchas grandes, motas y alguna fibra. 96×96, en mosaico.
   *  Tiene que quedar callado: encima va texto largo. */
  const SHEET = 96;
  function parchmentTile() {
    const N = SHEET, p = new Px(N, N), P = PAL.pergamino, T = H(['#f5e9c9', '#f1e2bd', '#ecdbb2']);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const n = pnoise(x, y, 24, 24, N, N, 11) * 0.62 + pnoise(x, y, 12, 12, N, N, 12) * 0.38;
      let c = n < 0.33 ? T[2] : n < 0.7 ? T[1] : T[0];
      const h = hash2(x, y, 13);
      if (h < 0.005) c = P[3]; else if (h > 0.995) c = P[0];
      p.set(x, y, c);
    }
    for (let i = 0; i < 14; i++) { // fibras
      const x0 = Math.floor(hash2(i, 1, 14) * N), y0 = Math.floor(hash2(i, 2, 14) * N), len = 2 + Math.floor(hash2(i, 3, 14) * 3);
      for (let k = 0; k < len; k++) p.set((x0 + k) % N, y0, P[2]);
    }
    return p;
  }

  /** Tablas horizontales con veta, juntas desfasadas y canto iluminado. w×h en mosaico. */
  function woodTile(r, w = 64, h = 24, board = 12, seed = 21) {
    const p = new Px(w, h);
    for (let y = 0; y < h; y++) {
      const row = Math.floor(y / board), ly = y % board;
      for (let x = 0; x < w; x++) {
        const xs = (x + row * 27) % w;
        const n = pnoise(xs, y, 16, 3, w, h, seed + row * 3) * 0.7 + pnoise(xs, y, 5, 2, w, h, seed + 9) * 0.3;
        let c = n < 0.34 ? r[3] : n < 0.7 ? r[2] : r[1];
        if (hash2(xs, y, seed + 5) < 0.02) c = r[3];
        if (ly === 0) c = n < 0.5 ? r[1] : r[0];           // canto de arriba, al sol
        else if (ly === board - 1) c = r[4];               // junta entre tablas
        if (xs === 0) c = r[4]; else if (xs === 1 && ly > 0 && ly < board - 1) c = r[1]; // testa de la tabla
        p.set(x, y, c);
      }
    }
    return p;
  }

  /* ----------------------------------------------------- marcos de 9 piezas */
  /** Hoja de pergamino: borde irregular y tostado. Corte 8, centro del tamaño del mosaico. */
  function sheetFrame(tile) {
    const S = 8, M = SHEET, N = S * 2 + M, p = new Px(N, N), P = PAL.pergamino;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const dx = Math.min(x, N - 1 - x), dy = Math.min(y, N - 1 - y);
      if (dx + dy < 2) continue;                                               // esquinas cortadas
      if ((dx === 0 || dy === 0) && hash2(x, y, 5) < 0.28) continue;           // mordiscos del borde
      p.set(x, y, tile.get((x - S + M) % M, (y - S + M) % M));
    }
    const out = new Px(N, N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const c = p.get(x, y);
      if (!c) continue;
      const d = ring(p, x, y, 3);
      out.set(x, y, d === 1 ? P[5] : d === 2 ? P[4] : d === 3 ? P[3] : c);
    }
    return out;
  }

  /** Tablón: madera con bisel, contorno y un clavo en cada esquina. Corte 8, centro 64×24. */
  function boardFrame(tile, r) {
    const S = 8, MW = tile.w, MH = tile.h, W = S * 2 + MW, Hh = S * 2 + MH, p = new Px(W, Hh);
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
      const dx = Math.min(x, W - 1 - x), dy = Math.min(y, Hh - 1 - y), d = Math.min(dx, dy);
      if (dx + dy < 1) continue;
      let c = tile.get((x - S + MW * 2) % MW, (y - S + MH * 2) % MH);
      if (d === 0) c = r[5];
      else if (d === 1) c = (y === 1 || x === 1) ? r[0] : r[4];
      else if (d === 2) c = (y === 2 || x === 2) ? r[1] : r[3];
      p.set(x, y, c);
    }
    const I = PAL.hierro;
    for (const [nx, ny] of [[4, 4], [W - 6, 4], [4, Hh - 6], [W - 6, Hh - 6]]) {
      p.rect(nx, ny, 2, 2, I[2]); p.set(nx, ny, I[0]); p.set(nx + 1, ny + 1, I[4]); p.set(nx, ny + 2, r[4]); p.set(nx + 1, ny + 2, r[4]);
    }
    return p;
  }

  /** Botón: una tablilla con canto. Cortes: arriba 4, lados 5, abajo 7; centro 16×8.
   *  o.pressed: hundida (la cara baja dos píxeles y el canto casi desaparece).
   *  o.flat: etiqueta sin relieve. o.grain: veta de madera. o.nails: clavitos. */
  function buttonFrame(r, o = {}) {
    const W = 26, Hh = 19, p = new Px(W, Hh);
    const top = o.pressed ? 2 : 0, lip = o.pressed ? 1 : o.flat ? 1 : 3;
    const faceEnd = Hh - 2 - lip;                       // última fila de la cara
    for (let y = top; y < Hh; y++) for (let x = 0; x < W; x++) {
      const edgeX = x === 0 || x === W - 1;
      if (o.flat && y > faceEnd + lip + 1) continue;    // la etiqueta no tiene canto: deja aire abajo
      const last = o.flat ? faceEnd + lip + 1 : Hh - 1;
      if ((y === top || y === last) && edgeX) continue; // esquinas redondeadas
      let c;
      if (y === top || y === last || edgeX) c = r[5];
      else if (y > faceEnd) c = r[4];                                  // canto
      else if (y === top + 1) c = r[0];                                // filo de arriba
      else if (y === faceEnd) c = r[3];
      else if (x === 1) c = r[1];
      else if (x === W - 2) c = r[3];
      else {
        c = r[2];
        // La veta se repite cada 16×8, igual que la pieza central: el mosaico no deja costura.
        if (o.grain) { const n = pnoise(x - 5, y - 4, 8, 2, 16, 8, 31); c = n < 0.3 ? r[3] : n > 0.78 ? r[1] : r[2]; }
        else if (!o.pressed && y <= 3) c = r[1];                       // la pintura brilla arriba
      }
      p.set(x, y, c);
    }
    if (o.nails && !o.pressed) for (const [nx, ny] of [[3, 3], [W - 4, 3], [3, faceEnd - 2], [W - 4, faceEnd - 2]]) { p.set(nx, ny, r[5]); p.set(nx, ny + 1, r[0]); }
    return p;
  }

  /** Cinta de tela con los extremos cortados en zigzag. Cortes: arriba 2, abajo 3, lados 5; centro 8×8. */
  function ribbonFrame(r) {
    const W = 18, Hh = 13, p = new Px(W, Hh);
    const zig = [0, 1, 2, 1];
    for (let y = 0; y < Hh - 1; y++) for (let x = 0; x < W; x++) {
      const b = zig[(y + 2) % 4], dx = Math.min(x, W - 1 - x);
      if (dx < b) continue;
      let c = r[2];
      if (y === 0 || y === Hh - 2 || dx === b) c = r[5];
      else if (y === 1) c = r[0];
      else if (y === Hh - 3) c = r[3];
      else if (dx === b + 1) c = x < W / 2 ? r[1] : r[3];
      p.set(x, y, c);
    }
    for (let x = 2; x < W - 2; x++) p.set(x, Hh - 1, pack(0, 0, 0, 70));  // sombra
    return p;
  }

  /** Tarjeta pequeña de pergamino (fichas, estadísticas). Corte 4, centro 16. */
  function cardFrame(dark = false) {
    const S = 4, M = 16, N = S * 2 + M, p = new Px(N, N), P = PAL.pergamino;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const dx = Math.min(x, N - 1 - x), dy = Math.min(y, N - 1 - y), d = Math.min(dx, dy);
      if (dx + dy < 1) continue;
      let c = pnoise(x, y, 8, 8, M, M, 51) < 0.5 ? P[0] : P[1];        // trama propia, que se repite cada 16
      if (dark) c = mix(c, P[4], 0.34);
      if (d === 0) c = P[5];
      else if (d === 1) c = (y === 1 || x === 1) ? P[0] : P[4];
      p.set(x, y, c);
    }
    return p;
  }

  /** Medallón redondo para los retratos: aro dorado y, adentro, un cielo del color del bando. 40×40. */
  function medallion(kind) {
    const N = 40, p = new Px(N, N), O = PAL.oro, c0 = 19.5;
    const sky = { gatos: ['#5b3a63', '#b8553f', '#f0a04a', '#5d7a3a'], roedores: ['#14233f', '#1f4a55', '#3f8068', '#3d6a34'], gris: ['#3a3840', '#4b4852', '#63606a', '#3f3d44'] }[kind].map((c) => hex(c));
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const nx = (x - c0) / c0, ny = (y - c0) / c0, d = Math.hypot(x - c0, y - c0);
      if (d > 19.6) continue;
      let c;
      if (d > 18.6) c = O[5];
      else if (d > 15.4) { const v = nx * -0.6 + ny * -0.8; c = v > 0.45 ? O[0] : v > 0.05 ? O[1] : v > -0.4 ? O[2] : v > -0.75 ? O[3] : O[4]; }
      else if (d > 14.4) c = O[5];
      else if (y >= 28) c = y === 28 ? tone(sky[3], 0.25) : sky[3];
      else { const t = y / 28 + ((x + y) & 1 ? 0.06 : -0.06); c = t < 0.38 ? sky[0] : t < 0.72 ? sky[1] : sky[2]; }
      p.set(x, y, c);
    }
    return p;
  }

  /* ----------------------------------------------------------------- iconos */
  const PAW = ['..h.h..', '..o.o..', 'h.....h', 'o.hoo.o', '.hoooo.', '.ooooo.', '.oo.oo.'];
  const STAR7 = ['...h...', '..hoo..', 'hhooooo', '.hoooo.', '.ooooo.', '.oo.oo.', '.o...o.'];
  const CAN = ['.lllll.', 'ttttttt', 'rhrrrrr', 'rhrrrrr', 'rrrrrrr', 'ttttttd', '.ddddd.'];
  const SEED = ['...o...', '..oho..', '.ohooo.', '.ohood.', '.ooood.', '..odd..', '...d...'];
  const LOCK = ['..ooooo..', '.oo...oo.', '.o.....o.', '.o.....o.', 'ooooooooo', 'ohhhhhhho', 'oooo.oooo', 'oooo.oooo', 'ooooooood', '.ooooodd.'];
  const CHRON = {
    born: [['.....y.....', '..y..y..y..', '...y...y...', '....yyy....', '.y.yhhyy.y.', '...yhyyy...', '..yyyyyyy..', 'ooooooooooo'], { y: '#e9a92c', h: '#fff1b0', o: '#8a6a3f' }],
    death: [['rr.....rr', 'rrr...rrr', '.rrr.rrr.', '..rrrrr..', '...rrr...', '..rrrrr..', '.rrr.rrr.', 'rrr...rrr', 'rr.....rr'], { r: '#a8352c' }],
    ninth: [['..ooooo..', '.olllllo.', 'ollllllso', 'ollkklsso', 'olkkkklso', 'ollkklsso', 'ollkklsso', 'ollllssso', 'gglllssgg', 'ggggggggg'], { o: '#4a4f57', l: '#c3c8ce', s: '#8d949b', k: '#5a6168', g: '#6f9a4c' }],
    win: [STAR7, { o: '#e9a92c', h: '#fff1b0' }],
    war: [['y....y....y', 'yy..yhy..yy', 'yhy.yhy.yyy', 'yhyyyhyyyyy', 'yryybyybyry', 'yyyyyyyyyyy', 'ddddddddddd'], { y: '#f1c74c', h: '#fff6c9', d: '#a06a17', r: '#e5484d', b: '#4fa3e0' }],
    echo: [['..bbbbb..', '.bhhbbbb.', 'bhkbbbkbb', 'bbkbbbkbb', 'bbbbbbbbb', 'bbbbbbbbd', 'bbbbbbbdd', 'bbbbbbbdd', 'b.bb.bb.d'], { b: '#9cc6f2', h: '#e3f1ff', d: '#6f9fd6', k: '#22314d' }],
    // Los Fieles: un perro sentado mirando, con la lengua afuera.
    fieles: [['.dd.....dd.', 'ddd.....ddd', 'dbbbbbbbbbd', 'dbbkbbbkbbd', '.bbbbbbbbb.', '.bbwwnwwbb.', '..bwwwwwb..', '..bwwrwwb..', '...bbrbb...', '.....r.....'], { b: '#c99a5e', d: '#6e4a2a', w: '#f1dfbd', k: '#2a1a12', n: '#2a1a12', r: '#d8566a' }],
    boss: [['pp.ppp.pp', 'ph.php.pd', 'phpppppdd', '.phppppd.', '..hpppd..', '..hpkpd..', '..hpkpd..', '..hpppd..', '.phppppd.', 'ppppppppd'], { p: '#8a78b0', h: '#b9a9dc', d: '#5c4d80', k: '#241c38' }],
  };
  const tint = (rows, o, h) => stamp(rows, { o: hex(o), h: hex(h || o) });
  /** El mismo icono con un píxel de aire alrededor y, si se pide, contorno: para leerse sobre pergamino. */
  function framed(px, outline = true) {
    const p = new Px(px.w + 2, px.h + 2).blit(px, 1, 1);
    return outline ? p.outline(0.55) : p;
  }

  /** Estrella de cinco puntas con volumen y contorno (las de la victoria). */
  function bigStar(R, on) {
    const N = R * 2 + 3, p = new Px(N, N), c = N / 2, O = PAL.oro;
    const pts = [];
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? R * 0.46 : R; pts.push([c + Math.cos(a) * r, c + 0.6 + Math.sin(a) * r]); }
    p.poly(pts, on ? O[2] : hex('#6b5236'));
    if (on) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (!p.get(x, y)) continue;
      const v = (x - c) + (y - c) * 1.25;
      p.set(x, y, v < -R * 0.55 ? O[0] : v < -R * 0.1 ? O[1] : v > R * 0.7 ? O[3] : O[2]);
    }
    p.outline(on ? 0.6 : 0.4);
    if (!on) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const c0 = p.get(x, y); if (c0) p.set(x, y, mix(c0, pack(60, 44, 26, 0), 0.45)); }
    return p;
  }

  /** Ruedita de carro (icono de la Crónica y adorno). */
  function wheelIcon(R = 5, woodHex = '#a9763f', darkHex = '#6e4a22') {
    const N = R * 2 + 1, p = new Px(N, N), wood = hex(woodHex), dark = hex(darkHex);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const dx = x - R, dy = y - R, d = Math.hypot(dx, dy);
      if (d > R + 0.3) continue;
      if (d > R - 1.2) p.set(x, y, dy < 0 ? wood : dark);
      else if (d < 1.2) p.set(x, y, dark);
      else if (dx === 0 || dy === 0 || Math.abs(dx) === Math.abs(dy)) p.set(x, y, wood);
    }
    return p;
  }

  /* ------------------------------------------------------- variables de CSS */
  const urls = {};
  const reg = (name, px) => { urls[name] = px.toCanvas().toDataURL('image/png'); return px; };

  function install() {
    if (typeof document === 'undefined') return;
    const parch = reg('t-pergamino', parchmentTile());
    const nogal = reg('t-nogal', woodTile(PAL.nogal));
    reg('f-hoja', sheetFrame(parch));
    reg('f-tablon', boardFrame(nogal, PAL.nogal));
    reg('f-tarjeta', cardFrame());
    reg('f-tarjeta-osc', cardFrame(true));
    const tag = [...PAL.pergamino]; tag[2] = PAL.pergamino[3]; tag[1] = PAL.pergamino[2]; tag[3] = PAL.pergamino[4];
    for (const [name, r, o] of [['madera', PAL.nogal, { grain: true, nails: true }], ['ambar', PAL.ambar, {}], ['verde', PAL.verde, {}], ['rojo', PAL.rojo, {}], ['papel', tag, { flat: true }]]) {
      reg('b-' + name, buttonFrame(r, o));
      reg('b-' + name + '-p', buttonFrame(r, { ...o, pressed: true }));
    }
    reg('f-cinta-ambar', ribbonFrame(PAL.ambar));
    reg('f-cinta-verde', ribbonFrame(PAL.verde));
    for (const k of ['gatos', 'roedores', 'gris']) reg('m-' + k, medallion(k));
    // vidas, moneda, candado
    reg('i-huella-ambar', tint(PAW, '#f1a53c', '#ffd98a'));
    reg('i-huella-no', stamp(PAW, { o: pack(138, 106, 63, 120), h: pack(138, 106, 63, 120) }));
    reg('i-milagro', tint(STAR7, '#9bd36b', '#d6f2a8'));
    reg('i-milagro-no', stamp(STAR7, { o: pack(138, 106, 63, 120), h: pack(138, 106, 63, 120) }));
    // las mismas, con contorno (9×9): sobre pergamino el ámbar y el verde solos se pierden
    reg('i-huella-ambar-b', framed(tint(PAW, '#f1a53c', '#ffd98a')));
    reg('i-huella-verde-b', framed(tint(PAW, '#8cc95c', '#d6f2a8')));
    reg('i-huella-no-b', framed(stamp(PAW, { o: pack(138, 106, 63, 110), h: pack(138, 106, 63, 110) }), false));
    reg('i-milagro-b', framed(tint(STAR7, '#8cc95c', '#d6f2a8')));
    reg('i-milagro-no-b', framed(stamp(STAR7, { o: pack(138, 106, 63, 110), h: pack(138, 106, 63, 110) }), false));
    reg('i-lata', stamp(CAN, { l: hex('#eef3f6'), t: hex('#b4bcc4'), d: hex('#7c858e'), r: hex('#e5484d'), h: hex('#f7a3a3') }));
    reg('i-semilla', stamp(SEED, { o: hex('#e2c56a'), h: hex('#fff4bd'), d: hex('#b08a34') }));
    reg('i-candado', stamp(LOCK, { o: hex('#6a7179'), h: hex('#aab1b8'), d: hex('#444a51') }));
    reg('i-estrella', bigStar(4, true));
    reg('i-estrella-no', bigStar(4, false));
    reg('i-estrellon', bigStar(9, true));
    reg('i-estrellon-no', bigStar(9, false));
    for (const k of Object.keys(CHRON)) { const pal = {}; for (const [ch, c] of Object.entries(CHRON[k][1])) pal[ch] = hex(c); reg('c-' + k, stamp(CHRON[k][0], pal)); }
    reg('c-wheel', wheelIcon(5));
    reg('c-rueda', wheelIcon(5, '#8fc0ea', '#3f6fae'));   // la misma Rueda, escarchada

    const style = document.createElement('style');
    style.id = 'menu-art';
    style.textContent = ':root{' + Object.entries(urls).map(([k, v]) => `--px-${k}:url(${v})`).join(';') + '}';
    document.head.appendChild(style);
  }

  /* ------------------------------------------------------------- el rótulo */
  const LOGO = {
    N: ['####.....####', '#####....####', '#####....####', '######...####', '######...####', '#######..####', '#######..####', '########.####', '####.########', '####..#######', '####..#######', '####...######', '####...######', '####....#####', '####....#####', '####.....####'],
    U: ['####.....####', '####.....####', '####.....####', '####.....####', '####.....####', '####.....####', '####.....####', '####.....####', '####.....####', '####.....####', '####.....####', '####.....####', '#####...#####', '#############', '.###########.', '..#########..'],
    E: ['###########', '###########', '###########', '####.......', '####.......', '####.......', '#########..', '#########..', '#########..', '####.......', '####.......', '####.......', '####.......', '###########', '###########', '###########'],
    V: ['####.....####', '####.....####', '####.....####', '.####...####.', '.####...####.', '.####...####.', '..####.####..', '..####.####..', '..####.####..', '...#######...', '...#######...', '...#######...', '....#####....', '....#####....', '.....###.....', '.....###.....'],
    I: ['########', '########', '########', '..####..', '..####..', '..####..', '..####..', '..####..', '..####..', '..####..', '..####..', '..####..', '..####..', '########', '########', '########'],
    D: ['########....', '##########..', '###########.', '####...#####', '####....####', '####....####', '####....####', '####....####', '####....####', '####....####', '####....####', '####....####', '####...#####', '###########.', '##########..', '########....'],
    A: ['.....###.....', '.....###.....', '....#####....', '....#####....', '...#######...', '...#######...', '..####.####..', '..####.####..', '.####...####.', '.####...####.', '.###########.', '.###########.', '.###########.', '####.....####', '####.....####', '####.....####'],
    S: ['..########..', '.##########.', '############', '####....####', '####....####', '####........', '######......', '.#########..', '..#########.', '......######', '........####', '####....####', '####....####', '############', '.##########.', '..########..'],
  };
  const LOGO_H = 16, LOGO_GAP = 2, LOGO_SPACE = 9;
  const logoWidth = (word) => [...word].reduce((s, ch) => s + LOGO[ch][0].length + LOGO_GAP, -LOGO_GAP);
  /** Tamaño en píxeles de arte del rótulo completo (con contorno, sombra y adorno). */
  const LOGO_SIZE = { w: logoWidth('NUEVE') + LOGO_SPACE + logoWidth('VIDAS') + 8, h: LOGO_H + 20 };

  /** Pinta «NUEVE VIDAS»: letras doradas con bisel, doble contorno, sombra y nueve gemas del color del bando.
   *  sheen: columna por donde pasa el destello (o null). */
  function paintLogo(canvas, faction = 'gatos', sheen = null) {
    const W = LOGO_SIZE.w, Hh = LOGO_SIZE.h, O = PAL.oro;
    if (canvas.width !== W || canvas.height !== Hh) { canvas.width = W; canvas.height = Hh; }
    const m = new Px(W, Hh);
    let x = 4;
    const y0 = 3;
    for (const word of ['NUEVE', 'VIDAS']) {
      for (const ch of word) {
        const rows = LOGO[ch];
        rows.forEach((s, r) => { for (let i = 0; i < s.length; i++) if (s[i] === '#') m.set(x + i, y0 + r, 1); });
        x += rows[0].length + LOGO_GAP;
      }
      x += LOGO_SPACE - LOGO_GAP;
    }
    const p = new Px(W, Hh);
    const bands = [O[0], O[0], O[1], O[1], O[1], O[1], O[2], O[2], O[2], O[2], O[2], O[3], O[3], O[3], O[3], O[4]];
    for (let y = 0; y < Hh; y++) for (let xx = 0; xx < W; xx++) {
      if (!m.get(xx, y)) continue;
      let c = bands[y - y0];
      if (!m.get(xx, y - 1)) c = hex('#fffdf0');                    // filo de arriba
      else if (!m.get(xx, y + 1)) c = O[4];                         // canto de abajo
      else if (!m.get(xx - 1, y)) c = tone(c, 0.3);
      else if (!m.get(xx + 1, y)) c = tone(c, -0.22);
      if (sheen != null) { const k = xx + (y - y0) * 0.6 - sheen; if (k >= 0 && k < 5) c = k >= 1 && k < 4 ? hex('#fffdf0') : tone(c, 0.5); }
      p.set(xx, y, c);
    }
    // doble contorno: marrón por dentro, casi negro por fuera; y sombra abajo
    const grow = (src, col) => {
      const out = new Px(W, Hh); out.d.set(src.d);
      for (let y = 0; y < Hh; y++) for (let xx = 0; xx < W; xx++) {
        if (src.get(xx, y)) continue;
        let near = false;
        for (let j = -1; j <= 1 && !near; j++) for (let i = -1; i <= 1; i++) if (src.get(xx + i, y + j)) { near = true; break; }
        if (near) out.set(xx, y, col);
      }
      return out;
    };
    let q = grow(grow(p, hex('#6a3a12')), hex('#22110a'));
    const sh = new Px(W, Hh);
    for (let y = 0; y < Hh; y++) for (let xx = 0; xx < W; xx++) if (q.get(xx, y)) { sh.set(xx, y + 2, pack(12, 6, 4, 150)); sh.set(xx, y + 3, pack(12, 6, 4, 80)); }
    sh.blit(q, 0, 0);
    // nueve gemas: las nueve vidas
    const F = PAL[FACTION_PAL[faction] || 'ambar'], gy = y0 + LOGO_H + 8, span = W - 40;
    sh.rect(14, gy + 1, W - 28, 1, hex('#22110a')); sh.rect(15, gy, W - 30, 1, O[3]);
    for (let i = 0; i < 9; i++) {
      const gx = 20 + Math.round((span * i) / 8);
      sh.rect(gx - 2, gy - 2, 5, 5, hex('#22110a')); sh.set(gx - 2, gy - 2, 0); sh.set(gx + 2, gy - 2, 0); sh.set(gx - 2, gy + 2, 0); sh.set(gx + 2, gy + 2, 0);
      sh.rect(gx - 1, gy - 1, 3, 3, F[2]); sh.set(gx - 1, gy - 1, F[0]); sh.set(gx, gy - 1, F[1]); sh.set(gx + 1, gy + 1, F[3]);
    }
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, W, Hh);
    ctx.drawImage(sh.toCanvas(), 0, 0);
  }

  /* ------------------------------------------------- viñetas de los niveles */
  const routeCache = new Map();
  /** El plano del nivel en miniatura: cada casilla mide `t` píxeles de arte y lleva los colores de su
   *  tema (hierba, camino, agua, losa) y la luz de su hora. Se ven la ruta, las madrigueras, los
   *  estorbos, las hogueras y la base. No arma una partida ni un renderizador: es una pasada de píxeles. */
  function routeMap(level, t) {
    const key = `${level.id}|${t}`;
    let p = routeCache.get(key);
    if (p) return p;
    const rows = level.map, R = rows.length, C = rows[0].length, th = (TD.THEMES && (TD.THEMES[level.theme] || TD.THEMES.jardin)) || {};
    const G = H(th.grass || ['#3d7a3b', '#4f9343', '#63a94f', '#7fbf5e']), P = H(th.path || ['#8a6a44', '#a98458', '#c29f6e', '#d7b988']);
    const Wt = H(th.water || ['#2a5f96', '#3a7dbb', '#57a0dc', '#b4e2f8']), K = H(th.concrete || ['#7b8187', '#93989d', '#aab0b3', '#c1c6c8']);
    const at = (c, r) => (r < 0 || r >= R || c < 0 || c >= C ? '.' : rows[r][c]);
    const road = (ch) => ch === '#' || ch === 'S' || ch === 'E';
    const seed = 7 + level.id.length * 13;
    p = new Px(C * t, R * t);
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      const ch = at(c, r);
      for (let y = 0; y < t; y++) for (let x = 0; x < t; x++) {
        const X = c * t + x, Y = r * t + y, h = hash2(X, Y, seed);
        let col;
        if (road(ch)) {
          col = h < 0.16 ? P[3] : h > 0.9 ? P[1] : P[2];
          if (y === 0 && !road(at(c, r - 1))) col = P[0];                    // el camino va hundido: pared en sombra arriba
          else if (x === 0 && !road(at(c - 1, r))) col = P[1];
          else if (y === t - 1 && !road(at(c, r + 1))) col = P[3];
        } else if (ch === '~') {
          col = th.frozen ? (h < 0.2 ? Wt[3] : h > 0.86 ? Wt[1] : Wt[2]) : (h < 0.14 ? Wt[2] : Wt[1]);
          if (y === 0 && at(c, r - 1) !== '~') col = Wt[0];
          else if (!th.frozen && (X + Y * 2) % 7 === 0 && h < 0.5) col = Wt[3];  // brillos
        } else if (ch === ':') {
          col = h < 0.25 ? K[2] : K[1];
          if (t >= 5 && (x === 0 || y === 0)) col = K[0];                      // juntas de las losas
        } else col = h < 0.3 ? G[2] : h > 0.93 ? G[3] : G[1];
        p.set(X, Y, col);
      }
    }
    // Lo que hay sobre el suelo, de arriba abajo para que lo de delante tape lo de atrás.
    const dark = (c, k) => tone(c, -k), blob = (cx, cy, rx, ry, c) => p.ellipse(cx, cy, rx, ry, c);
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      const ch = at(c, r), cx = c * t + t / 2, cy = r * t + t / 2, k = t / 8;
      if (ch === 'T') { blob(cx, cy + k, 3.2 * k, 3 * k, dark(G[0], 0.3)); blob(cx - 0.6 * k, cy, 2.6 * k, 2.4 * k, th.snowy ? hex('#e9f0f7') : dark(G[0], 0.05)); if (t >= 5) p.set(Math.round(cx - k), Math.round(cy - k), th.snowy ? hex('#ffffff') : G[2]); }
      else if (ch === 'R') { blob(cx, cy + k, 2.8 * k, 2 * k, K[0]); blob(cx - 0.4 * k, cy + 0.4 * k, 2 * k, 1.4 * k, K[2]); }
      else if (ch === 'C') { p.rect(Math.round(cx - 2.6 * k), Math.round(cy - 1.6 * k), Math.max(2, Math.round(5.2 * k)), Math.max(2, Math.round(3.6 * k)), hex('#6e4a22')); p.rect(Math.round(cx - 2.6 * k), Math.round(cy - 1.6 * k), Math.max(2, Math.round(5.2 * k)), 1, hex('#b98848')); }
      else if (ch === 'L') { p.rect(Math.round(cx), Math.round(cy - 2 * k), 1, Math.max(2, Math.round(4 * k)), hex('#2b2f36')); p.set(Math.round(cx), Math.round(cy - 2 * k), hex('#ffe9a8')); }
      else if (ch === 'H') { blob(cx, cy + 0.4 * k, 2.4 * k, 2 * k, hex('#3a2616')); blob(cx, cy, 1.5 * k, 1.5 * k, hex('#f1a53c')); p.set(Math.round(cx), Math.round(cy - 0.4 * k), hex('#fff1b0')); }
      else if (ch === 'S') { blob(cx, cy, 3 * k, 2.4 * k, dark(P[0], 0.25)); blob(cx, cy + 0.4 * k, 2.2 * k, 1.6 * k, hex('#1c110a')); }
    }
    // La luz de su hora: de día casi no se nota; de noche, todo azulea.
    const amb = th.mood && th.mood.ambient;
    if (amb) for (let i = 0; i < p.d.length; i++) {
      const v = p.d[i]; if (!v) continue;
      const m = (ch, a) => Math.round(ch * (0.3 + 0.7 * a / 255));
      p.d[i] = pack(m(v & 255, amb[0]), m((v >> 8) & 255, amb[1]), m((v >> 16) & 255, amb[2]), 255);
    }
    // La base, después de la luz: es a donde hay que mirar. Una caseta con la bandera del bando.
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      if (at(c, r) !== 'E') continue;
      const k = t / 8, x0 = Math.round(c * t + t / 2 - 3.5 * k), y0 = Math.round(r * t + t / 2 - 4 * k), w = Math.max(3, Math.round(7 * k)), hh = Math.max(3, Math.round(7 * k));
      const cats = level.faction !== 'roedores', F = PAL[cats ? 'ambar' : 'verde'];
      p.rect(x0 - 1, y0 - 1, w + 2, hh + 2, hex('#1c110a'));
      p.rect(x0, y0, w, hh, hex(cats ? '#9c6f38' : '#cf9e5c'));
      p.rect(x0, y0, w, Math.max(1, Math.round(2 * k)), cats ? hex('#eef3f6') : hex('#b8323a'));
      if (cats && w >= 5) { p.set(x0 + 1, y0, hex('#e5484d')); p.set(x0 + Math.floor(w / 2), y0, hex('#4fa3e0')); p.set(x0 + w - 2, y0, hex('#9bd36b')); }
      p.rect(x0 + Math.floor(w / 2) - Math.max(0, Math.round(k) - 1), y0 + hh - Math.max(2, Math.round(3 * k)), Math.max(1, Math.round(2 * k)), Math.max(2, Math.round(3 * k)), hex('#1c110a'));
      p.rect(x0 + w + 1, y0 - Math.max(2, Math.round(3 * k)), 1, hh + Math.max(2, Math.round(3 * k)), hex('#1c110a'));
      p.rect(x0 + w + 2, y0 - Math.max(2, Math.round(3 * k)), Math.max(2, Math.round(3 * k)), Math.max(2, Math.round(2 * k)), F[2]);
    }
    routeCache.set(key, p);
    return p;
  }
  /** Lo que mide el lienzo de una viñeta cuando cada casilla mide `t`: caben los tableros más grandes (18×12) y el marco. */
  const vignetteSize = (t) => ({ w: 18 * t + 8, h: 12 * t + 8 });

  const frameCache = new Map();
  /** Marco de retablo: arco arriba, madera (o pan de oro si el nivel está ganado). Devuelve { frame, mask }. */
  function nicheFrame(W, Hh, gold) {
    const key = `${W}x${Hh}|${gold ? 1 : 0}`;
    let f = frameCache.get(key);
    if (f) return f;
    const R = Math.min(14, Math.floor(W / 3)), T = 4, r = gold ? PAL.oro : PAL.nogal;
    const inside = (x, y, k) => {
      if (x < k || x >= W - k || y < k || y >= Hh - k) return false;
      if (y >= R) return true;
      const cx = x < R ? R : x >= W - R ? W - 1 - R : x;
      return Math.hypot(x - cx, y - R) <= R - k + 0.35;
    };
    const frame = new Px(W, Hh), mask = new Px(W, Hh);
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
      if (!inside(x, y, 0)) continue;
      if (inside(x, y, T)) { mask.set(x, y, 0xffffffff); continue; }
      const depth = inside(x, y, 3) ? 3 : inside(x, y, 2) ? 2 : inside(x, y, 1) ? 1 : 0;
      const lit = x + y < (W + Hh) / 2;
      frame.set(x, y, depth === 0 || depth === 3 ? r[5] : depth === 1 ? (lit ? r[0] : r[3]) : (lit ? r[1] : r[4]));
      if (depth >= 2) mask.set(x, y, 0xffffffff);
    }
    f = { frame: frame.toCanvas(), mask: mask.toCanvas() };
    frameCache.set(key, f);
    return f;
  }

  /** Pinta la viñeta de un nivel: su plano en miniatura, centrado dentro del marco de retablo. */
  function paintVignette(canvas, level, o = {}) {
    const W = canvas.width, Hh = canvas.height, ctx = canvas.getContext('2d');
    const R = level.map.length, C = level.map[0].length;
    const t = Math.max(2, Math.min(Math.floor((W - 8) / C), Math.floor((Hh - 8) / R)));
    const m = routeMap(level, t), f = nicheFrame(W, Hh, !!o.gold);
    // Alrededor del plano, el mismo suelo en sombra: los tableros chicos no dejan el marco a medio llenar.
    const edge = m.get(0, 0) || PAL.tinta;
    const bg = new Px(W, Hh);
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) bg.set(x, y, tone(edge, hash2(x, y, 3) < 0.3 ? -0.2 : -0.28));
    bg.blit(m, Math.floor((W - m.w) / 2), Math.floor((Hh - m.h) / 2));
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, W, Hh);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(bg.toCanvas(), 0, 0);
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(f.mask, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(f.frame, 0, 0);
    canvas.classList.add('ready');
  }

  /* ------------------------------------------------------------ escenario */
  /** Pieza suelta del escenario para ilustrar (la Despensa, el Granero, una madriguera...). */
  function paintProp(canvas, kind) {
    const spr = kind === 'despensa' || kind === 'granero'
      ? SPR.get(`exit|${kind}`, () => SPR.exit(kind, TD.factions[kind === 'despensa' ? 'gatos' : 'roedores'].color))
      : kind === 'burrow' || kind === 'breach' ? SPR.get(`spawn|${kind}`, () => SPR.spawn(kind))
        : kind === 'fogata' || kind === 'brasero' ? SPR.baseSprite(kind, 1) : null;
    if (!spr) return;
    const b = spr.bbox || (spr.bbox = spr.px.bbox());
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(spr.cv, b.x, b.y, b.w, b.h, Math.floor((canvas.width - b.w) / 2), canvas.height - b.h, b.w, b.h);
  }

  /** Pinta todos los lienzos [data-art] que haya bajo `root`. */
  function paint(root = document) {
    for (const cv of root.querySelectorAll('canvas[data-art]')) {
      const kind = cv.dataset.art;
      if (kind === 'logo') paintLogo(cv, cv.dataset.faction);
      else if (kind === 'prop') paintProp(cv, cv.dataset.prop);
      else if (kind === 'vignette') {
        const lv = TD.levels.find((l) => l.id === cv.dataset.level);
        if (lv) paintVignette(cv, lv, { gold: cv.dataset.gold === '1' });
      }
    }
  }

  TD.menuArt = { PAL, FACTION_PAL, urls, stamp, wheelIcon, install, paint, paintLogo, paintVignette, paintProp, routeMap, vignetteSize, LOGO_SIZE };
  try { install(); } catch (e) { if (globalThis.console) console.warn('menu-art: no se pudo generar el arte de los menús', e); }
})();
