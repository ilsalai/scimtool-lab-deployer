/* Nueve Vidas · sprites.
 * Cada especie se describe con colores y rasgos (SPECIES) y se dibuja en dos
 * poses de pixel art: sentada de frente (unidades y retratos) y caminando de
 * perfil (enemigos, con ciclo de cuatro cuadros). También viven aquí los
 * asientos de las unidades, los proyectiles y los objetos del escenario.
 * Todo se genera una vez y queda en caché como pequeños canvas. */
(function () {
  const TD = (globalThis.TD = globalThis.TD || {});
  const { Px, hex, tone, mix, ramp, pack, hash2 } = TD.px;

  const SPECIES = {
    /* gatos */
    tabby:     { kind: 'cat', fur: '#e08a36', fur2: '#a2551a', belly: '#f7e0be', eye: '#7ad04e', pattern: 'tabby', label: 'gato atigrado' },
    black:     { kind: 'cat', fur: '#3a3a47', fur2: '#1f1f28', belly: '#f1f1ee', eye: '#f4cf52', pattern: 'tux', label: 'gato negro' },
    grey:      { kind: 'cat', fur: '#8f99ab', fur2: '#626c82', belly: '#e1e6ef', eye: '#86d6ff', pattern: 'plain', label: 'gato gris' },
    calico:    { kind: 'cat', fur: '#f3ead6', fur2: '#e08a3c', fur3: '#3d3d47', belly: '#fffaf0', eye: '#7ad04e', pattern: 'calico', label: 'gata calicó' },
    lynx:      { kind: 'cat', fur: '#c9a064', fur2: '#7a592e', belly: '#efe2c8', eye: '#f5a93c', pattern: 'spots', tufts: true, size: 1.16, shortTail: true, ruff: true, label: 'lince' },
    white:     { kind: 'cat', fur: '#f0ede6', fur2: '#c9c3b5', belly: '#ffffff', eye: '#62acff', pattern: 'plain', label: 'gato blanco' },
    siamese:   { kind: 'cat', fur: '#efe0c4', fur2: '#4e372b', belly: '#f8efe0', eye: '#62acff', pattern: 'points', size: 0.96, label: 'gato siamés' },
    alley:     { kind: 'cat', fur: '#907e6a', fur2: '#58483a', belly: '#d5c9b8', eye: '#cbdc3c', pattern: 'tabby', size: 0.9, label: 'gato callejero' },
    maine:     { kind: 'cat', fur: '#7a5532', fur2: '#432c19', belly: '#dfc9a9', eye: '#f5a93c', pattern: 'tabby', size: 1.34, fluffy: true, tufts: true, ruff: true, label: 'gato de pelo largo' },
    lynxqueen: { kind: 'cat', fur: '#d6ac62', fur2: '#82602c', belly: '#f4e8d0', eye: '#ffb640', pattern: 'spots', tufts: true, size: 1.55, shortTail: true, ruff: true, crown: true, cape: '#6b2d8b', label: 'reina lince' },
    bandit:    { kind: 'cat', fur: '#6f7480', fur2: '#2a2c36', belly: '#d9dbe2', eye: '#f4cf52', pattern: 'mask', size: 0.94, label: 'gato ratero' },
    persa:     { kind: 'cat', fur: '#ead2b0', fur2: '#b98a5a', belly: '#fff6e8', eye: '#e8892c', pattern: 'plain', fluffy: true, size: 1.08, label: 'gata persa' },
    montes:    { kind: 'cat', fur: '#9d9283', fur2: '#4b4037', belly: '#e2d8c9', eye: '#d8c23c', pattern: 'tabby', fluffy: true, size: 1.06, label: 'gato montés' },
    /* roedores */
    mouse:     { kind: 'rodent', fur: '#a9a9b3', fur2: '#7c7c88', belly: '#e2e2e8', eye: '#1c1c22', ear: 'round', earSize: 1.25, tail: 'thin', size: 0.86, teeth: true, label: 'ratón' },
    rat:       { kind: 'rodent', fur: '#75645a', fur2: '#4c3e37', belly: '#ae9e90', eye: '#d23a3a', ear: 'round', earSize: 1, tail: 'thin', size: 1.05, teeth: true, label: 'rata' },
    squirrel:  { kind: 'rodent', fur: '#bb582a', fur2: '#833818', belly: '#f6e0c8', eye: '#1c1c22', ear: 'tuft', tail: 'bushy', size: 0.96, teeth: true, label: 'ardilla' },
    mole:      { kind: 'rodent', fur: '#4a3f52', fur2: '#2d2634', belly: '#665a6f', eye: '#111116', ear: 'none', tail: 'stub', size: 1.0, nose: '#f2a0b0', claws: true, label: 'topo' },
    capybara:  { kind: 'rodent', fur: '#916e47', fur2: '#5d452e', belly: '#bb9d76', eye: '#1c1c22', ear: 'small', tail: 'none', size: 1.5, blunt: true, label: 'capibara' },
    ratking:   { kind: 'rodent', fur: '#544850', fur2: '#2f282e', belly: '#8e8289', eye: '#ff4040', ear: 'round', earSize: 1, tail: 'thin', size: 1.5, crown: true, cape: '#8b1e2d', teeth: true, label: 'rey rata' },
    porcupine: { kind: 'rodent', fur: '#614f3d', fur2: '#30261b', belly: '#93806b', eye: '#1c1c22', ear: 'small', tail: 'stub', size: 1.1, quills: true, label: 'puercoespín' },
    marmot:    { kind: 'rodent', fur: '#ad8a5b', fur2: '#75573a', belly: '#dec7a2', eye: '#1c1c22', ear: 'small', tail: 'stub', size: 1.16, chubby: true, teeth: true, label: 'marmota' },
    hamster:   { kind: 'rodent', fur: '#ebb372', fur2: '#c08543', belly: '#fff3e0', eye: '#1c1c22', ear: 'round', earSize: 0.85, tail: 'none', size: 0.96, cheeks: true, label: 'hámster' },
    jerboa:    { kind: 'rodent', fur: '#dcb978', fur2: '#a3844a', belly: '#fff7e4', eye: '#1c1c22', ear: 'tall', tail: 'tuft', size: 0.9, label: 'jerbo' },
    chipmunk:  { kind: 'rodent', fur: '#c98a4a', fur2: '#4a2f1c', belly: '#f8ead2', eye: '#1c1c22', ear: 'round', earSize: 0.8, tail: 'bushy', size: 0.9, stripes: true, teeth: true, label: 'ardilla listada' },
    chinchilla: { kind: 'rodent', fur: '#a9b1bc', fur2: '#6f7784', belly: '#f1f3f6', eye: '#1c1c22', ear: 'round', earSize: 1.45, tail: 'bushy', size: 1.0, chubby: true, label: 'chinchilla' },
    lemming:   { kind: 'rodent', fur: '#b98a52', fur2: '#2f2724', belly: '#efe0c4', eye: '#1c1c22', ear: 'small', tail: 'stub', size: 0.92, chubby: true, label: 'lemming' },
    /* perros: los Fieles. Más grandes que todos, sentados derechos y todavía con collar. */
    mastin:    { kind: 'dog', fur: '#b98a52', fur2: '#4a3424', belly: '#e8cfa4', eye: '#2a1a12', ear: 'drop', tail: 'long', pattern: 'mask', size: 1.55, collar: '#b8323a', label: 'mastín' },
    pastor:    { kind: 'dog', fur: '#b4763a', fur2: '#2b2522', belly: '#d9a868', eye: '#2a1a12', ear: 'prick', tail: 'long', pattern: 'saddle', size: 1.5, collar: '#3a6fb0', label: 'perro pastor' },
    galgo:     { kind: 'dog', fur: '#a3a8b0', fur2: '#6f747c', belly: '#dfe2e7', eye: '#2a1a12', ear: 'rose', tail: 'long', pattern: 'plain', size: 1.42, slim: true, collar: '#2f8f5a', label: 'galgo' },
    lobero:    { kind: 'dog', fur: '#8c939c', fur2: '#3c4048', belly: '#eef0f2', eye: '#6fb6ff', ear: 'prick', tail: 'curl', pattern: 'brows', size: 1.5, collar: '#c9a23a', label: 'perro lobero' },
    guardiana: { kind: 'dog', fur: '#c8b59a', fur2: '#7d6a52', belly: '#efe6d6', eye: '#2a1a12', ear: 'drop', tail: 'long', pattern: 'old', size: 1.62, collar: '#8b1e2d', label: 'la Guardiana' },
  };
  // Los ladrones tienen una variante "con botín": el mismo animal con un saco a cuestas.
  SPECIES.bandit_loot = { ...SPECIES.bandit, sack: true };
  SPECIES.chipmunk_loot = { ...SPECIES.chipmunk, sack: true };
  // Los que bajan con nieve en el lomo tienen una variante nevada: el mismo animal hasta que se la sacude.
  // (En el tablero los viste js/walkers.js; esta es la versión sin equipo.)
  SPECIES.lemming_nieve = { ...SPECIES.lemming, snowcoat: true };
  SPECIES.montes_nieve = { ...SPECIES.montes, snowcoat: true };

  const PINK = hex('#f0a9b4'), PINK2 = hex('#d68c99'), DARK = hex('#17131c'), WHITE = hex('#ffffff'), GOLD = hex('#f1c74c');
  const FLESH = '#d9aa9f', TAIL = hex('#cf9590'), TAIL2 = hex('#b47d7c');
  const WHISKER = pack(255, 255, 255, 150);

  /** Cola fina de roedor: una línea de un píxel por detrás del cuerpo, sin contorno. */
  function thinTail(p, x0, y0, cx, cy, x1, y1) {
    const n = Math.ceil((Math.abs(x1 - x0) + Math.abs(y1 - y0) + Math.abs(cx - x0)) * 1.5);
    for (let i = 0; i <= n; i++) {
      const t = i / n, u = 1 - t;
      const x = u * u * x0 + 2 * u * t * cx + t * t * x1, y = u * u * y0 + 2 * u * t * cy + t * t * y1;
      p.under(x, y, TAIL); p.under(x, y + 1, TAIL2);
    }
  }

  /* ------------------------------------------------ sentado, de frente */
  /** f: { sway: -1|0|1, blink, attack, mouth } */
  function sit(look, f = {}) {
    const sp = SPECIES[look] || SPECIES.tabby;
    if (sp.snowcoat) return snowy(sit(look.replace('_nieve', ''), f), 5);
    return sp.kind === 'cat' ? sitCat(sp, f) : sp.kind === 'dog' ? sitDog(sp, f) : sitRodent(sp, f);
  }

  function eyes(p, cx, y, gap, sp, blink, cat) {
    const iris = hex(sp.eye), big = cat && (sp.size || 1) >= 0.94;
    for (const s of [-1, 1]) {
      // columnas del ojo, de afuera hacia adentro (el eje de simetría pasa entre -1 y 0)
      const cols = s < 0
        ? (big ? [cx - gap - 2, cx - gap - 1, cx - gap] : [cx - gap - 1, cx - gap])
        : (big ? [cx + gap + 1, cx + gap, cx + gap - 1] : [cx + gap, cx + gap - 1]);
      const leftmost = s < 0 ? cols[0] : cols[cols.length - 1];
      if (blink) { for (const x of cols) p.set(x, y + 1, DARK); continue; }
      if (big) {
        // 3x3: iris con pupila vertical al centro y un brillo arriba a la izquierda
        for (let r = 0; r < 3; r++) for (const x of cols) p.set(x, y + r, r === 2 ? tone(iris, -0.25) : iris);
        for (let r = 0; r < 3; r++) p.set(cols[1], y + r, DARK);
        p.set(leftmost, y, WHITE);
      } else if (cat) {
        p.set(cols[0], y, iris); p.set(cols[0], y + 1, iris); p.set(cols[0], y + 2, tone(iris, -0.3));
        p.set(cols[1], y, DARK); p.set(cols[1], y + 1, DARK); p.set(cols[1], y + 2, DARK);
        p.set(leftmost, y, WHITE);
      } else {
        for (const x of cols) { p.set(x, y, iris); p.set(x, y + 1, iris); }
        p.set(leftmost, y, WHITE);
      }
    }
  }

  function crown(p, cx, y, w) {
    p.rect(cx - w, y - 2, w * 2, 3, GOLD);
    for (const dx of [-w, -1, w - 1]) { p.set(cx + dx, y - 3, GOLD); p.set(cx + dx, y - 4, GOLD); }
    p.set(cx, y - 3, GOLD); p.set(cx - 1, y - 5, tone(GOLD, 0.4)); p.set(cx - w, y - 5, tone(GOLD, 0.4)); p.set(cx + w - 1, y - 5, tone(GOLD, 0.4));
    p.set(cx - 1, y - 1, hex('#e5484d')); p.set(cx + 2, y - 1, hex('#4fa3e0')); p.set(cx - 4, y - 1, hex('#4fa3e0'));
    p.rect(cx - w, y, w * 2, 1, tone(GOLD, -0.35));
  }

  function sitCat(sp, f) {
    const k = sp.size || 1, R = Math.round;
    const p = new Px(72, 80).origin(36, 70);
    const fur = ramp(hex(sp.fur)), dark = hex(sp.fur2), darkR = ramp(dark), belly = ramp(hex(sp.belly));
    const pts = sp.pattern === 'points' || sp.pattern === 'mask';
    const atk = f.attack ? 1 : 0, sway = f.sway || 0;
    const by = -7 * k, hy = R(-15.5 * k) + atk, hx = 0;
    const tailCol = sp.pattern === 'points' ? darkR : fur;

    if (sp.cape) {
      const cape = ramp(hex(sp.cape));
      p.poly([[-7 * k, -13 * k], [7 * k, -13 * k], [11 * k + sway, 0], [-11 * k + sway, 0]], cape.m);
      p.poly([[-11 * k + sway, -2], [11 * k + sway, -2], [11 * k + sway, 0], [-11 * k + sway, 0]], GOLD);
    }
    // cola
    if (sp.shortTail) p.ellipse(7.5 * k, -3 * k, 2.4 * k, 2.4 * k, tailCol);
    else {
      const w = sp.fluffy ? 1.6 : 1;
      p.curve(5.5 * k, -3 * k, 13 * k + sway * 1.5, -2 * k, 11.5 * k + sway * 2.5, -13 * k, 2.0 * k * w, 1.6 * k * w, tailCol);
      if (sp.pattern === 'tabby') {
        for (const t of [0.5, 0.75]) {
          const u = 1 - t, x = u * u * 5.5 * k + 2 * u * t * (13 * k + sway * 1.5) + t * t * (11.5 * k + sway * 2.5), y = u * u * -3 * k + 2 * u * t * -2 * k + t * t * -13 * k;
          p.ellipse(x, y, 2.4 * k * w, 1.1, dark, { over: true });
        }
      }
      if (sp.pattern === 'calico') p.ellipse(11.5 * k + sway * 2.5, -12 * k, 2 * k, 2.4 * k, hex(sp.fur2), { over: true });
    }
    // cuerpo
    p.ellipse(0, by, 7 * k * (sp.fluffy ? 1.14 : 1), 7 * k, fur);
    if (sp.fluffy) { p.ellipse(-6.5 * k, by + 1, 2.6 * k, 5 * k, fur); p.ellipse(6.5 * k, by + 1, 2.6 * k, 5 * k, fur); }
    if (sp.pattern === 'tabby') {
      for (const s of [-1, 1]) { p.line(s * 6 * k, by - 3 * k, s * 4 * k, by - 1 * k, dark, true); p.line(s * 6.4 * k, by, s * 4.4 * k, by + 2 * k, dark, true); p.line(s * 6 * k, by + 3 * k, s * 4.4 * k, by + 4.6 * k, dark, true); }
    }
    if (sp.pattern === 'calico') { p.ellipse(4.5 * k, by - 2.5 * k, 3.4 * k, 3 * k, hex(sp.fur2), { over: true }); p.ellipse(-4.6 * k, by + 2.5 * k, 2.8 * k, 2.6 * k, hex(sp.fur3), { over: true }); }
    if (sp.pattern === 'spots') { for (const [x, y] of [[-5, -3], [5, -2.5], [-5.5, 1.5], [5.5, 2], [-3.6, 4.5], [4, 5]]) p.over(x * k, by + y * k, dark); }
    // pecho
    p.ellipse(0, by + 1.6 * k, 3.7 * k, 4.9 * k, belly, { hi: 0.7 });
    if (sp.ruff) p.poly([[-4 * k, by - 4.5 * k], [4 * k, by - 4.5 * k], [0, by - 0.5 * k]], belly.l1, true);
    // patas delanteras
    const paw = sp.pattern === 'tux' ? belly : pts ? darkR : fur;
    p.ellipse(-3 * k, -1.4, 2.3 * k, 1.7, paw, { sep: true }); p.ellipse(3 * k, -1.4, 2.3 * k, 1.7, paw, { sep: true });
    // orejas
    const earCol = pts ? dark : fur.m, earD = pts ? tone(dark, -0.2) : fur.d1;
    for (const s of [-1, 1]) {
      p.poly([[s * 7 * k + hx, hy - 1.5 * k], [s * 5.6 * k + hx, hy - 9.6 * k], [s * 1.2 * k + hx, hy - 4 * k]], earCol);
      p.poly([[s * 5.9 * k + hx, hy - 3.6 * k], [s * 5.3 * k + hx, hy - 7.6 * k], [s * 3 * k + hx, hy - 4.6 * k]], s < 0 ? PINK : PINK2);
      p.set(R(s * 5.6 * k + hx - (s > 0 ? 1 : 0)), R(hy - 9.6 * k), earD);
      if (sp.tufts) { p.line(s * 5.6 * k + hx - (s > 0 ? 1 : 0), hy - 9.6 * k, s * 6.6 * k + hx - (s > 0 ? 1 : 0), hy - 12.4 * k, dark); }
    }
    // cabeza
    p.ellipse(hx, hy, 7 * k, 6 * k, fur, { sep: true });
    if (sp.ruff) for (const s of [-1, 1]) p.poly([[s * 6 * k, hy + 0.5 * k], [s * 9.6 * k, hy + 3.4 * k], [s * 5 * k, hy + 4.6 * k]], belly.m);
    if (sp.pattern === 'tabby') {
      p.line(-2, hy - 5 * k, -2, hy - 3.2 * k, dark, true); p.line(1, hy - 5 * k, 1, hy - 3.2 * k, dark, true);
      p.line(-1, hy - 5.6 * k, -1, hy - 4 * k, dark, true); p.line(0, hy - 5.6 * k, 0, hy - 4 * k, dark, true);
      for (const s of [-1, 1]) { p.line(s * 6.6 * k, hy + 0.5 * k, s * 5 * k, hy + 1 * k, dark, true); p.line(s * 6.4 * k, hy + 2.4 * k, s * 5 * k, hy + 2.4 * k, dark, true); }
    }
    if (sp.pattern === 'calico') p.ellipse(-3.6 * k, hy - 2.6 * k, 4 * k, 3.6 * k, hex(sp.fur2), { over: true });
    if (sp.pattern === 'points') p.ellipse(hx, hy + 1.4 * k, 4.6 * k, 4 * k, darkR, { over: true, hi: 0.8 });
    if (sp.pattern === 'mask') p.ellipse(hx, hy - 0.6 * k, 6.6 * k, 2.2 * k, dark, { over: true });
    if (sp.pattern === 'spots') { p.over(-4 * k, hy - 3.6 * k, dark); p.over(3.6 * k, hy - 3.6 * k, dark); p.over(-1, hy - 5 * k, dark); p.over(0, hy - 5 * k, dark); }
    // hocico, nariz y boca
    const mz = sp.pattern === 'points' ? tone(dark, 0.25) : belly.l1;
    p.ellipse(hx, hy + 2.7 * k, 3 * k, 2 * k, mz, { over: true });
    const ny = R(hy + 1.3 * k);
    p.set(hx - 1, ny, PINK); p.set(hx, ny, PINK);
    p.set(hx - 1, ny + 1, DARK); p.set(hx, ny + 1, DARK);
    if (f.mouth) { p.rect(hx - 2, ny + 2, 4, 2, hex('#7a1f2e')); p.rect(hx - 1, ny + 3, 2, 1, PINK); }
    eyes(p, hx, R(hy - 1.6 * k), Math.max(2, R(2.6 * k)), sp, f.blink, true);
    if (sp.crown) crown(p, hx, R(hy - 5.6 * k), R(3.4 * k));
    if (sp.sack) { const sack = ramp(hex('#b89a6a')); p.ellipse(-8.5 * k, by + 1, 3.6 * k, 4.4 * k, sack); p.rect(R(-9.5 * k), R(by - 4.4 * k), 2, 2, tone(sack.m, -0.4)); }
    p.outline();
    for (const s of [-1, 1]) {
      const wx = s < 0 ? R(-7 * k) - 1 : R(7 * k);
      p.set(wx, ny, WHISKER); p.set(wx + s, ny - 1, WHISKER); p.set(wx + s * 2, ny - 1, WHISKER);
      p.set(wx, ny + 2, WHISKER); p.set(wx + s, ny + 2, WHISKER); p.set(wx + s * 2, ny + 3, WHISKER);
    }
    return p;
  }

  function sitRodent(sp, f) {
    const k = sp.size || 1, R = Math.round;
    const p = new Px(72, 80).origin(36, 70);
    const fur = ramp(hex(sp.fur)), dark = hex(sp.fur2), belly = ramp(hex(sp.belly));
    const atk = f.attack ? 1 : 0, sway = f.sway || 0;
    const bw = sp.chubby ? 7.2 : sp.blunt ? 7.6 : 6.2;
    const by = -6.5 * k, hy = R(-14 * k) + atk;
    const flesh = ramp(hex(FLESH));

    if (sp.cape) {
      const cape = ramp(hex(sp.cape));
      p.poly([[-6.5 * k, -12 * k], [6.5 * k, -12 * k], [10.5 * k + sway, 0], [-10.5 * k + sway, 0]], cape.m);
      p.poly([[-10.5 * k + sway, -2], [10.5 * k + sway, -2], [10.5 * k + sway, 0], [-10.5 * k + sway, 0]], GOLD);
    }
    // cola
    if (sp.tail === 'bushy') {
      p.ellipse(8.5 * k, -5 * k, 3.6 * k, 4.4 * k, fur);
      p.ellipse(10.5 * k + sway, -11.5 * k, 4.2 * k, 5 * k, fur);
      p.ellipse(8.5 * k + sway * 1.5, -18.5 * k, 4 * k, 4.4 * k, fur);
      p.ellipse(9 * k + sway * 1.5, -18 * k, 2 * k, 2.6 * k, belly.m, { over: true });
      p.ellipse(10.6 * k + sway, -11 * k, 1.6 * k, 3 * k, sp.stripes ? dark : belly.m, { over: true });
    } else if (sp.tail === 'tuft') {
      p.ellipse(13 * k + sway * 2, -14 * k, 1.8, 2.2, dark);
    } else if (sp.tail === 'stub') {
      p.ellipse(6.4 * k, -3 * k, 1.8 * k, 1.8 * k, fur);
    }
    // púas: un abanico alrededor de toda la silueta
    if (sp.quills) {
      const cream = hex('#e6d9be'), cy = -11 * k;
      for (let i = 0; i < 19; i++) {
        const a = Math.PI * 0.92 + (i / 18) * Math.PI * 1.16, len = (13.5 + (i % 3) * 1.8) * k;
        const c = i % 2 ? dark : cream, ca = Math.cos(a), sa = Math.sin(a);
        p.line(ca * 4 * k, cy + sa * 4 * k, ca * len, cy + sa * len, c);
        p.line(ca * 4 * k + 1, cy + sa * 4 * k, ca * (len - 3) + 1, cy + sa * (len - 3), c);
      }
    }
    // cuerpo
    p.ellipse(0, by, bw * k, 6.5 * k, fur);
    if (sp.stripes) { for (const s of [-1, 1]) { p.line(s * 4.6 * k, by - 4 * k, s * 5.6 * k, by + 3 * k, dark, true); p.line(s * 3.4 * k, by - 5 * k, s * 4.4 * k, by + 1 * k, belly.m, true); } }
    p.ellipse(0, by + 1.4 * k, 3.6 * k, 4.6 * k, belly, { hi: 0.7 });
    // pies
    p.ellipse(-3.2 * k, -1, 2 * k, 1.2, flesh, { sep: true }); p.ellipse(3.2 * k, -1, 2 * k, 1.2, flesh, { sep: true });
    // garras de topo
    if (sp.claws) { const cl = ramp(hex('#e3b3b0')); p.ellipse(-6.2 * k, by + 1.6, 2 * k, 2.6 * k, cl, { sep: true }); p.ellipse(6.2 * k, by + 1.6, 2 * k, 2.6 * k, cl, { sep: true }); }
    // orejas
    if (sp.ear === 'round') {
      const er = 3 * k * (sp.earSize || 1);
      for (const s of [-1, 1]) { p.ellipse(s * 5.6 * k, hy - 4.6 * k, er, er, fur); p.ellipse(s * 5.6 * k, hy - 4.4 * k, er * 0.55, er * 0.6, PINK, { over: true }); }
    } else if (sp.ear === 'tall') {
      for (const s of [-1, 1]) { p.ellipse(s * 4.4 * k, hy - 8 * k, 2.2 * k, 5 * k, fur); p.ellipse(s * 4.4 * k, hy - 7.6 * k, 1 * k, 3.6 * k, PINK, { over: true }); }
    } else if (sp.ear === 'small') {
      for (const s of [-1, 1]) p.ellipse(s * 4.8 * k, hy - 4.4 * k, 1.7 * k, 1.7 * k, fur.d1);
    } else if (sp.ear === 'tuft') {
      for (const s of [-1, 1]) {
        p.poly([[s * 6 * k, hy - 2.5 * k], [s * 5 * k, hy - 9 * k], [s * 1.6 * k, hy - 4 * k]], fur.m);
        p.poly([[s * 5.2 * k, hy - 4 * k], [s * 4.8 * k, hy - 7 * k], [s * 3 * k, hy - 4.6 * k]], PINK);
        p.line(s * 5 * k - (s > 0 ? 1 : 0), hy - 9 * k, s * 5.6 * k - (s > 0 ? 1 : 0), hy - 11 * k, dark);
      }
    }
    // cabeza
    p.ellipse(0, hy, (sp.blunt ? 6.4 : 6) * k, (sp.blunt ? 5.4 : 5) * k, fur, { sep: true });
    if (sp.chubby) p.ellipse(0, hy - 2.6 * k, 5 * k, 2.4 * k, dark, { over: true });
    if (sp.stripes) { for (const s of [-1, 1]) { p.line(s * 5.4 * k, hy - 1 * k, s * 2 * k, hy - 3.6 * k, dark, true); p.line(s * 5.6 * k, hy + 0.2 * k, s * 2.4 * k, hy - 2.4 * k, belly.m, true); } }
    if (sp.cheeks) { p.ellipse(-5 * k, hy + 2 * k, 3 * k, 2.6 * k, belly, { sep: true }); p.ellipse(5 * k, hy + 2 * k, 3 * k, 2.6 * k, belly, { sep: true }); }
    // hocico
    if (sp.blunt) { p.ellipse(0, hy + 2.6 * k, 4.4 * k, 2.8 * k, fur, { sep: true }); p.rect(-2, R(hy + 2 * k), 4, 2, dark); }
    else {
      p.ellipse(0, hy + 2.6 * k, 2.8 * k, 2.2 * k, belly.m, { over: true });
      const ny = R(hy + 1.6 * k), nose = hex(sp.nose || '#eb8a9a');
      p.set(-1, ny, nose); p.set(0, ny, nose);
      if (sp.claws) p.rect(-2, ny - 1, 4, 2, nose);
      if (sp.teeth) { p.set(-1, ny + 2, WHITE); p.set(0, ny + 2, WHITE); p.set(-1, ny + 1, DARK); p.set(0, ny + 1, DARK); }
      else { p.set(-1, ny + 1, DARK); p.set(0, ny + 1, DARK); }
      if (f.mouth) { p.rect(-2, ny + 1, 4, 3, hex('#7a1f2e')); p.set(-1, ny + 1, WHITE); p.set(0, ny + 1, WHITE); }
    }
    if (sp.claws) { p.set(-3, R(hy - 1 * k), DARK); p.set(2, R(hy - 1 * k), DARK); }
    else eyes(p, 0, R(hy - 1.6 * k), Math.max(2, R(2.8 * k)), sp, f.blink, false);
    // manitas al pecho
    if (!sp.claws && !sp.quills) { const hyy = R(by - 1 * k); p.set(-2, hyy, flesh.m); p.set(-3, hyy, flesh.d1); p.set(1, hyy, flesh.m); p.set(2, hyy, flesh.d1); }
    if (sp.crown) crown(p, 0, R(hy - 4.6 * k), R(3 * k));
    if (sp.sack) { const sack = ramp(hex('#b89a6a')); p.ellipse(-8 * k, by + 1, 3.4 * k, 4.2 * k, sack); p.rect(R(-9 * k), R(by - 4.2 * k), 2, 2, tone(sack.m, -0.4)); }
    p.outline();
    if (sp.tail === 'thin') thinTail(p, 5 * k, -2 * k, 13 * k + sway, -1 * k, 13 * k + sway * 2, -9 * k);
    if (sp.tail === 'tuft') thinTail(p, 5 * k, -2 * k, 13 * k + sway, -2 * k, 13 * k + sway * 2, -13 * k);
    const wy = R(hy + 2 * k);
    for (const s of [-1, 1]) {
      const wx = s < 0 ? R(-6 * k) - 1 : R(6 * k);
      p.set(wx, wy, WHISKER); p.set(wx + s, wy - 1, WHISKER); p.set(wx, wy + 2, WHISKER); p.set(wx + s, wy + 2, WHISKER);
    }
    return p;
  }

  /* --------------------------------------------- caminando, de perfil */
  /** frame: 0..3 (ciclo de pasos). Mira hacia la derecha; el renderizador lo voltea.
   *  o es opcional y lo usa js/walkers.js para vestir a los enemigos:
   *    pose    { gallop, low, stretch, squash, headDx, headDy, earBack, tail: 'stream' | 'low' }
   *    bare    no dibuja la corona, la capa ni el saco de la especie (los pone el equipo)
   *    noEars, noWhiskers
   *    back, body, head, front, after   funciones (p, G) que dibujan el equipo en cada capa:
   *            detrás de todo, sobre el cuerpo, sobre la cabeza, encima de todo y después del
   *            contorno. G es la geometría de este cuadro (centros, radios, vaivén). */
  function walk(look, frame = 0, o = null) {
    const sp = SPECIES[look] || SPECIES.mouse;
    if (sp.snowcoat) return snowy(walk(look.replace('_nieve', ''), frame, o), frame + 3);
    if (sp.kind === 'dog') return walkDog(sp, frame);
    return sp.kind === 'cat' ? walkCat(sp, frame, o || PLAIN) : walkRodent(sp, frame, o || PLAIN);
  }
  const PLAIN = {}, NO_POSE = {};

  // Desplazamiento de cada pata por cuadro: [delantera cercana, trasera cercana, delantera lejana, trasera lejana]
  const GAIT = [[2, -2, -2, 2], [0, 0, 0, 0], [-2, 2, 2, -2], [0, 0, 0, 0]];
  // Galope: estirado en el aire, recogiendo, patas juntas bajo el cuerpo, soltando.
  const GALLOP = [[5, -5, 3, -4], [2, -2, 1, -1], [-3, 3, -2, 2], [0, 1, 1, 0]];
  const GALLOP_BOB = [-1, 0, 1, 0];

  /** Pata de la cadera (xTop) al pie (xFoot). Con los dos iguales es una columna recta. */
  function leg(p, xTop, xFoot, yTop, h, w, col) {
    for (let j = 0; j < h; j++) p.rect(Math.round(xTop + (xFoot - xTop) * (h > 1 ? j / (h - 1) : 0)), yTop + j, w, 1, col);
  }
  /** Punto de una Bézier cuadrática. */
  const bez = (x0, y0, cx, cy, x1, y1, t) => { const u = 1 - t; return [u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1]; };

  function walkCat(sp, fr, o) {
    const k = sp.size || 1, R = Math.round, P = o.pose || NO_POSE;
    const p = new Px(96, 72).origin(48, 62);
    const fur = ramp(hex(sp.fur)), dark = hex(sp.fur2), darkR = ramp(dark), belly = ramp(hex(sp.belly));
    const pts = sp.pattern === 'points';
    const g = (P.gallop ? GALLOP : GAIT)[fr], bob = P.gallop ? GALLOP_BOB[fr] : fr % 2 ? 1 : 0, wag = fr < 2 ? -1 : 1;
    const hip = P.gallop ? 0.3 : 1;                               // al galope la cadera casi no se mueve: la pata se estira
    const legH = (4.6 - (P.low || 0)) * k, by = -legH - 4 * k + bob;             // centro del cuerpo
    const bl = 8.2 * k * (P.stretch || 1), bh = (sp.fluffy ? 5.6 : 4.6) * k * (P.squash || 1);
    const hx = 8.6 * k * (P.stretch || 1) + (P.headDx || 0) * k, hy = by - 3.6 * k + (P.headDy || 0) * k;
    const eb = (P.earBack || 0) * k, ed = eb * 0.5;               // orejas echadas hacia atrás
    const legNear = sp.pattern === 'tux' ? belly : pts ? darkR : fur;
    const legFar = ramp(pts ? tone(dark, -0.2) : fur.d2);
    const tailCol = pts ? darkR : fur;
    const ex = R(hx + 1.8 * k), ey = R(hy - 1.2 * k);
    // cola: en alto al paso, tendida a la carrera, baja al acecho
    const tw = sp.fluffy ? 1.7 : 1;
    const T = sp.shortTail ? null
      : P.tail === 'stream' ? [-bl + 1, by - 1 * k, -bl - 5 * k, by - 3.6 * k + wag, -bl - 9.6 * k, by - 1.6 * k - wag]
      : P.tail === 'low' ? [-bl + 1, by - 1 * k, -bl - 5 * k, by + 3 * k, -bl - 8.6 * k, by + 0.4 * k - wag]
      : [-bl + 1, by - 1 * k, -bl - 5 * k, by - 2 * k + wag, -bl - 5.5 * k, by - 9 * k - wag];
    const G = {
      p, sp, k, fr, cat: true, g, bob, wag, by, bl, bh, hx, hy, hrx: 4.9 * k, hry: 4.3 * k, legH, fur, dark: darkR, belly,
      eye: [ex, ey], nose: [R(hx + 4.9 * k) - 1, R(hy + 0.8 * k)], ear: [hx - 1.6 * k - eb, hy - 7.8 * k + ed],
      tailTip: T ? [T[4], T[5]] : [-bl - 2.4 * k, by - 2 * k], tailAt: T ? (t) => bez(...T, t) : null,
    };
    if (o.back) o.back(p, G);

    if (sp.cape && !o.bare) {
      const cape = ramp(hex(sp.cape));
      p.poly([[4 * k, by - bh - 1], [-9 * k, by - bh], [-15 * k - wag, by + bh + 2], [-2 * k, by + bh]], cape.m);
      p.poly([[-15 * k - wag, by + bh], [-2 * k, by + bh - 1], [-2 * k, by + bh + 1], [-15 * k - wag, by + bh + 2]], GOLD);
    }
    // patas lejanas
    const fw = Math.max(2, R(1.9 * k));
    leg(p, R(4.6 * k + g[2] * hip), R(4.6 * k + g[2]), R(by + 1), R(-by - 1), fw, legFar.m);
    leg(p, R(-6 * k + g[3] * hip), R(-6 * k + g[3]), R(by + 1), R(-by - 1), fw, legFar.m);
    // cola
    if (sp.shortTail) p.ellipse(-bl - 0.5 * k, by - 1.5 * k, 2.2 * k, 2 * k, tailCol);
    else {
      p.curve(T[0], T[1], T[2], T[3], T[4], T[5], 1.7 * k * tw, 1.2 * k * tw, tailCol);
      if (sp.pattern === 'tabby' || sp.pattern === 'mask') {
        if (P.tail) for (const t of [0.5, 0.82]) { const q = bez(...T, t); p.ellipse(q[0], q[1], 1, 2.2 * k * tw, dark, { over: true }); }
        else { p.ellipse(-bl - 4.4 * k, by - 3.4 * k, 2.2 * k * tw, 1, dark, { over: true }); p.ellipse(-bl - 5.4 * k, by - 6.6 * k - wag, 2 * k * tw, 1, dark, { over: true }); }
      }
    }
    // cuerpo
    p.ellipse(0, by, bl, bh, fur);
    if (sp.fluffy) p.ellipse(-1 * k, by + 1.4 * k, bl * 0.9, bh * 0.9, fur);
    if (sp.pattern === 'tabby') for (const x of [-5, -2, 1, 4]) p.line(x * k, by - bh, x * k + 1, by - 0.5 * k, dark, true);
    if (sp.pattern === 'mask') for (const x of [-4, -1, 2]) p.line(x * k, by - bh, x * k, by - 1.5 * k, dark, true);
    if (sp.pattern === 'spots') for (const [x, y] of [[-5, -2], [-2, -3], [1, -2], [4, -3], [-3.6, 0], [2.4, 0.4], [-6, 1]]) p.over(x * k, by + y * k, dark);
    if (sp.pattern === 'calico') { p.ellipse(-3.6 * k, by - 1.6 * k, 3.4 * k, 2.6 * k, hex(sp.fur2), { over: true }); p.ellipse(3 * k, by - 0.6 * k, 2.6 * k, 2.4 * k, hex(sp.fur3), { over: true }); }
    if (sp.pattern === 'tux' || sp.pattern === 'plain' || sp.pattern === 'tabby' || sp.pattern === 'calico') p.ellipse(1 * k, by + bh * 0.72, bl * 0.72, bh * 0.36, belly.m, { over: true });
    // patas cercanas
    const lw = Math.max(2, R(2.1 * k));
    leg(p, R(5.2 * k + g[0] * hip), R(5.2 * k + g[0]), R(by + 1), R(-by - 1), lw, legNear.m); p.rect(R(5.2 * k + g[0]), -2, lw + 1, 2, legNear.l1);
    leg(p, R(-5.2 * k + g[1] * hip), R(-5.2 * k + g[1]), R(by + 1), R(-by - 1), lw, legNear.m); p.rect(R(-5.2 * k + g[1]), -2, lw + 1, 2, legNear.l1);
    if (o.body) o.body(p, G);
    // orejas
    const earCol = pts ? dark : fur.m;
    if (!o.noEars) p.poly([[hx + 0.6 * k, hy - 2.6 * k], [hx + 2.6 * k - eb, hy - 7.6 * k + ed], [hx + 4 * k, hy - 2.4 * k]], pts ? tone(dark, -0.2) : fur.d1);
    // cabeza
    p.ellipse(hx, hy, 4.9 * k, 4.3 * k, fur, { sep: true });
    if (!o.noEars) {
      p.poly([[hx - 3.4 * k, hy - 2 * k], [hx - 1.6 * k - eb, hy - 7.8 * k + ed], [hx + 1.4 * k, hy - 3 * k]], earCol);
      p.poly([[hx - 2.2 * k, hy - 3 * k], [hx - 1.5 * k - eb * 0.8, hy - 6 * k + ed * 0.8], [hx + 0.2 * k, hy - 3.4 * k]], PINK);
      if (sp.tufts) p.line(hx - 1.6 * k - eb, hy - 7.8 * k + ed, hx - 2.4 * k - eb * 1.3, hy - 10 * k + ed * 1.6, dark);
    }
    if (sp.ruff) p.poly([[hx - 2 * k, hy + 1 * k], [hx - 1 * k, hy + 5.6 * k], [hx + 2 * k, hy + 3 * k]], belly.m);
    if (sp.pattern === 'tabby') { p.line(hx - 1 * k, hy - 3.6 * k, hx + 0.6 * k, hy - 2.4 * k, dark, true); p.line(hx - 2.6 * k, hy + 0.6 * k, hx - 1 * k, hy + 0.6 * k, dark, true); }
    if (pts) p.ellipse(hx + 2.4 * k, hy + 0.8 * k, 3 * k, 3 * k, darkR, { over: true, hi: 0.8 });
    if (sp.pattern === 'mask') p.ellipse(hx + 1.6 * k, hy - 0.8 * k, 3.6 * k, 1.6 * k, dark, { over: true });
    if (sp.pattern === 'calico') p.ellipse(hx - 1 * k, hy - 2 * k, 2.6 * k, 2.2 * k, hex(sp.fur2), { over: true });
    // hocico, nariz, ojo
    if (!pts) p.ellipse(hx + 3.4 * k, hy + 1.6 * k, 2 * k, 1.6 * k, belly.l1, { over: true });
    p.set(R(hx + 4.9 * k) - 1, R(hy + 0.8 * k), PINK);
    p.set(ex, ey, hex(sp.eye)); p.set(ex + 1, ey, DARK); p.set(ex, ey + 1, tone(hex(sp.eye), -0.2)); p.set(ex + 1, ey + 1, DARK);
    if (o.head) o.head(p, G);
    if (sp.crown && !o.bare) crown(p, R(hx), R(hy - 4 * k), R(2.6 * k));
    if (sp.sack && !o.bare) { const sack = ramp(hex('#b89a6a')); p.ellipse(-2 * k, by - bh - 2 * k, 4 * k, 3.4 * k, sack, { sep: true }); p.rect(R(-1 * k), R(by - bh - 5.6 * k), 2, 2, tone(sack.m, -0.4)); }
    if (o.front) o.front(p, G);
    p.outline();
    if (!o.noWhiskers) {
      const wx = R(hx + 4.9 * k), wy = R(hy + 1.6 * k);
      p.set(wx + 1, wy, WHISKER); p.set(wx + 2, wy - 1, WHISKER); p.set(wx + 1, wy + 1, WHISKER); p.set(wx + 2, wy + 2, WHISKER);
    }
    if (o.after) o.after(p, G);
    return p;
  }

  function walkRodent(sp, fr, o) {
    const k = sp.size || 1, R = Math.round, P = o.pose || NO_POSE;
    const p = new Px(96, 72).origin(48, 62);
    const fur = ramp(hex(sp.fur)), dark = hex(sp.fur2), belly = ramp(hex(sp.belly));
    const flesh = ramp(hex(FLESH));
    const g = (P.gallop ? GALLOP : GAIT)[fr], bob = P.gallop ? GALLOP_BOB[fr] : fr % 2 ? 1 : 0, wag = fr < 2 ? -1 : 1;
    const hip = P.gallop ? 0.3 : 1;
    const legH = ((sp.blunt ? 3.4 : 2.4) - (P.low || 0)) * k;
    const bl = (sp.blunt ? 8 : sp.chubby ? 7 : 6.4) * k * (P.stretch || 1), bh = (sp.blunt ? 5 : sp.chubby ? 4.6 : 4) * k * (P.squash || 1);
    const by = -legH - bh + 1 + bob;
    const hx = bl * 0.92 + (P.headDx || 0) * k, hy = by - (sp.blunt ? 1.6 : 0.4) * k + (P.headDy || 0) * k;
    const eb = (P.earBack || 0) * k;
    const farLeg = fur.d2;
    const tipX = R(hx + (sp.blunt ? 5.2 : 6.2) * k) - 1;
    const ex = R(hx + 1 * k), ey = R(hy - 1 * k);
    const stream = P.tail === 'stream' && sp.tail === 'bushy';
    // colas finas: se dibujan después del contorno
    const T = sp.tail === 'thin' ? [-bl + 1, by + 1 * k, -bl - 5 * k, by + 2 * k + wag * 1.5, -bl - 9 * k, by - 1 * k - wag * 1.5]
      : sp.tail === 'tuft' ? [-bl + 1, by, -bl - 6 * k, by + 1 * k + wag, -bl - 9 * k, by - 6 * k - wag] : null;
    const G = {
      p, sp, k, fr, cat: false, g, bob, wag, by, bl, bh, hx, hy, hrx: (sp.blunt ? 5.2 : 4.2) * k, hry: (sp.blunt ? 4.2 : 3.5) * k, legH, fur, dark: ramp(dark), belly,
      eye: [ex, ey], nose: [tipX, R(hy + 0.6 * k)], ear: [hx - 1.6 * k - eb, hy - (sp.ear === 'tuft' ? 7 : sp.ear === 'tall' ? 10 : 6) * k],
      tailTip: T ? [T[4], T[5]] : stream ? [-bl - 11 * k, by - 3 * k + wag] : sp.tail === 'bushy' ? [-bl + 0.6 * k + wag, by - 15 * k] : [-bl - 1.6 * k, by],
      tailAt: T ? (t) => bez(...T, t) : null,
    };
    if (o.back) o.back(p, G);

    if (sp.cape && !o.bare) {
      const cape = ramp(hex(sp.cape));
      p.poly([[3 * k, by - bh - 1], [-7 * k, by - bh], [-13 * k - wag, by + bh + 1], [-2 * k, by + bh - 1]], cape.m);
      p.poly([[-13 * k - wag, by + bh - 1], [-2 * k, by + bh - 2], [-2 * k, by + bh], [-13 * k - wag, by + bh + 1]], GOLD);
    }
    // patas lejanas
    const lw = Math.max(2, R(1.7 * k)), ly = R(by + bh - 2), lh = R(-(by + bh - 2));
    leg(p, R(3.6 * k + g[2] * hip), R(3.6 * k + g[2]), ly, lh, lw, farLeg);
    leg(p, R(-4.6 * k + g[3] * hip), R(-4.6 * k + g[3]), ly, lh, lw, farLeg);
    // cola
    if (stream) { // a la carrera va tendida hacia atrás
      p.ellipse(-bl - 1.2 * k, by - 0.8 * k, 3.2 * k, 2.8 * k, fur);
      p.ellipse(-bl - 5 * k, by - 2 * k + wag * 0.5, 3.8 * k, 3.2 * k, fur);
      p.ellipse(-bl - 8.8 * k, by - 3 * k + wag, 3.2 * k, 2.6 * k, fur);
      p.ellipse(-bl - 5.6 * k, by - 1.6 * k + wag * 0.5, 3.2 * k, 1.1 * k, sp.stripes ? dark : belly.m, { over: true });
      p.ellipse(-bl - 9.6 * k, by - 2.8 * k + wag, 1.6 * k, 1.3 * k, belly.m, { over: true });
    } else if (sp.tail === 'bushy') {
      p.ellipse(-bl - 1 * k, by - 2 * k, 3.4 * k, 3.6 * k, fur);
      p.ellipse(-bl - 2.6 * k + wag * 0.5, by - 7.6 * k, 3.8 * k, 4.4 * k, fur);
      p.ellipse(-bl + 0.6 * k + wag, by - 12.4 * k, 3.6 * k, 3.4 * k, fur);
      p.ellipse(-bl - 2.4 * k + wag * 0.5, by - 7.4 * k, 1.4 * k, 3 * k, sp.stripes ? dark : belly.m, { over: true });
      p.ellipse(-bl + 0.8 * k + wag, by - 12 * k, 1.6 * k, 1.6 * k, belly.m, { over: true });
    } else if (sp.tail === 'tuft') {
      p.ellipse(-bl - 9 * k, by - 7 * k - wag, 1.8, 2.2, dark);
    } else if (sp.tail === 'stub') {
      p.ellipse(-bl, by, 1.8 * k, 1.6 * k, fur);
    }
    // púas
    if (sp.quills) {
      const cream = hex('#e6d9be');
      for (let i = 0; i < 13; i++) {
        const a = Math.PI * 0.72 + (i / 12) * Math.PI * 0.9, len = (9 + (i % 3) * 1.4) * k;
        p.line(Math.cos(a) * 4 * k - 1 * k, by - 1 * k + Math.sin(a) * -3 * k, Math.cos(a) * len - 1 * k, by - 1 * k - Math.abs(Math.sin(a)) * len * 0.9, i % 2 ? dark : cream);
      }
    }
    // cuerpo
    p.ellipse(0, by, bl, bh, fur);
    if (sp.stripes) { p.line(-bl * 0.7, by - bh * 0.45, bl * 0.5, by - bh * 0.55, dark, true); p.line(-bl * 0.7, by - bh * 0.2, bl * 0.5, by - bh * 0.3, belly.m, true); p.line(-bl * 0.7, by + 0.5, bl * 0.4, by, dark, true); }
    p.ellipse(0.6 * k, by + bh * 0.7, bl * 0.7, bh * 0.36, belly.m, { over: true });
    if (sp.chubby) p.ellipse(-1 * k, by - bh * 0.5, bl * 0.7, bh * 0.4, dark, { over: true });
    // patas cercanas
    leg(p, R(4.2 * k + g[0] * hip), R(4.2 * k + g[0]), ly, lh, lw, fur.d1); p.rect(R(4.2 * k + g[0]), -1, lw + 1, 1, flesh.m);
    leg(p, R(-4 * k + g[1] * hip), R(-4 * k + g[1]), ly, lh, lw, fur.d1); p.rect(R(-4 * k + g[1]), -1, lw + 1, 1, flesh.m);
    if (o.body) o.body(p, G);
    // cabeza
    if (sp.blunt) {
      p.ellipse(hx, hy, 5.2 * k, 4.2 * k, fur, { sep: true });
      p.rect(R(hx + 3.4 * k), R(hy - 1.6 * k), R(2 * k), R(4 * k), fur.m);
      p.rect(R(hx + 4.4 * k), R(hy), 2, 2, dark);
    } else {
      p.ellipse(hx, hy, 4.2 * k, 3.5 * k, fur, { sep: true });
      p.poly([[hx + 2.6 * k, hy - 1.8 * k], [hx + 6.2 * k, hy + 0.6 * k], [hx + 2.6 * k, hy + 2.6 * k]], fur.m);
      p.ellipse(hx + 3.6 * k, hy + 1.8 * k, 2 * k, 1.2 * k, belly.m, { over: true });
    }
    if (sp.cheeks) p.ellipse(hx + 0.6 * k, hy + 1.8 * k, 2.8 * k, 2.2 * k, belly, { sep: true });
    if (sp.stripes) { p.line(hx - 2 * k, hy - 2 * k, hx + 3 * k, hy - 0.6 * k, dark, true); p.line(hx - 2 * k, hy - 1 * k, hx + 3 * k, hy + 0.4 * k, belly.m, true); }
    // oreja
    if (o.noEars) { /* la tapa el casco */ }
    else if (sp.ear === 'round') { const er = 2.6 * k * (sp.earSize || 1); p.ellipse(hx - 1.6 * k - eb, hy - 3.4 * k, er, er, fur, { sep: true }); p.ellipse(hx - 1.4 * k - eb, hy - 3.2 * k, er * 0.5, er * 0.55, PINK, { over: true }); }
    else if (sp.ear === 'tall') { p.ellipse(hx - 1.6 * k, hy - 6 * k, 1.8 * k, 4.4 * k, fur, { sep: true }); p.ellipse(hx - 1.4 * k, hy - 5.6 * k, 0.8 * k, 3 * k, PINK, { over: true }); }
    else if (sp.ear === 'small') p.ellipse(hx - 1.6 * k, hy - 3.2 * k, 1.4 * k, 1.4 * k, fur.d1, { sep: true });
    else if (sp.ear === 'tuft') { p.poly([[hx - 3 * k, hy - 2 * k], [hx - 1.4 * k - eb, hy - 7 * k + eb * 0.5], [hx + 0.6 * k, hy - 2.6 * k]], fur.m); p.line(hx - 1.4 * k - eb, hy - 7 * k + eb * 0.5, hx - 2 * k - eb * 1.3, hy - 8.6 * k + eb * 0.8, dark); }
    // nariz, ojo, dientes, garras
    if (!sp.blunt) p.set(tipX, R(hy + 0.6 * k), hex(sp.nose || '#eb8a9a'));
    if (sp.claws) { p.rect(tipX - 1, R(hy), 2, 2, hex(sp.nose)); const cl = ramp(hex('#e3b3b0')); p.ellipse(hx + 2.4 * k + g[0] * 0.5, -1.4, 2.6 * k, 1.5, cl, { sep: true }); }
    if (sp.claws) p.set(ex, ey, DARK);
    else { p.set(ex, ey, hex(sp.eye)); p.set(ex + 1, ey, hex(sp.eye)); p.set(ex, ey + 1, hex(sp.eye)); p.set(ex + 1, ey + 1, hex(sp.eye)); p.set(ex, ey, WHITE); }
    if (sp.teeth) p.set(tipX - 1, R(hy + 2.4 * k), WHITE);
    if (o.head) o.head(p, G);
    if (sp.crown && !o.bare) crown(p, R(hx - 0.4 * k), R(hy - 3.6 * k), R(2.4 * k));
    if (sp.sack && !o.bare) { const sack = ramp(hex('#b89a6a')); p.ellipse(-1.6 * k, by - bh - 1.8 * k, 3.8 * k, 3.2 * k, sack, { sep: true }); p.rect(R(-0.6 * k), R(by - bh - 5.2 * k), 2, 2, tone(sack.m, -0.4)); }
    if (o.front) o.front(p, G);
    p.outline();
    if (T) thinTail(p, ...T);
    if (!o.noWhiskers) { p.set(tipX + 2, R(hy + 0.6 * k) - 1, WHISKER); p.set(tipX + 2, R(hy + 0.6 * k) + 1, WHISKER); }
    if (o.after) o.after(p, G);
    return p;
  }


  /* ------------------------------------------------------------- perros */
  const COLLAR_TAG = hex('#f1c74c');

  /** Perro sentado de frente: patas delanteras rectas, hocico, collar. */
  function sitDog(sp, f) {
    const k = sp.size || 1.5, R = Math.round, slim = sp.slim ? 0.82 : 1;
    const p = new Px(88, 100).origin(44, 90);
    const fur = ramp(hex(sp.fur)), dark = ramp(hex(sp.fur2)), belly = ramp(hex(sp.belly));
    const sway = f.sway || 0;
    const by = -9 * k, hy = R(-19.5 * k) + (f.attack ? 1 : 0);
    // cola
    if (sp.tail === 'curl') {
      p.curve(5 * k, -4 * k, 10.5 * k, -5 * k, 9.5 * k + sway, -12 * k, 1.7 * k, 1.5 * k, fur);
      p.curve(9.5 * k + sway, -12 * k, 7 * k + sway, -15 * k, 5.6 * k, -11.5 * k, 1.5 * k, 1.2 * k, fur);
      p.ellipse(9.4 * k + sway, -12.5 * k, 1.1 * k, 1.4 * k, belly.m, { over: true });
    } else if (sp.tail === 'long') {
      p.curve(5 * k, -2.5 * k, 10.5 * k + sway, -0.5 * k, 12.5 * k + sway * 2, -6.5 * k, 1.4 * k, 1.0 * k, sp.pattern === 'saddle' ? dark : fur);
    }
    // ancas
    p.ellipse(-5.4 * k * slim, -4 * k, 3.4 * k, 4 * k, fur); p.ellipse(5.4 * k * slim, -4 * k, 3.4 * k, 4 * k, fur);
    // torso y pecho
    p.ellipse(0, by, 6.2 * k * slim, 8.4 * k, fur);
    if (sp.pattern === 'saddle') p.ellipse(0, by - 4.5 * k, 6.6 * k * slim, 4.4 * k, dark, { over: true });
    p.ellipse(0, by + 1.5 * k, 3.4 * k * slim, 6 * k, belly, { hi: 0.7 });
    // patas delanteras, rectas
    const legW = Math.max(2, R(2.1 * k * slim)), legTop = R(by + 1 * k);
    const legCol = sp.pattern === 'saddle' || sp.pattern === 'brows' ? belly : fur;
    for (const s of [-1, 1]) {
      const lx = s < 0 ? R(-1.1 * k) - legW : R(1.1 * k);
      p.rect(lx, legTop, legW, -1 - legTop, legCol.m);
      p.rect(lx + (s < 0 ? 0 : legW - 1), legTop, 1, -1 - legTop, s < 0 ? legCol.l1 : legCol.d1);
      p.ellipse(lx + legW / 2, -1.1, legW * 0.72 + 0.6, 1.4, legCol, { sep: true });
    }
    // orejas paradas: detrás de la cabeza
    if (sp.ear === 'prick') {
      for (const s of [-1, 1]) {
        p.poly([[s * 5 * k, hy - 1.5 * k], [s * 4.3 * k, hy - 10.6 * k], [s * 1.1 * k, hy - 4.2 * k]], sp.pattern === 'brows' || sp.pattern === 'saddle' ? dark.m : fur.m);
        p.poly([[s * 4.3 * k, hy - 3.6 * k], [s * 3.9 * k, hy - 8.4 * k], [s * 2.2 * k, hy - 4.4 * k]], hex('#c9998a'));
      }
    }
    // cabeza
    p.ellipse(0, hy, 6 * k * slim, 5.4 * k, fur, { sep: true });
    if (sp.pattern === 'saddle') p.ellipse(0, hy - 2.8 * k, 5 * k * slim, 2.6 * k, dark, { over: true });
    if (sp.pattern === 'brows') {
      p.ellipse(0, hy - 2.6 * k, 5.4 * k * slim, 3 * k, dark, { over: true });
      p.ellipse(0, hy + 1.6 * k, 4.8 * k * slim, 3.4 * k, belly, { over: true, hi: 0.8 });
      p.line(0, hy - 5 * k, 0, hy - 1.5 * k, belly.m, true); p.line(-1, hy - 5 * k, -1, hy - 1.5 * k, belly.m, true);
    }
    if (sp.pattern === 'old') { p.ellipse(0, hy - 0.8 * k, 4.6 * k * slim, 1.6 * k, belly.l1, { over: true }); }
    // hocico
    const mz = sp.pattern === 'mask' || sp.pattern === 'saddle' ? dark : sp.pattern === 'old' ? ramp(hex('#e6e1d8')) : belly;
    p.ellipse(0, hy + 2.9 * k, 3.3 * k * slim, 2.5 * k, mz, { sep: true, hi: 0.6 });
    // ojos
    const iris = hex(sp.eye);
    const ey = R(hy - 1.3 * k), ex = Math.max(2, R(2.5 * k * slim));
    for (const s of [-1, 1]) {
      const x0 = s < 0 ? -ex - 1 : ex - 1;
      if (f.blink) { p.set(x0, ey + 1, DARK); p.set(x0 + 1, ey + 1, DARK); continue; }
      p.set(x0, ey, iris); p.set(x0 + 1, ey, iris); p.set(x0, ey + 1, DARK); p.set(x0 + 1, ey + 1, DARK);
      p.set(s < 0 ? x0 : x0, ey, WHITE);
      if (sp.pattern === 'saddle' || sp.pattern === 'mask') { p.set(x0, ey - 2, tone(hex(sp.fur), 0.3)); p.set(x0 + 1, ey - 2, tone(hex(sp.fur), 0.3)); }
    }
    // nariz y boca
    const ny = R(hy + 1.5 * k);
    p.rect(-2, ny, 4, 2, DARK); p.set(-1, ny, hex('#5a5560'));
    p.set(-1, ny + 2, DARK); p.set(0, ny + 2, DARK);
    p.set(-2, ny + 3, tone(mz.m, -0.45)); p.set(1, ny + 3, tone(mz.m, -0.45));
    if (f.mouth) { p.rect(-1, ny + 3, 2, 2, hex('#e57a8a')); p.set(-1, ny + 5, hex('#c95a6c')); p.set(0, ny + 5, hex('#c95a6c')); }
    // orejas caídas o plegadas: delante, a los lados
    if (sp.ear === 'drop') {
      for (const s of [-1, 1]) p.ellipse(s * 5.6 * k * slim, hy + 0.6 * k, 2.1 * k, 4.4 * k, sp.pattern === 'old' ? fur : dark, { sep: true });
    } else if (sp.ear === 'rose') {
      for (const s of [-1, 1]) p.poly([[s * 3.6 * k, hy - 3.8 * k], [s * 7 * k, hy - 5.6 * k], [s * 5.8 * k, hy - 2 * k]], dark.m);
    }
    // collar con su chapita
    const cy = R(hy + 5.3 * k), cw = R(4.4 * k * slim);
    const col = ramp(hex(sp.collar || '#b8323a'));
    p.rect(-cw, cy, cw * 2, 2, col.m); p.rect(-cw, cy, cw * 2, 1, col.l1);
    p.rect(-1, cy + 2, 2, 2, COLLAR_TAG); p.set(-1, cy + 2, tone(COLLAR_TAG, 0.4));
    p.outline();
    return p;
  }

  /** Perro caminando de perfil, mirando a la derecha. */
  function walkDog(sp, fr) {
    const k = sp.size || 1.5, R = Math.round, slim = sp.slim ? 0.8 : 1;
    const p = new Px(120, 96).origin(60, 84);
    const fur = ramp(hex(sp.fur)), dark = ramp(hex(sp.fur2)), belly = ramp(hex(sp.belly));
    const g = GAIT[fr], bob = fr % 2 ? 1 : 0, wag = fr < 2 ? -1 : 1;
    const legH = 7 * k, bl = 9 * k, bh = 4.4 * k * slim;
    const by = -legH - bh * 0.5 + bob;
    const hx = bl + 2.4 * k, hy = by - 5 * k;
    const lw = Math.max(2, R(1.8 * k * slim));
    // patas lejanas
    p.rect(R(5.6 * k + g[2]), R(by), lw, R(-by), fur.d2);
    p.rect(R(-6.6 * k + g[3]), R(by), lw, R(-by), fur.d2);
    // cola
    if (sp.tail === 'curl') {
      p.curve(-bl + 1, by - 2 * k, -bl - 3 * k, by - 6.5 * k, -bl + 1.5 * k, by - 8 * k, 1.6 * k, 1.3 * k, fur);
    } else {
      p.curve(-bl + 1, by - 1 * k, -bl - 5 * k, by + wag, -bl - 7.5 * k, by + 3.5 * k - wag, 1.3 * k, 0.9 * k, sp.pattern === 'saddle' ? dark : fur);
    }
    // cuerpo
    p.ellipse(0, by, bl, bh, fur);
    if (sp.pattern === 'saddle') p.ellipse(-1 * k, by - bh * 0.4, bl * 0.86, bh * 0.6, dark, { over: true });
    if (sp.pattern === 'brows') p.ellipse(-1 * k, by - bh * 0.5, bl * 0.9, bh * 0.5, dark, { over: true });
    p.ellipse(2 * k, by + bh * 0.62, bl * 0.62, bh * 0.38, belly.m, { over: true });
    // cuello
    p.poly([[bl * 0.45, by - bh * 0.7], [hx - 2.2 * k, hy - 2.6 * k], [hx + 0.5 * k, hy + 3.4 * k], [bl * 0.85, by + bh * 0.4]], sp.pattern === 'brows' ? dark.m : fur.m);
    // patas cercanas
    const legCol = sp.pattern === 'saddle' || sp.pattern === 'brows' ? belly : fur;
    p.rect(R(6.2 * k + g[0]), R(by + 1), lw + 1, R(-by - 1), legCol.m); p.rect(R(6.2 * k + g[0]), -2, lw + 2, 2, legCol.l1);
    p.rect(R(-5.6 * k + g[1]), R(by + 1), lw + 1, R(-by - 1), legCol.m); p.rect(R(-5.6 * k + g[1]), -2, lw + 2, 2, legCol.l1);
    // oreja parada (detrás)
    if (sp.ear === 'prick') p.poly([[hx - 2.8 * k, hy - 2.4 * k], [hx - 1.8 * k, hy - 9.2 * k], [hx + 0.6 * k, hy - 3.4 * k]], sp.pattern === 'saddle' || sp.pattern === 'brows' ? dark.m : fur.d1);
    // cabeza y hocico
    p.ellipse(hx, hy, 4.4 * k, 3.9 * k, fur, { sep: true });
    if (sp.pattern === 'saddle' || sp.pattern === 'brows') p.ellipse(hx - 0.6 * k, hy - 1.8 * k, 3.8 * k, 2.2 * k, dark, { over: true });
    const mz = sp.pattern === 'mask' || sp.pattern === 'saddle' ? dark : sp.pattern === 'old' ? ramp(hex('#e6e1d8')) : belly;
    const ml = sp.slim ? 1.3 : 1;
    p.ellipse(hx + 4.2 * k * ml, hy + 1.4 * k, 3.2 * k * ml, 1.9 * k, mz, { sep: true });
    const tip = R(hx + 7.2 * k * ml);
    p.rect(tip - 2, R(hy + 0.2 * k), 2, 2, DARK);
    p.set(tip - 4, R(hy + 2.6 * k), tone(mz.m, -0.45)); p.set(tip - 5, R(hy + 2.6 * k), tone(mz.m, -0.45));
    // ojo
    const ex = R(hx + 1.2 * k), ey = R(hy - 1 * k);
    p.set(ex, ey, hex(sp.eye)); p.set(ex + 1, ey, DARK); p.set(ex, ey + 1, DARK); p.set(ex + 1, ey + 1, DARK);
    // oreja caída o plegada (delante)
    if (sp.ear === 'drop') p.ellipse(hx - 1.8 * k, hy + 0.6 * k, 1.8 * k, 3.6 * k, sp.pattern === 'old' ? fur : dark, { sep: true });
    else if (sp.ear === 'rose') p.poly([[hx - 2.6 * k, hy - 2.6 * k], [hx - 4.8 * k, hy - 3.6 * k], [hx - 3.4 * k, hy - 0.8 * k]], dark.m);
    // collar
    const col = ramp(hex(sp.collar || '#b8323a'));
    const cx = R(hx - 2.4 * k);
    p.line(cx, R(hy + 1.6 * k), cx + 2, R(hy + 4.4 * k), col.m); p.line(cx + 1, R(hy + 1.6 * k), cx + 3, R(hy + 4.4 * k), col.l1);
    p.set(cx + 2, R(hy + 5 * k), COLLAR_TAG);
    p.outline();
    return p;
  }

  /* -------------------------------------------------------------- fuego */
  /** Llama de pixel art en tres cuadros: (cx, base) es el pie de la llama, w su ancho. */
  function flames(p, cx, base, w, fr) {
    const shapes = [
      [[-1, 0], [-0.9, -0.45], [-0.5, -0.9], [-0.15, -1.25], [0.15, -0.95], [0.35, -1.45], [0.7, -0.7], [1, 0]],
      [[-1, 0], [-0.7, -0.6], [-0.35, -1.4], [0, -0.9], [0.3, -1.2], [0.75, -0.55], [1, 0]],
      [[-1, 0], [-0.85, -0.75], [-0.45, -1.1], [-0.1, -1.55], [0.25, -0.9], [0.6, -1.05], [1, 0]],
    ][((fr % 3) + 3) % 3];
    const h = w * 2.1;
    const ring = (scale, color) => p.poly(shapes.map(([x, y]) => [cx + x * w * scale, base + y * h * scale]), color);
    ring(1, hex('#e8642a')); ring(0.72, hex('#f8a43a')); ring(0.45, hex('#ffd66a')); ring(0.22, hex('#fff4c8'));
    // chispas
    const sx = [[-0.6, -1.7], [0.5, -1.9], [0.1, -2.2]][((fr % 3) + 3) % 3];
    p.set(Math.round(cx + sx[0] * w), Math.round(base + sx[1] * h * 0.62), hex('#ffd66a'));
  }

  /** Hilo de humo de un fuego recién apagado: sube en zigzag desde (x, y). */
  function smoke(p, x, y) {
    const a = hex('#b9c1ca'), b = hex('#8e97a2');
    [[0, 0, b], [1, -2, a], [0, -4, a], [-1, -6, b], [0, -8, a], [1, -10, b]].forEach(([dx, dy, c]) => { p.set(x + dx, y + dy, c); if (dy > -8) p.set(x + dx, y + dy - 1, c); });
  }

  /** La hoguera grande del mapa (H): ronda de piedras, dos leños cruzados, brasas y una llama alta en tres cuadros. */
  function hoguera(fr = 0) {
    const p = new Px(56, 72).origin(28, 60);
    const st = ramp(hex('#7f868d')), log = ramp(hex('#6b4a2e'));
    p.ellipse(0, -2.5, 11, 3.6, ramp(hex('#4a4148')));                              // ceniza y tierra quemada
    p.ellipse(-12.5, -6, 1.8, 1.5, st, { sep: true }); p.ellipse(12.5, -6, 1.8, 1.5, st, { sep: true }); // las piedras de atrás
    p.rect(-5, -6, 10, 3, hex('#ff7a2a')); p.rect(-4, -7, 8, 1, hex('#ff9d3a'));    // brasas
    p.set(-2, -6, hex('#ffd27a')); p.set(3, -5, hex('#ffd27a'));
    flames(p, 0, -7, 8, fr);
    // dos leños cruzados (17 px) por delante de la llama, con la corteza iluminada y el corte claro en la punta
    for (const s of [-1, 1]) {
      p.line(-8 * s, -2, 8 * s, -9, log.d1); p.line(-8 * s, -3, 8 * s, -10, log.m); p.line(-8 * s, -4, 8 * s, -11, s < 0 ? log.l1 : log.m);
      p.set(8 * s, -11, hex('#e8d2a6')); p.set(8 * s, -10, hex('#c9ac7c'));
    }
    p.set(0, -6, hex('#ffd27a')); p.set(-1, -5, hex('#ff7a2a')); p.set(1, -5, hex('#ff7a2a')); // el cruce, al rojo
    // la ronda: cinco piedras por delante (con las dos de atrás, siete)
    for (const [x, y] of [[-10.5, -2], [-6, 0.4], [-0.5, 1], [5, 0.4], [9.5, -2]]) p.ellipse(x + 0.5, y, 2.7, 1.9, st, { sep: true });
    p.outline(0.66);
    return p;
  }

  /** El Molino del margen: casa de piedra, techo de tablas y la Rueda, que gira en seis cuadros (7,5° cada uno:
   *  con ocho paletas, seis cuadros cierran el ciclo). Nevado, con carámbanos y el agua hecha hielo. */
  let millHouse = null;
  function molino(fr = 0) {
    if (!millHouse) {
      const h = new Px(72, 80).origin(36, 70);
      const stone = ramp(hex('#8b9299')), plank = ramp(hex('#6b4a2e'));
      // casa de piedra de 24×20
      h.rect(-24, -20, 24, 20, stone.m); h.rect(-24, -20, 3, 20, stone.l1); h.rect(-3, -20, 3, 20, stone.d1);
      for (let y = -17; y < 0; y += 4) for (let x = -23 + ((y + 20) % 8 ? 0 : 3); x < -2; x += 6) { h.rect(x, y, 4, 1, stone.d1); h.set(x + 4, y - 1, stone.d1); h.set(x + 1, y - 2, stone.l1); }
      // hastial y techo a dos aguas de tablas
      h.poly([[-24, -20], [-12, -31], [0, -20]], stone.m);
      h.poly([[-24, -20], [-12, -31], [-18, -20]], stone.l1);
      for (let i = 0; i <= 14; i++) { // dos faldones gruesos, tabla a tabla
        const xl = -27 + i, xr = 3 - i, y = -19 - Math.round(i * 0.93);
        for (let j = 0; j < 4; j++) { h.set(xl, y + j, j === 0 ? plank.l1 : i % 3 === 0 ? plank.d1 : plank.m); h.set(xr, y + j, j === 0 ? plank.m : i % 3 === 0 ? plank.d2 : plank.d1); }
      }
      h.rect(-13, -34, 3, 3, plank.d1);                                            // cumbrera
      h.rect(-14, -7, 4, 7, hex('#2a2024')); h.set(-11, -4, hex('#c9a23a'));      // puerta oscura con su tirador
      h.rect(-21, -13, 3, 3, hex('#2a2024')); h.set(-21, -13, hex('#ffcf7a')); h.set(-20, -12, hex('#ff9d3a')); // una ventana con rescoldo adentro
      // el agua del caz, hecha hielo, bajo la rueda
      h.ellipse(13, 0.5, 15, 2.6, ramp(hex('#a8d3ea')));
      h.line(4, 0, 12, 1, hex('#e4f4fc')); h.line(16, -1, 24, 0, hex('#e4f4fc')); h.line(9, 2, 13, 1, hex('#7fb6d6'));
      h.outline(0.66);
      const sn = snowy(h, 11);
      // la nieve se asienta también sobre los faldones (tan inclinados que snowy() no los alcanza)
      for (let i = 0; i <= 14; i++) {
        const xl = -27 + i, xr = 3 - i, y = -19 - Math.round(i * 0.93);
        sn.set(xl, y - 1, hex('#f4f8fc')); sn.set(xl, y, hex(i % 4 === 1 ? '#dce7f1' : '#f4f8fc')); if (i % 3) sn.set(xl, y + 1, hex('#dce7f1'));
        sn.set(xr, y - 1, hex('#dce7f1')); sn.set(xr, y, hex(i % 4 === 2 ? '#a9bccf' : '#dce7f1'));
      }
      // carámbanos bajo el alero
      const ice = hex('#dceaf6'), ice2 = hex('#a9c8e2');
      for (const [x, len] of [[-25, 3], [-21, 5], [-16, 2], [-6, 4], [-2, 3]]) for (let j = 0; j < len; j++) sn.set(x, -19 + j, j === len - 1 ? ice2 : ice);
      millHouse = sn;
    }
    const p = new Px(72, 80).origin(36, 70);
    p.d.set(millHouse.d);
    // la Rueda: aro de madera con la luz arriba a la izquierda, ocho rayos y ocho paletas
    const w = new Px(72, 80).origin(36, 70);
    const cx = 14, cy = -14, rad = 13, a0 = (fr % 6) * (Math.PI / 24);
    const rim = ramp(hex('#5e4027')), pad = ramp(hex('#7a5a38'));
    for (let i = 0; i < 8; i++) {
      const a = a0 + i * Math.PI / 4, c = Math.cos(a), sn = Math.sin(a);
      w.line(cx, cy, cx + c * (rad - 1), cy + sn * (rad - 1), rim.d1);             // rayo
      const q = (r, t) => [cx + c * r - sn * t, cy + sn * r + c * t];              // paleta de 3×5, de canto al aro
      w.poly([q(rad - 2.5, -1.5), q(rad + 2.5, -1.5), q(rad + 2.5, 1.5), q(rad - 2.5, 1.5)], sn < -0.3 ? pad.l1 : sn > 0.5 ? pad.d1 : pad.m);
    }
    for (let i = 0; i < 120; i++) {
      const a = (i / 120) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);
      const lit = c * -0.6 + sn * -0.8;
      w.set(cx + c * rad, cy + sn * rad, lit > 0.45 ? rim.l1 : lit < -0.5 ? rim.d1 : rim.m);
      w.set(cx + c * (rad - 1), cy + sn * (rad - 1), lit > 0.45 ? rim.m : rim.d1);
    }
    w.ellipse(cx + 0.5, cy + 0.5, 2.4, 2.4, ramp(hex('#3a2a1e'))); w.set(cx, cy, hex('#8a6238'));
    w.outline(0.66);
    // la nieve se queda arriba aunque la Rueda gire: un copete fijo sobre el aro
    for (let x = -5; x <= 5; x++) { const y = cy - Math.round(Math.sqrt(rad * rad - x * x)) - 1; if (w.get(cx + x, y + 1)) w.set(cx + x, y, hex(Math.abs(x) > 3 ? '#dce7f1' : '#f4f8fc')); }
    p.blit(w, -36, -70);
    return p;
  }

  /* ------------------------------------------------- asientos de unidad */
  /** Devuelve { px, seatX, seatY }: el lienzo y dónde se apoyan las patas de la unidad (relativo a su origen).
   *  fr: el cuadro. Brasero y fogata tienen tres de llama (0 a 2), los mismos tres al rojo vivo
   *  ('e0' a 'e2': la brasa del nivel 3, que la nieve no apaga) y 'off', apagados y humeando. */
  function base(kind, fr = 0) {
    const hot = typeof fr === 'string' && fr[0] === 'e';
    if (hot) fr = Number(fr.slice(1)) || 0;
    const p = new Px(64, 56).origin(32, 44);
    const wood = ramp(hex('#8a6238')), woodD = ramp(hex('#5e4027')), stone = ramp(hex('#8b9299')), dirt = ramp(hex('#9b7a4b'));
    let seatX = 0, seatY = 0;
    switch (kind) {
      case 'post':
        p.rect(-3, -12, 6, 13, woodD.m); p.rect(-3, -12, 2, 13, woodD.l1); p.rect(2, -12, 1, 13, woodD.d1);
        p.rect(-3, -4, 6, 1, woodD.d1);
        p.ellipse(0, -13, 9, 3.2, wood); p.ellipse(0, -14, 7.4, 2, wood.l1, { over: true });
        seatY = -14; break;
      case 'rock':
        p.ellipse(0, -3, 11, 5, stone); p.ellipse(-2, -5, 7, 2.4, stone.l1, { over: true });
        p.set(7, -1, hex('#6ea15c')); p.set(8, -1, hex('#6ea15c')); p.set(8, -2, hex('#8fc46f'));
        seatY = -6; break;
      case 'stump':
        p.rect(-8, -6, 16, 6, woodD.m); p.rect(-8, -6, 3, 6, woodD.l1); p.rect(5, -6, 3, 6, woodD.d1);
        p.rect(-10, -1, 3, 2, woodD.m); p.rect(8, -1, 3, 2, woodD.d1);
        p.ellipse(0, -6, 8.4, 3, wood); p.ellipse(0, -6, 5.4, 1.8, wood.l1, { over: true }); p.ellipse(0, -6, 2.4, 0.9, wood.m, { over: true });
        seatY = -7; break;
      case 'mound':
        p.ellipse(0, -3, 12, 5, dirt); p.ellipse(-2, -4.6, 8, 2.4, dirt.l1, { over: true });
        for (const [x, y] of [[-10, -3], [9, -4], [-6, -7], [6, -7]]) { p.set(x, y, hex('#6f9a4c')); p.set(x, y - 1, hex('#8fc46f')); }
        seatY = -6; break;
      case 'tallrock':
        p.poly([[-9, 1], [-7, -11], [-1, -16], [6, -12], [9, 1]], stone.m);
        p.poly([[-7, -11], [-1, -16], [1, -9], [-4, 0], [-8, 0]], stone.l1);
        p.poly([[5, -11], [9, 1], [4, 1]], stone.d1);
        p.set(-6, -2, hex('#6ea15c')); p.set(-5, -2, hex('#6ea15c')); p.set(-5, -3, hex('#8fc46f'));
        seatY = -15; break;
      case 'catapult': {
        // bastidor a la derecha; el brazo cambia con el cuadro (0 en reposo, 1 disparado)
        p.rect(4, -3, 15, 3, woodD.m); p.rect(4, -3, 15, 1, woodD.l1);
        p.rect(10, -9, 2, 7, woodD.m);
        if (fr === 0) { p.line(11, -8, 18, -13, wood.m); p.line(11, -9, 18, -14, wood.l1); p.ellipse(18.5, -14.5, 2.4, 1.8, woodD); }
        else { p.line(11, -8, 6, -17, wood.m); p.line(12, -8, 7, -17, wood.l1); p.ellipse(6.5, -18, 2.4, 1.8, woodD); }
        p.ellipse(-7, -1.5, 8, 2.6, ramp(hex('#6d7a52')));
        seatX = -7; seatY = -3; break;
      }
      case 'brasero': {
        // un tacho de lata de los Bípedos, agujereado, con fuego adentro; el gato se sienta al lado
        const tin = ramp(hex('#8d969e')), ember = hex('#ff8a3a');
        p.rect(5, -15, 14, 15, tin.m); p.rect(5, -15, 4, 15, tin.l1); p.rect(16, -15, 3, 15, tin.d1);
        p.rect(4, -16, 16, 2, tin.l2); p.rect(5, -1, 14, 1, tin.d2);
        const off = fr === 'off', cold = hex('#5a3a2e');
        if (hot) { // al rojo vivo: la lata misma se pone colorada de abajo hacia arriba
          for (let y = -9; y < -1; y++) for (let x = 5; x < 19; x++) p.set(x, y, mix(p.get(x, y), hex(y > -5 ? '#ff5a2a' : '#e8642a'), y > -5 ? 0.62 : y > -7 ? 0.42 : 0.2));
          p.rect(5, -1, 14, 1, hex('#a83a1e'));
        }
        for (const [x, y] of [[8, -10], [12, -12], [15, -8], [10, -5], [14, -4]]) { p.rect(x, y, 2, 2, off ? cold : hot ? hex('#ffd27a') : ember); p.set(x, y, off ? hex('#7a5244') : hot ? hex('#fff4c8') : hex('#ffd27a')); }
        if (off) { p.rect(6, -17, 12, 1, hex('#3a3238')); smoke(p, 12, -17); } else flames(p, 12, -16, hot ? 7 : 6, fr);
        p.ellipse(-7, -1.5, 8, 2.6, ramp(hex('#7a5a44'))); // la manta
        seatX = -7; seatY = -3; break;
      }
      case 'fogata': {
        // ronda de piedras con ramitas y brasas; el roedor se sienta al lado
        const st2 = ramp(hex('#8b9299')), twig = hex('#6b4a2e');
        for (const [x, y] of [[5, -2], [9, -1], [14, -1], [18, -2], [7, -5], [17, -5]]) p.ellipse(x, y, 2.6, 1.8, st2, { sep: true });
        p.line(8, -3, 16, -7, twig); p.line(8, -7, 16, -3, twig); p.line(12, -2, 12, -8, twig);
        const off = fr === 'off';
        p.rect(9, -5, 6, 2, hex(off ? '#5a3a2e' : '#ff7a2a')); p.set(11, -5, hex(off ? '#7a5244' : '#ffd27a')); p.set(13, -4, hex(off ? '#7a5244' : '#ffd27a'));
        if (hot) { // al rojo vivo: un lecho de brasas ancho y casi blanco entre las piedras
          p.rect(7, -5, 10, 3, hex('#ff8a3a')); p.rect(8, -4, 8, 1, hex('#ffd27a'));
          for (const x of [9, 12, 14]) p.set(x, -4, hex('#fff4c8'));
          p.set(6, -3, hex('#ff5a2a')); p.set(17, -3, hex('#ff5a2a'));
        }
        if (off) smoke(p, 12, -7); else flames(p, 12, -6, hot ? 6 : 5, fr);
        p.ellipse(-7, -1.5, 8, 2.6, ramp(hex('#7d6a4a')));
        seatX = -7; seatY = -3; break;
      }
      default:
        p.ellipse(0, -2, 10, 3.4, woodD); seatY = -4;
    }
    p.outline();
    return { px: p, seatX, seatY };
  }

  /* --------------------------------------------------------- proyectiles */
  function projectile(kind) {
    const p = new Px(16, 16).origin(8, 8);
    switch (kind) {
      case 'piedra': p.ellipse(0, 0, 2.2, 2.2, ramp(hex('#9aa0a6'))); break;
      case 'bellota': p.ellipse(0, 0.6, 2, 2.6, ramp(hex('#9a6532'))); p.rect(-2, -3, 4, 2, hex('#5a3a1b')); p.set(0, -4, hex('#5a3a1b')); break;
      case 'nuez': p.ellipse(0, 0, 2.8, 2.6, ramp(hex('#855630'))); p.line(-2, 0, 2, 0, hex('#4d2f17'), true); break;
      case 'dardo': p.rect(-5, 0, 9, 1, hex('#f5f1e6')); p.rect(3, -1, 2, 3, hex('#3b3b3b')); p.set(-5, -1, hex('#c9a46a')); p.set(-5, 1, hex('#c9a46a')); break;
      case 'sardina': p.ellipse(0, 0, 4.4, 1.9, ramp(hex('#b9c8d2'))); p.poly([[-4, 0], [-7, -3], [-7, 3]], hex('#8fa3b0')); p.set(2, -1, DARK); break;
      default: p.ellipse(0, 0, 2, 2, ramp(hex('#dddddd')));
    }
    p.outline(0.7);
    return p;
  }

  /* ------------------------------------------------ objetos del escenario */
  /** Árbol. `tint`: 'verde' | 'oliva' | 'dorado' | 'interior'. */
  function tree(seed, tint = 'verde') {
    if (tint === 'nevado') return snowy(pine(seed, '#2f6a4a', true), seed);
    if (tint === 'pino') return pine(seed);
    const p = new Px(64, 80).origin(32, 70);
    const rnd = (i) => hash2(seed, i, 7);
    const greens = { verde: '#3f8f45', oliva: '#6f8a3c', dorado: '#8f9a3a', interior: '#3f7f5a', noche: '#2f6a58' }[tint] || '#3f8f45';
    const leaf = ramp(hex(greens)), bark = ramp(hex('#6b4a2e'));
    const s = 0.86 + rnd(1) * 0.3;
    p.rect(-3, -14, 6, 15, bark.m); p.rect(-3, -14, 2, 15, bark.l1); p.rect(2, -14, 1, 15, bark.d1);
    p.rect(-5, -1, 3, 2, bark.m); p.rect(3, -1, 3, 2, bark.d1); p.set(0, -6, bark.d2); p.set(-1, -9, bark.d2);
    const blobs = [[0, -27, 13, 11], [-8, -21, 9, 8], [8, -22, 9, 8], [-4, -34, 9, 8], [6, -32, 8, 7]];
    for (const [x, y, rx, ry] of blobs) p.ellipse(x * s + (rnd(x + 9) - 0.5) * 3, y * s - 4 + (rnd(y) - 0.5) * 2, rx * s, ry * s, leaf);
    // racimos de hojas: luces arriba a la izquierda, sombras abajo a la derecha
    for (let i = 0; i < 26; i++) {
      const a = rnd(i * 3 + 20) * Math.PI * 2, r = rnd(i * 3 + 21) * 12 * s;
      const x = Math.cos(a) * r, y = -29 * s + Math.sin(a) * r * 0.85;
      const lit = x + y * 1.2 < -34 * s + rnd(i) * 8;
      const c = lit ? leaf.l1 : (x - y * 0.2 > 4 ? leaf.d1 : leaf.l1);
      p.over(x, y, c); p.over(x + 1, y, c); if (lit) p.over(x, y - 1, leaf.l2);
    }
    if (tint === 'dorado') for (let i = 0; i < 6; i++) p.over((rnd(i + 60) - 0.5) * 22 * s, -29 * s + (rnd(i + 70) - 0.5) * 18 * s, hex('#e2a23a'));
    p.outline(0.66);
    return p;
  }

  function rubble(seed) {
    const p = new Px(64, 48).origin(32, 40);
    const rnd = (i) => hash2(seed, i, 11);
    const c1 = ramp(hex('#9a9da0')), c2 = ramp(hex('#7e8388'));
    p.poly([[-12, 0], [-13, -8], [-4, -11], [0, -4], [-2, 0]], c1.m); p.poly([[-13, -8], [-4, -11], [-5, -7], [-11, -5]], c1.l1);
    p.poly([[-1, 0], [1, -9 - rnd(1) * 3], [9, -7], [12, 0]], c2.m); p.poly([[1, -9 - rnd(1) * 3], [9, -7], [7, -4], [2, -6]], c2.l1); p.poly([[9, -7], [12, 0], [8, 0]], c2.d1);
    p.poly([[-6, 1], [-4, -4], [3, -3], [4, 1]], c1.d1); p.poly([[-4, -4], [3, -3], [2, -2], [-3, -2]], c1.m);
    p.line(-8, -10, -2, -17, hex('#7a4a2a')); p.line(4, -8, 7, -14, hex('#7a4a2a'));
    for (const [x, y] of [[-9, -2], [6, -2], [10, -1]]) { p.over(x, y, hex('#5f9a4e')); p.over(x + 1, y, hex('#7fbf5c')); }
    p.outline(0.66);
    return p;
  }

  function car(seed) {
    const p = new Px(80, 56).origin(40, 46);
    const rnd = (i) => hash2(seed, i, 13);
    const body = ramp(hex(['#a8482e', '#7b6a4c', '#4a6988', '#6a7a4a'][Math.floor(rnd(1) * 4)]));
    const glass = hex('#27414f'), tyre = hex('#22222a'), rust = hex('#7a3c18');
    // ruedas
    p.ellipse(-13, -2, 4, 3, ramp(tyre)); p.ellipse(13, -2, 4, 3, ramp(tyre));
    // carrocería
    p.poly([[-21, -3], [-21, -11], [-16, -14], [16, -14], [21, -11], [21, -3]], body.m);
    p.poly([[-21, -11], [-16, -14], [16, -14], [21, -11]], body.l1);
    p.rect(-21, -5, 42, 2, body.d1);
    // cabina
    p.poly([[-11, -14], [-8, -22], [9, -22], [13, -14]], body.m); p.poly([[-8, -22], [9, -22], [9, -21], [-8, -21]], body.l1);
    p.poly([[-9, -15], [-7, -20], [-1, -20], [-1, -15]], glass); p.poly([[1, -15], [1, -20], [8, -20], [11, -15]], glass);
    p.set(-6, -19, hex('#5f8aa0')); p.set(-5, -19, hex('#5f8aa0')); p.set(3, -19, hex('#5f8aa0'));
    p.rect(-21, -8, 3, 2, hex('#d9cf9a')); p.rect(18, -8, 3, 2, hex('#b0482e'));
    for (let i = 0; i < 9; i++) { const x = (rnd(i + 5) - 0.5) * 38, y = -4 - rnd(i + 30) * 9; p.over(x, y, rust); p.over(x + 1, y, rust); if (rnd(i) > 0.5) p.over(x, y - 1, tone(rust, 0.2)); }
    for (const [x, y] of [[-14, -14], [-2, -22], [10, -14], [17, -12]]) { p.over(x, y, hex('#5f9a4e')); p.over(x + 1, y, hex('#7fbf5c')); p.over(x, y + 1, hex('#5f9a4e')); }
    p.outline(0.66);
    return p;
  }

  function lamp(seed, lit = false) {
    const p = new Px(48, 80).origin(24, 72);
    const lean = hash2(seed, 3, 17) < 0.5 ? -1 : 1;
    const m = ramp(hex('#5d646b'));
    p.ellipse(0, -1, 4, 2, m);
    for (let i = 0; i < 44; i++) { const x = Math.round((i / 44) * 3 * lean); p.set(x, -2 - i, m.m); p.set(x - 1, -2 - i, m.l1); }
    const tx = 3 * lean;
    p.line(tx, -46, tx + 8 * lean, -49, m.m); p.line(tx, -47, tx + 8 * lean, -50, m.l1);
    p.ellipse(tx + 9 * lean, -47, 3.4, 2.2, ramp(hex(lit ? '#ffe9a6' : '#cfc8a8')));
    p.outline(0.66);
    return { px: p, lightX: tx + 9 * lean, lightY: -46 };
  }

  function antenna(seed) {
    const p = new Px(48, 80).origin(24, 72);
    const m = ramp(hex('#646b72'));
    p.rect(-3, -3, 6, 3, m.m);
    for (let i = 0; i < 46; i++) p.set(0, -3 - i, i % 6 < 3 ? m.m : m.l1);
    for (let j = 0; j < 3; j++) { const y = -44 + j * 8, w = 8 - j * 2; p.line(-w, y, w, y, m.m); p.set(-w, y - 1, m.l1); p.set(w, y - 1, m.l1); }
    p.set(0, -50, hex('#ff5a5a')); p.set(0, -51, hex('#ffb0b0'));
    p.outline(0.66);
    return { px: p, lightX: 0, lightY: -50 };
  }

  function pipe() {
    const p = new Px(56, 64).origin(28, 54);
    const m = ramp(hex('#6f777d')), d = ramp(hex('#4d5459'));
    p.rect(-8, -34, 16, 35, m.m); p.rect(-8, -34, 4, 35, m.l1); p.rect(5, -34, 3, 35, m.d1);
    p.rect(-10, -36, 20, 4, d.m); p.rect(-10, -36, 20, 1, d.l1); p.rect(-10, -4, 20, 4, d.m); p.rect(-10, -4, 20, 1, d.l1);
    p.ellipse(0, -20, 6, 6, ramp(hex('#a83a3a'))); p.ellipse(0, -20, 3, 3, m.d1); p.rect(-6, -21, 12, 2, hex('#7a2424')); p.rect(-1, -26, 2, 12, hex('#7a2424'));
    for (const y of [-30, -10]) { p.set(-6, y, d.d1); p.set(6, y, d.d1); }
    p.set(8, -12, hex('#5f9a8a')); p.set(8, -11, hex('#5f9a8a')); p.set(8, -9, hex('#5f9a8a'));
    p.outline(0.66);
    return p;
  }

  function chimney() {
    const p = new Px(56, 64).origin(28, 54);
    const b = ramp(hex('#96584a'));
    p.rect(-9, -30, 18, 31, b.m); p.rect(-9, -30, 4, 31, b.l1); p.rect(6, -30, 3, 31, b.d1);
    for (let y = -26; y < 1; y += 5) { p.rect(-9, y, 18, 1, b.d2); for (let x = -9 + ((y / 5) & 1 ? 4 : 0); x < 9; x += 8) p.rect(x, y - 4, 1, 4, b.d1); }
    p.rect(-11, -34, 22, 5, ramp(hex('#4a4a54')).m); p.rect(-11, -34, 22, 1, hex('#6d6d7a')); p.rect(-7, -35, 14, 2, hex('#1c1c22'));
    p.outline(0.66);
    return p;
  }

  /** Madriguera (entran roedores) o brecha en el muro (entran gatos). */
  function spawn(kind) {
    const p = new Px(72, 64).origin(36, 52);
    if (kind === 'burrow') {
      const dirt = ramp(hex('#8a6a46'));
      p.ellipse(0, -5, 15, 8, dirt); p.ellipse(-3, -8, 9, 3.4, dirt.l1, { over: true });
      p.ellipse(0, -4, 9, 5, hex('#140f0e')); p.ellipse(0, -2.4, 9, 3.6, hex('#2a1d18'), { over: true });
      for (const [x, y] of [[-13, -6], [12, -8], [-8, -12], [8, -12]]) { p.set(x, y, hex('#6f9a4c')); p.set(x, y - 1, hex('#8fc46f')); }
      for (const [x, y] of [[-16, 0], [14, 1], [17, -3]]) p.ellipse(x, y, 1.6, 1.2, dirt);
    } else {
      const st = ramp(hex('#7d8389'));
      p.poly([[-16, 1], [-16, -22], [-9, -27], [10, -26], [16, -20], [16, 1]], st.m);
      p.poly([[-16, -22], [-9, -27], [10, -26], [16, -20], [12, -19], [-12, -20]], st.l1);
      for (let y = -18; y < 0; y += 6) { p.line(-16, y, 16, y, st.d1, true); for (let x = -16 + ((y / 6) & 1 ? 5 : 0); x < 16; x += 10) p.line(x, y - 6, x, y, st.d1, true); }
      p.poly([[-8, 1], [-8, -11], [-4, -16], [4, -16], [8, -11], [8, 1]], hex('#0f0c12'));
      p.set(-4, -8, hex('#f4cf52')); p.set(-3, -8, hex('#f4cf52')); p.set(2, -8, hex('#f4cf52')); p.set(3, -8, hex('#f4cf52'));
      p.over(-13, -24, hex('#5f9a4e')); p.over(-12, -24, hex('#7fbf5c')); p.over(12, -21, hex('#5f9a4e'));
    }
    p.outline(0.66);
    return p;
  }

  /** La base: Despensa (gatos) o Granero (roedores), con el banderín del bando. */
  function exit(kind, flagColor) {
    const p = new Px(80, 80).origin(40, 66);
    const flag = ramp(hex(flagColor || '#f1a53c'));
    if (kind === 'despensa') {
      const wood = ramp(hex('#8b5a2b')), woodD = ramp(hex('#5a3a1b'));
      p.rect(-17, -28, 34, 29, wood.m);
      for (let x = -17; x < 17; x += 7) { p.rect(x, -28, 1, 29, wood.d1); p.rect(x + 1, -28, 1, 29, wood.l1); }
      p.rect(-19, -31, 38, 4, woodD.m); p.rect(-19, -31, 38, 1, woodD.l1); p.rect(-17, -1, 34, 2, woodD.m);
      p.poly([[-8, 1], [-8, -13], [-4, -18], [4, -18], [8, -13], [8, 1]], hex('#1d130c'));
      p.rect(-6, -10, 12, 1, hex('#3a2a1a'));
      const cans = ['#e5484d', '#4fa3e0', '#f1c74c', '#6fcf62'];
      for (let i = 0; i < 4; i++) {
        const x = -15 + i * 8, tin = ramp(hex('#c9d3d9'));
        p.rect(x, -39, 6, 8, tin.m); p.rect(x, -39, 2, 8, tin.l1); p.rect(x + 5, -39, 1, 8, tin.d1);
        p.rect(x, -37, 6, 3, hex(cans[i])); p.rect(x, -37, 2, 3, tone(hex(cans[i]), 0.3));
        p.rect(x, -40, 6, 1, tin.l2);
      }
      for (let i = 0; i < 2; i++) { const x = -7 + i * 8, tin = ramp(hex('#c9d3d9')); p.rect(x, -47, 6, 7, tin.m); p.rect(x, -47, 2, 7, tin.l1); p.rect(x, -45, 6, 3, hex(cans[(i + 2) % 4])); p.rect(x, -48, 6, 1, tin.l2); }
    } else {
      const dirt = ramp(hex('#9b7a4b')), wood = ramp(hex('#8b5a2b'));
      p.ellipse(0, -10, 21, 13, dirt); p.ellipse(-4, -16, 13, 5, dirt.l1, { over: true });
      for (let i = 0; i < 9; i++) { const x = -18 + i * 4.4, y = -19 + Math.abs(i - 4) * 1.6; p.set(x, y, hex('#6f9a4c')); p.set(x, y - 1, hex('#8fc46f')); p.set(x + 1, y, hex('#5f8a42')); }
      p.ellipse(0, -5, 8, 8, wood); p.rect(-8, -5, 16, 6, wood.m);
      p.ellipse(0, -5, 6, 6, hex('#1d130c')); p.rect(-6, -5, 12, 6, hex('#1d130c'));
      const sack = ramp(hex('#dcc6a0'));
      for (const [x, y] of [[-17, -3], [17, -3], [-13, -9]]) { p.ellipse(x, y, 5, 4.4, sack, { sep: true }); p.rect(Math.round(x) - 1, Math.round(y) - 6, 2, 2, tone(sack.m, -0.35)); p.over(x - 1, y + 1, sack.d1); p.over(x + 2, y, sack.d1); }
      for (let i = 0; i < 3; i++) { const x = 13 + i * 3; p.line(x, -8, x + 1, -24, hex('#c9b24a')); p.ellipse(x + 1, -25, 1.2, 2.6, ramp(hex('#e7d06a'))); }
    }
    // banderín: con su contorno llega justo a x = 31, el último píxel que cabe en el margen
    // derecho (16 px) cuando la base está en la última columna del mapa
    p.rect(21, -40, 1, 41, hex('#3a2a1a')); p.rect(22, -40, 1, 41, hex('#5a4630'));
    p.poly([[23, -40], [32, -36], [23, -32]], flag.m); p.poly([[23, -40], [32, -36], [23, -37]], flag.l1);
    p.outline(0.66);
    return p;
  }

  /** Arbusto bajo. */
  function bush(seed, tint = 'verde') {
    const p = new Px(48, 40).origin(24, 34);
    const greens = { verde: '#3f8f45', oliva: '#6f8a3c', dorado: '#8f9a3a', interior: '#3f7f5a', noche: '#2f6a58' }[tint] || '#3f8f45';
    const leaf = ramp(hex(greens)), rnd = (i) => hash2(seed, i, 19);
    p.ellipse(-5, -5, 7, 5.5, leaf); p.ellipse(5, -6, 7.5, 6, leaf); p.ellipse(0, -10, 6.5, 5, leaf);
    for (let i = 0; i < 9; i++) { const x = (rnd(i) - 0.5) * 20, y = -7 + (rnd(i + 20) - 0.5) * 9; p.over(x, y, x + y < -6 ? leaf.l2 : leaf.d1); }
    if (rnd(40) < 0.5) for (let i = 0; i < 3; i++) p.over((rnd(i + 50) - 0.5) * 16, -8 + (rnd(i + 60) - 0.5) * 6, hex('#e8647a'));
    p.outline(0.66);
    return p;
  }

  /** Góndola de supermercado, con latas que nadie compró. */
  function shelf(seed) {
    const p = new Px(72, 64).origin(36, 54);
    const rnd = (i) => hash2(seed, i, 23);
    const metal = ramp(hex('#8d949b')), back = hex('#4c5258');
    p.rect(-22, -34, 44, 35, back);
    p.rect(-24, -36, 2, 37, metal.m); p.rect(22, -36, 2, 37, metal.d1); p.rect(-24, -36, 48, 2, metal.l1);
    const cols = ['#e5484d', '#4fa3e0', '#f1c74c', '#6fcf62', '#d9d9d9', '#c98a4a'];
    for (let row = 0; row < 3; row++) {
      // Tablas en -24, -13 y -2: la de abajo apoya en la base del mueble, que termina en 0.
      const y = -32 + row * 11;
      p.rect(-22, y + 8, 44, 2, metal.m); p.rect(-22, y + 8, 44, 1, metal.l1);
      for (let i = 0; i < 7; i++) {
        if (rnd(row * 10 + i) < 0.3) continue; // hueco: ya se la llevaron
        const x = -21 + i * 6, c = hex(cols[Math.floor(rnd(row * 10 + i + 100) * cols.length)]);
        const tall = rnd(row * 10 + i + 200) < 0.4 ? 7 : 5;
        p.rect(x, y + 8 - tall, 5, tall, c); p.rect(x, y + 8 - tall, 2, tall, tone(c, 0.28)); p.rect(x, y + 8 - tall, 5, 1, hex('#e3ebf0'));
      }
    }
    for (const [x, y] of [[-22, -30], [-21, -22], [20, -34], [21, -27], [-23, -12]]) { p.set(x, y, hex('#5f9a4e')); p.set(x + 1, y + 1, hex('#7fbf5c')); p.set(x, y + 2, hex('#5f9a4e')); }
    p.outline(0.66);
    return p;
  }

  /** Cajas y palés del patio de carga. */
  function crate(seed) {
    const p = new Px(64, 56).origin(32, 46);
    const rnd = (i) => hash2(seed, i, 29);
    const wood = ramp(hex('#9a7446')), woodD = ramp(hex('#6e5030'));
    const box = (x, y, w, h, r) => {
      p.rect(x, y - h, w, h, r.m); p.rect(x, y - h, w, 2, r.l1); p.rect(x, y - h, 2, h, r.l1); p.rect(x + w - 2, y - h, 2, h, r.d1);
      p.line(x + 2, y - h + 2, x + w - 3, y - 2, r.d1, true); p.rect(x, y - 1, w, 1, r.d2);
    };
    box(-16, 0, 16, 14, wood); box(1, 0, 15, 12, woodD);
    if (rnd(1) < 0.7) box(-9, -13, 15, 12, rnd(2) < 0.5 ? wood : woodD);
    p.rect(-18, 0, 36, 2, hex('#5a4026'));
    p.outline(0.66);
    return p;
  }

  /** Sacos de grano apilados. */
  function sacks(seed) {
    const p = new Px(64, 56).origin(32, 46);
    const rnd = (i) => hash2(seed, i, 31);
    const sack = ramp(hex('#d6bf96')), sackB = ramp(hex('#bfa67a'));
    const one = (x, y, r) => { p.ellipse(x, y, 8, 5.4, r, { sep: true }); p.over(x - 3, y + 1, r.d1); p.over(x + 2, y - 1, r.d1); p.rect(Math.round(x) - 1, Math.round(y) - 7, 2, 2, tone(r.m, -0.4)); };
    one(-8, -5, sack); one(8, -5, sackB); one(0, -13, rnd(1) < 0.5 ? sack : sackB);
    if (rnd(2) < 0.5) one(-3, -21, sackB);
    for (let i = 0; i < 5; i++) p.set(-14 + i * 7 + Math.round(rnd(i + 5) * 3), 1, hex('#e2c56a'));
    p.outline(0.66);
    return p;
  }

  /** Pino: copas en capas que se angostan hacia arriba. */
  function pine(seed, tint = '#2f6a4a', snow = false) {
    const p = new Px(64, 88).origin(32, 78);
    const rnd = (i) => hash2(seed, i, 37);
    const leaf = ramp(hex(tint)), bark = ramp(hex('#5d4028'));
    const s = 0.9 + rnd(1) * 0.25;
    p.rect(-2, -10, 4, 11, bark.m); p.rect(-2, -10, 1, 11, bark.l1);
    const layers = [[0, 15, 9], [-9, 12.5, 9], [-17, 10, 8.5], [-25, 7.5, 8], [-32, 4.5, 7]];
    for (const [y, hw, hh] of layers) {
      const yb = (y - 6) * s, w2 = hw * s, top = yb - hh * s * 1.25;
      p.poly([[-w2, yb], [0, top], [w2, yb]], leaf.m);
      p.poly([[-w2, yb], [0, top], [-w2 * 0.15, yb]], leaf.l1);
      p.poly([[w2 * 0.35, yb], [0, top + 2], [w2, yb]], leaf.d1);
      for (let x = Math.round(-w2) + 1; x < w2; x += 3) p.over(x, yb - 1, leaf.d2);
      if (snow) {
        // nieve sobre la ladera iluminada de cada capa y un poco del otro lado
        const SN = hex('#f4f8fc'), SN2 = hex('#d6e2ee');
        for (let q = 0; q <= 1; q += 0.04) {
          const xl = -w2 * q, xr = w2 * q, yy = top + (yb - top) * q;
          if (q < 0.8) { p.over(xl, yy, SN); p.over(xl, yy + 1, q < 0.5 ? SN : SN2); }
          if (q < 0.35) p.over(xr, yy, SN2);
        }
        if (rnd(Math.round(y)) < 0.6) p.over(-w2 * 0.45, yb - 1, SN);
      }
    }
    p.outline(0.66);
    return p;
  }

  /** Cubre de nieve lo que mira hacia arriba: copas, techos, cajas, piedras. Devuelve una copia. */
  function snowy(src, seed = 0) {
    const w = src.w, h = src.h, d = src.d;
    const p = new Px(w, h); p.d.set(d); p.ox = src.ox; p.oy = src.oy;
    const SNOW = hex('#f4f8fc'), SNOW2 = hex('#dce7f1'), EDGE = hex('#a9bccf');
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (!d[i] || d[i - w]) continue;                       // borde de arriba: opaco con vacío encima
      const lft = d[i - 1] && !d[i - 1 - w], rgt = d[i + 1] && !d[i + 1 - w];
      if (!lft && !rgt) continue;                            // los palitos sueltos no juntan nieve
      p.d[i - w] = EDGE;
      p.d[i] = SNOW;
      if (d[i + w]) p.d[i + w] = hash2(x, y, seed) < 0.55 ? SNOW : SNOW2;
      if (d[i + 2 * w] && hash2(x, y, seed + 1) < 0.25) p.d[i + 2 * w] = SNOW2;
    }
    return p;
  }

  /** Montículo de tierra de un enemigo que excava. */
  function mound(fr) {
    const p = new Px(40, 32).origin(20, 26);
    const dirt = ramp(hex('#8a6a46'));
    p.ellipse(fr ? 1 : 0, -4, 9, 5, dirt); p.ellipse(-2 + (fr ? 1 : 0), -6, 5, 2, dirt.l1, { over: true });
    p.set(-7, -9 - fr, dirt.m); p.set(6, -10 + fr, dirt.d1); p.set(0, -11 - fr, dirt.l1);
    p.outline(0.6);
    return p;
  }

  /* ---------------------------------------------------------------- caché */
  const cache = new Map();
  function wrap(px) {
    return { px, cv: px.toCanvas(), w: px.w, h: px.h, ox: px.ox, oy: px.oy, masks: {} };
  }
  /** Devuelve el sprite (canvas + origen) pedido, generándolo la primera vez. */
  function get(key, make) {
    let s = cache.get(key);
    if (!s) { const made = make(); s = wrap(made.px || made); Object.assign(s, made.px ? made : {}); s.px = made.px || made; s.key = key; cache.set(key, s); }
    return s;
  }
  /** Silueta de un color del sprite (se usa para sombras, daño y tintes). */
  function mask(s, name, color) {
    if (!s.masks[name]) s.masks[name] = s.px.maskCanvas(color);
    return s.masks[name];
  }

  const S = {
    SPECIES, sit, walk, base, hoguera, molino, projectile, tree, pine, snowy, bush, shelf, crate, sacks, rubble, car, lamp, antenna, pipe, chimney, spawn, exit, mound, get, mask,
    // piezas compartidas con js/poses.js
    parts: { eyes, crown, thinTail, flames, GAIT, PINK, PINK2, DARK, WHITE, GOLD, FLESH, WHISKER, TAIL, TAIL2 },
    sitSprite: (look, f = {}) => get(`sit|${look}|${f.sway || 0}|${f.blink ? 1 : 0}|${f.attack ? 1 : 0}|${f.mouth ? 1 : 0}`, () => sit(look, f)),
    walkSprite: (look, fr) => get(`walk|${look}|${fr}`, () => walk(look, fr)),
    baseSprite: (kind, fr = 0) => get(`base|${kind}|${fr}`, () => base(kind, fr)),
    hogueraSprite: (fr = 0) => get(`hoguera|${fr}`, () => hoguera(fr)),
    molinoSprite: (fr = 0) => get(`molino|${fr}`, () => molino(fr)),
    projSprite: (kind) => get(`proj|${kind}`, () => projectile(kind)),
  };
  TD.sprites = S;
})();
