/* Nueve Vidas · posturas de las unidades.
 * La silueta cuenta qué hace cada una: el tirador está de pie con su honda, el
 * luchador agazapado con las garras afuera, el de control grita por un
 * megáfono o toca el silbato, el artillero carga su catapulta, el
 * francotirador apunta con una cerbatana larga y la de apoyo se sienta con
 * bufanda junto a su fuego, las patas hacia la llama. Las mejoras se ven: bufandas,
 * gorras, cascos y armaduras hechas con lo que dejaron los Bípedos.
 *
 * El equipo apunta siempre a la derecha (hacia el enemigo; el renderizador
 * voltea el sprite) y la cola va del lado contrario para no taparlo.
 *
 * Estados: 'idle' y 'blink' (con respiración, dip 0|1, y cola, sway -1|0|1),
 * 'windup' (anticipación), 'strike' (golpe), 'pounce' (salto del cuerpo a cuerpo)
 * y 'cheer' (festejo: brazos en alto sin soltar el equipo; el cuerpo a cuerpo usa su salto).
 * Cada sprite trae `tip`: de dónde sale el disparo, relativo a su origen.
 * La ficha de cada unidad vive en js/data/towers.js → art: { pose, gear, ... }. */
(function () {
  const TD = (globalThis.TD = globalThis.TD || {});
  const { Px, hex, tone, ramp } = TD.px;
  const SPR = TD.sprites;
  const { DARK, WHITE, PINK, PINK2, WHISKER, GOLD, FLESH } = SPR.parts;
  const R = Math.round;

  const M = {
    tin: ramp(hex('#b4bcc4')), steel: ramp(hex('#cfe0ee')), brass: ramp(hex('#d6a23c')), gold: ramp(hex('#f1c74c')),
    wood: ramp(hex('#94673a')), birch: ramp(hex('#e2c79a')), woodD: ramp(hex('#5e4027')), bamboo: ramp(hex('#c9b27a')),
    red: ramp(hex('#d03a3a')), blue: ramp(hex('#3a6fb0')), yellow: ramp(hex('#f2c230')), sand: ramp(hex('#e0b66a')),
    stone: ramp(hex('#a7adb3')), acorn: ramp(hex('#a86b34')), cap: ramp(hex('#6b4423')), walnut: ramp(hex('#a5793f')),
    glass: ramp(hex('#8fd3f0')), cloak: ramp(hex('#2f5a45')), fish: ramp(hex('#b9c8d2')), flesh: ramp(hex(FLESH)),
    paint: hex('#e0483f'), hood: hex('#1d2a24'), maw: hex('#6a1f2a'), cord: hex('#c8323a'), stripe: hex('#2a2422'),
  };
  const BAND = hex('#e8506a');
  M.teal = ramp(hex('#2bb5a6'));
  /** El color que nombra la receta (`scarf: 'rojo' | 'azul' | 'arena' | 'turquesa'`). */
  const scarfCol = (name) => ({ rojo: M.red, azul: M.blue, arena: M.sand, turquesa: M.teal }[name] || M.blue);

  function body(sp) {
    return { sp, k: sp.size || 1, cat: sp.kind === 'cat', fur: ramp(hex(sp.fur)), dark: ramp(hex(sp.fur2)), belly: ramp(hex(sp.belly)) };
  }
  const lvl = (v, def) => (v === true ? def : v); // art.goggles: true → nivel por defecto, o un número de nivel

  /** Elipse girada (bocas de megáfono). */
  function rotEllipse(p, cx, cy, rx, ry, ang, col, n = 18) {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, x = Math.cos(a) * rx, y = Math.sin(a) * ry;
      pts.push([cx + x * Math.cos(ang) - y * Math.sin(ang), cy + x * Math.sin(ang) + y * Math.cos(ang)]);
    }
    p.poly(pts, col);
  }
  function pawCol(b) {
    const pat = b.sp.pattern;
    return !b.cat ? M.flesh : pat === 'tux' ? b.belly : pat === 'points' ? b.dark : b.fur;
  }
  /** Brazo grueso de hombro a mano, con la mano al final. */
  function arm(p, b, x0, y0, x1, y1, o = {}) {
    const k = b.k;
    const mx = (x0 + x1) / 2 + (o.bend || 0), my = (y0 + y1) / 2 + Math.abs(o.bend || 0) * 0.4;
    p.curve(x0, y0, mx, my, x1, y1, 1.5 * k, 1.25 * k, o.col || b.fur);
    p.ellipse(x1, y1, 1.45 * k, 1.3 * k, o.paw || pawCol(b), { sep: true });
  }
  /** Tres garras que salen de la pata hacia `dir`. */
  function claws(p, x, y, dir, len, col = WHITE) {
    for (let c = -1; c <= 1; c++) {
      const sx = R(x + dir), sy = R(y + c * 1.2);
      p.line(sx, sy, sx + dir * len, sy + c * 0.8 + 1, col);
    }
  }

  /* ------------------------------------------------------------- pelaje */
  /** Manchas y rayas del cuerpo, según el patrón de la especie. */
  function marks(p, b, cx, cy, rx, ry) {
    const { sp, k } = b, d = b.dark.m;
    if (sp.pattern === 'tabby') for (const s of [-1, 1]) for (const t of [-0.45, 0.05, 0.55]) p.line(cx + s * rx * 0.98, cy + t * ry, cx + s * rx * 0.62, cy + t * ry + 1.3 * k, d, true);
    if (sp.pattern === 'mask') for (const s of [-1, 1]) for (const t of [-0.4, 0.2]) p.line(cx + s * rx * 0.96, cy + t * ry, cx + s * rx * 0.66, cy + t * ry + 0.8 * k, d, true);
    if (sp.pattern === 'calico') {
      p.ellipse(cx + rx * 0.5, cy - ry * 0.32, rx * 0.52, ry * 0.36, hex(sp.fur2), { over: true });
      p.ellipse(cx - rx * 0.66, cy - ry * 0.5, rx * 0.3, ry * 0.22, hex(sp.fur3), { over: true });
    }
    if (sp.pattern === 'spots') for (const [x, y] of [[-0.7, -0.4], [0.72, -0.3], [-0.78, 0.2], [0.8, 0.28], [-0.5, 0.62], [0.55, 0.66]]) { p.over(cx + x * rx, cy + y * ry, d); p.over(cx + x * rx + 1, cy + y * ry, d); }
    if (sp.stripes) for (const s of [-1, 1]) { p.line(cx + s * rx * 0.72, cy - ry * 0.7, cx + s * rx * 0.86, cy + ry * 0.4, d, true); p.line(cx + s * rx * 0.5, cy - ry * 0.8, cx + s * rx * 0.62, cy + ry * 0.1, b.belly.m, true); }
  }
  /** Pecho claro: sin sombra en el borde de abajo (no queda una mancha oscura entre las patas). */
  function chest(p, b, cx, cy, rx, ry) {
    p.ellipse(cx, cy, rx, ry, b.belly, { hi: 0.7, lo: -0.9 });
  }

  /* ------------------------------------------------------------- cabezas */
  function eyesFor(p, b, cx, y, gap, o) {
    if (o.closed) { // ojos apretados del que grita (o entornados de gusto): arcos ^. o.lid: su color, si el pelo de alrededor es oscuro
      const c = o.lid || DARK;
      for (const s of [-1, 1]) {
        const x0 = s < 0 ? cx - gap - 2 : cx + gap - 1;
        p.set(x0, y + 1, c); p.set(x0 + 1, y, c); p.set(x0 + 2, y + 1, c);
      }
      return;
    }
    SPR.parts.eyes(p, cx, y, gap, b.sp, o.blink, b.cat);
    if (o.squint && !o.blink) { // un ojo cerrado para apuntar
      const x0 = cx - gap - 2, lid = tone(b.fur.m, -0.15);
      for (let i = 0; i < 3; i++) { p.set(x0 + i, y, lid); p.set(x0 + i, y + 2, lid); }
      p.line(x0, y + 1, x0 + 2, y + 1, DARK);
    }
    if (o.angry) for (const s of [-1, 1]) { // ceño en V
      const outer = s < 0 ? cx - gap - 3 : cx + gap + 1, inner = s < 0 ? cx - gap + 1 : cx + gap - 3;
      p.line(outer, y - 3, inner, y - 1, DARK);
    }
  }

  function mouth(p, cx, ny, kind) {
    switch (kind) {
      case 'grin': // colmillos
        p.rect(cx - 2, ny + 2, 4, 2, M.maw); p.set(cx - 2, ny + 2, WHITE); p.set(cx + 1, ny + 2, WHITE); p.set(cx - 2, ny + 3, WHITE); p.set(cx + 1, ny + 3, WHITE);
        break;
      case 'open':
        p.rect(cx - 2, ny + 2, 4, 3, M.maw); p.rect(cx - 1, ny + 4, 2, 1, PINK); p.set(cx - 2, ny + 2, WHITE); p.set(cx + 1, ny + 2, WHITE);
        break;
      case 'howl':
        p.rect(cx - 2, ny + 1, 4, 5, M.maw); p.rect(cx - 1, ny + 4, 2, 2, PINK); p.set(cx - 2, ny + 1, WHITE); p.set(cx + 1, ny + 1, WHITE);
        break;
      case 'o': p.rect(cx - 1, ny + 2, 2, 2, M.maw); break;
      default: p.set(cx - 1, ny + 1, DARK); p.set(cx, ny + 1, DARK);
    }
  }

  /** Cabeza de gato de frente. o: { blink, closed, squint, angry, mouth, puff, noEars } */
  function catHead(p, b, hx, hy, o = {}) {
    const { sp, fur, dark, belly } = b, k = b.k;
    const pts = sp.pattern === 'points' || sp.pattern === 'mask';
    if (!o.noEars) for (const s of [-1, 1]) {
      p.poly([[hx + s * 6.8 * k, hy - 1.4 * k], [hx + s * 5.5 * k, hy - 9.4 * k], [hx + s * 1.2 * k, hy - 3.9 * k]], pts ? dark.m : fur.m);
      p.poly([[hx + s * 5.8 * k, hy - 3.5 * k], [hx + s * 5.2 * k, hy - 7.4 * k], [hx + s * 2.9 * k, hy - 4.5 * k]], s < 0 ? PINK : PINK2);
      if (sp.tufts) p.line(hx + s * 5.5 * k - (s > 0 ? 1 : 0), hy - 9.4 * k, hx + s * 6.6 * k - (s > 0 ? 1 : 0), hy - 12.4 * k, dark.m);
    }
    p.ellipse(hx, hy, 6.8 * k, 5.8 * k, fur, { sep: true });
    if (sp.ruff) for (const s of [-1, 1]) p.poly([[hx + s * 5.6 * k, hy + 0.6 * k], [hx + s * 9.2 * k, hy + 3.4 * k], [hx + s * 4.8 * k, hy + 4.6 * k]], belly.m);
    if (sp.pattern === 'tabby') {
      for (const x of [-2, -1, 0, 1]) p.line(hx + x, hy - 5.4 * k + (x === -2 || x === 1 ? 0.6 * k : 0), hx + x, hy - 3.4 * k, dark.m, true);
      for (const s of [-1, 1]) { p.line(hx + s * 6.4 * k, hy + 0.4 * k, hx + s * 4.8 * k, hy + 0.9 * k, dark.m, true); p.line(hx + s * 6.2 * k, hy + 2.3 * k, hx + s * 4.8 * k, hy + 2.3 * k, dark.m, true); }
    }
    if (sp.pattern === 'calico') p.ellipse(hx - 3.6 * k, hy - 2.6 * k, 3.8 * k, 3.4 * k, hex(sp.fur2), { over: true });
    if (sp.pattern === 'points') p.ellipse(hx, hy + 1.4 * k, 4.6 * k, 4 * k, dark, { over: true, hi: 0.8 });
    if (sp.pattern === 'mask') p.ellipse(hx, hy - 0.6 * k, 6.4 * k, 2.1 * k, dark.m, { over: true });
    if (sp.pattern === 'spots') for (const [x, y] of [[-4, -3.6], [3.6, -3.6], [-1, -5], [0, -5]]) p.over(hx + x * k, hy + y * k, dark.m);
    if (o.puff) for (const s of [-1, 1]) p.ellipse(hx + s * 4.6 * k, hy + 2.2 * k, 2.6 * k, 2.3 * k, ramp(tone(fur.m, 0.2)), { sep: true });
    const mz = sp.pattern === 'points' ? tone(dark.m, 0.25) : belly.l1;
    p.ellipse(hx, hy + 2.6 * k, 3 * k, 2 * k, mz, { over: true });
    const ny = R(hy + 1.2 * k);
    p.set(hx - 1, ny, PINK); p.set(hx, ny, PINK);
    mouth(p, hx, ny, o.mouth);
    eyesFor(p, b, hx, R(hy - 1.7 * k), Math.max(2, R(2.6 * k)), o);
    return { ny };
  }

  /** Cabeza de roedor de frente. */
  function rodentHead(p, b, hx, hy, o = {}) {
    const { sp, fur, dark, belly } = b, k = b.k;
    if (!o.noEars) {
      if (sp.ear === 'round') {
        const er = 3 * k * (sp.earSize || 1);
        for (const s of [-1, 1]) { p.ellipse(hx + s * 5.6 * k, hy - 4.6 * k, er, er, fur); p.ellipse(hx + s * 5.6 * k, hy - 4.4 * k, er * 0.55, er * 0.6, PINK, { over: true }); }
      } else if (sp.ear === 'tall') {
        for (const s of [-1, 1]) { p.ellipse(hx + s * 4.4 * k, hy - 8 * k, 2.2 * k, 5 * k, fur); p.ellipse(hx + s * 4.4 * k, hy - 7.6 * k, 1 * k, 3.6 * k, PINK, { over: true }); }
      } else if (sp.ear === 'small') {
        for (const s of [-1, 1]) p.ellipse(hx + s * 4.8 * k, hy - 4.4 * k, 1.7 * k, 1.7 * k, fur.d1);
      } else if (sp.ear === 'tuft') {
        for (const s of [-1, 1]) {
          p.poly([[hx + s * 6 * k, hy - 2.5 * k], [hx + s * 5 * k, hy - 9 * k], [hx + s * 1.6 * k, hy - 4 * k]], fur.m);
          p.poly([[hx + s * 5.2 * k, hy - 4 * k], [hx + s * 4.8 * k, hy - 7 * k], [hx + s * 3 * k, hy - 4.6 * k]], PINK);
          p.line(hx + s * 5 * k - (s > 0 ? 1 : 0), hy - 9 * k, hx + s * 5.6 * k - (s > 0 ? 1 : 0), hy - 11 * k, dark.m);
        }
      }
    }
    p.ellipse(hx, hy, (sp.blunt ? 6.4 : 6) * k, (sp.blunt ? 5.4 : 5) * k, fur, { sep: true });
    if (sp.chubby) p.ellipse(hx, hy - 2.6 * k, 5 * k, 2.4 * k, dark.m, { over: true });
    if (sp.stripes) for (const s of [-1, 1]) { p.line(hx + s * 5.4 * k, hy - 1 * k, hx + s * 2 * k, hy - 3.6 * k, dark.m, true); p.line(hx + s * 5.6 * k, hy + 0.2 * k, hx + s * 2.4 * k, hy - 2.4 * k, belly.m, true); }
    if (sp.cheeks) for (const s of [-1, 1]) p.ellipse(hx + s * 5 * k, hy + 2 * k, (o.puff ? 3.4 : 3) * k, (o.puff ? 3 : 2.6) * k, belly, { sep: true });
    else if (o.puff) for (const s of [-1, 1]) p.ellipse(hx + s * 4.6 * k, hy + 2 * k, 2.8 * k, 2.5 * k, ramp(tone(fur.m, 0.22)), { sep: true });
    p.ellipse(hx, hy + 2.6 * k, 2.8 * k, 2.2 * k, belly.m, { over: true });
    const ny = R(hy + 1.6 * k), nose = hex(sp.nose || '#eb8a9a');
    p.set(hx - 1, ny, nose); p.set(hx, ny, nose);
    if (o.mouth && o.mouth !== 'none') mouth(p, hx, ny, o.mouth);
    else if (sp.teeth) { p.set(hx - 1, ny + 2, WHITE); p.set(hx, ny + 2, WHITE); p.set(hx - 1, ny + 1, DARK); p.set(hx, ny + 1, DARK); }
    else { p.set(hx - 1, ny + 1, DARK); p.set(hx, ny + 1, DARK); }
    eyesFor(p, b, hx, R(hy - 1.6 * k), Math.max(2, R(2.8 * k)), o);
    return { ny };
  }
  const headFor = (p, b, hx, hy, o) => (b.cat ? catHead(p, b, hx, hy, o) : rodentHead(p, b, hx, hy, o));

  /* --------------------------------------------------------------- colas */
  /** Cola desde (x0, y0) hacia `dir` (1 derecha, -1 izquierda). */
  function tail(p, b, x0, y0, sway, o = {}) {
    const { k, sp, fur, dark, belly } = b, d = o.dir || 1, X = (v) => x0 + d * v;
    if (b.cat) {
      if (sp.shortTail) { p.ellipse(X(1.5 * k), y0 - 1 * k, 2.2 * k, 2.2 * k, fur); return; }
      const col = sp.pattern === 'points' ? dark : fur, w = sp.fluffy ? 1.6 : 1;
      if (o.bristle) { // erizada, en S
        p.curve(x0, y0, X(7 * k), y0 - 2 * k, X(5 * k + sway), y0 - 10 * k, 2.2 * k * w, 1.8 * k * w, col);
        p.curve(X(5 * k + sway), y0 - 10 * k, X(2.5 * k + sway), y0 - 14 * k, X(6 * k + sway * 2), y0 - 17 * k, 1.8 * k * w, 1.2 * k * w, col);
        for (const [dx, dy] of [[6.5, -4], [6, -8], [4.4, -12], [5.4, -15.5]]) p.poly([[X(dx * k + sway), y0 + dy * k], [X((dx + 2.2) * k + sway), y0 + (dy - 1) * k], [X(dx * k + sway), y0 + (dy - 1.4) * k]], col.m);
        return;
      }
      const cx = X(7.5 * k + sway * 1.5), cy = y0 + 1 * k, ex = X(6.5 * k + sway * 2.5), ey = y0 - 10 * k;
      p.curve(x0, y0, cx, cy, ex, ey, 2 * k * w, 1.6 * k * w, col);
      if (sp.pattern === 'tabby' || sp.pattern === 'mask') for (const t of [0.5, 0.78]) {
        const u = 1 - t;
        p.ellipse(u * u * x0 + 2 * u * t * cx + t * t * ex, u * u * y0 + 2 * u * t * cy + t * t * ey, 2.3 * k * w, 1.1, dark.m, { over: true });
      }
      if (sp.pattern === 'calico') p.ellipse(ex, ey + 1 * k, 2 * k, 2.4 * k, hex(sp.fur2), { over: true });
      return;
    }
    if (sp.tail === 'bushy') {
      p.ellipse(X(2.5 * k), y0 - 1 * k, 3.6 * k, 4.4 * k, fur);
      p.ellipse(X(4.5 * k + sway), y0 - 7.5 * k, 4.2 * k, 5 * k, fur);
      p.ellipse(X(2.5 * k + sway * 1.5), y0 - 14.5 * k, 4 * k, 4.4 * k, fur);
      p.ellipse(X(3 * k + sway * 1.5), y0 - 14 * k, 2 * k, 2.6 * k, belly.m, { over: true });
      p.ellipse(X(4.6 * k + sway), y0 - 7 * k, 1.6 * k, 3 * k, sp.stripes ? dark.m : belly.m, { over: true });
    } else if (sp.tail === 'tuft') {
      p.ellipse(X(8 * k + sway * 2), y0 - 10 * k, 1.8, 2.2, dark.m);
    } else if (sp.tail === 'stub') {
      p.ellipse(X(0.5 * k), y0, 1.8 * k, 1.8 * k, fur);
    }
  }
  /** Colas finas (rata, jerbo): por detrás, después del contorno. */
  function thinTailAfter(p, b, x0, y0, sway, dir = 1) {
    const { k, sp } = b, X = (v) => x0 + dir * v;
    if (sp.tail === 'thin') SPR.parts.thinTail(p, x0, y0, X(8 * k + sway), y0 + 1 * k, X(8 * k + sway * 2), y0 - 7 * k);
    if (sp.tail === 'tuft') SPR.parts.thinTail(p, x0, y0, X(8 * k + sway), y0, X(8 * k + sway * 2), y0 - 10 * k);
  }

  /* ---------------------------------------------------------------- equipo */
  /** Honda en Y. (hx, hy): donde la mano agarra el mango. pull: [x, y] de la liga estirada.
   *  Devuelve la punta (centro de la horqueta). */
  function slingshot(p, hx, hy, golden, pull, ammo) {
    const w = golden ? M.gold : M.birch;
    const cy = hy - 3, tl = [hx - 4, hy - 9], tr = [hx + 3, hy - 9];
    p.rect(hx - 1, hy - 3, 2, 6, w.m); p.set(hx - 1, hy - 2, w.l1); p.rect(hx - 1, hy, 2, 2, M.red.m); // mango con cinta roja
    p.line(hx - 1, cy, tl[0], tl[1], w.m); p.line(hx - 2, cy, tl[0] - 1, tl[1], w.l1);
    p.line(hx, cy, tr[0], tr[1], w.m); p.line(hx + 1, cy, tr[0] + 1, tr[1], w.d1);
    p.set(tl[0] - 1, tl[1] - 1, w.l2); p.set(tr[0] + 1, tr[1] - 1, w.l1);
    if (pull) {
      p.line(tl[0], tl[1], pull[0], pull[1], BAND); p.line(tr[0], tr[1], pull[0], pull[1], BAND);
      p.ellipse(pull[0], pull[1], 1.6, 1.6, ammo || M.stone, { sep: true });
    } else p.line(tl[0], tl[1] + 1, tr[0], tr[1] + 1, BAND);
    return [hx, hy - 9];
  }
  function scarf(p, b, y, col, side = 1) {
    const k = b.k, w = R(4.6 * k);
    p.rect(-w, y, w * 2, 3, col.m); p.rect(-w, y, w * 2, 1, col.l1); p.rect(-w, y + 2, w * 2, 1, col.d1);
    p.poly([[side * 1, y + 2], [side * 4.4 * k, y + 7 * k], [side * 1.8 * k, y + 7.5 * k], [0, y + 3]], col.m);
    p.line(side * 1, y + 3, side * 3.2 * k, y + 7 * k, col.d1);
  }
  function bandana(p, b, hy, col) {
    const k = b.k, w = R(6.4 * k), y = R(hy - 4.6 * k);
    p.rect(-w, y, w * 2, 2, col.m); p.rect(-w, y, w * 2, 1, col.l1);
    p.poly([[w - 1, y], [w + 5 * k, y - 2 * k], [w + 4 * k, y + 1 * k]], col.d1);
    p.poly([[w - 1, y + 1], [w + 4.6 * k, y + 3 * k], [w + 2.6 * k, y + 4 * k]], col.m);
  }
  /** Megáfono: cono desde (x0, y0) con ángulo `ang`. Devuelve el centro de la boca. */
  function megaphone(p, x0, y0, len, ang, wide, mat, flare) {
    const dx = Math.cos(ang), dy = Math.sin(ang), nx = -dy, ny = dx;
    const x1 = x0 + dx * len, y1 = y0 + dy * len, w0 = 1.5;
    const quad = (a, b2) => [[x0 + nx * w0 * a, y0 + ny * w0 * a], [x1 + nx * wide * a, y1 + ny * wide * a], [x1 + nx * wide * b2, y1 + ny * wide * b2], [x0 + nx * w0 * b2, y0 + ny * w0 * b2]];
    p.poly(quad(1, -1), mat.m);
    p.poly(quad(-0.2, -1), mat.l1);
    p.poly(quad(1, 0.55), mat.d1);
    if (!flare) { // franja blanca de megáfono de feria
      const at = (t, a) => [x0 + dx * len * t + nx * (w0 + (wide - w0) * t) * a, y0 + dy * len * t + ny * (w0 + (wide - w0) * t) * a];
      p.poly([at(0.55, 1), at(0.68, 1), at(0.68, -1), at(0.55, -1)], hex('#f4efe6'));
    }
    if (flare) rotEllipse(p, x1, y1, wide * 0.5, wide * 1.3, ang, mat.l2);
    rotEllipse(p, x1, y1, wide * 0.36, wide * 1.04, ang, flare ? mat.l1 : M.tin.l1);
    rotEllipse(p, x1 + dx * 0.5, y1 + dy * 0.5, wide * 0.22, wide * 0.78, ang, hex('#241c22'));
    return [R(x1), R(y1)];
  }
  function blowpipe(p, x0, y, len, kind, recoil) {
    const x = x0 - (recoil ? 1 : 0);
    if (kind === 'pajita') { // pajita de los Bípedos, a rayas
      for (let i = 0; i < len; i++) { const c = Math.floor(i / 3) % 2 ? hex('#f4f1ea') : hex('#d8483f'); p.set(x + i, y, c); p.set(x + i, y + 1, tone(c, -0.25)); }
      p.set(x + len, y, hex('#f4f1ea')); p.set(x + len, y + 1, hex('#d8d2c4'));
      return [x + len + 1, y];
    }
    const m = kind === 'golden' ? M.gold : M.bamboo;
    p.rect(x, y, len, 2, m.m); p.rect(x, y, len, 1, m.l1);
    for (let i = 4; i < len; i += 5) { p.set(x + i, y, m.d1); p.set(x + i, y + 1, m.d2); }
    p.rect(x + len - 1, y - 1, 2, 4, m.d1);
    return [x + len + 1, y];
  }
  /** La misma cerbatana, de pie como un estandarte (festejo). (x, y): el extremo de abajo. */
  function blowpipeUp(p, x, y, len, kind) {
    if (kind === 'pajita') {
      for (let i = 0; i < len; i++) { const c = Math.floor(i / 3) % 2 ? hex('#f4f1ea') : hex('#d8483f'); p.set(x, y - i, c); p.set(x + 1, y - i, tone(c, -0.25)); }
      return [x, y - len];
    }
    const m = kind === 'golden' ? M.gold : M.bamboo;
    p.rect(x, y - len + 1, 2, len, m.m); p.rect(x, y - len + 1, 1, len, m.l1);
    for (let i = 4; i < len; i += 5) { p.set(x, y - i, m.d1); p.set(x + 1, y - i, m.d2); }
    p.rect(x - 1, y - len, 4, 2, m.d1);
    return [x, y - len];
  }
  /** Silbato de árbitro. (x, y): la boquilla. */
  function whistle(p, x, y, golden) {
    const m = golden ? M.gold : M.steel;
    p.rect(x, y - 1, 4, 2, m.m); p.rect(x, y - 1, 4, 1, m.l1);
    p.ellipse(x + 5, y + 0.5, 2.9, 2.5, m, { sep: true });
    p.rect(x + 4, y - 1, 2, 1, hex('#241c22'));
    return [x + 8, y];
  }
  function goggles(p, b, hx, hy) {
    const k = b.k * 0.95;
    for (const s of [-1, 1]) {
      const cx = hx + s * 2.6 * k, cy = hy - 4.4 * k;
      p.ellipse(cx, cy, 1.9 * k, 1.7 * k, M.brass, { sep: true });
      p.ellipse(cx, cy, 1.1 * k, 1 * k, M.glass);
      p.set(R(cx - 0.6 * k), R(cy - 0.5 * k), WHITE);
    }
    p.line(hx - 6.6 * k, hy - 4.6 * k, hx - 4.4 * k, hy - 4.6 * k, hex('#5a3a2a'));
    p.line(hx + 4.4 * k, hy - 4.6 * k, hx + 6.6 * k - 1, hy - 4.6 * k, hex('#5a3a2a'));
  }
  function fishermanHat(p, b, hx, hy, golden) {
    const k = b.k, m = M.yellow;
    p.ellipse(hx, hy - 3.8 * k, 8.6 * k, 2 * k, m, { sep: true });
    p.ellipse(hx, hy - 6.2 * k, 5.4 * k, 3.8 * k, m, { sep: true });
    p.rect(R(hx - 5.4 * k), R(hy - 5 * k), R(10.8 * k), 2, golden ? M.gold.l1 : m.d1);
    p.poly([[hx + 5 * k, hy - 3.4 * k], [hx + 9.4 * k, hy - 1 * k], [hx + 8.4 * k, hy - 3.6 * k]], m.d1);
  }
  function acornHelmet(p, b, hx, hy, golden) {
    const k = b.k, m = golden ? M.gold : M.cap;
    // Por encima de la línea de ojos (hy - 1.6k): un casco que los tapa deja a la unidad sin cara ni parpadeo.
    p.ellipse(hx, hy - 6.2 * k, 6.4 * k, 3.2 * k, m, { sep: true });
    for (let x = -5; x <= 5; x += 2) for (let yy = 0; yy < 3; yy++) p.over(hx + x * k + (yy % 2), hy - 8.2 * k + yy * 1.6 * k, m.d1);
    p.rect(R(hx - 0.5), R(hy - 10.8 * k), 2, R(2.2 * k), M.woodD.m);
  }
  function walnutHelmet(p, b, hx, hy) {
    const k = b.k, m = M.walnut;
    p.ellipse(hx, hy - 5.8 * k, 6.6 * k, 3.2 * k, m, { sep: true });
    for (const x of [-3, 0, 3]) p.line(hx + x * k, hy - 8.4 * k, hx + x * k + 1, hy - 3.6 * k, m.d1, true);
    p.line(hx - 5 * k, hy - 6.2 * k, hx + 5 * k, hy - 6.2 * k, m.d2, true);
  }
  /** Gorra roja de centinela, con la visera de lado. */
  function cap(p, b, hx, hy) {
    const k = b.k, m = M.red;
    p.ellipse(hx, hy - 6 * k, 5.4 * k, 3.2 * k, m, { sep: true });
    p.ellipse(hx + 3.4 * k, hy - 4.6 * k, 4.6 * k, 1.2 * k, m.d1, { sep: true });
    p.ellipse(hx - 0.6 * k, hy - 7.4 * k, 1.6 * k, 1.2 * k, hex('#f4efe6'));
    p.set(hx - 1, R(hy - 9.2 * k), m.l1);
  }
  function hood(p, b, hx, hy) {
    const k = b.k, c = M.cloak;
    p.ellipse(hx, hy - 1 * k, 8.4 * k, 7.6 * k, c, { sep: true });
    p.ellipse(hx, hy + 0.6 * k, 6.4 * k, 5.6 * k, M.hood);
  }
  function sardine(p, x, y) {
    p.ellipse(x, y, 3, 1.3, M.fish);
    p.poly([[x - 3, y], [x - 5, y - 2], [x - 5, y + 2]], M.fish.d1);
    p.set(x + 1, y - 1, DARK);
  }
  function bucket(p, x, y, golden) {
    const m = golden ? M.gold : M.tin;
    p.poly([[x - 4, y - 7], [x + 4, y - 7], [x + 3, y], [x - 3, y]], m.m);
    p.rect(x - 4, y - 7, 8, 1, m.l2); p.rect(x - 3, y - 1, 6, 1, m.d1);
    for (const [dx, dy] of [[-2, -9], [1, -10], [2, -8]]) p.poly([[x + dx, y + dy + 2], [x + dx - 1, y + dy], [x + dx + 1, y + dy]], M.fish.d1);
    p.line(x - 4, y - 7, x - 2, y - 11, m.d1); p.line(x + 4, y - 7, x + 2, y - 11, m.d1); p.line(x - 2, y - 11, x + 2, y - 11, m.d1);
  }
  function nutPile(p, x, y, n) {
    for (let i = 0; i < n; i++) p.ellipse(x + (i % 3) * 3 - 3, y - Math.floor(i / 3) * 2.6, 1.8, 1.6, M.walnut, { sep: true });
  }
  function capArmor(p, b, by) { // placas hechas con chapitas de botella
    const k = b.k;
    for (const [x, y] of [[-3.4, -2], [0, -3.4], [3.4, -2], [-1.7, 0.8], [1.7, 0.8]]) {
      p.ellipse(x * k, by + y * k, 1.6 * k, 1.5 * k, M.tin, { sep: true });
      p.set(R(x * k) - 1, R(by + y * k) - 1, WHITE);
    }
  }
  function gauntlet(p, b, x, y) { // garra de lata
    const k = b.k;
    p.ellipse(x, y, 2 * k, 1.7 * k, M.tin, { sep: true });
    p.set(R(x - 0.8 * k), R(y - 0.7 * k), WHITE);
  }
  function medal(p, x, y) { p.rect(x, y - 2, 1, 2, M.red.m); p.ellipse(x + 0.5, y + 1, 1.5, 1.5, M.gold); }
  function warPaint(p, hx, hy, k) {
    for (const s of [-1, 1]) for (const d of [0, 1.4]) p.line(hx + s * 3.6 * k, hy + (0.8 + d) * k, hx + s * 5.4 * k, hy + (0.4 + d) * k, M.paint, true);
  }
  function sash(p, b, by) { // faja de alarma, amarilla y negra, por debajo de los brazos: se ve entera
    const k = b.k, w = R(4.8 * k), y0 = R(by + 2.6 * k);
    for (let x = -w; x <= w; x++) for (let yy = 0; yy < 3; yy++) {
      const dark = ((x + yy + 60) % 4) < 2;
      p.over(x, y0 + yy, dark ? M.stripe : yy === 2 ? M.yellow.d1 : M.yellow.m);
    }
  }

  /* ---------------------------------------------------------- piezas del cuerpo */
  function legs(p, b) {
    const k = b.k;
    for (const s of [-1, 1]) {
      p.rect(R(s * 2.8 * k - 1.1 * k), R(-4.4 * k), R(2.3 * k), R(3.4 * k), b.fur.d1);
      p.ellipse(s * 2.9 * k, -1.3, 2.5 * k, 1.4, pawCol(b), { sep: true });
    }
  }

  /* -------------------------------------------------------------- posturas */
  /** De pie: tirador (honda) y control roedor (silbato). */
  function stand(p, b, o) {
    const { k, fur } = b, a = o.art, L = o.level, st = o.state, cheer = st === 'cheer';
    const by = R(-9.2 * k) + o.dip, ry = 7.2 * k;
    legs(p, b);
    tail(p, b, -3.4 * k, by + 4 * k, o.sway, { dir: -1 });
    p.ellipse(0, by, 5.4 * k, ry, fur);
    marks(p, b, 0, by, 5.4 * k, ry);
    chest(p, b, 0, by + 1.2 * k, 3.3 * k, 5 * k);
    const hy = R(by - 9.6 * k);
    const sh = [[-4.3 * k, by - 4.4 * k], [4.3 * k, by - 4.4 * k]];
    let tip = null;
    if (a.gear === 'honda' && !b.cat && L >= 1) { // canana con bellotas
      p.line(-4.6 * k, by - 4 * k, 4.6 * k, by + 3 * k, M.woodD.m);
      for (const t of [0.3, 0.55, 0.8]) p.ellipse(-4.6 * k + 9.2 * k * t, by - 4 * k + 7 * k * t, 1.3, 1.2, M.acorn, { sep: true });
    }
    if (a.gear === 'silbato' && L >= 2) medal(p, R(-2.6 * k), R(by + 1 * k));
    const ho = { blink: st === 'blink', angry: st === 'windup' && a.gear === 'honda', squint: st === 'windup' && a.gear === 'honda' };
    if (a.gear === 'silbato' && (st === 'windup' || st === 'strike')) { ho.puff = true; ho.closed = st === 'strike'; ho.mouth = 'o'; }
    if (cheer) ho.mouth = 'open';
    const fists = [[R(-9.4 * k), R(by - 12.6 * k)], [R(9.4 * k), R(by - 12.6 * k)]]; // puños en alto del festejo
    const hd = headFor(p, b, 0, hy, ho);
    if (a.helmet === 'bellota') acornHelmet(p, b, 0, hy, L >= 2);
    if (a.helmet === 'gorra') cap(p, b, 0, hy);
    if (a.scarf && L >= 1) scarf(p, b, R(hy + 5 * k), scarfCol(a.scarf), 1);
    // La banda va antes que los brazos y el silbato (que quedan encima) pero después de la cabeza: se ve entera.
    if (a.gear === 'silbato' && L >= 1) sash(p, b, by);
    if (a.gear === 'honda') {
      const ammo = b.cat ? M.stone : M.acorn;
      if (cheer) { // la honda en alto
        arm(p, b, sh[1][0], sh[1][1], fists[1][0], fists[1][1]);
        arm(p, b, sh[0][0], sh[0][1], fists[0][0], fists[0][1]);
        tip = slingshot(p, fists[1][0], fists[1][1], L >= 2, null);
      } else if (st === 'windup' || st === 'strike') {
        const grip = [R(10 * k), R(by + 0.4 * k)];
        arm(p, b, sh[1][0], sh[1][1], grip[0], grip[1]);
        if (st === 'windup') {
          const pull = [R(5 * k), R(by - 3.2 * k)];
          arm(p, b, sh[0][0], sh[0][1], pull[0] - 1, pull[1] + 1, { bend: 2 });
          tip = slingshot(p, grip[0], grip[1], L >= 2, pull, ammo);
        } else {
          arm(p, b, sh[0][0], sh[0][1], R(1 * k), R(by - 1.6 * k), { bend: 1 });
          tip = slingshot(p, grip[0], grip[1], L >= 2, null);
          for (const [dx, dy] of [[5, -12], [7, -9], [5, -6]]) p.line(grip[0] + dx, grip[1] + dy, grip[0] + dx + 2, grip[1] + dy - 1, WHITE);
        }
      } else {
        const grip = [R(8.2 * k), R(by + 3.4 * k)];
        arm(p, b, sh[1][0], sh[1][1], grip[0], grip[1]);
        tip = slingshot(p, grip[0], grip[1], L >= 2, null);
        arm(p, b, sh[0][0], sh[0][1], R(-2.2 * k), R(by - 1.2 * k), { bend: -1 });
        p.ellipse(R(-2.2 * k) + 1, R(by - 1.2 * k) - 1, 1.5, 1.4, ammo, { sep: true });
      }
    } else if (a.gear === 'silbato') {
      const atMouth = st === 'windup' || st === 'strike';
      const wx = atMouth ? 1 : -3, wy = atMouth ? hd.ny + 3 : R(by - 3.6 * k);
      p.line(-3 * k, hy + 4.6 * k, wx + 1, wy, M.cord); p.line(3 * k, hy + 4.6 * k, wx + 2, wy, M.cord);
      tip = whistle(p, wx, wy, L >= 2);
      if (atMouth) { arm(p, b, sh[1][0], sh[1][1], wx + 5, wy + 2); arm(p, b, sh[0][0], sh[0][1], wx - 1, wy + 2, { bend: -1 }); }
      else if (cheer) { arm(p, b, sh[1][0], sh[1][1], fists[1][0], fists[1][1]); arm(p, b, sh[0][0], sh[0][1], fists[0][0], fists[0][1]); }
      else { arm(p, b, sh[1][0], sh[1][1], R(3 * k), R(by + 1.2 * k)); arm(p, b, sh[0][0], sh[0][1], R(-3 * k), R(by + 1.2 * k)); }
      if (st === 'strike') for (const [dx, dy] of [[3, -3], [4, 0], [3, 3]]) p.line(tip[0] + dx, wy + dy, tip[0] + dx + 2, wy + dy + Math.sign(dy), WHITE);
    }
    return { hy, ny: hd.ny, tip, tailDir: -1, tailY: by + 4 * k };
  }

  /** Agazapado: cuerpo a cuerpo. */
  function crouch(p, b, o) {
    const { k, fur, sp } = b, a = o.art, L = o.level, st = o.state;
    const low = st === 'windup' ? 1 : 0;
    const by = R(-5.6 * k) + o.dip + low;
    for (const s of [-1, 1]) p.ellipse(s * 6.4 * k, -3.2 * k + low, 3.2 * k, 3.2 * k, fur); // ancas
    if (sp.quills) { // abanico de púas detrás
      const cream = hex('#e6d9be'), dark = b.dark.m, cy = by - 3 * k;
      for (let i = 0; i < 21; i++) {
        const ang = Math.PI * 0.95 + (i / 20) * Math.PI * 1.1, len = (13 + (i % 3) * 2 + (L >= 2 ? 2 : 0) + low) * k;
        const c = i % 2 ? dark : (L >= 2 && i % 4 === 0 ? GOLD : cream), ca = Math.cos(ang), sa = Math.sin(ang);
        p.line(ca * 4 * k, cy + sa * 4 * k, ca * len, cy + sa * len, c);
        p.line(ca * 4 * k + 1, cy + sa * 4 * k, ca * (len - 3) + 1, cy + sa * (len - 3), c);
        // Primera mejora: las puntas claras van teñidas de rojo, como la pintura de la cara.
        if (L >= 1 && i % 2 === 0 && c !== GOLD) { p.line(ca * (len - 4), cy + sa * (len - 4), ca * len, cy + sa * len, M.paint); p.set(ca * (len - 3) + 1, cy + sa * (len - 3), M.paint); }
      }
    } else tail(p, b, 5.6 * k, by + 0.4 * k, o.sway, { bristle: true });
    p.ellipse(0, by, 8.2 * k, 5.2 * k, fur);
    marks(p, b, 0, by, 8.2 * k, 5.2 * k);
    chest(p, b, 0, by + 1 * k, 4.4 * k, 3.4 * k);
    if (sp.quills && L >= 2) capArmor(p, b, by - 0.6 * k);
    const steel = a.gear === 'garras' && L >= 2;
    for (const s of [-1, 1]) { // patas abiertas, garras afuera
      const px = s * 7 * k, py = -1.6;
      arm(p, b, s * 3.8 * k, by - 0.6 * k, px, py + low * 0.5);
      if (steel) gauntlet(p, b, px, py);
      claws(p, px + s * 1.2 * k, py, s, (st === 'windup' ? 3 : 2) + (steel ? 1 : 0), steel ? M.steel.l1 : WHITE);
    }
    const hy = R(by - 6.4 * k) + low;
    const hd = headFor(p, b, 0, hy, { blink: st === 'blink', angry: true, mouth: b.cat || st === 'windup' ? 'grin' : 'none' });
    if (a.gear === 'garras') {
      const ex = R(2.6 * k) + 1, ey = R(hy - 1.7 * k);
      p.line(ex, ey - 3, ex + 2, ey + 3, hex('#e8a0a8')); // cicatriz
      if (L >= 1) bandana(p, b, hy, M.red);
    }
    if (sp.quills && L >= 1) warPaint(p, 0, hy, k);
    return { hy, ny: hd.ny, tip: [0, R(by)] };
  }

  /** El salto del cuerpo a cuerpo: brazos arriba, garras abiertas, grito. */
  function pounce(p, b, o) {
    const { k, fur, sp } = b, a = o.art, L = o.level;
    const by = R(-10 * k);
    for (const s of [-1, 1]) { p.rect(R(s * 3 * k - 1 * k), R(-4.5 * k), R(2 * k), R(4 * k), fur.d1); p.ellipse(s * 3.2 * k, -1, 2 * k, 1.3, pawCol(b), { sep: true }); }
    if (sp.quills) {
      const cream = hex('#e6d9be'), dark = b.dark.m, cy = by - 2 * k;
      for (let i = 0; i < 21; i++) { // las mismas mejoras que agazapado: puntas rojas, y a nivel 3 más largas y con oro
        const ang = Math.PI * 0.9 + (i / 20) * Math.PI * 1.2, len = (16 + (L >= 2 ? 2 : 0)) * k, c = i % 2 ? dark : (L >= 2 && i % 4 === 0 ? GOLD : cream);
        const ca = Math.cos(ang), sa = Math.sin(ang);
        p.line(ca * 4 * k, cy + sa * 4 * k, ca * len, cy + sa * len, c);
        if (L >= 1 && i % 2 === 0 && c !== GOLD) p.line(ca * (len - 4), cy + sa * (len - 4), ca * len, cy + sa * len, M.paint);
      }
    } else tail(p, b, 3.6 * k, by + 4 * k, 1, { bristle: true });
    p.ellipse(0, by, 5.4 * k, 7.4 * k, fur);
    marks(p, b, 0, by, 5.4 * k, 7.4 * k);
    chest(p, b, 0, by + 1.2 * k, 3.4 * k, 5.2 * k);
    if (sp.quills && L >= 2) capArmor(p, b, by - 1 * k);
    const hy = R(by - 9.6 * k), steel = a.gear === 'garras' && L >= 2;
    for (const s of [-1, 1]) {
      const hx2 = s * 9.4 * k, hy2 = by - 12.6 * k;
      arm(p, b, s * 4.2 * k, by - 4.6 * k, hx2, hy2);
      if (steel) gauntlet(p, b, hx2, hy2 + 0.6 * k);
      const cc = steel ? M.steel.l1 : WHITE;
      for (let c = -1; c <= 1; c++) p.line(hx2 + s, hy2 - 1 + c * 1.2, hx2 + s * (steel ? 5 : 4), hy2 - 3 + c * 2.2, cc);
    }
    const hd = headFor(p, b, 0, hy, { angry: true, mouth: 'open' });
    if (a.gear === 'garras' && L >= 1) bandana(p, b, hy, M.red);
    if (sp.quills && L >= 1) warPaint(p, 0, hy, k);
    return { hy, ny: hd.ny, tip: [0, R(by - 8 * k)] };
  }

  /** Gritando por un megáfono: control de los gatos. */
  function howl(p, b, o) {
    const { k, fur } = b, a = o.art, L = o.level, st = o.state;
    const cheer = st === 'cheer'; // festeja gritando por el megáfono, con el otro puño en alto
    const inhale = st === 'windup', shout = st === 'strike' || cheer;
    const by = R(-7 * k) + o.dip;
    tail(p, b, -5.4 * k, -3 * k, o.sway, { dir: -1 });
    p.ellipse(0, by, 7 * k * (inhale ? 1.08 : 1), 7 * k, fur);
    marks(p, b, 0, by, 7 * k, 7 * k);
    chest(p, b, 0, by + 1.4 * k, (inhale ? 4.4 : 3.7) * k, 4.8 * k);
    for (const s of [-1, 1]) p.ellipse(s * 3 * k, -1.4, 2.3 * k, 1.7, pawCol(b), { sep: true });
    const hy = R(-16.6 * k) + o.dip - (shout ? 1 : 0);
    if (L >= 2) medal(p, R(-3 * k), R(by - 1 * k));
    const hd = headFor(p, b, 0, hy, { blink: st === 'blink', closed: shout, mouth: shout ? 'howl' : 'none', puff: inhale });
    if (L >= 1 && a.scarf) scarf(p, b, R(hy + 5.6 * k), scarfCol(a.scarf), -1); // después de la cabeza: si no, la tapa
    // megáfono de feria (nivel 1 y 2) o bocina de gramófono (nivel 3)
    const ang = shout ? -0.42 : inhale ? -0.08 : -0.2;
    const mx = 3, my = hd.ny + 3;
    arm(p, b, 4.6 * k, by - 4 * k, 6.2 * k, my + 2.6 * k);
    const tip = megaphone(p, mx, my, (L >= 2 ? 13 : 11) * k, ang, (L >= 2 ? 5 : 4.2) * k, L >= 2 ? M.brass : M.red, L >= 2);
    if (cheer) arm(p, b, -4.6 * k, by - 4 * k, -9.2 * k, hy - 2.4 * k);
    if (shout) for (const [dx, dy] of [[2, -5], [4, -1], [3, 3]]) p.line(tip[0] + dx, tip[1] + dy, tip[0] + dx + 2, tip[1] + dy - 1, WHITE);
    return { hy, ny: hd.ny, tip };
  }

  /** Apuntando con cerbatana: francotirador. */
  function aim(p, b, o) {
    const { k, fur } = b, a = o.art, L = o.level, st = o.state, cheer = st === 'cheer';
    const by = R(-7 * k) + o.dip;
    const capeOn = a.cape && L >= 2;
    tail(p, b, -5 * k, -3 * k, o.sway, { dir: -1 });
    if (capeOn) p.poly([[-6 * k, by - 6 * k], [6 * k, by - 6 * k], [9 * k, -1], [-9 * k, -1]], M.cloak.m);
    p.ellipse(0, by, 6.6 * k, 6.8 * k, fur);
    marks(p, b, 0, by, 6.6 * k, 6.8 * k);
    chest(p, b, 0, by + 1 * k, 3.5 * k, 4.4 * k);
    for (const s of [-1, 1]) p.ellipse(s * 3 * k, -1.4, 2.3 * k, 1.7, pawCol(b), { sep: true });
    const hy = R(-16.4 * k) + o.dip;
    if (capeOn) hood(p, b, 0, hy);
    const hd = headFor(p, b, 0, hy, { blink: st === 'blink', squint: st === 'windup' || st === 'strike', puff: st === 'windup', mouth: cheer ? 'open' : undefined });
    if (a.scarf && L >= 1) scarf(p, b, R(hy + 5.4 * k), scarfCol(a.scarf), -1); // después de la cabeza: si no, la tapa
    if (a.goggles && L >= lvl(a.goggles, 1)) goggles(p, b, 0, hy);
    const pipeY = hd.ny + 2, len = R((a.gear === 'pajita' ? 14 : 16) * k + (L >= 2 ? 3 : 0));
    const kind = a.gear === 'pajita' ? 'pajita' : L >= 2 ? 'golden' : 'bambu';
    if (cheer) { // la cerbatana en alto como un estandarte y el otro puño arriba
      const fx = R(8.6 * k), fy = R(by - 7 * k);
      const up = blowpipeUp(p, fx - 1, fy + 4, len, kind);
      arm(p, b, 4.2 * k, by - 4 * k, fx, fy);
      arm(p, b, -4.2 * k, by - 4 * k, -8 * k, hy - 3.6 * k);
      return { hy, ny: hd.ny, tip: up, tailDir: -1, tailY: -6 * k };
    }
    const tip = blowpipe(p, 1, pipeY, len, kind, st === 'strike');
    arm(p, b, 4.2 * k, by - 4 * k, 7 * k, pipeY + 1.6, { bend: 1 });
    arm(p, b, -4.2 * k, by - 4 * k, 3.4 * k, pipeY + 1.8, { bend: -2 });
    if (st === 'strike') for (const [dx, dy] of [[1, -2], [2, 1], [4, -1]]) p.set(tip[0] + dx, tip[1] + dy, WHITE);
    return { hy, ny: hd.ny, tip, tailDir: -1, tailY: -6 * k };
  }

  /** Cargando la catapulta: artillero. */
  function operate(p, b, o) {
    const { k, fur } = b, a = o.art, L = o.level, st = o.state;
    const by = R(-9.4 * k) + o.dip;
    legs(p, b);
    tail(p, b, -3.4 * k, by + 4 * k, o.sway, { dir: -1 });
    p.ellipse(0, by, 5.4 * k, 7.4 * k, fur);
    marks(p, b, 0, by, 5.4 * k, 7.4 * k);
    chest(p, b, 0, by + 1.2 * k, 3.4 * k, 5 * k);
    if (!b.cat && L >= 2) { p.line(-4.6 * k, by - 4 * k, 4.6 * k, by + 3 * k, M.woodD.m); for (const t of [0.25, 0.5, 0.75]) p.ellipse(-4.6 * k + 9.2 * k * t, by - 4 * k + 7 * k * t, 1.3, 1.2, M.walnut); }
    const hy = R(by - 9.8 * k);
    const hd = headFor(p, b, 0, hy, { blink: st === 'blink', mouth: st === 'strike' || st === 'cheer' ? 'open' : 'none', angry: st === 'windup', noEars: a.helmet === 'pescador' });
    if (a.helmet === 'pescador') fishermanHat(p, b, 0, hy, L >= 2);
    if (a.helmet === 'nuez') walnutHelmet(p, b, 0, hy);
    if (!b.cat && L >= 1) goggles(p, b, 0, hy - 1);
    const sh = [[-4.3 * k, by - 4.2 * k], [4.3 * k, by - 4.2 * k]];
    if (st === 'windup') { // levanta la munición
      const hx2 = R(5.4 * k), hy2 = R(by - 11.6 * k);
      arm(p, b, sh[1][0], sh[1][1], hx2, hy2);
      arm(p, b, sh[0][0], sh[0][1], R(-3.4 * k), R(by - 1 * k));
      if (b.cat) sardine(p, hx2 + 1, hy2 - 3); else p.ellipse(hx2, hy2 - 3, 2.4, 2.2, M.walnut, { sep: true });
    } else if (st === 'cheer') { // los dos puños arriba
      arm(p, b, sh[1][0], sh[1][1], R(9.4 * k), R(by - 12.6 * k));
      arm(p, b, sh[0][0], sh[0][1], R(-9.4 * k), R(by - 12.6 * k));
    } else if (st === 'strike') { // empuja la palanca
      arm(p, b, sh[1][0], sh[1][1], R(8.6 * k), R(by + 1 * k));
      arm(p, b, sh[0][0], sh[0][1], R(6.6 * k), R(by + 2 * k), { bend: 1 });
    } else {
      arm(p, b, sh[1][0], sh[1][1], R(7.4 * k), R(by - 0.4 * k));
      arm(p, b, sh[0][0], sh[0][1], R(-3.6 * k), R(by - 0.6 * k));
    }
    if (L >= 1) { if (b.cat) bucket(p, R(-8.4 * k), 0, L >= 2); else nutPile(p, R(-8.4 * k), -1, L >= 2 ? 6 : 4); }
    return { hy, ny: hd.ny, tip: null };
  }

  /** Con qué se atiza: de la mano (x0, y0) a la punta (x1, y1). El atizador es una varilla de lata con la
   *  punta al rojo; la rama, una ramita con su horquilla y una brasa en la punta. */
  function poker(p, x0, y0, x1, y1, kind) {
    const hot = hex('#ff8a3a'), glow = hex('#ffd27a');
    const n = Math.hypot(x1 - x0, y1 - y0) || 1, dx = (x1 - x0) / n, dy = (y1 - y0) / n;
    if (kind === 'rama') {
      p.line(x0, y0, x1, y1, M.woodD.m);
      const fx = x0 + dx * n * 0.5, fy = y0 + dy * n * 0.5;                    // la horquilla, a media rama
      p.line(fx, fy, fx + dx * 2.2 + dy * 2.2, fy + dy * 2.2 - dx * 2.2, M.woodD.l1);
      p.set(x0 - dx * 1.5, y0 - dy * 1.5, M.woodD.d1);                         // el cabo que asoma detrás de la mano
    } else {
      p.line(x0, y0, x1, y1, M.tin.m);
      p.set(x0 + dx * 2, y0 + dy * 2, M.tin.l2);
      p.set(x0 - dx * 1.5, y0 - dy * 1.5, M.tin.d1); p.set(x0 - dx * 2.5, y0 - dy * 2.5, M.tin.d1); // el mango, doblado en gancho
      p.set(x0 - dx * 2.5 + dy, y0 - dy * 2.5 - dx, M.tin.d1);
    }
    p.set(x1 - dx, y1 - dy, hot); p.set(x1, y1, kind === 'rama' ? glow : hot);
    return [R(x1), R(y1)];
  }

  /** Al calor: la unidad de apoyo, sentada junto a su fuego con las patas hacia la llama y los ojos
   *  entornados de gusto. No ataca: de tanto en tanto atiza (anticipación y golpe). El fuego queda a su
   *  derecha, en el asiento (brasero o fogata); el atizador entra por arriba del tacho y la rama baja a las brasas. */
  function warm(p, b, o) {
    const { k, fur, sp } = b, a = o.art, st = o.state, cheer = st === 'cheer';
    const by = R(-8.6 * k) + o.dip, rx = 5.6 * k, ry = 7 * k;
    legs(p, b);
    tail(p, b, -3.4 * k, by + 4 * k, o.sway, { dir: -1 });
    p.ellipse(0, by, rx, ry, fur);
    marks(p, b, 0, by, rx, ry);
    chest(p, b, 0, by + 1.2 * k, 3.4 * k, 4.8 * k);
    const hy = R(by - 9.4 * k);
    // Sobre el antifaz oscuro de la chinchilla, los ojos entornados se dibujan claros: en negro se pierden.
    const hd = headFor(p, b, 0, hy, { closed: st === 'idle', lid: !b.cat && sp.chubby ? b.belly.l1 : null, blink: st === 'blink', puff: b.cat && !!sp.fluffy, mouth: cheer ? 'open' : st === 'strike' ? 'o' : undefined });
    const sh = [[-4.2 * k, by - 3.4 * k], [4.2 * k, by - 3.4 * k]];
    const stick = a.gear === 'rama' ? 'rama' : 'atizador', down = stick === 'rama';
    const fist = [R(9.4 * k), R(by - 12.6 * k)];
    // La pata de atrás va primero: la bufanda le cae encima.
    if (cheer) arm(p, b, sh[0][0], sh[0][1], -fist[0], fist[1]);
    else arm(p, b, sh[0][0], sh[0][1], R(6.4 * k), R(by + 1.6 * k), { bend: -1 }); // abierta hacia la llama
    // La bufanda, desde el primer nivel: es lo que la distingue de las unidades de ataque. Después de la cabeza: si no, la tapa.
    scarf(p, b, R(hy + 5 * k), scarfCol(a.scarf), -1);
    // La otra pata lleva la herramienta.
    let hx, hy2, tip;
    if (cheer) { // los dos puños arriba, con la herramienta en alto
      [hx, hy2] = fist;
      tip = poker(p, hx, hy2 + 2, hx + 1, hy2 - 8, stick);
    } else if (st === 'windup') { // la levanta para atizar
      hx = R(6.6 * k); hy2 = R(by - 4.6 * k);
      tip = poker(p, hx, hy2, hx + 5, hy2 - 8, stick);
    } else if (st === 'strike') { // la hunde en el fuego: saltan chispas
      hx = R(11 * k); hy2 = R(by + 2 * k) - (down ? 0 : 6);
      tip = down ? poker(p, hx, hy2, hx + 7, hy2 + 5, stick) : poker(p, hx, hy2, hx + 8, hy2 - 3, stick);
      for (const [dx, dy, c] of [[1, -4, '#ffd27a'], [3, -6, '#fff4c8'], [-2, -5, '#ff8a3a'], [4, -2, '#ffd27a']]) p.set(tip[0] + dx, tip[1] + dy, hex(c));
    } else { // reposo: la punta de la herramienta, en el fuego
      hx = R(8 * k); hy2 = R(by - 1 * k);
      tip = down ? poker(p, hx, hy2, hx + 8, hy2 + 5, stick) : poker(p, hx, hy2, hx + 7, hy2 - 5, stick);
    }
    arm(p, b, sh[1][0], sh[1][1], hx, hy2);
    return { hy, ny: hd.ny, tip: null, tailDir: -1, tailY: by + 4 * k };
  }

  const POSES = { stand, crouch, pounce, howl, aim, operate, warm };

  function draw(def, level, state, dip, sway) {
    const sp = SPR.SPECIES[def.look] || SPR.SPECIES.tabby;
    const art = def.art || {};
    const b = body(sp);
    // El festejo del cuerpo a cuerpo es su salto (ya tiene los brazos en alto); los demás tienen cuadro propio.
    const pose = state === 'pounce' || (state === 'cheer' && art.pose === 'crouch') ? 'pounce' : art.pose;
    const fn = POSES[pose];
    if (!fn) return { px: SPR.sit(def.look, { blink: state === 'blink', attack: state === 'strike' }), tip: null };
    const p = new Px(76, 56).origin(34, 50);
    const info = fn(p, b, { art, level, state, dip, sway });
    p.outline();
    if (b.cat) { // bigotes, después del contorno
      const wy = info.ny, w = R(6.6 * b.k);
      for (const s of [-1, 1]) {
        const wx = s < 0 ? -w - 1 : w;
        if (p.get(wx, wy) || p.get(wx + s, wy - 1)) continue;
        p.set(wx, wy, WHISKER); p.set(wx + s, wy - 1, WHISKER); p.set(wx, wy + 2, WHISKER); p.set(wx + s, wy + 2, WHISKER);
      }
    } else {
      const dir = info.tailDir || 1, y0 = info.tailY != null ? info.tailY : pose === 'crouch' ? -4 * b.k : -6 * b.k;
      thinTailAfter(p, b, dir * 4 * b.k, y0, sway, dir);
    }
    return { px: p, tip: info.tip };
  }

  /** Sprite de una unidad (en caché). level: 0-2. */
  function unit(def, level, state = 'idle', dip = 0, sway = 0) {
    if (state !== 'idle' && state !== 'blink') { dip = 0; sway = 0; }
    return SPR.get(`unit|${def.id}|${level}|${state}|${dip}|${sway}`, () => draw(def, level, state, dip, sway));
  }

  TD.poses = { unit, draw, POSES };
})();
