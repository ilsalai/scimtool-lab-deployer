/* Nueve Vidas · los enemigos en marcha, con su equipo.
 * El papel de cada enemigo se lee en la silueta y en dos o tres colores antes
 * que en el detalle:
 *   enjambre    pelo al aire y un pañuelo (el callejero, además, su raspa): nada de metal
 *   infantería  casco, arma larga al hombro (pica con banderín, tenedor) y escudo de botón
 *   veloces     al galope, estirados, con gafas de aviador y la bufanda al viento
 *   ocultos     el topo es minero (casco con lámpara, cuchara por pala); la sombra va
 *               agazapada bajo capucha y embozo, con un ojo encendido
 *   tanques     cabeza gacha, yelmo de cocina (colador, cazo) y placas de tapa o de lata
 *   jefes       cabeza alta, corona, manto con armiño, cetro y joyas
 *   ladrones    antifaz y una funda de almohada: plana a la ida, repleta y brillante a la vuelta
 *   nieve       gorro de lana con pompón y un montón de nieve en el lomo; cuando se la sacude
 *               sobre un fuego queda el gorro y nada más
 *   ecos        pálidos, a medio borrar, con un aro y una llamita: ya no son de este mundo
 * Todo está hecho con cosas que dejaron los Bípedos. La receta de cada enemigo
 * vive en js/data/enemies.js → art: { role, pose, ... }; aquí cada pieza se
 * dibuja sobre la especie caminando (js/sprites.js → walk) en la capa que le
 * toca, y se mueve con el paso porque usa la geometría del cuadro (G). */
(function () {
  const TD = (globalThis.TD = globalThis.TD || {});
  const { hex, tone, ramp, mix, pack, unpack } = TD.px;
  const SPR = TD.sprites;
  const { DARK, WHITE, GOLD } = SPR.parts;
  const R = Math.round;

  const M = {
    tin: ramp(hex('#b4bcc4')), steel: ramp(hex('#cfe0ee')), iron: ramp(hex('#6f7884')), gold: ramp(hex('#f1c74c')), brass: ramp(hex('#d9a441')),
    pick: ramp(hex('#ecd6a8')), leather: hex('#4a3226'), rope: hex('#6a4a2c'),
    red: ramp(hex('#d8403c')), blue: ramp(hex('#3d7fd0')), teal: ramp(hex('#27b8b0')), ochre: ramp(hex('#eaa32c')),
    yellow: ramp(hex('#f5c62c')), white: ramp(hex('#f4efe6')),
    cloak: ramp(hex('#433b84')), void: hex('#17122a'), seed: ramp(hex('#f2c230')),
    ruby: ramp(hex('#e0344a')), amber: ramp(hex('#ff9d2e')), ermine: hex('#f6f2ea'), glass: hex('#8fe3ff'),
  };
  const CLOTH = { rojo: M.red, azul: M.blue, turquesa: M.teal, ocre: M.ochre, amarillo: M.yellow, blanco: M.white };
  const LAMP = hex('#fff6c2'), GLINT = pack(255, 255, 255, 235);
  const SNOW = { top: hex('#ffffff'), m: hex('#f4f8fc'), d: hex('#dce7f1'), edge: hex('#a9bccf') };
  const POMPOM = { l2: SNOW.top, l1: SNOW.top, m: SNOW.m, d1: SNOW.d, d2: SNOW.edge, isRamp: true };

  /* ------------------------------------------------------------ posturas */
  // Cómo se deforma el paso de la especie (ver walk en js/sprites.js). Gatos y roedores tienen otra proporción.
  const POSES = {
    run: {
      cat: { gallop: true, stretch: 1.1, squash: 0.9, headDx: 1.2, headDy: 1.5, earBack: 2.8, tail: 'stream' },
      rodent: { gallop: true, low: -1.3, stretch: 1.1, squash: 0.92, headDx: 0.8, headDy: 0.4, earBack: 1.6, tail: 'stream' },
    },
    sneak: {
      cat: { low: 1.4, headDx: 1, headDy: 2, earBack: 0.6, tail: 'low' },
      rodent: { low: 0.5, headDx: 0.6, headDy: 0.6 },
    },
    plod: { cat: { headDx: 0.6, headDy: 1.3 }, rodent: { headDx: 0.3, headDy: 0.7 } },     // cabeza gacha: el que empuja
    strut: { cat: { headDx: -0.3, headDy: -0.9 }, rodent: { headDx: -0.2, headDy: -0.9 } }, // cabeza alta: el que manda
  };

  /* ------------------------------------------------------------- pinceles */
  /** Media elipse (la de arriba) apoyada en la fila yb: cúpulas de casco. */
  function dome(p, cx, yb, rx, ry, m) {
    for (let y = Math.floor(yb - ry); y <= yb; y++) {
      const t = (yb - y + 0.5) / (ry + 0.5), half = rx * Math.sqrt(Math.max(0, 1 - t * t));
      for (let x = R(cx - half); x < R(cx + half); x++) {
        const u = (x + 0.5 - cx) / rx;
        p.set(x, y, u < -0.35 && t > 0.3 ? m.l1 : u > 0.55 || t < 0.2 ? m.d1 : m.m);
      }
    }
  }
  /** Palo de dos píxeles de ancho, casi vertical: luz a la izquierda, sombra a la derecha. */
  function pole(p, x0, y0, x1, y1, m) { p.line(x0 + 1, y0, x1 + 1, y1, m.d1); p.line(x0, y0, x1, y1, m.l1); }
  /** Destello de cuatro puntas. */
  function glint(p, x, y, c = GLINT) { p.set(x, y, c); for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) p.set(x + dx, y + dy, pack(255, 244, 170, 215)); }
  /** Correa que rodea el cuerpo a la altura x (solo sobre el pelo). */
  function strap(p, G, x) { p.line(x, G.by - G.bh, x, G.by + G.bh, M.leather, true); }
  /** Altura del lomo en x. */
  const backY = (G, x) => G.by - G.bh * Math.sqrt(Math.max(0, 1 - (x / G.bl) * (x / G.bl)));

  /* --------------------------------------------------------------- piezas */
  // Cada pieza dibuja en una o más capas: back (detrás de todo), body (sobre el cuerpo, bajo la
  // cabeza), head (sobre la cabeza), front (encima de todo) y after (después del contorno).
  // Reciben (p, G, s): el lienzo, la geometría del cuadro y { a: receta, loaded }.
  const PIECES = {};

  /* Pañuelo al cuello: una vuelta de tela y el pico. Con wind es la bufanda del que corre,
   * con una cinta larga que ondea por encima del lomo. */
  PIECES.scarf = {
    body(p, G, s) { // va bajo la cabeza: asoma la vuelta de tela por detrás de la mandíbula, y el pico
      const { k, hx, hy, hrx, hry, by, bh, wag } = G, c = CLOTH[s.a.scarf] || M.red, f = wag > 0 ? 1 : 0;
      if (G.cat) {
        for (let i = 0; i < 4; i++) p.line(hx - 6.2 * k + i, hy - 0.4 * k, hx - 2.4 * k + i, hy + hry + 0.6 * k, i < 1 ? c.l1 : i < 3 ? c.m : c.d1, true);
        if (!s.a.wind) { // el pico cae sobre el pecho
          p.poly([[hx - 5 * k, hy + 1.4 * k], [hx + 1 * k, hy + hry + 0.4 * k], [hx - 2.4 * k, hy + hry + 3.8 * k + f]], c.m, true);
          p.line(hx - 4 * k, hy + 1.6 * k, hx + 0.6 * k, hy + hry + 0.2 * k, c.l1, true);
        }
      } else {
        const x = hx - hrx - 0.6 * k;
        p.ellipse(x, by - bh * 0.1, 1.6 * k, bh * 0.86, c, { over: true });
        if (!s.a.wind) { // el pico, sobre la paleta
          p.poly([[x - 0.4 * k, by - bh * 0.8], [x + 1 * k, by + bh * 0.7], [x - 3.6 * k, by + 0.4 * k + f]], c.m, true);
          p.line(x - 0.4 * k, by - bh * 0.8, x - 3.6 * k, by + 0.4 * k + f, c.l1, true);
        }
      }
    },
    front(p, G, s) {
      if (!s.a.wind) return;
      const { k, hx, hy, hrx, hry, fr } = G, c = CLOTH[s.a.scarf] || M.red;
      const nx = R(hx - hrx * 0.9), ny = R(hy - hry * (G.cat ? 0.62 : 0.9)), len = R(11 * k);
      // una onda suave que viaja por la cinta: el ciclo cierra en los cuatro cuadros del paso
      let y = ny;
      for (let i = 0; i <= len; i++) {
        y = R(ny - Math.min(i, 6) * 0.62 + Math.sin(i * 0.5 - fr * Math.PI / 2) * Math.min(1.1, i * 0.14));
        p.set(nx - i, y, c.l1); p.set(nx - i, y + 1, i < 3 ? c.m : c.d1);
      }
      p.set(nx - len - 1, y - 1, c.l1); p.set(nx - len - 1, y + 2, c.m);  // la punta, partida en dos
      p.rect(nx - 1, ny - 1, 3, 4, c.m); p.set(nx - 1, ny - 1, c.l1); p.set(nx + 1, ny + 2, c.d1); // el nudo
    },
  };

  /* Raspa de pescado en la boca: el trofeo del callejero. */
  PIECES.raspa = {
    front(p, G) {
      const [nx, ny] = G.nose, y = ny + 2, bone = M.white;
      p.line(nx - 1, y, nx + 6, y, bone.m);
      for (const dx of [1, 3, 5]) { p.set(nx + dx, y - 1, bone.l1); p.set(nx + dx, y + 1, bone.d1); }
      p.poly([[nx + 6, y], [nx + 9, y - 2], [nx + 9, y + 3]], bone.m); // la cola
      p.rect(nx - 2, y - 1, 2, 2, bone.l1); p.set(nx - 2, y - 1, DARK);   // la cabeza, con su ojo
    },
  };

  /* Gafas de aviador: aro oscuro, cristal claro y la correa hasta el cogote. */
  PIECES.goggles = {
    head(p, G) {
      const [ex, ey] = G.eye, r = G.cat ? 2.5 : 2.1;
      p.line(ex - 1, ey + 0.5, G.hx - G.hrx + 1, ey + 0.5 - (G.cat ? 0 : 1), M.leather, true);
      p.ellipse(ex + 1, ey + 1, r + 0.9, r + 0.9, M.leather);
      p.ellipse(ex + 1, ey + 1, r, r, M.glass);
      p.set(ex, ey, WHITE); p.set(ex + 1, ey + 1, tone(M.glass, -0.3)); p.set(ex + 2, ey + 1, tone(M.glass, -0.3));
    },
  };

  /* --- cascos: todos se apoyan una fila por encima del ojo --- */
  PIECES.helmet = {
    head(p, G, s) { (HELMETS[s.a.helmet] || HELMETS.dedal)(p, G, s); },
    after(p, G, s) { if (s.a.helmet === 'minero') { const [lx, ly] = G._lamp; for (const [dx, dy, a] of [[1, 0, 230], [2, 0, 170], [2, -1, 120], [2, 1, 120], [3, 0, 90]]) p.set(lx + dx, ly + dy, pack(255, 244, 160, a)); } },
  };
  const HELMETS = {
    /** Dedal: troncocónico, con hoyuelos y reborde. */
    dedal(p, G) {
      const { k, hx } = G, yb = G.eye[1] - 2, h = R(5.4 * k), m = M.tin;
      const x0 = R(hx - 3.6 * k), x1 = R(hx + 2.6 * k);
      for (let j = 0; j <= h; j++) {
        const t = j / h, a = x0 - R(t * 0.9 * k) + R(t * 1.6 * k), b = x1 - R(t * 1.9 * k);
        for (let x = a; x <= b; x++) p.set(x, yb - j, x <= a + 1 ? m.l2 : x >= b ? m.d2 : (j > 1 && j < h && (x + j) % 2 === 0) ? m.d1 : m.m);
      }
      p.line(x0 - 1, yb + 1, x1 + 1, yb + 1, m.l2); p.set(x1 + 1, yb + 1, m.d1); // reborde
    },
    /** Chapita de botella: tapa plana pintada y la falda rizada de lata, que se abre hacia abajo. */
    chapita(p, G) {
      const { k, hx } = G, yb = G.eye[1] - 2, m = M.tin, top = M.blue;
      const x0 = R(hx - 4.8 * k), x1 = R(hx + 3.2 * k);
      for (let j = 0; j < 3; j++) for (let x = x0 + (j ? 1 : 0); x <= x1 - (j ? 1 : 0); x++) p.set(x, yb - j, (x - x0) % 2 ? m.d2 : m.l2); // el rizo
      for (let j = 3; j < 6; j++) for (let x = x0 + (j === 5 ? 2 : 1); x <= x1 - (j === 5 ? 2 : 1); x++) p.set(x, yb - j, j === 5 ? top.l1 : x >= x1 - 2 ? top.d1 : top.m);
      p.set(x0 + 2, yb - 4, WHITE); p.set(x0 + 3, yb - 4, top.l2);
    },
    /** Casco de minero: media cápsula amarilla, visera y una bombilla de linterna al frente. */
    minero(p, G) {
      const { k, hx } = G, yb = G.eye[1] - 1, m = M.yellow, cx = hx - 0.4 * k;
      dome(p, cx, yb, 4.4 * k, 4 * k, m);
      p.line(cx - 4.4 * k, yb + 1, cx + 6 * k, yb + 1, m.d1); p.line(cx + 2 * k, yb, cx + 6 * k, yb, m.m); // visera
      p.line(cx - 1, yb - 4 * k, cx - 1, yb - 1, m.d1, true);                                               // nervio
      const lx = R(cx + 3.4 * k), ly = R(yb - 2.6 * k);
      p.rect(lx - 1, ly - 1, 3, 3, M.iron.m); p.rect(lx, ly - 1, 2, 3, LAMP); p.set(lx - 1, ly - 1, M.iron.l1);
      G._lamp = [lx + 1, ly];
    },
    /** Colador: cúpula esmaltada llena de agujeros, con su reborde y un asa. */
    colador(p, G) {
      const { k, hx } = G, yb = G.eye[1] - 2, m = M.steel, cx = hx - 0.5 * k, rx = 5.4 * k, ry = 4.4 * k;
      dome(p, cx, yb, rx, ry, m);
      for (let j = 1; j < ry - 1; j += 2) for (let x = R(cx - rx) + 2 + (j % 4 === 1 ? 0 : 1); x < cx + rx - 1; x += 2) p.over(x, yb - j, M.iron.d1);
      p.line(cx - rx - 1, yb + 1, cx + rx + 1, yb + 1, m.l2); p.line(cx - rx, yb, cx + rx, yb, M.iron.m);
      p.rect(R(cx - rx) - 3, yb - 1, 3, 2, M.iron.m); p.set(R(cx - rx) - 3, yb - 1, M.iron.l1);            // asa
      p.rect(R(cx) - 1, R(yb - ry) - 1, 3, 1, m.l2);                                                        // pie del colador
    },
    /** Cazo boca abajo: fondo plano arriba, reborde y el mango hacia atrás. */
    cazo(p, G) {
      const { k, hx } = G, yb = G.eye[1] - 2, m = M.tin, h = R(5.2 * k);
      const x0 = R(hx - 4.6 * k), x1 = R(hx + 3.6 * k);
      for (let j = 0; j <= h; j++) for (let x = x0 + (j === h ? 1 : 0); x <= x1 - (j === h ? 1 : 0); x++) {
        const u = (x - x0) / (x1 - x0);
        p.set(x, yb - j, u < 0.18 ? m.l2 : u < 0.34 ? m.l1 : u > 0.82 ? m.d2 : u > 0.62 ? m.d1 : m.m);
      }
      p.line(x0 - 1, yb + 1, x1 + 1, yb + 1, m.l2); p.line(x0, yb, x1, yb, m.d1);                            // boca
      p.rect(x0 - R(5.4 * k), yb - 2, R(5.4 * k), 2, M.leather); p.line(x0 - R(5.4 * k), yb - 2, x0 - 1, yb - 2, M.iron.m); // mango
      p.rect(x0 + 2, yb - h + 1, 2, 2, m.l2);                                                               // brillo
    },
    /** Gorro de lana: un calcetín viejo con la vuelta blanca, una lista y el pompón caído hacia atrás. */
    gorro(p, G, s) {
      const { k, hx } = G, yb = G.eye[1] - 2, m = CLOTH[s.a.wool] || M.red, w = M.white;
      const cx = hx - (G.cat ? 0.9 : 0.6) * k, rx = (G.cat ? 4.5 : 3.9) * k, ry = (G.cat ? 4.6 : 4.2) * k;
      dome(p, cx, yb - 1, rx, ry, m);
      for (let x = R(cx - rx * 0.8); x < cx + rx * 0.8; x++) p.over(x, R(yb - 1 - ry * 0.52), m.l2);       // la lista
      for (let x = R(cx - rx) - 1; x <= R(cx + rx); x++) {                                                 // la vuelta, de punto
        const rib = (x + 100) % 2 === 0;
        p.set(x, yb - 1, rib ? w.l2 : w.m); p.set(x, yb, rib ? w.m : w.d1);
      }
      const px = R(cx - rx * 0.62), py = R(yb - 1 - ry * 0.86);                                            // el pompón, caído hacia atrás
      p.ellipse(px, py, 2.5 * k, 2.4 * k, POMPOM);
      p.set(px - 1, py - 1, WHITE);
    },
  };

  /* --- lo que se lleva al hombro: va inclinado hacia atrás para no tapar la cara --- */
  PIECES.gear = {
    body(p, G, s) { const f = GEAR[s.a.gear]; if (f && f.body) f.body(p, G, s); },
    front(p, G, s) { const f = GEAR[s.a.gear]; if (f && f.front) f.front(p, G, s); },
  };
  const GEAR = {
    /** Pica: un palillo de dientes con un banderín rojo. */
    pica: { body(p, G) {
      const { k, wag } = G, x0 = R(-G.bl * 0.12), y0 = R(G.by + G.bh * 0.2), x1 = x0 - R(3.2 * k), y1 = R(G.by - G.bh - 9.5 * k);
      strap(p, G, x0 - 1);
      pole(p, x0, y0, x1, y1, M.pick);
      p.set(x1, y1 - 1, M.pick.l2);
      const fy = y1 + 2, f = wag > 0 ? 1 : 0;
      p.poly([[x1, fy], [x1 - 6.5 * k, fy + 1.6 * k + f], [x1 + 1, fy + 4.4 * k]], M.red.m);
      p.line(x1 - 1, fy, x1 - 6.5 * k, fy + 1.6 * k + f, M.red.l1);
    } },
    /** Tenedor de los Bípedos: tres púas arriba. */
    tenedor: { body(p, G) {
      const { k } = G, x0 = R(G.bl * 0.28), y0 = R(G.by + G.bh * 0.2), x1 = x0 - R(3.6 * k), y1 = R(G.by - G.bh - 6.4 * k), m = M.steel;
      strap(p, G, x0 - 1);
      pole(p, x0, y0, x1, y1, M.tin);
      p.rect(x1 - 3, y1 - 2, 7, 2, m.m); p.line(x1 - 3, y1 - 2, x1 + 3, y1 - 2, m.l1);
      for (const dx of [-3, 0, 3]) { p.line(x1 + dx, y1 - 3, x1 + dx - 1, y1 - 3 - 4.4 * k, m.l1); p.set(x1 + dx - 1, R(y1 - 3 - 4.4 * k), m.l2); }
    } },
    /** Cuchara al hombro: la pala del minero. */
    cuchara: { body(p, G) {
      const { k } = G, x0 = R(G.bl * 0.1), y0 = R(G.by - G.bh * 0.1), x1 = x0 - R(6 * k), y1 = R(G.by - G.bh - 5 * k), m = M.tin;
      strap(p, G, x0 + 1);
      p.line(x0, y0 + 1, x1, y1 + 1, m.d1); p.line(x0, y0, x1, y1, m.l1);
      p.ellipse(x1 - 1.2 * k, y1 - 1.6 * k, 2.3 * k, 2.9 * k, m, { sep: true, hi: 0.1 });
      p.set(R(x1 - 2 * k), R(y1 - 2.6 * k), WHITE); p.set(R(x1 - 2 * k), R(y1 - 1.6 * k), m.l2);
    } },
    /** Alfiler de cabeza roja prendido en la capa (sobre el vientre blanco no se vería): el puñal de la sombra. */
    alfiler: { front(p, G) {
      const { bl, by, bh } = G, x0 = R(-bl * 0.55), y0 = R(by - bh * 0.1), x1 = R(bl * 0.3), y1 = R(by - bh * 0.4);
      p.line(x0, y0, x1, y1, M.steel.l2);
      p.rect(x0 - 2, y0 - 1, 2, 2, M.ruby.m); p.set(x0 - 2, y0 - 1, M.ruby.l2);
    } },
  };

  /* Escudo: un botón de cuatro agujeros atado al costado. */
  PIECES.shield = {
    front(p, G) {
      const { k, bl, by } = G, cx = R(-bl * 0.3), cy = R(by + 0.4 * k), r = 2.9 * k, m = M.blue;
      p.ellipse(cx + 0.5, cy + 0.5, r, r, m, { sep: true });
      for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) p.set(cx + dx, cy + dy, tone(m.m, -0.55));
      p.set(cx, cy, m.l2);
    },
  };

  /* Capucha y embozo: del gato solo quedan las orejas en punta y un ojo encendido. */
  PIECES.hood = {
    body(p, G) { // capa sobre el lomo, con el borde raído que se mueve
      const { k, bl, by, bh, wag } = G, c = M.cloak, f = wag > 0 ? 1 : 0;
      p.poly([[bl * 0.8, by - bh * 0.9], [0, by - bh - 1], [-bl * 0.8, by - bh * 0.7], [-bl - 1.6 * k - f, by + bh * 0.2], [-bl * 0.8, by + bh * 0.5 + f],
        [-bl * 0.5, by + bh * 0.1], [-bl * 0.2, by + bh * 0.55 - f], [bl * 0.15, by + bh * 0.1], [bl * 0.5, by + bh * 0.5 + f], [bl * 0.85, by + bh * 0.1]], c.m);
      for (let x = R(-bl * 0.8); x <= bl * 0.7; x++) p.set(x, R(backY(G, x)) - (Math.abs(x) < bl * 0.5 ? 1 : 0), c.l1);
      for (const t of [-0.6, -0.15, 0.4]) p.line(bl * t, by - bh * 0.5, bl * t - 1, by + bh * 0.1, c.d1, true);
    },
    head(p, G) {
      const { k, hx, hy, hrx, hry } = G, c = M.cloak, [ex, ey] = G.eye, [tx, ty] = G.ear;
      p.poly([[hx + 0.4 * k, hy - 2.4 * k], [tx + 4.2 * k, ty + 0.4 * k], [hx + 4.2 * k, hy - 2.2 * k]], c.d1);         // oreja lejana
      p.ellipse(hx - 0.5 * k, hy - 0.2 * k, hrx + 0.7 * k, hry + 0.6 * k, c, { sep: true });
      p.poly([[hx - 3.8 * k, hy - 2 * k], [tx, ty], [hx + 1.6 * k, hy - 3 * k]], c.m); p.line(hx - 3.8 * k, hy - 2 * k, tx, ty, c.l1); // oreja cercana
      p.ellipse(hx + 2.7 * k, hy + 0.3 * k, 2.9 * k, 3.1 * k, M.void);                                                  // la abertura
      p.poly([[hx + 1 * k, hy + 1.4 * k], [hx + 5.4 * k, hy + 1.2 * k], [hx + 4.6 * k, hy + 4.4 * k], [hx + 0.4 * k, hy + 4.2 * k]], c.d1); // embozo
      p.line(hx + 1 * k, hy + 1.4 * k, hx + 5.2 * k, hy + 1.2 * k, c.m);
      p.set(ex, ey, hex('#fff3a0')); p.set(ex + 1, ey, hex('#ffd83a')); p.set(ex, ey + 1, hex('#ffd83a')); p.set(ex + 1, ey + 1, hex('#e89a1a'));
    },
    after(p, G) { const [ex, ey] = G.eye; p.set(ex + 2, ey, pack(255, 226, 90, 120)); p.set(ex - 1, ey, pack(255, 226, 90, 90)); },
  };

  /* Placas de tanque. */
  PIECES.armor = { front(p, G, s) { (ARMOR[s.a.armor] || ARMOR.tapas)(p, G, s); } };
  const ARMOR = {
    /** Tapas: la de lata, grande, en el costado y la de frasco, dorada, en la grupa; cada una con su borde y su surco. */
    tapas(p, G) {
      const { k, bl, by, bh } = G;
      strap(p, G, R(-bl * 0.62)); strap(p, G, R(bl * 0.3));
      const lid = (cx, cy, r, m) => {
        p.ellipse(cx, cy, r + 1, r + 1, M.iron.d1, { over: true });
        for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
          const dx = x + 0.5 - cx, dy = y + 0.5 - cy, d = Math.hypot(dx, dy) / r;
          if (d > 1) continue;
          const lit = dx + dy < 0;
          p.set(x, y, d > 0.8 ? (lit ? m.l2 : m.d1) : d > 0.52 && d < 0.68 ? (lit ? m.d1 : m.l1) : d < 0.2 ? m.l1 : m.m);
        }
        p.set(R(cx - r * 0.45), R(cy - r * 0.45), WHITE);
      };
      lid(-bl * 0.6, by - bh * 0.1, 3.1 * k, M.brass);   // tapa de frasco
      lid(bl * 0.04, by, 4.1 * k, M.tin);                 // tapa de lata
    },
    /** Lata abierta y aplanada: nervios de hojalata y lo que queda de la etiqueta. */
    lata(p, G) {
      const { k, bl, by, bh } = G, m = M.tin;
      const x0 = R(-bl * 0.72), x1 = R(bl * 0.42), y0 = R(by - bh * 0.72), y1 = R(by + bh * 0.42);
      strap(p, G, x0 + 2); strap(p, G, x1 - 2);
      for (let y = y0; y <= y1; y++) for (let x = x0 + (y === y0 || y === y1 ? 1 : 0); x <= x1 - (y === y0 || y === y1 ? 1 : 0); x++) {
        const j = y - y0, band = j >= R((y1 - y0) * 0.36) && j <= R((y1 - y0) * 0.72);
        p.set(x, y, band ? (j === R((y1 - y0) * 0.54) ? M.white.m : M.red.m) : j % 2 ? m.m : m.l1);
      }
      p.line(x0, y0, x1 - 1, y0, m.l2); p.line(x0 + 1, y1, x1, y1, m.d2); p.line(x1, y0 + 1, x1, y1 - 1, m.d1);
      for (const [x, y] of [[x0 + 1, y0 + 1], [x1 - 1, y0 + 1], [x0 + 1, y1 - 1], [x1 - 1, y1 - 1]]) p.set(x, y, M.iron.d1);
      // hombrera: media tapa sobre la paleta
      dome(p, bl * 0.56, R(by - bh * 0.2), 3 * k, 3.4 * k, m);
      p.line(bl * 0.56 - 3 * k, R(by - bh * 0.2) + 1, bl * 0.56 + 3 * k, R(by - bh * 0.2) + 1, M.iron.m);
    },
  };

  /* Antifaz: una franja negra justo sobre el ojo (que queda en blanco) y el nudo con sus dos puntas. */
  PIECES.mask = {
    head(p, G) {
      const { hx, hrx, wag } = G, [ex, ey] = G.eye, f = wag > 0 ? 1 : 0;
      for (let y = ey - 1; y <= ey + 1; y++) p.line(ex - (y === ey ? 3 : 2), y, ex + (G.cat ? 3 : 2), y, DARK, true);
      p.line(hx - hrx, ey, ex - 2, ey, DARK, true);                                   // la cinta hasta el cogote
      p.set(ex, ey, WHITE); p.set(ex + 1, ey, WHITE); p.set(ex, ey + 1, hex('#c9d2dc'));
      const kx = R(hx - hrx) - 1;
      p.rect(kx, ey - 1, 2, 2, DARK);
      p.line(kx - 1, ey - 1, kx - 3, ey - 3 + f, DARK); p.line(kx - 1, ey, kx - 4, ey + 1 - f, DARK);
    },
  };

  /* Saco: una funda de almohada a rayas, clara para que se vea con cualquier luz. A la ida cuelga
   * vacía y plana del costado; a la vuelta va repleta sobre el lomo, con el botín asomando (latas
   * o semillas) y un destello que cambia de sitio con el paso. */
  PIECES.sack = {
    front(p, G, s) {
      const { k, bl, by, bh, bob } = G, m = M.white, stripe = M.blue, cx = R(-bl * 0.26), top = by - bh;
      // tela a rayas: una raya azul cada tres columnas
      const cloth = (x, y, shade) => p.set(x, y, (x - cx + 60) % 3 === 0 ? (shade > 0 ? stripe.d1 : stripe.m) : shade > 0 ? m.d1 : shade < 0 ? m.l2 : m.m);
      if (!s.loaded) {
        const w = R(3 * k), y0 = R(top + 0.2 * k), h = R(bh * 1.3), sw = G.wag > 0 ? 1 : 0;
        p.rect(cx - w + 1, y0 - 2, w * 2 - 1, 2, M.rope);                                    // la cuerda, por encima del lomo
        for (let j = 0; j <= h; j++) { // cuelga floja: el bajo se mece con el paso
          const lag = j > h * 0.5 ? sw : 0, cut = j === h ? 1 : 0;
          for (let x = cx - w + cut; x <= cx + w - cut; x++) cloth(x - lag, y0 + j, x === cx + w - cut || j === h ? 1 : x === cx - w + cut ? -1 : 0);
        }
        return;
      }
      const sq = bob > 0 ? 0.5 : 0, rx = 5.8 * k + sq, ry = 5 * k - sq, cy = top - ry * 0.45, yTop = cy - ry;
      if (s.a.sack === 'latas') { // dos latas asoman enteras por la boca: tapa de hojalata y el color de la etiqueta
        G._cans = [[-3.2, 1, M.red], [0.6, 0, M.yellow]].map(([dx, dy, c]) => {
          const x = R(cx + dx * k), y = R(yTop) - 5 + dy;
          p.rect(x, y, 4, 5, c.m); p.rect(x, y, 4, 1, M.steel.l2); p.rect(x + 3, y + 1, 1, 4, c.d1); p.set(x, y + 1, c.l1);
          return [x, y];
        });
      }
      p.ellipse(cx, cy, rx + 1, ry + 1, tone(m.m, -0.62), { over: true });                   // separa el saco del lomo
      for (let y = Math.floor(yTop); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, d = dx * dx + dy * dy;
        if (d <= 1) cloth(x, y, dx * 0.6 + dy * 0.8 > 0.42 ? 1 : dx * 0.6 + dy * 0.8 < -0.5 ? -1 : 0);
      }
      p.line(cx - rx * 0.6, yTop + 1.6, cx + rx * 0.6, yTop + 1.6, M.rope);                  // la boca, atada
      if (s.a.sack !== 'latas') { // un montón de semillas doradas rebosa por la boca
        for (const [dx, dy] of [[-2.6, 0.5], [-0.8, -0.9], [1.2, -0.3], [2.8, 0.6], [0.2, 0.6], [-1.6, 1.2]]) { const x = R(cx + dx * k), y = R(yTop + dy * k); p.rect(x, y, 2, 2, M.seed.m); p.set(x, y, M.seed.l2); p.set(x + 1, y + 1, M.seed.d1); }
      }
    },
    after(p, G, s) {
      if (!s.loaded) return;
      const { k, bl, by, bh, fr } = G, cx = R(-bl * 0.26), cy = by - bh - 5 * k * 0.45;
      if (G._cans) { const [x, y] = G._cans[fr < 2 ? 1 : 0]; glint(p, x + (fr < 2 ? 3 : 0), y); return; } // brilla la esquina de una tapa: la etiqueta queda a la vista
      const [dx, dy] = fr < 2 ? [3, -5.8] : [-3.4, -6.8];
      glint(p, R(cx + dx * k), R(cy + dy * k));
    },
  };

  /* Nieve en el lomo: un montón blanco, de bordes azulados, que sigue la curva del lomo y se
   * asienta con el paso. Solo mientras va cargado (loaded): al sacudírsela sobre un fuego,
   * desaparece. Dos copos se le van cayendo por detrás. */
  PIECES.snow = {
    front(p, G, s) {
      if (!s.loaded) return;
      const { k, bl, bh, bob } = G, x0 = R(-bl * 0.84), x1 = R(bl * (G.cat ? 0.42 : 0.3)), mid = (x0 + x1) / 2, half = (x1 - x0) / 2;
      const high = (G.cat ? 3.4 : 3.2) * k - (bob > 0 ? 0.5 : 0);
      for (let x = x0; x <= x1; x++) {
        const u = (x - mid) / half, lump = 0.82 + 0.18 * Math.cos(u * 5.2 + 0.8);           // dos jorobas suaves
        const top = R(backY(G, x) - 0.6 - high * Math.sqrt(Math.max(0, 1 - u * u)) * lump);
        const bottom = R(backY(G, x) + bh * 0.28 + ((x + 60) % 3 === 0 ? 1 : 0));           // cae por el costado, a mordiscos
        for (let y = top; y <= bottom; y++) {
          const t = (y - top) / Math.max(1, bottom - top);
          p.set(x, y, y === top ? SNOW.top : y === bottom ? SNOW.edge : t > 0.62 || u > 0.72 ? SNOW.d : SNOW.m);
        }
      }
      if (G.cat && G.tailAt) { const [tx, ty] = G.tailAt(0.96); p.ellipse(tx, ty - 0.6 * k, 1.9 * k, 1.5 * k, SNOW.m); p.set(R(tx), R(ty - 1.6 * k), SNOW.top); } // y un poco en la punta de la cola
    },
    after(p, G, s) {
      if (!s.loaded) return;
      const { k, bl, by, bh, fr } = G, x = R(-bl - 2.2 * k), y = R(by - bh * 0.6);
      p.set(x - (fr % 2), y + fr * 2, SNOW.m);
      p.set(x - 3 + (fr % 2), y - 3 + ((fr + 2) % 4) * 2, SNOW.d);
    },
  };

  /* Regalía de jefe: manto con armiño sobre el lomo, corona alta, collar y cetro. */
  PIECES.regalia = {
    back(p, G, s) { // el cetro va detrás del cuerpo, atado a la silla
      const { k, bl, by, bh, wag } = G, x0 = R(-bl * 0.12), y0 = R(by - bh * 0.4), queen = s.a.regalia === 'reina';
      const x1 = x0 - R(1.6 * k) + (wag > 0 ? 1 : 0), y1 = R(by - bh - (queen ? 3.6 : 6.4) * k), gem = queen ? M.amber : M.ruby; // ella ya es alta: cetro más corto
      pole(p, x0, y0, x1, y1, M.gold);
      p.rect(x1 - 2, y1 - 1, 5, 2, M.gold.m); p.line(x1 - 2, y1 - 1, x1 + 2, y1 - 1, M.gold.l2);
      p.ellipse(x1 + 0.5, y1 - 1 - 2.2 * k, 2.2 * k, 2.2 * k, gem, { sep: true });
      p.set(R(x1 - 0.6 * k), R(y1 - 1 - 3 * k), WHITE);
      p.set(x1, R(y1 - 1 - 4.4 * k) - 1, M.gold.l2); p.set(x1, R(y1 - 1 - 4.4 * k) - 2, M.gold.m);
      G._orb = [x1, R(y1 - 1 - 2.2 * k)];
    },
    body(p, G, s) {
      const { k, bl, by, bh, wag, sp } = G, c = ramp(hex(sp.cape || '#8b1e2d')), f = wag > 0 ? 1 : 0;
      const A = [bl * 0.66, by - bh * 0.78], B = [bl * 0.56, by + bh * 0.34], C = [-bl * 0.45, by + bh * 0.62], D = [-bl - 4.4 * k - f, by + bh + 1], E = [-bl - 1.2 * k, by - bh * 0.25];
      p.poly([A, B, C, D, E, [-bl * 0.62, by - bh * 0.9], [0, by - bh - 1]], c.m);
      for (let x = R(-bl * 0.7); x <= bl * 0.6; x++) { const y = R(backY(G, x)) - 1; p.set(x, y, c.l1); p.set(x, y + 1, c.l1); }
      for (const t of [-0.75, -0.3, 0.2]) p.line(bl * t, by - bh * 0.3, bl * t - 2, by + bh * 0.45, c.d1, true);
      // ribete: galón de oro y armiño con sus colas negras
      const hem = [B, C, D];
      for (let i = 0; i < 2; i++) {
        const [a, b] = [hem[i], hem[i + 1]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]));
        for (let j = 0; j <= n; j++) {
          const x = a[0] + (b[0] - a[0]) * j / n, y = a[1] + (b[1] - a[1]) * j / n;
          p.set(x, y - 2, GOLD); p.set(x, y - 1, M.ermine); p.set(x, y, M.ermine);
          if ((R(x) + 100) % 3 === 0) p.set(x, y, DARK);
        }
      }
      // cuello de armiño (la reina ya lleva su gola de pelo)
      if (s.a.regalia !== 'reina') p.ellipse(bl * 0.64, by - bh * 0.3, 1.7 * k, 3.4 * k, ramp(M.ermine), { sep: true });
      if (s.a.regalia !== 'reina') for (const dy of [-1.6, 0.4, 2.2]) p.set(R(bl * 0.64), R(by - bh * 0.3 + dy * k), DARK);
    },
    head(p, G, s) {
      const { k, hx, hy, hry } = G, queen = s.a.regalia === 'reina', g = M.gold;
      const cx = R(hx + (queen ? 0.2 : -0.5) * k), y = R(hy - hry + (queen ? 0.9 : 0.6) * k), w = R(3 * k);
      const gem = queen ? M.amber : M.ruby;
      // la corona de siempre, más ancha, con su fondo de terciopelo y una perla en la punta
      p.rect(cx - w + 1, y - 4, w * 2 - 2, 3, ramp(hex(G.sp.cape || '#8b1e2d')).d1);
      SPR.parts.crown(p, cx, y, w);
      p.rect(cx - 1, y - 7, 2, 2, M.ermine); p.set(cx - 1, y - 1, gem.m); p.set(cx, y - 1, gem.l1);
      // collar: cadena con medallón (rey) o con un colgante de ámbar (reina)
      const nx = hx - (G.cat ? 3.6 : 3) * k, ny = hy + (G.cat ? 1 : -1) * k, mx = hx - (G.cat ? 0.4 : 1.4) * k, my = hy + hry + (G.cat ? 1.4 : -1.4) * k;
      if (queen) { p.line(nx, ny, mx, my, g.m, true); p.ellipse(mx + 0.5, my + 1.5, 2.3, 2.6, gem, { sep: true }); p.set(R(mx), R(my), WHITE); }
      else { p.line(nx, ny, mx, my, g.m); p.ellipse(mx + 0.5, my + 1.5, 2.1, 2.1, g, { sep: true }); p.set(R(mx), R(my + 1), gem.m); }
    },
    after(p, G) {
      if (G.tailAt) for (const t of [0.28, 0.5]) { const [x, y] = G.tailAt(t); p.set(x, y, M.gold.l1); p.set(x, y + 1, M.gold.d1); } // anillos en la cola
      const [ox, oy] = G._orb; p.set(ox - 1, oy - 1, WHITE);
    },
  };

  /* Eco: lleva todo el sprite a un azul de luna, lo deja a medio borrar por abajo y le pone aro y llamita. */
  PIECES.ghost = {
    after(p, G) {
      const deep = hex('#4466b0'), pale = hex('#d6e8ff'), d = p.d, w = p.w, h = p.h, feet = p.oy;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const c = d[y * w + x];
        if (!c) continue;
        const [r, g, b, a] = unpack(c), lum = (r * 0.3 + g * 0.59 + b * 0.11) / 255;
        // Palidece sin aplanar: lo oscuro sigue oscuro y lo claro, claro, así que se conservan las
        // rayas, las manchas y el color del pelo (el eco de un gato negro no es el de uno blanco).
        // No llega al blanco: el tablero le suma un resplandor (js/render.js) y lo quemaría.
        const m = unpack(mix(pack(r, g, b), mix(deep, pale, lum), 0.72));
        const up = feet - y, fade = up <= 1 ? 0.32 : up <= 3 ? ((x + y) % 2 ? 0.42 : 0.62) : up <= 6 ? 0.78 : 0.9;
        d[y * w + x] = pack(m[0], m[1], m[2], Math.round(a * fade));
      }
      // ojo en blanco
      const [ex, ey] = G.eye; p.set(ex, ey, WHITE); p.set(ex + 1, ey, WHITE); p.set(ex, ey + 1, pack(200, 230, 255)); p.set(ex + 1, ey + 1, pack(200, 230, 255));
      // aro: flota sobre la cabeza sin seguir el paso; oro de dos tonos para que se lea también sobre suelo claro
      const hy0 = Math.min(G.ear[1], G.hy - G.hry) - G.bob, cx = R(G.hx - 0.6 * G.k), cy = R(hy0 - 3.4) + (G.fr === 1 || G.fr === 2 ? 1 : 0);
      const halo = pack(255, 240, 150), haloD = pack(238, 170, 52);
      for (let x = -3; x <= 2; x++) { p.set(cx + x, cy - 1, halo); p.set(cx + x, cy + 1, haloD); }
      p.set(cx - 4, cy, halo); p.set(cx + 3, cy, haloD);
      // llamita fría que lo sigue
      const fx = R(G.tailTip[0] - 2.5), fy = R(Math.min(G.tailTip[1], G.by - G.bh) - 2 - G.bob) + (G.fr > 1 ? 1 : 0), tall = G.fr % 2;
      const f1 = pack(150, 215, 255, 220), f2 = pack(225, 245, 255, 245);
      for (const [dx, dy, c] of [[0, 0, f2], [-1, 0, f1], [1, 0, f1], [0, 1, f1], [0, -1, f2], [-1, -1, f1], [1, -1, f1], [0, -2, f1], [tall ? 1 : -1, -3, f1], [0, -3, tall ? f1 : 0]]) if (c) p.set(fx + dx, fy + dy, c);
    },
  };

  /* -------------------------------------------------------------- montaje */
  const ORDER = ['regalia', 'hood', 'armor', 'gear', 'shield', 'sack', 'snow', 'scarf', 'helmet', 'goggles', 'mask', 'raspa', 'ghost'];
  const LAYERS = ['back', 'body', 'head', 'front', 'after'];
  const HIDES_EARS = { dedal: 1, chapita: 1, colador: 1, cazo: 1, minero: 1, gorro: 1 };

  /** Dibuja un enemigo con su equipo. look: aspecto propio (los ecos); loaded: lleva su carga
   *  (el ladrón, el botín; el que baja con nieve, la nieve que todavía no se sacudió). */
  function build(def, frame = 0, look = null, loaded = false) {
    const a = def.art;
    look = look || def.look;
    if (!a) return SPR.walk(loaded && SPR.SPECIES[look + '_loot'] ? look + '_loot' : look, frame);
    const sp = SPR.SPECIES[look] || SPR.SPECIES.mouse, s = { a, loaded };
    const used = ORDER.filter((k) => a[k]).map((k) => PIECES[k]);
    const o = { bare: true, pose: (POSES[a.pose] || {})[sp.kind === 'cat' ? 'cat' : 'rodent'] || null, noEars: !!(HIDES_EARS[a.helmet] || a.hood), noWhiskers: !!a.hood };
    for (const layer of LAYERS) {
      const fs = used.filter((x) => x[layer]);
      if (fs.length) o[layer] = (p, G) => { for (const x of fs) x[layer](p, G, s); };
    }
    return SPR.walk(look, frame, o);
  }

  /** Sprite en caché, por enemigo, aspecto, cuadro y carga. */
  function sprite(def, frame = 0, look = null, loaded = false) {
    look = look || def.look;
    const at = (f) => SPR.get(`foe|${def.id}|${look}|${f}|${loaded ? 1 : 0}`, () => build(def, f, look, loaded));
    const s = at(frame);
    if (!s.bbox) { // la barra de vida se apoya en lo más alto del sprite: que no suba y baje con cada paso
      const all = [0, 1, 2, 3].map(at), top = Math.min(...all.map((x) => x.px.bbox().y));
      for (const x of all) { const b = x.px.bbox(); x.bbox = { x: b.x, y: top, w: b.w, h: b.y + b.h - top }; }
    }
    return s;
  }

  /** Montículo del que excava. Si es minero, el casco asoma con la lámpara encendida: se sabe quién va ahí abajo. */
  function mound(def, f = 0) {
    const miner = def.art && def.art.helmet === 'minero';
    return SPR.get(`mound|${f}${miner ? '|minero' : ''}`, () => {
      const p = SPR.mound(f);
      if (!miner) return p;
      const cx = 1 + (f ? 1 : 0), yb = -8, m = M.yellow;
      dome(p, cx, yb, 5.4, 4.6, { l1: DARK, m: DARK, d1: DARK });   // contorno a mano: el montículo ya trae el suyo
      dome(p, cx, yb, 4.4, 3.6, m);
      p.line(cx - 5, yb + 1, cx + 6, yb + 1, m.d1);
      p.rect(cx + 3, yb - 3, 2, 2, LAMP); p.set(cx + 2, yb - 3, M.iron.m);
      for (const [dx, dy, a] of [[5, -3, 200], [6, -3, 130], [6, -4, 90], [6, -2, 90]]) p.set(cx + dx, yb + dy, pack(255, 244, 160, a));
      return p;
    });
  }

  TD.walkers = { sprite, build, mound, PIECES, POSES };
})();
