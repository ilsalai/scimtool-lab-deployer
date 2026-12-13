/* Nueve Vidas · la letra de los rótulos.
 * Una fuente de mapa de bits propia para títulos y botones: trazos verticales
 * de dos píxeles, horizontales de uno, mayúsculas de siete de alto. Cada letra
 * se dibuja aquí como una rejilla de '#' y el archivo arma con ellas, al
 * arrancar, una fuente TrueType de verdad (contornos rectos, un cuadrado por
 * píxel) que el navegador usa como cualquier otra: el texto sigue siendo texto
 * (se ajusta, se enfoca, lo lee un lector de pantalla) y no hay nada que
 * descargar. La misma rejilla sirve para escribir dentro de un lienzo.
 *
 * Rejilla: 12 filas. La línea de base queda bajo la fila 9; las mayúsculas
 * ocupan las filas 3-9, las minúsculas 5-9, las tildes van dos filas más
 * arriba y los rabos de g, j, p, q, y bajan a las filas 10-11.
 * En CSS, 8 px de cuerpo = 1 px por píxel de letra: se usa a 16, 24 o 32 px. */
(function () {
  const TD = (globalThis.TD = globalThis.TD || {});

  const ROWS = 12, BASE = 10;   // filas de la rejilla y cuántas quedan sobre la línea de base
  const EM = 8;                 // píxeles de letra por cuadratín
  const FAMILY = 'Nueve Vidas Pixel';

  /* ---------------------------------------------------------------- letras
   * Cada entrada: [fila donde empieza, 'fila/fila/...']. */
  const G = {
    A: [3, '.####./##..##/##..##/######/##..##/##..##/##..##'],
    B: [3, '#####./##..##/##..##/#####./##..##/##..##/#####.'],
    C: [3, '.####./##..##/##..../##..../##..../##..##/.####.'],
    D: [3, '#####./##..##/##..##/##..##/##..##/##..##/#####.'],
    E: [3, '#####/##.../##.../####./##.../##.../#####'],
    F: [3, '#####/##.../##.../####./##.../##.../##...'],
    G: [3, '.####./##..##/##..../##.###/##..##/##..##/.####.'],
    H: [3, '##..##/##..##/##..##/######/##..##/##..##/##..##'],
    I: [3, '####/.##./.##./.##./.##./.##./####'],
    J: [3, '...##/...##/...##/...##/...##/##.##/.###.'],
    K: [3, '##..##/##.##./####../###.../####../##.##./##..##'],
    L: [3, '##.../##.../##.../##.../##.../##.../#####'],
    M: [3, '##...##/###.###/#######/##.#.##/##...##/##...##/##...##'],
    N: [3, '##..##/###.##/######/##.###/##..##/##..##/##..##'],
    O: [3, '.####./##..##/##..##/##..##/##..##/##..##/.####.'],
    P: [3, '#####./##..##/##..##/#####./##..../##..../##....'],
    Q: [3, '.####./##..##/##..##/##..##/##.###/##..#./.###.#'],
    R: [3, '#####./##..##/##..##/#####./####../##.##./##..##'],
    S: [3, '.####./##..##/##..../.####./....##/##..##/.####.'],
    T: [3, '######/..##../..##../..##../..##../..##../..##..'],
    U: [3, '##..##/##..##/##..##/##..##/##..##/##..##/.####.'],
    V: [3, '##..##/##..##/##..##/##..##/.####./.####./..##..'],
    W: [3, '##...##/##...##/##...##/##.#.##/#######/###.###/##...##'],
    X: [3, '##..##/##..##/.####./..##../.####./##..##/##..##'],
    Y: [3, '##..##/##..##/.####./..##../..##../..##../..##..'],
    Z: [3, '######/....##/...##./..##../.##.../##..../######'],

    a: [5, '.###./...##/.####/##.##/.####'],
    b: [3, '##.../##.../####./##.##/##.##/##.##/####.'],
    c: [5, '.###/##../##../##../.###'],
    d: [3, '...##/...##/.####/##.##/##.##/##.##/.####'],
    e: [5, '.###./##.##/#####/##.../.####'],
    f: [3, '..##/.##./####/.##./.##./.##./.##.'],
    g: [5, '.####/##.##/##.##/##.##/.####/...##/####.'],   // el rabo dobla hasta el borde: que no se lea «q»
    h: [3, '##.../##.../####./##.##/##.##/##.##/##.##'],
    i: [3, '##/../##/##/##/##/##'],
    j: [3, '.##/.../.##/.##/.##/.##/.##/.##/##.'],
    k: [3, '##.../##.../##.##/####./###../####./##.##'],
    l: [3, '##/##/##/##/##/##/##'],
    m: [5, '#######./##.##.##/##.##.##/##.##.##/##.##.##'],
    n: [5, '####./##.##/##.##/##.##/##.##'],
    o: [5, '.###./##.##/##.##/##.##/.###.'],
    p: [5, '####./##.##/##.##/##.##/####./##.../##...'],
    q: [5, '.####/##.##/##.##/##.##/.####/...##/...##'],
    r: [5, '##.#/###./##../##../##..'],
    s: [5, '.####/##.../.###./...##/####.'],
    t: [4, '.##./####/.##./.##./.##./..##'],
    u: [5, '##.##/##.##/##.##/##.##/.####'],
    v: [5, '##.##/##.##/##.##/.###./..#..'],
    w: [5, '##...##/##.#.##/##.#.##/#######/.##.##.'],
    x: [5, '##.##/##.##/.###./##.##/##.##'],
    y: [5, '##.##/##.##/##.##/##.##/.####/...##/.###.'],
    z: [5, '#####/...##/.###./##.../#####'],

    0: [3, '.###./##.##/##.##/##.##/##.##/##.##/.###.'],
    1: [3, '.##./###./.##./.##./.##./.##./####'],
    2: [3, '.###./##.##/...##/..##./.##../##.../#####'],
    3: [3, '####./...##/...##/.###./...##/...##/####.'],
    4: [3, '..###/.####/##.##/##.##/#####/...##/...##'],
    5: [3, '#####/##.../####./...##/...##/##.##/.###.'],
    6: [3, '.###./##.../####./##.##/##.##/##.##/.###.'],
    7: [3, '#####/...##/...##/..##./..##./.##../.##..'],
    8: [3, '.###./##.##/##.##/.###./##.##/##.##/.###.'],
    9: [3, '.###./##.##/##.##/##.##/.####/...##/.###.'],

    '.': [8, '##/##'],
    ',': [8, '##/##/.#/#.'],
    ':': [5, '##/##/../##/##'],
    ';': [5, '##/##/../##/##/.#/#.'],
    '!': [3, '##/##/##/##/##/../##'],
    '¡': [5, '##/../##/##/##/##/##'],
    '?': [3, '.###./##.##/...##/..##./.##../...../.##..'],
    '¿': [5, '..##./...../..##./.##../##.../##.##/.###.'],
    '-': [7, '####'],
    '–': [7, '#####'],
    '—': [7, '#######'],
    '·': [6, '##/##'],
    '\'': [3, '##/##/#.'],
    '"': [3, '##.##/##.##/#..#.'],
    '«': [5, '..#..#/.#..#./#..#../.#..#./..#..#'],
    '»': [5, '#..#../.#..#./..#..#/.#..#./#..#..'],
    '(': [3, '.##/##./##./##./##./##./.##'],
    ')': [3, '##./.##/.##/.##/.##/.##/##.'],
    '[': [3, '###/##./##./##./##./##./###'],
    ']': [3, '###/.##/.##/.##/.##/.##/###'],
    '/': [3, '...##/...##/..##./..##./.##../##.../##...'],
    '+': [5, '..##../..##../######/..##../..##..'],
    '=': [6, '#####/...../#####'],
    '×': [5, '##..##/.####./..##../.####./##..##'],
    '%': [3, '##..##/##.##./...##./..##../.##.../.##.##/##..##'],
    '…': [8, '##.##.##/##.##.##'],
    '→': [5, '...#../....#./######/....#./...#..'],
    '←': [5, '..#.../.#..../######/.#..../..#...'],
    '★': [3, '...#.../..###../#######/.#####./.#####./.##.##./.#...#.'],
    '♪': [3, '..####/..##.#/..##../..##../.###../####../.##...'],
    '☰': [4, '######/....../######/....../######'],
    '❚': [3, '##/##/##/##/##/##/##'],
  };
  // Tildes, virgulilla y diéresis: se montan sobre la letra base.
  const MARKS = { acute: ['.##', '##.'], tilde: ['.##.#', '#.##.'], dieresis: ['##.##'] };
  const DOTLESS_I = [5, '##/##/##/##/##'];
  const COMPOSED = {
    á: ['a', 'acute'], é: ['e', 'acute'], í: [DOTLESS_I, 'acute'], ó: ['o', 'acute'], ú: ['u', 'acute'], ü: ['u', 'dieresis'], ñ: ['n', 'tilde'],
    Á: ['A', 'acute'], É: ['E', 'acute'], Í: ['I', 'acute'], Ó: ['O', 'acute'], Ú: ['U', 'acute'], Ü: ['U', 'dieresis'], Ñ: ['N', 'tilde'],
  };
  const SPACE = 4;              // avance del espacio, en píxeles
  const NOTDEF = [3, '#####/#...#/#...#/#...#/#...#/#...#/#####'];

  /** Rejilla completa (12 filas de 0/1) de un carácter, o null si la fuente no lo trae. */
  function bitmap(def) {
    const [top, src] = def, rows = src.split('/'), w = rows[0].length;
    const out = [];
    for (let r = 0; r < ROWS; r++) {
      const s = rows[r - top];
      if (s && s.length !== w) throw new Error(`fuente: filas de distinto ancho en "${src}"`);
      out.push(s ? Array.from(s, (ch) => (ch === '#' ? 1 : 0)) : new Array(w).fill(0));
    }
    return { w, rows: out };
  }
  function compose(base, markName) {
    const b = bitmap(typeof base === 'string' ? G[base] : base), mark = MARKS[markName];
    const upper = (typeof base === 'string' ? G[base] : base)[0] === 3;
    const mw = mark[0].length, w = Math.max(b.w, mw);
    const bx = Math.floor((w - b.w) / 2), mx = Math.floor((w - mw) / 2);
    const rows = [];
    for (let r = 0; r < ROWS; r++) { const row = new Array(w).fill(0); for (let x = 0; x < b.w; x++) row[bx + x] = b.rows[r][x]; rows.push(row); }
    // La marca termina una fila por encima de la letra (fila 1 en mayúsculas, 3 en minúsculas).
    const last = upper ? 1 : 3;
    mark.forEach((s, i) => { const r = last - (mark.length - 1) + i; for (let x = 0; x < mw; x++) if (s[x] === '#') rows[r][mx + x] = 1; });
    return { w, rows };
  }

  const glyphs = new Map(); // carácter → { w, rows, adv }
  for (const ch of Object.keys(G)) glyphs.set(ch, bitmap(G[ch]));
  for (const ch of Object.keys(COMPOSED)) glyphs.set(ch, compose(COMPOSED[ch][0], COMPOSED[ch][1]));
  for (const g of glyphs.values()) g.adv = g.w + 1;
  glyphs.set(' ', { w: 0, rows: Array.from({ length: ROWS }, () => []), adv: SPACE });
  glyphs.set(' ', glyphs.get(' '));
  const notdef = bitmap(NOTDEF); notdef.adv = notdef.w + 1;

  /* ------------------------------------------------------ texto en lienzo */
  /** Ancho en píxeles de un texto (sin el espacio que sigue a la última letra). */
  function measure(text, spacing = 0) {
    let w = 0;
    for (const ch of String(text)) w += (glyphs.get(ch) || notdef).adv + spacing;
    return Math.max(0, w - 1 - spacing);
  }
  /** Escribe en un lienzo de TD.px. (x, y) es la esquina de arriba a la izquierda de la rejilla de 12 filas. */
  function draw(px, text, x, y, color, spacing = 0) {
    let cx = Math.round(x);
    for (const ch of String(text)) {
      const g = glyphs.get(ch) || notdef;
      for (let r = 0; r < ROWS; r++) for (let i = 0; i < g.w; i++) if (g.rows[r][i]) px.set(cx + i, y + r, color);
      cx += g.adv + spacing;
    }
    return cx;
  }

  /* ----------------------------------------------------- contornos TrueType
   * Cada píxel aporta sus lados libres; los lados se encadenan en polígonos
   * (los de afuera en el sentido de las agujas del reloj, los huecos al revés). */
  const U = 1024 / EM; // unidades de fuente por píxel de letra
  function outline(g) {
    const on = (x, y) => y >= 0 && y < ROWS && x >= 0 && x < g.w && g.rows[y][x] === 1;
    const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1]; // 0 derecha, 1 abajo, 2 izquierda, 3 arriba (en pantalla)
    const from = new Map(); // "x,y" → lados que salen de ese vértice
    const add = (x, y, dir) => { const k = x + ',' + y; if (!from.has(k)) from.set(k, []); from.get(k).push({ x, y, dir, used: false }); };
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < g.w; x++) {
      if (!on(x, y)) continue;
      if (!on(x, y - 1)) add(x, y, 0);
      if (!on(x + 1, y)) add(x + 1, y, 1);
      if (!on(x, y + 1)) add(x + 1, y + 1, 2);
      if (!on(x - 1, y)) add(x, y + 1, 3);
    }
    const contours = [];
    for (const list of from.values()) for (const first of list) {
      if (first.used) continue;
      const pts = [];
      let e = first;
      for (;;) {
        e.used = true;
        const nx = e.x + DX[e.dir], ny = e.y + DY[e.dir];
        const next = (from.get(nx + ',' + ny) || []).filter((c) => !c.used || c === first);
        // Donde dos píxeles se tocan en diagonal se gira hacia adentro: cada uno cierra su propio contorno.
        const pick = [(e.dir + 1) % 4, e.dir, (e.dir + 3) % 4].map((d) => next.find((c) => c.dir === d)).find(Boolean);
        if (!pick) break;
        if (pick.dir !== e.dir) pts.push([nx * U, (BASE - ny) * U]);
        if (pick === first) break;
        e = pick;
      }
      if (pts.length >= 4) contours.push(pts);
    }
    return contours;
  }

  /* --------------------------------------------------------- archivo .ttf */
  class Bytes {
    constructor() { this.b = []; }
    u8(v) { this.b.push(v & 255); return this; }
    u16(v) { this.b.push((v >> 8) & 255, v & 255); return this; }
    i16(v) { return this.u16(v < 0 ? v + 65536 : v); }
    u32(v) { this.b.push((v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255); return this; }
    tag(s) { for (let i = 0; i < 4; i++) this.b.push(s.charCodeAt(i)); return this; }
    pad() { while (this.b.length % 4) this.b.push(0); return this; }
    append(other) { for (const v of other.b) this.b.push(v); return this; }
    get length() { return this.b.length; }
  }
  const checksum = (bytes) => {
    let sum = 0;
    for (let i = 0; i < bytes.length; i += 4) sum = (sum + (((bytes[i] << 24) | ((bytes[i + 1] || 0) << 16) | ((bytes[i + 2] || 0) << 8) | (bytes[i + 3] || 0)) >>> 0)) >>> 0;
    return sum;
  };

  /** Arma la fuente completa. Devuelve un Uint8Array con el .ttf. */
  function buildTTF() {
    const chars = [...glyphs.keys()].filter((ch) => ch.codePointAt(0) < 0xffff).sort((a, b) => a.codePointAt(0) - b.codePointAt(0));
    const list = [notdef, ...chars.map((ch) => glyphs.get(ch))]; // el glifo 0 es el de "no existe"

    // glyf + loca
    const glyf = new Bytes(), loca = [0];
    let xMaxAll = 0, maxPts = 0, maxCont = 0, advMax = 0;
    for (const g of list) {
      const cs = outline(g);
      advMax = Math.max(advMax, g.adv * U);
      if (cs.length) {
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, n = 0;
        for (const c of cs) for (const [x, y] of c) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); n++; }
        xMaxAll = Math.max(xMaxAll, x1); maxPts = Math.max(maxPts, n); maxCont = Math.max(maxCont, cs.length);
        glyf.i16(cs.length).i16(x0).i16(y0).i16(x1).i16(y1);
        let end = -1;
        for (const c of cs) { end += c.length; glyf.u16(end); }
        glyf.u16(0);                                   // sin instrucciones
        for (let i = 0; i < n; i++) glyf.u8(1);        // todos los puntos están sobre la curva
        let px = 0, py = 0;
        for (const c of cs) for (const [x] of c) { glyf.i16(x - px); px = x; }
        for (const c of cs) for (const [, y] of c) { glyf.i16(y - py); py = y; }
        glyf.pad();
      }
      loca.push(glyf.length);
    }
    const n = list.length;
    const ASC = BASE * U, DESC = (ROWS - BASE) * U;

    const head = new Bytes().u16(1).u16(0).u32(0x00010000).u32(0).u32(0x5f0f3cf5).u16(0x000b).u16(1024)
      .u32(0).u32(0xd9000000).u32(0).u32(0xd9000000)   // fechas (no importan)
      .i16(0).i16(-DESC).i16(xMaxAll).i16(ASC).u16(1).u16(8).i16(2).i16(1).i16(0);
    const hhea = new Bytes().u32(0x00010000).i16(ASC).i16(-DESC).i16(0).u16(advMax).i16(0).i16(0).i16(xMaxAll)
      .i16(1).i16(0).i16(0).i16(0).i16(0).i16(0).i16(0).i16(0).u16(n);
    const maxp = new Bytes().u32(0x00010000).u16(n).u16(maxPts).u16(maxCont).u16(0).u16(0).u16(2).u16(0).u16(0).u16(0).u16(0).u16(0).u16(0).u16(0).u16(0);
    const hmtx = new Bytes();
    for (const g of list) hmtx.u16(g.adv * U).i16(0);
    const locaB = new Bytes();
    for (const o of loca) locaB.u32(o);

    // cmap: un segmento por carácter (son pocos) y el segmento final obligatorio.
    const codes = chars.map((ch, i) => [ch.codePointAt(0), i + 1]);
    const segs = [...codes.map(([c, gid]) => ({ s: c, e: c, d: (gid - c + 65536) % 65536 })), { s: 0xffff, e: 0xffff, d: 1 }];
    const sc = segs.length, pow = 2 ** Math.floor(Math.log2(sc));
    const sub = new Bytes().u16(4).u16(16 + sc * 8).u16(0).u16(sc * 2).u16(pow * 2).u16(Math.log2(pow)).u16(sc * 2 - pow * 2);
    for (const s of segs) sub.u16(s.e);
    sub.u16(0);
    for (const s of segs) sub.u16(s.s);
    for (const s of segs) sub.u16(s.d);
    for (let i = 0; i < sc; i++) sub.u16(0);
    const cmap = new Bytes().u16(0).u16(1).u16(3).u16(1).u32(12).append(sub);

    // name: familia, estilo, nombre completo, versión y nombre PostScript, para Windows y para Mac.
    const names = [[1, FAMILY], [2, 'Bold'], [3, FAMILY + ' 1.0'], [4, FAMILY + ' Bold'], [5, 'Version 1.0'], [6, 'NueveVidasPixel-Bold']];
    const strings = new Bytes(), recs = [];
    for (const [id, s] of names) { recs.push([1, 0, 0, id, s.length, strings.length]); for (const ch of s) strings.u8(ch.charCodeAt(0)); }
    for (const [id, s] of names) { recs.push([3, 1, 0x409, id, s.length * 2, strings.length]); for (const ch of s) strings.u16(ch.charCodeAt(0)); }
    const name = new Bytes().u16(0).u16(recs.length).u16(6 + recs.length * 12);
    for (const r of recs) for (const v of r) name.u16(v);
    name.append(strings);

    const post = new Bytes().u32(0x00030000).u32(0).i16(-U).i16(U).u32(0).u32(0).u32(0).u32(0).u32(0);
    const avg = Math.round(list.reduce((s, g) => s + g.adv * U, 0) / n);
    const os2 = new Bytes().u16(4).i16(avg).u16(700).u16(5).u16(0)
      .i16(512).i16(512).i16(0).i16(128).i16(512).i16(512).i16(0).i16(384).i16(U).i16(4 * U)
      .i16(0);
    for (const v of [2, 0, 8, 0, 0, 0, 0, 0, 0, 0]) os2.u8(v);                    // panose
    os2.u32(3).u32(0).u32(0).u32(0).tag('NVID').u16(0x00a0)                       // negrita + usar las métricas "typo"
      .u16(codes[0][0]).u16(codes[codes.length - 1][0])
      .i16(ASC).i16(-DESC).i16(0).u16(ASC).u16(DESC).u32(1).u32(0)
      .i16(5 * U).i16(7 * U).u16(0).u16(32).u16(1);
    // gasp: a cualquier tamaño, ajustar a la rejilla y sin suavizar (donde el sistema lo respeta).
    const gasp = new Bytes().u16(1).u16(1).u16(0xffff).u16(0x0001);

    const tables = [['OS/2', os2], ['cmap', cmap], ['gasp', gasp], ['glyf', glyf], ['head', head], ['hhea', hhea], ['hmtx', hmtx], ['loca', locaB], ['maxp', maxp], ['name', name], ['post', post]];
    const nt = tables.length, p2 = 2 ** Math.floor(Math.log2(nt));
    const file = new Bytes().u32(0x00010000).u16(nt).u16(p2 * 16).u16(Math.log2(p2)).u16(nt * 16 - p2 * 16);
    let offset = 12 + nt * 16, headAt = 0;
    for (const [tag, t] of tables) {
      const len = t.length;
      t.pad();
      if (tag === 'head') headAt = offset;
      file.tag(tag).u32(checksum(t.b)).u32(offset).u32(len);
      offset += t.length;
    }
    for (const [, t] of tables) file.append(t);
    const adj = (0xb1b0afba - checksum(file.b)) >>> 0;
    file.b[headAt + 8] = adj >>> 24; file.b[headAt + 9] = (adj >>> 16) & 255; file.b[headAt + 10] = (adj >>> 8) & 255; file.b[headAt + 11] = adj & 255;
    return new Uint8Array(file.b);
  }

  /** Registra la fuente en el documento. Si algo falla, los rótulos caen en la letra del sistema. */
  function install() {
    if (typeof document === 'undefined' || typeof FontFace === 'undefined' || !document.fonts) return Promise.resolve(false);
    try {
      const face = new FontFace(FAMILY, buildTTF().buffer, { weight: '100 900', style: 'normal' });
      document.fonts.add(face);
      return face.load().then(() => { document.documentElement.classList.add('pixel-font'); return true; }, () => false);
    } catch (e) { return Promise.resolve(false); }
  }

  TD.font = { FAMILY, ROWS, BASE, EM, glyphs, measure, draw, buildTTF, install, has: (ch) => glyphs.has(ch) };
  TD.font.ready = install();
})();
