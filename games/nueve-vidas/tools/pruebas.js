#!/usr/bin/env node
/* Nueve Vidas · pruebas del motor.
 * Carga la lógica del juego sin DOM, como tools/simulate.js, y comprueba con
 * assert los comportamientos que alguna vez fallaron: cada prueba nombra el
 * defecto que vigila. Imprime una línea por prueba y termina con código 0 si
 * pasan todas (1 si alguna falla).
 * Uso: node tools/pruebas.js */
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const levelFiles = fs.readdirSync(path.join(root, 'js/levels')).filter((f) => f.endsWith('.js') && !f.startsWith('_')).sort();
// El motor en el orden de index.html y, al final, lo que dibuja sin DOM: sprites y temas se pueden medir en Node.
for (const f of ['js/util.js', 'js/registry.js', 'js/data/factions.js', 'js/data/enemies.js', 'js/data/towers.js', ...levelFiles.map((f) => `js/levels/${f}`), 'js/map.js', 'js/entities.js', 'js/game.js', 'js/campaign.js', 'js/pixel.js', 'js/sprites.js', 'js/terrain.js']) {
  require(path.join(root, f));
}
const TD = globalThis.TD;
const TILE = TD.TILE;

// La campaña guarda en localStorage: aquí hay uno de mentira, en memoria.
const store = new Map();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  writable: true,
  value: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => { store.set(k, String(v)); }, removeItem: (k) => { store.delete(k); } },
});

let passed = 0;
const failed = [];
function prueba(name, fn) {
  try {
    fn();
    passed++;
    console.log(`ok     ${name}`);
  } catch (err) {
    failed.push(name);
    console.log(`FALLA  ${name}\n       ${String((err && err.message) || err).replace(/\n/g, '\n       ')}`);
  }
}

const level = (id) => TD.levels.find((l) => l.id === id);
const near = (a, b) => Math.abs(a - b) < 1e-9;

/* ------------------------------------------------------------- contenido */
prueba('contenido: el registro no rechazó nada de lo publicado y todos los niveles se construyen', () => {
  assert.deepStrictEqual(TD.contentErrors, []);
  assert.ok(TD.levels.length > 0, 'no hay niveles cargados');
  for (const lv of TD.levels) new TD.Game(lv);
});

/* ---------------------------------------------------------------- frenos */
/** Un enemigo suelto sobre un reloj que la prueba mueve a mano. */
function looseEnemy() {
  const clock = { time: 0, nextId: 1, hpMult: 1, map: new TD.GameMap(level('jardin-olvidado')) };
  return { clock, e: new TD.Enemy(clock, TD.enemies.rata, 0) };
}
const slowAt = (clock, e, t) => { clock.time = t; return e.slow ? e.slow.factor : 0; };

prueba('frenos: uno más débil pero más largo entra cuando vence el fuerte (tres niveles de control)', () => {
  // Los valores del Maullador: nivel 3 en t=0, nivel 2 en t=0,3 y nivel 1 en t=2,5.
  const { clock, e } = looseEnemy();
  clock.time = 0; e.applySlow(0.6, 2.6);   // hasta 2,6 s
  clock.time = 0.3; e.applySlow(0.5, 2.4); // hasta 2,7 s
  clock.time = 2.5; e.applySlow(0.4, 2.2); // hasta 4,7 s
  assert.strictEqual(slowAt(clock, e, 2.55), 0.6);
  assert.strictEqual(slowAt(clock, e, 2.65), 0.5);
  assert.strictEqual(slowAt(clock, e, 3.0), 0.4, 'de 2,7 a 4,7 s tiene que mandar el freno del 40 %');
  assert.ok(near(e.speedNow(), e.def.speed * TILE * 0.6), 'y la velocidad lo refleja');
  assert.ok(e.isSlowed && e.slow.factor === 0.4 && near(e.slow.until, 4.7), 'y es lo que ve quien dibuja');
  assert.strictEqual(slowAt(clock, e, 4.69), 0.4);
  assert.strictEqual(slowAt(clock, e, 4.71), 0);
  assert.ok(!e.isSlowed && e.slow === null);
});

prueba('frenos: un respaldo que ya quedó superado no le cierra el paso a uno más largo', () => {
  const { clock, e } = looseEnemy();
  clock.time = 0; e.applySlow(0.6, 2.6);
  clock.time = 0.3; e.applySlow(0.5, 2.4);
  clock.time = 1.667; e.applySlow(0.6, 2.6); // el fuerte se renueva: hasta 4,267 s
  clock.time = 2.5; e.applySlow(0.4, 2.2);   // hasta 4,7 s
  assert.strictEqual(slowAt(clock, e, 4.2), 0.6);
  assert.strictEqual(slowAt(clock, e, 4.3), 0.4, 'al vencer el fuerte queda el del 40 %');
  assert.strictEqual(slowAt(clock, e, 4.71), 0);
});

/** Seis torres de pulso (dos por nivel de control) le pegan a un enemigo durante 16 s, cada una con su
 *  periodo y su ventana de alcance al azar. Llama a check(enemigo, reloj, frenoIdeal) en cada cuadro. */
function fuzzSlows(seed, trials, check) {
  const rnd = TD.util.rng(seed);
  const kinds = [{ slow: 0.4, dur: 2.2, rate: 0.5 }, { slow: 0.5, dur: 2.4, rate: 0.55 }, { slow: 0.6, dur: 2.6, rate: 0.6 }];
  for (let trial = 0; trial < trials; trial++) {
    const { clock, e } = looseEnemy();
    const towers = [0, 0, 1, 1, 2, 2].map((k) => ({ ...kinds[k], next: rnd() / kinds[k].rate, from: rnd() * 6, to: 2 + rnd() * 10 }));
    const applied = [];
    for (let step = 0; step < 16 * 60; step++) {
      clock.time = step / 60;
      for (const tw of towers) {
        if (clock.time < tw.next) continue;
        tw.next += 1 / tw.rate;
        if (clock.time < tw.from || clock.time > tw.to) continue;
        e.applySlow(tw.slow, tw.dur);
        applied.push({ factor: tw.slow, until: clock.time + tw.dur });
      }
      check(e, clock, applied.reduce((m, a) => (a.until > clock.time && a.factor > m ? a.factor : m), 0), trial);
    }
  }
  return kinds.length;
}

prueba('frenos: siempre manda el más fuerte de los vigentes (búsqueda aleatoria)', () => {
  fuzzSlows(20261213, 300, (e, clock, ideal, trial) => {
    assert.strictEqual(e.slow ? e.slow.factor : 0, ideal, `intento ${trial}, t=${clock.time.toFixed(3)} s`);
    assert.ok(near(e.speedNow(), e.def.speed * TILE * (1 - ideal)), `intento ${trial}, t=${clock.time.toFixed(3)} s: la velocidad no sigue al freno`);
  });
});

prueba('frenos: la lista no crece: cada freno nuevo retira a los que deja sin efecto', () => {
  let longest = 0;
  const kinds = fuzzSlows(7, 100, (e) => { longest = Math.max(longest, e.slows.length); });
  assert.ok(longest >= 2, 'la prueba necesita que convivan varios frenos');
  assert.ok(longest <= kinds, `llegó a guardar ${longest} frenos con solo ${kinds} intensidades distintas`);
});

prueba('frenos: en partida, tres Maulladores de niveles 3, 2 y 1 sobre el mismo tramo nunca sueltan al enemigo antes de tiempo', () => {
  const g = new TD.Game(level('jardin-olvidado'), { rng: TD.util.rng(1) });
  g.cans = 1e6;
  // Con la cadena de dos eslabones, esta colocación dejaba a la rata 2,2 s sin el freno que le tocaba.
  [[9, 7], [10, 6], [7, 7]].forEach(([c, r], i) => {
    const t = g.build('maullador', c, r);
    assert.ok(t, `no se pudo construir en (${c},${r})`);
    for (let k = 0; k < 2 - i; k++) assert.ok(g.upgrade(t));
  });
  const e = g.spawnEnemy('rata', 0, 0);
  e.hp = e.maxHp = 1e9; // que no muera: importa cómo camina
  const applied = [];
  const applySlow = e.applySlow.bind(e);
  e.applySlow = (factor, duration) => { applied.push({ factor, until: g.time + duration }); applySlow(factor, duration); };
  for (let i = 0; i < 70 * 60 && e.alive; i++) {
    g.update(1 / 60);
    const ideal = applied.reduce((m, a) => (a.until > g.time && a.factor > m ? a.factor : m), 0);
    assert.ok(near(e.speedNow(), e.def.speed * TILE * (1 - ideal)), `t=${g.time.toFixed(2)} s: va a ${(e.speedNow() / TILE).toFixed(2)} casillas/s con un freno vigente del ${Math.round(ideal * 100)} %`);
  }
  assert.ok(new Set(applied.map((a) => a.factor)).size === 3, 'la prueba necesita que le lleguen los tres frenos');
});

/* ---------------------------------------------------------- cuerpo a cuerpo */
prueba('cuerpo a cuerpo: dos luchadores enfrentados no gastan su zarpazo en el mismo enemigo', () => {
  const g = new TD.Game(level('jardin-olvidado'), { rng: TD.util.rng(1) });
  g.cans = 1e6;
  // Uno a cada lado del camino: quedan listos en el mismo tick. Cuando el daño caía al aterrizar,
  // el segundo saltaba siempre sobre una presa ya muerta y la pareja rendía como una sola unidad.
  const a = g.build('zarpas', 6, 1), b = g.build('zarpas', 6, 3);
  assert.ok(a && b, 'no se pudieron construir los dos Zarpas');
  const dealt = new Map([[a, 0], [b, 0]]);
  let pounces = 0;
  const onEvent = g.onEvent;
  g.onEvent = (type, ...rest) => { if (type === 'pounce') pounces++; return onEvent && onEvent.call(g, type, ...rest); };
  const wrap = (e) => { const td = e.takeDamage.bind(e); e.takeDamage = (n, o) => { const hp = e.hp; const r = td(n, o); if (o && dealt.has(o.source)) dealt.set(o.source, dealt.get(o.source) + (hp - Math.max(0, e.hp))); return r; }; };
  for (let i = 0; i < 40 * 60; i++) {
    if (i % 30 === 0 && i < 20 * 60) wrap(g.spawnEnemy('raton', 0, 0));
    g.update(1 / 60);
  }
  assert.ok(pounces >= 10, `la prueba necesita saltos; hubo ${pounces}`);
  assert.ok(dealt.get(a) > 0 && dealt.get(b) > 0, `daño por unidad: ${dealt.get(a)} y ${dealt.get(b)}`);
  const lo = Math.min(dealt.get(a), dealt.get(b)), hi = Math.max(dealt.get(a), dealt.get(b));
  assert.ok(lo >= hi * 0.5, `una hace casi todo el trabajo: ${dealt.get(a)} y ${dealt.get(b)}`);
});

/* -------------------------------------------------------------- registro */
const testEnemy = (extra) => ({ id: 'prueba-enemigo', faction: 'roedores', hp: 10, speed: 1, ...extra });
const testTower = (lv) => ({ id: 'prueba-unidad', faction: 'gatos', cost: 10, attack: 'pulse', levels: [{ damage: 1, range: 2, rate: 1, ...lv }] });
function forget() {
  delete TD.enemies['prueba-enemigo'];
  delete TD.towers['prueba-unidad'];
  const i = TD.towerOrder.indexOf('prueba-unidad');
  if (i >= 0) TD.towerOrder.splice(i, 1);
  const j = TD.levels.findIndex((l) => l.id === 'prueba-nivel');
  if (j >= 0) TD.levels.splice(j, 1);
}

prueba('registro: rechaza hide, summon y slow que romperían la partida', () => {
  const cases = [
    ['hide sin down (quedaría oculto para siempre)', () => TD.registerEnemy(testEnemy({ hide: { up: 2, style: 'burrow' } })), /"hide"/],
    ['hide vacío', () => TD.registerEnemy(testEnemy({ hide: {} })), /"hide"/],
    ['hide que no es un objeto', () => TD.registerEnemy(testEnemy({ hide: true })), /"hide"/],
    ['hide con un tiempo en cero', () => TD.registerEnemy(testEnemy({ hide: { up: 0, down: 2 } })), /"hide"/],
    ['summon con every 0 (invocaría en cada cuadro)', () => TD.registerEnemy(testEnemy({ summon: { enemy: 'raton', count: 2, every: 0 } })), /"every"/],
    ['summon sin every (no invocaría nunca)', () => TD.registerEnemy(testEnemy({ summon: { enemy: 'raton', count: 2 } })), /"every"/],
    ['summon sin count', () => TD.registerEnemy(testEnemy({ summon: { enemy: 'raton', every: 6 } })), /"count"/],
    ['summon con count fraccionario', () => TD.registerEnemy(testEnemy({ summon: { enemy: 'raton', count: 1.5, every: 6 } })), /"count"/],
    ['summon sin enemy', () => TD.registerEnemy(testEnemy({ summon: { count: 2, every: 6 } })), /"enemy"/],
    ['slow en porcentaje (el enemigo caminaría hacia atrás)', () => TD.registerTower(testTower({ slow: 60 })), /"slow"/],
    ['slow de 1 (el enemigo quedaría congelado)', () => TD.registerTower(testTower({ slow: 1 })), /"slow"/],
    ['slow negativo', () => TD.registerTower(testTower({ slow: -0.2 })), /"slow"/],
    ['slow que no es un número', () => TD.registerTower(testTower({ slow: '40%' })), /"slow"/],
    ['slowDuration en cero', () => TD.registerTower(testTower({ slow: 0.4, slowDuration: 0 })), /"slowDuration"/],
  ];
  try {
    TD.contentErrors.length = 0;
    for (const [label, fn, re] of cases) {
      assert.throws(fn, re, label);
      assert.ok(!TD.enemies['prueba-enemigo'] && !TD.towers['prueba-unidad'], `${label}: lo rechazado no puede quedar registrado`);
    }
    // Cada rechazo queda anotado: así el juego puede decir el motivo en pantalla y no solo en la consola.
    assert.strictEqual(TD.contentErrors.length, cases.length);
    assert.ok(cases.every(([, , re], i) => re.test(TD.contentErrors[i])));
  } finally { forget(); TD.contentErrors.length = 0; }
});

prueba('registro: acepta hide, summon y slow válidos y completa la duración del freno', () => {
  try {
    TD.registerEnemy(testEnemy({ hide: { up: 2, down: 2.5, style: 'shadow' }, summon: { enemy: 'raton', count: 2, every: 6 } }));
    const t = TD.registerTower(testTower({ slow: 0.4 }));
    assert.strictEqual(t.levels[0].slowDuration, 2, 'sin slowDuration valen los 2 s que asume la unidad');
    forget();
    assert.strictEqual(TD.registerTower(testTower({ slow: 0.4, slowDuration: 3 })).levels[0].slowDuration, 3);
    forget();
    assert.strictEqual(TD.registerTower(testTower({})).levels[0].slowDuration, undefined, 'sin freno no se inventa una duración');
  } finally { forget(); }
});

prueba('registro: difficulty tiene que ser un número de 1 a 5', () => {
  const base = level('jardin-olvidado');
  try {
    for (const d of ['alta', NaN, 0, -1, 6]) {
      assert.throws(() => TD.registerLevel({ ...base, id: 'prueba-nivel', order: 999, difficulty: d }), /"difficulty"/, `difficulty: ${d}`);
      assert.ok(!level('prueba-nivel'), 'lo rechazado no puede quedar registrado');
    }
    for (const d of [undefined, 1, 2.5, 5]) {
      TD.registerLevel({ ...base, id: 'prueba-nivel', order: 999, difficulty: d });
      forget();
    }
  } finally { forget(); TD.contentErrors.length = 0; }
});

/* ------------------------------------------------------------------ frío */
/** Un nivel de pruebas con frío, armado a mano (no pasa por el registro): un camino recto, una hoguera
 *  en (4,3) y una franja de agua helada abajo. */
function coldLevel(extra = {}) {
  return {
    id: 'prueba-frio', faction: 'gatos', name: 'Prueba de frío', startCans: 1e6,
    cold: { delay: 1, fireRadius: 1.5, ice: true },
    towers: ['vigia', 'zarpas', 'lince', 'fogonera'],
    map: [
      '............',
      'S##########E',
      '............',
      '....H.......',
      '............',
      '~~~~~~~~~~~~',
    ],
    waves: [[TD.g('raton', 1)]],
    ...extra,
  };
}
const coldGame = (extra, events) => {
  const g = new TD.Game(coldLevel(extra), { rng: TD.util.rng(5), onEvent: events ? (type, p) => events.push({ type, p }) : undefined });
  g.lives = 1e9; // lo que se mide no depende de cuántos lleguen
  return g;
};
/** Mantiene enemigos que no mueren a tiro de todo el camino y devuelve cada cuánto dispara la unidad. */
function shotPeriods(g, tower, secs) {
  const times = [];
  const onEvent = g.onEvent;
  g.onEvent = (type, p, game) => { if (type === 'shoot' && p === tower) times.push(g.time); return onEvent && onEvent.call(g, type, p, game); };
  for (let i = 0; i < secs * 60; i++) {
    if (i % 45 === 0) { const e = g.spawnEnemy('capibara', 0, 0); e.hp = e.maxHp = 1e9; }
    g.update(1 / 60);
  }
  g.onEvent = onEvent;
  return times.slice(1).map((t, i) => t - times[i]).slice(2); // sin los primeros, que dependen de cuándo llegó el primer enemigo
}
const tileDist = (a, b) => Math.hypot(a.c - b.c, a.r - b.r);
/** Cuántas casillas del mapa están al calor, sin contar la (c, r) (la del fuego que se mide). */
function warmTilesAround(g, c, r) {
  let n = 0;
  for (let rr = 0; rr < g.map.rows; rr++) for (let cc = 0; cc < g.map.cols; cc++) if ((cc !== c || rr !== r) && g.isWarmTile(cc, rr)) n++;
  return n;
}

prueba('frío: lejos del fuego cada ataque tarda coldDelay segundos más; al calor, lo de siempre', () => {
  const g = coldGame();
  const cold = g.build('vigia', 9, 0), warm = g.build('vigia', 4, 2); // la segunda, pegada a la hoguera
  assert.ok(cold && warm);
  assert.strictEqual(cold.warm, false, 'construir ya anota el calor, sin esperar al primer tick');
  assert.strictEqual(warm.warm, true);
  const rate = cold.stats.rate;
  assert.ok(near(cold.chill, 1 / (1 + rate * 1)) && warm.chill === 1);
  const tick = 1 / 60 + 1e-9;
  for (const dt of shotPeriods(g, cold, 40)) assert.ok(dt >= 1 / rate + 1 - 1e-9 && dt <= 1 / rate + 1 + 2 * tick, `la Vigía fría disparó a los ${dt.toFixed(3)} s; le tocan ${(1 / rate + 1).toFixed(3)}`);
  const g2 = coldGame();
  const w2 = g2.build('vigia', 4, 2);
  for (const dt of shotPeriods(g2, w2, 20)) assert.ok(dt >= 1 / rate - 1e-9 && dt <= 1 / rate + tick, `la Vigía al calor disparó a los ${dt.toFixed(3)} s; le tocan ${(1 / rate).toFixed(3)}`);
  // La demora es fija: a la lenta le pesa menos que a la rápida.
  const lince = coldGame().build('lince', 9, 0);
  assert.ok(lince.chill > cold.chill, 'el Lince conserva más ritmo que la Vigía');
});

prueba('frío: la oleada que trae "cold" cambia la demora desde que empieza, y con 0 deshiela', () => {
  const events = [];
  const waves = [[TD.g('raton', 1)], [TD.g('raton', 1)], { cold: 1, groups: [TD.g('raton', 1)] }, [TD.g('raton', 1)], { cold: 0, groups: [TD.g('raton', 1)] }];
  const g = coldGame({ cold: { delay: 0.5, fireRadius: 1.5, ice: true }, waves }, events);
  const t = g.build('vigia', 9, 0);
  const seen = [];
  for (let w = 0; w < waves.length; w++) {
    g.state = 'countdown';
    assert.ok(g.startNextWave(false));
    seen.push([g.coldDelay, t.chill]);
  }
  const r = t.stats.rate;
  assert.deepStrictEqual(seen.map((x) => x[0]), [0.5, 0.5, 1, 1, 0], 'el valor se mantiene hasta que otra oleada lo cambia');
  assert.ok(near(seen[0][1], 1 / (1 + r * 0.5)) && near(seen[2][1], 1 / (1 + r)) && seen[4][1] === 1, 'y el ritmo de la unidad fría lo sigue');
  assert.deepStrictEqual(events.filter((e) => e.type === 'cold').map((e) => e.p), [{ delay: 1, prev: 0.5 }, { delay: 0, prev: 1 }], 'avisa solo cuando cambia');
  // Las herramientas de capturas saltan de oleada: el frío es el de la oleada a la que se llega, no el de la que se dejó.
  const jump = coldGame({ cold: { delay: 0.5, fireRadius: 1.5, ice: true }, waves });
  jump.waveIndex = 2; jump.state = 'countdown';
  assert.ok(jump.startNextWave(false));
  assert.strictEqual(jump.coldDelay, 1, 'saltar a la oleada 4 trae el frío que fijó la 3');
  // Fuera del registro, un nivel con "cold" a medias toma los valores por defecto.
  const d = new TD.Game(coldLevel({ cold: { ice: true } }));
  assert.deepStrictEqual([d.cold.delay, d.cold.fireRadius, d.coldDelay], [1, 1.5, 1]);
});

prueba('frío: abrigan la hoguera (sus 8 vecinas) y la unidad de calor encendida, según su nivel', () => {
  const g = coldGame();
  assert.deepStrictEqual(g.map.fires, [{ c: 4, r: 3 }]);
  for (let r = 0; r < g.map.rows; r++) for (let c = 0; c < g.map.cols; c++) {
    assert.strictEqual(g.isWarmTile(c, r), tileDist({ c, r }, { c: 4, r: 3 }) < 1.6, `casilla (${c},${r})`);
  }
  const base = warmTilesAround(g, -9, -9);
  const f = g.build('fogonera', 9, 3);
  assert.ok(f && f.lit && f.warm && f.chill === 1);
  assert.strictEqual(warmTilesAround(g, 9, 3) - base, 8, 'nivel 1: las 8 de alrededor');
  const far = g.build('vigia', 11, 3); // a dos casillas: fuera del nivel 1, dentro del 2
  assert.strictEqual(far.warm, false);
  assert.ok(g.upgrade(f));
  assert.strictEqual(far.warm, true, 'mejorar el fuego abriga al instante, aunque el juego esté en pausa');
  assert.strictEqual(warmTilesAround(g, 9, 3) - base, 20, 'nivel 2: 5×5 sin las esquinas');
  assert.ok(g.upgrade(f));
  assert.strictEqual(warmTilesAround(g, 9, 3) - base, 24, 'nivel 3: 5×5 completo');
  assert.ok(f.stats.ember, 'y es brasa viva');
  assert.ok(g.sell(f));
  assert.strictEqual(far.warm, false, 'al venderlo, la unidad vuelve a tiritar sin esperar al siguiente tick');
  // La hoguera bloquea: no se construye encima.
  assert.strictEqual(g.buildReason(TD.towers.vigia, 4, 3), 'Ahí no se puede construir');
});

prueba('frío: sobre el agua helada cabe una unidad de ataque, pero no prende un fuego', () => {
  const g = coldGame();
  assert.ok(g.map.isIce(3, 5) && g.map.isBuildable(3, 5) && !g.map.isIce(3, 4));
  assert.strictEqual(g.buildReason(TD.towers.fogonera, 3, 5), 'El fuego no prende sobre el hielo');
  assert.strictEqual(g.build('fogonera', 3, 5), null);
  assert.ok(g.build('vigia', 3, 5), 'la Vigía sí se sienta en el hielo');
  assert.ok(g.build('fogonera', 3, 4), 'y el fuego prende en tierra');
  // Sin "ice" (o sin frío) el agua sigue siendo agua.
  for (const lv of [coldLevel({ cold: { delay: 1 } }), coldLevel({ cold: undefined })]) {
    const h = new TD.Game(lv);
    assert.ok(!h.map.isBuildable(3, 5) && !h.map.isIce(3, 5));
    assert.strictEqual(h.buildReason(TD.towers.vigia, 3, 5), 'Ahí no se puede construir');
  }
});

prueba('nieve: se la sacude una sola vez, sobre el primer fuego cuyo calor pisa, y lo apaga ocho segundos', () => {
  const events = [];
  const g = coldGame({}, events);
  const first = g.build('fogonera', 2, 2), second = g.build('fogonera', 8, 2); // los dos pegados al camino
  const safe = g.build('fogonera', 6, 3);                                       // a dos casillas: su calor no lo toca
  const friend = g.build('vigia', 1, 2);                                        // solo la abriga el primer fuego
  const e = g.spawnEnemy('lemming', 0, 0);
  e.hp = e.maxHp = 1e9;
  let outAt = null, backAt = null;
  for (let i = 0; i < 15 * 60; i++) { // el lemming cruza en ocho segundos y medio; el fuego vuelve después
    g.update(1 / 60);
    if (outAt == null && !first.lit) { outAt = g.time; assert.strictEqual(friend.warm, true, 'en el tick del apagón todavía no se recalculó'); }
    if (outAt != null && backAt == null) {
      if (first.lit) backAt = g.time;
      else if (g.time > outAt + 0.05) assert.strictEqual(friend.warm, false, 'un fuego apagado no abriga');
    }
  }
  assert.ok(outAt != null, 'el lemming tenía que apagar el primer fuego');
  assert.ok(Math.abs(backAt - outAt - 8) < 0.05, `estuvo apagado ${(backAt - outAt).toFixed(2)} s`);
  assert.strictEqual(friend.warm, true, 'y al volver a prender abriga otra vez');
  assert.ok(e.shook, 'ya no lleva nieve');
  assert.strictEqual(g.stats.doused, 1, 'un lemming, un apagón: el segundo fuego ni se entera');
  assert.ok(second.dousedUntil === 0 && safe.dousedUntil === 0);
  const douses = events.filter((x) => x.type === 'douse');
  assert.strictEqual(douses.length, 1);
  assert.ok(douses[0].p.tower === first && douses[0].p.enemy === e && douses[0].p.resisted === false);
  assert.ok(events.some((x) => x.type === 'stoke'), 'los fuegos encendidos atizan de vez en cuando');
  // Un fuego cuyo calor no toca el camino queda a salvo aunque sea el único.
  const g2 = coldGame();
  const only = g2.build('fogonera', 6, 3);
  const e2 = g2.spawnEnemy('lemming', 0, 0);
  e2.hp = e2.maxHp = 1e9;
  for (let i = 0; i < 30 * 60 && e2.alive; i++) g2.update(1 / 60);
  assert.ok(only.dousedUntil === 0 && !e2.shook && g2.stats.doused === 0);
  // Agrandarlo lo expone: con 2,25 casillas su calor ya pisa el camino.
  assert.ok(g2.upgrade(only));
  const e3 = g2.spawnEnemy('lemming', 0, 0);
  e3.hp = e3.maxHp = 1e9;
  for (let i = 0; i < 30 * 60 && e3.alive; i++) g2.update(1 / 60);
  assert.ok(e3.shook && g2.stats.doused === 1);
});

prueba('nieve: la brasa viva no se apaga y se queda con la nieve; las hogueras del mapa no se apagan nunca', () => {
  const events = [];
  const g = coldGame({}, events);
  const ember = g.build('fogonera', 2, 2), behind = g.build('fogonera', 8, 2);
  assert.ok(g.upgrade(ember) && g.upgrade(ember) && ember.stats.ember);
  const pack = [0, 1, 2].map(() => { const e = g.spawnEnemy('lemming', 0, 0); e.hp = e.maxHp = 1e9; return e; });
  for (let i = 0; i < 30 * 60 && pack.some((e) => e.alive); i++) { g.update(1 / 60); assert.ok(ember.lit, 'la brasa viva no se apaga'); }
  assert.ok(pack.every((e) => e.shook), 'los tres gastaron su nieve en ella');
  assert.strictEqual(g.stats.doused, 0);
  assert.strictEqual(behind.dousedUntil, 0, 'el fuego de atrás quedó intacto: la brasa hizo de señuelo');
  const douses = events.filter((x) => x.type === 'douse');
  assert.ok(douses.length === 3 && douses.every((x) => x.p.resisted === true && x.p.tower === ember));
  // Solo con la hoguera del mapa: nadie tiene dónde sacudirse.
  const g2 = coldGame({ map: ['............', 'S##########E', '....H.......', '............', '............', '~~~~~~~~~~~~'] });
  const e = g2.spawnEnemy('lemming', 0, 0);
  e.hp = e.maxHp = 1e9;
  for (let i = 0; i < 30 * 60 && e.alive; i++) g2.update(1 / 60);
  assert.ok(!e.shook && g2.stats.doused === 0);
  assert.ok(g2.isWarmTile(4, 1) && g2.isWarmTile(3, 3), 'y la hoguera sigue abrigando');
});

prueba('nieve: un oculto no se la sacude mientras nadie lo ve, y el caído con nieve la lleva en su caída', () => {
  const g = coldGame();
  const f = g.build('fogonera', 2, 2);
  const e = g.spawnEnemy('lemming', 0, 0);
  e.hidden = true;
  for (let i = 0; i < 4 * 60; i++) g.update(1 / 60);
  assert.ok(!e.shook && f.lit, 'pasó oculto junto al fuego');
  e.hidden = false;
  const fresh = g.spawnEnemy('lemming', 0, 0);
  fresh.takeDamage(1e9, { pierce: true });
  const ko = g.effects.find((fx) => fx.type === 'ko');
  assert.ok(ko && ko.snow === true, 'el que cae sin haberse sacudido se dibuja con su nieve');
});

prueba('registro: rechaza "douses" y "cold" que romperían la partida y completa a las unidades de calor', () => {
  const base = level('jardin-olvidado');
  const heat = (levels) => ({ id: 'prueba-unidad', faction: 'gatos', cost: 10, attack: 'heat', levels });
  const cases = [
    ['douses sin time', () => TD.registerEnemy(testEnemy({ douses: {} })), /"douses"/],
    ['douses con time 0 (no apagaría nada)', () => TD.registerEnemy(testEnemy({ douses: { time: 0 } })), /"douses"/],
    ['douses que no es un objeto', () => TD.registerEnemy(testEnemy({ douses: true })), /"douses"/],
    ['douses con time ilegible', () => TD.registerEnemy(testEnemy({ douses: { time: 'ocho' } })), /"douses"/],
    ['cold con demora negativa (aceleraría a las unidades)', () => TD.registerLevel({ ...base, id: 'prueba-nivel', order: 999, cold: { delay: -1 } }), /"cold\.delay"/],
    ['cold con demora ilegible', () => TD.registerLevel({ ...base, id: 'prueba-nivel', order: 999, cold: { delay: 'mucho' } }), /"cold\.delay"/],
    ['cold que no es un objeto', () => TD.registerLevel({ ...base, id: 'prueba-nivel', order: 999, cold: true }), /"cold"/],
    ['cold con radio de hoguera en cero', () => TD.registerLevel({ ...base, id: 'prueba-nivel', order: 999, cold: { fireRadius: 0 } }), /"cold\.fireRadius"/],
    ['oleada con cold negativo', () => TD.registerLevel({ ...base, id: 'prueba-nivel', order: 999, cold: { delay: 1 }, waves: [{ cold: -0.5, groups: [TD.g('raton', 1)] }] }), /oleada 1: "cold"/],
    ['oleada con cold ilegible', () => TD.registerLevel({ ...base, id: 'prueba-nivel', order: 999, cold: { delay: 1 }, waves: [[TD.g('raton', 1)], { cold: '1', groups: [TD.g('raton', 1)] }] }), /oleada 2: "cold"/],
    ['unidad de calor sin radio', () => TD.registerTower(heat([{}])), /"range"/],
  ];
  try {
    TD.contentErrors.length = 0;
    for (const [label, fn, re] of cases) {
      assert.throws(fn, re, label);
      assert.ok(!TD.enemies['prueba-enemigo'] && !TD.towers['prueba-unidad'] && !level('prueba-nivel'), `${label}: lo rechazado no puede quedar registrado`);
    }
    assert.strictEqual(TD.contentErrors.length, cases.length);
    // Lo válido entra: nieve con su tiempo, frío sin demora escrita (vale 1 s), deshielo por oleada y una unidad de calor con solo su radio.
    assert.deepStrictEqual(TD.registerEnemy(testEnemy({ douses: { time: 8 } })).douses, { time: 8 });
    TD.registerLevel({ ...base, id: 'prueba-nivel', order: 999, cold: { ice: true }, waves: [{ cold: 0, groups: [TD.g('raton', 1)] }] });
    const t = TD.registerTower(heat([{ range: 1.5 }, { range: 2, cost: 5, ember: true }]));
    assert.deepStrictEqual(t.levels.map((l) => [l.damage, l.rate]), [[0, 1], [0, 1]], 'sin daño ni cadencia escritos valen 0 y 1');
  } finally { forget(); TD.contentErrors.length = 0; }
});

prueba('frío: en un nivel sin "cold" nada cambia: nadie tirita, el agua no se pisa y la nieve no cuenta', () => {
  for (const lv of TD.levels.filter((l) => !l.cold)) {
    const g = new TD.Game(lv, { rng: TD.util.rng(3) });
    assert.ok(g.cold === null && g.coldDelay === 0 && g.stats.doused === 0, lv.id);
    assert.ok(!g.map.iceBuildable && g.map.water.every((w) => !g.map.isBuildable(w.c, w.r)), `${lv.id}: el agua no se construye`);
    assert.ok(g.isWarmTile(0, 0), `${lv.id}: sin frío todo está «al calor»`);
  }
  // Una Vigía sin ningún fuego cerca dispara a su ritmo de siempre.
  const g = new TD.Game({ ...coldLevel(), cold: undefined }, { rng: TD.util.rng(5) });
  g.lives = 1e9;
  const t = g.build('vigia', 9, 0);
  assert.ok(t.warm && t.chill === 1);
  const rate = t.stats.rate;
  for (const dt of shotPeriods(g, t, 20)) assert.ok(dt >= 1 / rate - 1e-9 && dt <= 1 / rate + 1 / 60 + 1e-9, `disparó a los ${dt.toFixed(3)} s`);
  assert.ok(t.warm && t.chill === 1, 'y ningún tick la enfrió');
});

/* ------------------------------------------------------------------- eco */
prueba('eco: su vida escala con difficulty (×1 a ×2,8) y un valor ilegible no lo vuelve inmortal', () => {
  const base = level('patio-de-carga');
  const hp = TD.enemies['eco-roedor'].hp;
  const echoHp = (difficulty) => {
    const g = new TD.Game({ ...base, id: 'prueba-eco', difficulty }, { rng: TD.util.rng(1) });
    const e = g.spawnEnemy('eco-roedor', 0, 0);
    assert.strictEqual(e.hp, e.maxHp);
    return e.maxHp;
  };
  for (const d of [1, 2, 3, 4, 5]) assert.ok(near(echoHp(d), hp * (1 + 0.45 * (d - 1))), `difficulty ${d}: ${echoHp(d)}`);
  assert.ok(near(echoHp(5), hp * 2.8));
  // Un nivel armado a mano no pasa por el registro: el motor acota por su cuenta.
  for (const d of [undefined, 'alta', NaN, 0, -1]) assert.strictEqual(echoHp(d), hp, `difficulty ${d}`);
  assert.ok(near(echoHp(9), hp * 2.8), 'por encima de 5 no sigue creciendo');
});

prueba('eco: el que llega con su oleada trae el nombre de la vida pasada y la vida del nivel', () => {
  const lv = level('patio-de-carga');
  const g = new TD.Game(lv, { rng: TD.util.rng(1), echo: { name: 'Pizca', look: 'rat' } });
  assert.ok(g.echo && g.echo.wave >= 2, 'el eco tiene que quedar anotado en una oleada avanzada');
  g.waveIndex = g.echo.wave - 2;
  g.state = 'countdown';
  assert.ok(g.startNextWave(false));
  let echo = null;
  for (let i = 0; i < 20 * 30 && !echo; i++) { g.update(1 / 30); echo = g.enemies.find((e) => e.echo) || null; }
  assert.ok(echo, 'el eco no apareció en su oleada');
  assert.strictEqual(echo.label, 'Eco de Pizca');
  assert.ok(near(echo.maxHp, TD.enemies['eco-roedor'].hp * (1 + 0.45 * (lv.difficulty - 1)) * (lv.hpMult ?? 1)));
});

/* -------------------------------------------------------------- guardado */
function save(over = {}) {
  return {
    version: 2, created: 1, faction: 'gatos', lives: 9, incarnation: 1,
    character: { name: 'Bigotes', look: 'tabby', label: 'gato atigrado', article: 'un', faction: 'gatos' },
    progress: { gatos: {}, roedores: {} }, wars: {}, warShown: {}, past: [], chronicle: [],
    ...over,
  };
}
/** Carga un guardado por el camino real: JSON en el almacenamiento y una campaña nueva que lo lee. */
function load(raw) {
  store.clear();
  store.set(TD.Campaign.KEY, JSON.stringify(raw));
  return new TD.Campaign();
}
const wonLevels = (levels) => Object.fromEntries(levels.map((l) => [l.id, { won: true, stars: 3, bestLost: 0, times: 1 }]));

prueba('guardado: un v1 que pasó por la versión intermedia vuelve a celebrar la guerra al ganar el último capítulo', () => {
  const cats = TD.levelsOf('gatos'), n = cats.length;
  assert.ok(n >= 2, 'la prueba necesita al menos dos niveles de gatos');
  // Ganó todos menos el último, pero la versión intermedia anotó la guerra como vista para los n.
  const c = load(save({
    version: 1, wars: { gatos: 1 }, warShown: { gatos: n },
    character: { name: 'Bigotes', look: 'tabby', label: 'gato atigrado', article: 'un', faction: 'gatos', warWon: true },
    progress: { gatos: wonLevels(cats.slice(0, n - 1)), roedores: {} },
  }));
  assert.strictEqual(c.data.warShown.gatos, n - 1, 'lo anotado no puede superar los niveles ganados');
  assert.strictEqual(c.warPending(), false);
  const res = c.completeLevel(cats[n - 1], 0);
  assert.strictEqual(res.firstWar, true, 'ganar el capítulo que faltaba tiene que mostrar la guerra');
  c.markWarShown();
  assert.strictEqual(c.data.wars.gatos, 2);
  assert.strictEqual(c.data.warShown.gatos, n);
  assert.ok(c.data.chronicle.some((e) => e.kind === 'war'));
  // Y al volver a abrir el juego no se celebra otra vez.
  assert.strictEqual(new TD.Campaign().warPending(), false);
});

prueba('guardado: una guerra ya celebrada, una todavía sin ver y un valor ilegible se respetan o se reparan', () => {
  const cats = TD.levelsOf('gatos'), n = cats.length;
  const all = { gatos: wonLevels(cats), roedores: {} };
  const seen = load(save({ progress: all, wars: { gatos: 1 }, warShown: { gatos: n } }));
  assert.strictEqual(seen.data.warShown.gatos, n);
  assert.strictEqual(seen.warPending(), false, 'la guerra ya vista no se repite');
  const unseen = load(save({ progress: all }));
  assert.ok(!('gatos' in unseen.data.warShown), 'lo que no estaba anotado sigue sin anotar');
  assert.strictEqual(unseen.warPending(), true, 'cerrar el juego antes de ver la guerra no la pierde');
  for (const junk of ['4', -3, 2.5, {}]) {
    const c = load(save({ progress: all, warShown: { gatos: junk } }));
    assert.strictEqual(c.data.warShown.gatos, 0, `warShown ${JSON.stringify(junk)}`);
    assert.strictEqual(c.warPending(), true);
  }
});

/* ------------------------------------------------------------- personaje */
prueba('datos: cada nombre con género está en la lista de nombres y cada aspecto trae sus formas completas', () => {
  for (const f of Object.values(TD.factions)) {
    const g = f.nameGender || {};
    for (const k of ['m', 'f']) for (const name of g[k] || []) assert.ok(f.names.includes(name), `${f.id}: «${name}» está en nameGender.${k} pero no en names`);
    for (const name of g.m || []) assert.ok(!(g.f || []).includes(name), `${f.id}: «${name}» figura como masculino y como femenino`);
    for (const look of f.looks) {
      for (const form of [look, look.m, look.f]) {
        if (form) assert.ok(typeof form.label === 'string' && form.label && ['un', 'una'].includes(form.article), `${f.id}/${look.look}: forma incompleta ${JSON.stringify(form)}`);
      }
      if (look.m) assert.strictEqual(look.m.article, 'un', `${f.id}/${look.look}`);
      if (look.f) assert.strictEqual(look.f.article, 'una', `${f.id}/${look.look}`);
    }
  }
});

prueba('personaje: el nombre y la especie concuerdan («Frida» es una gata; «Romeo», un gato)', () => {
  store.clear();
  const c = new TD.Campaign();
  for (const f of Object.values(TD.factions)) {
    const rng = TD.util.rng(f.id.length * 7919);
    const g = f.nameGender;
    assert.ok(g && Array.isArray(g.m) && Array.isArray(g.f), `${f.id}: falta nameGender, sin él no hay con qué concordar`);
    const seen = { m: 0, f: 0 };
    for (let i = 0; i < 20000; i++) {
      const ch = c.makeCharacter(f.id, rng);
      const who = `${ch.name}, ${ch.article} ${ch.label}`;
      const look = f.looks.find((l) => l.look === ch.look);
      const forms = [look, look.m, look.f].filter(Boolean);
      assert.ok(forms.some((x) => x.label === ch.label && x.article === ch.article), `${who}: no es una forma de su aspecto`);
      const gender = g.m.includes(ch.name) ? 'm' : g.f.includes(ch.name) ? 'f' : null;
      // Las especies de una sola forma (una rata, un jerbo) valen para cualquier nombre.
      if (!gender || forms.length < 2) continue;
      seen[gender]++;
      assert.strictEqual(ch.article, gender === 'm' ? 'un' : 'una', who);
      // Y dicho sin pasar por los datos: nada de «Romeo, una gata» ni de «Frida, un gato».
      assert.ok(!(gender === 'm' && /^(gata|ratona)(?= )/.test(ch.label)) && !(gender === 'f' && /^(gato|ratón)(?= )/.test(ch.label)), who);
    }
    assert.ok(seen.m > 0 && seen.f > 0, `${f.id}: la prueba no vio nombres de los dos géneros`);
  }
});

prueba('personaje: el relato de nacimiento usa la misma especie que la ficha', () => {
  for (let i = 0; i < 200; i++) {
    store.clear();
    const c = new TD.Campaign();
    const first = c.newGame();
    assert.ok(first.text.includes(`Eres ${first.character.name}, ${first.character.article} ${first.character.label} del Clan`), first.text);
    const next = c.turnWheel('choice');
    assert.ok(next.text.includes(`Eres ${next.character.name}, ${next.character.article} ${next.character.label} de la Colonia`), next.text);
  }
});

prueba('guardado: un personaje viejo con nombre y especie en choque se corrige al cargar, también en la Crónica', () => {
  const G = TD.factions.gatos, R = TD.factions.roedores;
  const born = (text, name, faction, incarnation) => ({ kind: 'born', text, name, faction, incarnation, time: 1 });
  // Tres vidas como las escribía la versión anterior: nombre y especie elegidos por separado.
  const frida = { name: 'Frida', look: 'tabby', label: 'gato atigrado', article: 'un' };
  const roque = { name: 'Roque', look: 'rat', label: 'rata de alcantarilla', article: 'una' };
  const romeo = { name: 'Romeo', look: 'calico', label: 'gata calicó', article: 'una' };
  const raw = save({
    incarnation: 3,
    character: { ...romeo, faction: 'gatos' },
    past: [{ ...frida, faction: 'gatos', incarnation: 1, end: 'death', level: null }, { ...roque, faction: 'roedores', incarnation: 2, end: 'death', level: null }],
    chronicle: [
      born(G.firstLife('Frida', frida), 'Frida', 'gatos', 1),
      { kind: 'death', text: 'Frida, un gato atigrado, cayó del muro. Así lo contó una versión que ya no existe.', incarnation: 1, faction: 'gatos', time: 1 },
      born(G.awaken('Roque', roque), 'Roque', 'roedores', 2),
      born(R.awaken('Romeo', romeo), 'Romeo', 'gatos', 3),
    ],
  });
  const c = load(raw);
  const d = c.data;
  assert.deepStrictEqual([d.character.label, d.character.article], ['gato calicó', 'un']);
  assert.ok(d.chronicle[3].text.includes('Eres Romeo, un gato calicó del Clan del Muro'), d.chronicle[3].text);
  assert.deepStrictEqual([d.past[0].label, d.past[0].article], ['gata atigrada', 'una']);
  assert.ok(d.chronicle[0].text.includes('Eres Frida, una gata atigrada del Clan del Muro'), d.chronicle[0].text);
  // «Roque, una rata» no es un choque: la rata se dice igual para cualquiera.
  assert.deepStrictEqual([d.past[1].label, d.past[1].article], ['rata de alcantarilla', 'una']);
  assert.strictEqual(d.chronicle[2].text, raw.chronicle[2].text);
  assert.strictEqual(d.chronicle[1].text, raw.chronicle[1].text, 'solo se corrige la línea de nacimiento: lo demás ya contado no se reescribe');
  assert.strictEqual(d.character.name, 'Romeo');
  assert.strictEqual(c.identity, `${raw.created}|3|gatos|Romeo`, 'el personaje sigue siendo el mismo');
  // Cargar lo ya corregido no cambia nada.
  const again = load(JSON.parse(JSON.stringify(d)));
  assert.deepStrictEqual(again.data, d);
});

prueba('guardado: lo que no es un choque no se toca (nombre neutro, especie que ya concuerda o que no se reconoce)', () => {
  const keep = [
    { name: 'Bigotes', look: 'calico', label: 'gata calicó', article: 'una' },
    { name: 'Bigotes', look: 'calico', label: 'gato calicó', article: 'un' },
    { name: 'Ceniza', look: 'calico', label: 'gata calicó', article: 'una' },
    { name: 'Romeo', look: 'tabby', label: 'gato atigrado', article: 'un' },
    { name: 'Romeo', look: 'calico', label: 'gato de tres colores', article: 'un' },
    { name: 'Romeo', look: 'aspecto-que-ya-no-existe', label: 'gata calicó', article: 'una' },
    { name: 'Nombre de otra versión', look: 'calico', label: 'gata calicó', article: 'una' },
  ];
  for (const ch of keep) {
    const text = TD.factions.gatos.firstLife(ch.name, ch);
    const c = load(save({ character: { ...ch, faction: 'gatos' }, chronicle: [{ kind: 'born', text, name: ch.name, faction: 'gatos', incarnation: 1, time: 1 }] }));
    assert.deepStrictEqual([c.data.character.label, c.data.character.article], [ch.label, ch.article], JSON.stringify(ch));
    assert.strictEqual(c.data.chronicle[0].text, text);
  }
});

/* --------------------------------------------------------------- relatos */
// Lo que se le cuenta a quien juega no puede ponerle género: su personaje es un gato o una gata,
// un ratón o una rata. No es un corrector: caza la forma típica, un verbo en segunda persona
// seguido de un participio o de un adjetivo de los frecuentes («te quedaste dormido»).
const VERB = '(?:quedaste|quedas|estabas|estás|estuviste|sigues|seguiste|andabas|ibas|caíste|volviste|vuelves|despertaste|despiertas|llegaste|saliste|acabaste|terminaste|naciste|eras|eres|fuiste)';
const MARK = '(?:\\p{L}*(?:ad|id|íd)[oa]|quiet[oa]|sol[oa]|list[oa]|tranquil[oa]|segur[oa]|muert[oa]|viv[oa])';
const GENDERED = new RegExp(`(?<!\\p{L})${VERB}\\s+(?:(?:tan|muy|más|bien|medio|casi|ya)\\s+)?${MARK}(?!\\p{L})`, 'iu');

prueba('relatos: ninguno le pone género a quien juega', () => {
  // El detector reconoce las dos frases que hubo que reescribir...
  assert.ok(GENDERED.test('Te quedaste dormido al sol.'));
  assert.ok(GENDERED.test('Te quedaste tan quieto que el gato te creyó piedra.'));
  // ...y no salta con las que están bien.
  assert.ok(!GENDERED.test('Te dormiste al sol. Fuiste piedra hasta el amanecer. Volviste con el orgullo herido.'));
  const species = { article: 'un', label: 'bicho' };
  for (const f of Object.values(TD.factions)) {
    assert.strictEqual(f.deaths.length, 8, `${f.id}: hay un relato por cada oportunidad de la 1ª a la 8ª`);
    const texts = [...f.deaths, f.ninth('Xx', 'Yy'), f.awaken('Xx', species), f.firstLife('Xx', species), f.warWon('Xx'), f.echoKill('Xx', 'Zz'), f.echoLeak('Zz')];
    for (const t of texts) {
      const m = t.match(GENDERED);
      assert.ok(!m, `${f.id}: «${m && m[0]}» le pone género al jugador en «${t}»`);
    }
  }
});

prueba('guardado: los dos relatos que le ponían género a quien juega se leen en la Crónica como se cuentan hoy', () => {
  // Tal como los escribieron en la Crónica todas las versiones anteriores.
  const before = {
    gatos: [2, 'Te quedaste dormido al sol. Al despertar, el camino olía a rata. Juraste no volver a cerrar los ojos.'],
    roedores: [6, 'Te quedaste tan quieto que el gato te creyó piedra. Fuiste piedra hasta el amanecer.'],
  };
  const death = (text, faction, k) => ({ kind: 'death', text, k, level: 'Un nivel', incarnation: 1, faction, time: 1 });
  const raw = save({
    chronicle: [
      death(before.gatos[1], 'gatos', 2),
      death(before.roedores[1], 'roedores', 6),
      death('Te quedaste dormido al sol.', 'gatos', 2),          // parecido, pero no es el relato
      { ...death(before.gatos[1], 'gatos', 2), kind: 'echo' },   // el mismo texto en otra clase de entrada
      death(TD.factions.gatos.deaths[0], 'gatos', 1),
    ],
  });
  const d = load(raw).data;
  for (const [i, f] of [[0, 'gatos'], [1, 'roedores']]) {
    const [k, old] = before[f];
    assert.ok(GENDERED.test(old), `${f}: el relato de antes sí le ponía género`);
    assert.strictEqual(d.chronicle[i].text, TD.factions[f].deaths[k - 1], `${f}: el relato de la oportunidad ${k}`);
    assert.notStrictEqual(d.chronicle[i].text, old);
    assert.ok(!GENDERED.test(d.chronicle[i].text), d.chronicle[i].text);
    assert.strictEqual(d.chronicle[i].k, k, 'lo demás de la entrada no cambia');
  }
  for (const i of [2, 3, 4]) assert.strictEqual(d.chronicle[i].text, raw.chronicle[i].text, 'ningún otro texto se reescribe');
  // Cargar lo ya corregido no cambia nada.
  assert.deepStrictEqual(load(JSON.parse(JSON.stringify(d))).data, d);
});

prueba('capítulo 5: cada oleada trae como mucho cinco con nieve y el bolsillo tiene su corazón seguro', () => {
  const cold = TD.levels.filter((l) => l.cold);
  assert.deepStrictEqual(cold.map((l) => l.id), ['05-rio-helado', '15-acequia-helada']);
  const hearts = { '05-rio-helado': [[13, 8]], '15-acequia-helada': [[13, 7], [13, 8]] };
  for (const lv of cold) {
    const g = new TD.Game(lv, { rng: TD.util.rng(1) });
    g.cans = 1e6;
    assert.strictEqual(g.map.fires.length, 3, `${lv.id}: tres hogueras`);
    assert.strictEqual(g.waves.length, 12);
    assert.strictEqual(g.waves.reduce((s, w) => s + w.total, 0), 398, `${lv.id}: enemigos`);
    g.waves.forEach((w, i) => {
      const snow = w.groups.reduce((s, x) => s + (TD.enemies[x.enemy].douses ? x.count : 0), 0);
      assert.ok(snow <= 5, `${lv.id}, oleada ${i + 1}: ${snow} con nieve (con más, la partida se vuelve un precipicio)`);
    });
    assert.deepStrictEqual([g.coldDelay, g.waves[2].cold], [0.5, 1], `${lv.id}: medio segundo hasta que la oleada 3 lo lleva a uno`);
    const support = g.availableTowers.find((d) => d.attack === 'heat');
    assert.ok(support && support.role === 'support' && support.hotkey === '6');
    // Distancia, en casillas, del centro de una casilla al punto más cercano por donde pasa un enemigo.
    const reach = (c, r) => {
      let m = Infinity; const p = g.map.center(c, r);
      for (const path of g.map.paths) for (let d = 0; d <= path.length; d += TILE / 8) { const q = g.map.posAt(path, d); m = Math.min(m, Math.hypot(q.x - p.x, q.y - p.y) / TILE); }
      return m;
    };
    for (const [c, r] of hearts[lv.id]) {
      assert.strictEqual(g.buildReason(support, c, r), null, `${lv.id}: en (${c},${r}) se puede encender un fuego`);
      assert.ok(reach(c, r) > support.levels[0].range + 0.5 / TILE, `${lv.id}: un fuego de nivel 1 en (${c},${r}) no toca el camino`);
      assert.ok(reach(c, r) <= support.levels[1].range, `${lv.id}: agrandarlo sí lo expone`);
    }
    // Los relatos propios del nivel tampoco le ponen género a quien juega.
    assert.strictEqual(lv.deaths.length, 3);
    for (const t of lv.deaths) { const m = t.match(GENDERED); assert.ok(!m, `${lv.id}: «${m && m[0]}» le pone género al jugador`); }
  }
});

prueba('relatos: los propios del nivel se cuentan en orden y antes que los del bando; la octava y la novena no cambian', () => {
  store.clear();
  const c = new TD.Campaign();
  c.newGame();
  const f = TD.factions.gatos, own = ['uno', 'dos', 'tres'];
  const first = c.loseLives(2, 'El Río Helado', null, own);
  assert.deepStrictEqual(first.map((x) => x.text), ['uno', 'dos']);
  assert.deepStrictEqual(own, ['tres'], 'los contados se gastan: no se repiten en la misma partida');
  const withEcho = c.loseLives(2, 'El Río Helado', 'un eco', own);
  assert.deepStrictEqual(withEcho.map((x) => x.text), ['un eco', 'tres'], 'el relato del eco manda en su vida');
  assert.deepStrictEqual(c.loseLives(1, 'El Río Helado', null, own).map((x) => x.text), [f.deaths[4]], 'sin relatos propios, los del bando');
  c.setLives(2);
  const last = c.loseLives(2, 'El Río Helado', null, ['no se usa', 'tampoco']);
  assert.strictEqual(last[0].text, f.deaths[7], 'la octava conserva su relato');
  assert.ok(last[1].ninth && last[1].text === f.ninth(c.character.name, 'El Río Helado'), 'y la novena, el suyo');
  assert.ok(c.data.chronicle.some((e) => e.kind === 'death' && e.text === 'tres'));
});

/* ------------------------------------------------------------------ arte */
/** Extensión de un sprite respecto de su origen. */
function extent(px) {
  const b = px.bbox();
  return { left: b.x - px.ox, right: b.x + b.w - 1 - px.ox, top: b.y - px.oy, bottom: b.y + b.h - 1 - px.oy };
}

prueba('arte: la base cabe entera en el lienzo aunque la E esté en un borde del mapa', () => {
  // El renderizador la apoya en el centro de la casilla de la E, 13 px más abajo; alrededor del tablero solo hay margen.
  const ART = TD.ART, M = TD.terrain.MARGIN, half = ART / 2;
  for (const [kind, faction] of [['despensa', 'gatos'], ['granero', 'roedores']]) {
    const x = extent(TD.sprites.exit(kind, TD.factions[faction].color));
    assert.ok(x.right <= half + M.r - 1, `${kind}: con la E en la última columna se cortan ${x.right - (half + M.r - 1)} px por la derecha (el banderín)`);
    assert.ok(x.left >= -(half + M.l), `${kind}: con la E en la primera columna se corta por la izquierda`);
    assert.ok(x.top >= -(half + 13 + M.t), `${kind}: con la E en la primera fila se corta por arriba`);
    assert.ok(x.bottom <= half - 13 + M.b - 1, `${kind}: con la E en la última fila se corta por abajo`);
  }
});

prueba('arte: la góndola guarda sus tres repisas dentro del mueble', () => {
  for (let seed = 0; seed < 6; seed++) {
    const x = extent(TD.sprites.shelf(seed));
    // El mueble termina en y = 0; debajo solo va su contorno.
    assert.ok(x.bottom <= 1, `góndola ${seed}: baja hasta y = +${x.bottom}`);
  }
});

console.log(failed.length ? `\n${failed.length} de ${passed + failed.length} pruebas fallaron` : `\n${passed} pruebas, todas pasan`);
process.exit(failed.length ? 1 : 0);
