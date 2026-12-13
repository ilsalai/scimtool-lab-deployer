/* Nueve Vidas · registro de contenido.
 * Los niveles, unidades (torres), enemigos y facciones se declaran en archivos
 * de datos que llaman a estas funciones. Para agregar un nivel basta con crear
 * un archivo en js/levels/ que llame a TD.registerLevel({...}) y cargarlo desde
 * index.html. Ver js/levels/_plantilla.js. */
(function () {
  const TD = (globalThis.TD = globalThis.TD || {});

  TD.levels = [];
  TD.towers = {};
  TD.towerOrder = [];
  TD.enemies = {};
  TD.factions = {};

  /** Lo que el registro rechaza se lanza y además se anota aquí: los datos se cargan antes que la
   *  interfaz, y sin la nota el motivo solo quedaría en la consola (js/main.js la muestra en pantalla). */
  TD.contentErrors = [];
  function problem(message) {
    TD.contentErrors.push(message);
    return new Error(message);
  }

  /** Una duración válida: un número finito de segundos, mayor que 0. */
  const secs = (v) => Number.isFinite(v) && v > 0;

  TD.registerFaction = function (def) {
    if (!def || !def.id) throw problem('registerFaction: la facción necesita un id');
    TD.factions[def.id] = def;
    return def;
  };

  TD.registerEnemy = function (def) {
    if (!def || !def.id) throw problem('registerEnemy: el enemigo necesita un id');
    if (!def.faction) throw problem(`registerEnemy: "${def.id}" necesita "faction" (a qué bando pertenece)`);
    for (const k of ['hp', 'speed']) {
      if (!(Number.isFinite(def[k]) && def[k] > 0)) throw problem(`registerEnemy: "${def.id}" necesita "${k}" (un número mayor que 0)`);
    }
    // Ladrones: lo que roban y su paso cargado tienen que ser números positivos.
    for (const k of ['steals', 'speedLoaded']) {
      if (def[k] != null && !(Number.isFinite(def[k]) && def[k] > 0)) throw problem(`registerEnemy: "${def.id}" tiene "${k}" inválido (un número mayor que 0)`);
    }
    if (def.lives != null && !(Number.isFinite(def.lives) && def.lives >= 0)) throw problem(`registerEnemy: "${def.id}" tiene "lives" inválido (un número desde 0)`);
    if (def.lives === 0 && def.steals == null) throw problem(`registerEnemy: "${def.id}" tiene "lives: 0" pero no roba: un enemigo que no quita vidas tiene que ser ladrón ("steals")`);
    // Ocultarse e invocar van por temporizador: sin tiempos válidos el enemigo queda oculto para siempre o invoca en cada cuadro.
    if (def.hide != null && !(typeof def.hide === 'object' && secs(def.hide.up) && secs(def.hide.down))) {
      throw problem(`registerEnemy: "${def.id}" tiene "hide" inválido: necesita "up" y "down" (segundos visible y oculto, mayores que 0)`);
    }
    if (def.summon != null) {
      const s = def.summon;
      if (typeof s !== 'object' || typeof s.enemy !== 'string' || !s.enemy) throw problem(`registerEnemy: "${def.id}" tiene "summon" inválido: necesita "enemy" (el id de a quién invoca)`);
      if (!secs(s.every)) throw problem(`registerEnemy: "${def.id}" tiene "summon" inválido: necesita "every" (segundos entre invocaciones, mayor que 0)`);
      if (!(Number.isInteger(s.count) && s.count >= 1)) throw problem(`registerEnemy: "${def.id}" tiene "summon" inválido: necesita "count" (cuántos invoca cada vez, un entero desde 1)`);
    }
    // Nieve en el lomo: al sacudirla apaga un fuego esos segundos. Sin un tiempo válido lo apagaría para siempre o nunca.
    if (def.douses != null && !(typeof def.douses === 'object' && secs(def.douses.time))) {
      throw problem(`registerEnemy: "${def.id}" tiene "douses" inválido: necesita "time" (segundos que deja apagado el fuego, mayor que 0)`);
    }
    // Valores por defecto seguros: sin ellos las vidas o la moneda acabarían en NaN.
    if (!Number.isFinite(def.lives)) def.lives = def.steals != null ? 0 : 1;
    if (!Number.isFinite(def.reward)) def.reward = 0;
    if (!Number.isFinite(def.armor)) def.armor = 0;
    if (!Number.isFinite(def.radius)) def.radius = 0.3;
    TD.enemies[def.id] = def;
    return def;
  };

  TD.registerTower = function (def) {
    if (!def || !def.id) throw problem('registerTower: la unidad necesita un id');
    if (!def.faction) throw problem(`registerTower: "${def.id}" necesita "faction" (a qué bando pertenece)`);
    if (!Array.isArray(def.levels) || !def.levels.length) {
      throw problem(`registerTower: "${def.id}" necesita al menos un nivel en "levels"`);
    }
    if (!Number.isFinite(def.cost)) throw problem(`registerTower: "${def.id}" necesita "cost" (precio)`);
    // Las unidades de calor no atacan: sus niveles solo dicen hasta dónde abrigan ("range") y el motor completa lo demás.
    if (def.attack === 'heat') {
      for (const l of def.levels) {
        if (!l || typeof l !== 'object') continue;
        if (l.damage == null) l.damage = 0;
        if (l.rate == null) l.rate = 1;
      }
    }
    def.levels.forEach((l, i) => {
      for (const k of ['damage', 'range', 'rate']) {
        if (!Number.isFinite(l[k]) || (k !== 'damage' && l[k] <= 0)) throw problem(`registerTower: "${def.id}", nivel ${i + 1}: falta "${k}" o no es un número válido`);
      }
      if (i > 0 && !Number.isFinite(l.cost)) throw problem(`registerTower: "${def.id}", nivel ${i + 1}: falta "cost" (precio de la mejora)`);
      // "slow" es una fracción, no un porcentaje: con 1 o más el enemigo se congela o camina hacia atrás.
      if (l.slow != null && !(Number.isFinite(l.slow) && l.slow >= 0 && l.slow < 1)) throw problem(`registerTower: "${def.id}", nivel ${i + 1}: "slow" inválido (la fracción de velocidad que quita: de 0 a menos de 1; 0.4 es un 40 %)`);
      if (l.slowDuration != null && !secs(l.slowDuration)) throw problem(`registerTower: "${def.id}", nivel ${i + 1}: "slowDuration" inválido (segundos, mayor que 0)`);
      // Sin duración, el freno dura 2 s (lo que asume Tower); se anota aquí para que el panel de la unidad lo muestre.
      if (l.slow && l.slowDuration == null) l.slowDuration = 2;
    });
    TD.towers[def.id] = def;
    if (!TD.towerOrder.includes(def.id)) TD.towerOrder.push(def.id);
    return def;
  };

  TD.registerLevel = function (def) {
    if (!def || !def.id) throw problem('registerLevel: el nivel necesita un id');
    if (TD.levels.some((l) => l.id === def.id)) throw problem(`registerLevel: ya existe un nivel con id "${def.id}"`);
    if (!def.faction) throw problem(`registerLevel: el nivel "${def.id}" necesita "faction" ('gatos' o 'roedores')`);
    if (!def.name) def.name = def.id;
    // Las patitas de la ficha y la vida del eco salen de aquí (ver Game.spawnEnemy).
    if (def.difficulty != null && !(Number.isFinite(def.difficulty) && def.difficulty >= 1 && def.difficulty <= 5)) {
      throw problem(`registerLevel: el nivel "${def.id}" tiene "difficulty" inválido (un número de 1 a 5)`);
    }
    if (!Array.isArray(def.waves) || !def.waves.length) {
      throw problem(`registerLevel: el nivel "${def.id}" necesita al menos una oleada en "waves"`);
    }
    // El frío es una demora en segundos: negativa aceleraría a las unidades y un texto las dejaría en NaN.
    const delay = (v) => Number.isFinite(v) && v >= 0;
    if (def.cold != null) {
      const c = def.cold;
      if (typeof c !== 'object') throw problem(`registerLevel: el nivel "${def.id}" tiene "cold" inválido: es un objeto { delay, fireRadius, ice }`);
      if (c.delay != null && !delay(c.delay)) throw problem(`registerLevel: el nivel "${def.id}" tiene "cold.delay" inválido (segundos que suma el frío a cada ataque, desde 0)`);
      if (c.fireRadius != null && !secs(c.fireRadius)) throw problem(`registerLevel: el nivel "${def.id}" tiene "cold.fireRadius" inválido (casillas que abriga una hoguera, mayor que 0)`);
    }
    def.waves.forEach((w, i) => {
      if (w && !Array.isArray(w) && w.cold != null && !delay(w.cold)) throw problem(`registerLevel: el nivel "${def.id}", oleada ${i + 1}: "cold" inválido (segundos que suma el frío desde esa oleada, desde 0)`);
    });
    // Sin "order", el nivel va al final de la campaña de su bando (o al final de todo si es el primero).
    if (def.order == null) {
      const mine = TD.levels.filter((l) => l.faction === def.faction);
      const pool = mine.length ? mine : TD.levels;
      def.order = pool.reduce((m, l) => Math.max(m, l.order), 0) + 1;
    }
    TD.levels.push(def);
    TD.levels.sort((a, b) => a.order - b.order);
    return def;
  };

  /** Niveles de una facción, en orden de campaña. */
  TD.levelsOf = (faction) => TD.levels.filter((l) => l.faction === faction);

  /**
   * Atajo para declarar un grupo de una oleada.
   * g(enemigo, cantidad, segundosEntreCadaUno, retrasoInicial, caminoIndex)
   * Ejemplo: TD.g('raton', 8, 0.9, 2) → 8 ratones, uno cada 0.9 s, empezando a los 2 s.
   */
  TD.g = function (enemy, count, interval = 1, delay = 0, path = 0) {
    return { enemy, count, interval, delay, path };
  };
})();
