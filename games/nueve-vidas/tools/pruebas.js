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
