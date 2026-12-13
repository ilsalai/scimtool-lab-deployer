/* Nueve Vidas · la campaña y la Rueda.
 * Guarda el personaje actual, sus oportunidades (vidas o escapes), el progreso
 * de cada bando, las encarnaciones pasadas y la Crónica (el relato de todas). */
(function () {
  const TD = (globalThis.TD = globalThis.TD || {});
  const KEY = 'nueveVidas.campaign.v1';
  const MAX_LIVES = 9;

  // Dentro de la app de las tiendas cada guardado y cada borrado se copian al almacenamiento nativo
  // (js/nativo.js): el del WebView puede vaciarlo el sistema. En la web TD.nativo no hace nada.
  const storage = {
    get() { try { return globalThis.localStorage ? localStorage.getItem(KEY) : null; } catch (e) { return null; } },
    set(v) { try { localStorage.setItem(KEY, v); } catch (e) { /* sin almacenamiento: se juega igual */ } if (TD.nativo) TD.nativo.guardar(KEY, v); },
    del() { try { localStorage.removeItem(KEY); } catch (e) { /* idem */ } if (TD.nativo) TD.nativo.borrar(KEY); },
  };

  /** Género con que se lee un nombre propio del bando: 'm', 'f' o null si le queda bien a cualquiera. */
  function nameGender(f, name) {
    const g = (f && f.nameGender) || {};
    return (g.f || []).includes(name) ? 'f' : (g.m || []).includes(name) ? 'm' : null;
  }

  /** Cómo se nombra la especie de alguien con ese aspecto y ese nombre: { label, article }.
   *  El nombre manda: «Frida» es una gata y «Romeo», un gato. El aspecto trae en "m" o "f" la forma
   *  para los nombres de ese género; las especies de una sola forma (una rata, un jerbo) valen para todos. */
  function speciesForm(f, look, name) {
    const g = nameGender(f, name);
    return (g && look[g]) || look;
  }

  /** Guardados anteriores elegían nombre y especie por separado («Romeo, una gata calicó»).
   *  Si la especie guardada es una de las formas de su aspecto pero no la que pide el nombre, se
   *  corrige, también en el relato de su nacimiento. Lo que no se reconoce no se toca. */
  function agreeSpecies(d, who, incarnation) {
    const f = TD.factions[who.faction];
    const look = f && Array.isArray(f.looks) ? f.looks.find((l) => l.look === who.look) : null;
    if (!look || !nameGender(f, who.name)) return;
    const right = speciesForm(f, look, who.name);
    if (right.label === who.label && right.article === who.article) return;
    if (![look, look.m, look.f].some((x) => x && x.label === who.label)) return;
    const was = `${who.name}, ${who.article} ${who.label}`;
    who.label = right.label; who.article = right.article;
    const now = `${who.name}, ${who.article} ${who.label}`;
    for (const e of d.chronicle) {
      if (e && e.kind === 'born' && e.incarnation === incarnation && typeof e.text === 'string') e.text = e.text.replace(was, () => now);
    }
  }

  /** Los dos relatos que le ponían género a quien juega («te quedaste dormido»), tal como quedaron
   *  escritos en las Crónicas guardadas: texto de antes → [bando, número de la oportunidad].
   *  Al cargar se leen como se cuentan hoy; ningún otro relato ya contado se reescribe. */
  const RETOLD = new Map([
    ['Te quedaste dormido al sol. Al despertar, el camino olía a rata. Juraste no volver a cerrar los ojos.', ['gatos', 2]],
    ['Te quedaste tan quieto que el gato te creyó piedra. Fuiste piedra hasta el amanecer.', ['roedores', 6]],
  ]);
  function retell(d) {
    for (const e of d.chronicle) {
      const to = e && e.kind === 'death' ? RETOLD.get(e.text) : null;
      const f = to ? TD.factions[to[0]] : null;
      const now = f && Array.isArray(f.deaths) ? f.deaths[to[1] - 1] : null;
      if (typeof now === 'string') e.text = now;
    }
  }

  /** Valida y completa un guardado. Devuelve null si no se puede usar. */
  function normalize(d) {
    if (!d || typeof d !== 'object') return null;
    if (!TD.factions[d.faction]) return null;
    const ch = d.character;
    if (!ch || typeof ch !== 'object' || typeof ch.name !== 'string' || !ch.name || typeof ch.look !== 'string') return null;
    ch.faction = d.faction;
    if (typeof ch.label !== 'string') ch.label = TD.factions[d.faction].unitWord;
    if (typeof ch.article !== 'string') ch.article = 'un';
    // Unas vidas ilegibles (por ejemplo un NaN guardado como null) se reparan; no deben hacer girar la Rueda.
    if (!Number.isInteger(d.lives) || d.lives < 0 || d.lives > MAX_LIVES) d.lives = MAX_LIVES;
    if (!d.progress || typeof d.progress !== 'object') d.progress = {};
    for (const f of Object.keys(TD.factions)) {
      if (!d.progress[f] || typeof d.progress[f] !== 'object') d.progress[f] = {};
    }
    if (!Array.isArray(d.chronicle)) d.chronicle = [];
    if (!Array.isArray(d.past)) d.past = [];
    if (!Number.isInteger(d.incarnation) || d.incarnation < 1) d.incarnation = 1;
    if (!d.wars || typeof d.wars !== 'object') d.wars = {};
    if (!d.warShown || typeof d.warShown !== 'object') {
      // Guardados anteriores marcaban la guerra en el personaje.
      d.warShown = {};
      // Se anotan los niveles que estaban ganados, no los que existen hoy: si después se agregaron
      // capítulos, ganarlos tiene que volver a celebrar la guerra.
      if (ch.warWon) d.warShown[d.faction] = TD.levelsOf(d.faction).filter((l) => d.progress[d.faction][l.id] && d.progress[d.faction][l.id].won).length;
    }
    // Una versión intermedia anotó ahí los niveles que existían, y el capítulo nuevo quedó celebrado
    // antes de jugarse. Lo anotado nunca puede superar los niveles ganados: markWarShown solo escribe
    // con todos ganados y el progreso no se borra. Lo ilegible vale como no celebrado.
    for (const f of Object.keys(TD.factions)) {
      const shown = d.warShown[f];
      if (shown == null) continue;
      const won = TD.levelsOf(f).filter((l) => d.progress[f][l.id] && d.progress[f][l.id].won).length;
      d.warShown[f] = Number.isInteger(shown) && shown > 0 ? Math.min(shown, won) : 0;
    }
    // El nombre y la especie de cada vida, la de ahora y las pasadas, tienen que concordar (ver agreeSpecies).
    agreeSpecies(d, ch, d.incarnation);
    for (const p of d.past) if (p && typeof p === 'object') agreeSpecies(d, p, p.incarnation);
    // Y la Crónica no puede seguir contando en masculino lo que hoy se cuenta sin género (ver RETOLD).
    retell(d);
    return d;
  }

  class Campaign {
    constructor() {
      this.data = null;
      this.dev = false;
      this.load();
    }

    load() {
      const raw = storage.get();
      let parsed = null;
      if (raw) { try { parsed = JSON.parse(raw); } catch (e) { parsed = null; } }
      this.data = normalize(parsed);
    }
    save() {
      if (!this.data) return;
      this.data.updated = Date.now(); // la copia más nueva gana al sincronizar dispositivos
      storage.set(JSON.stringify(this.data));
      if (TD.nube) TD.nube.saved();
    }
    reset() { this.data = null; storage.del(); if (TD.nube) TD.nube.reset(); }

    /** Reemplaza la partida por otra copia (la de la nube o la de antes de recargar). No avisa a la nube. */
    replaceData(raw) {
      let d = null;
      try { d = raw ? normalize(JSON.parse(JSON.stringify(raw))) : null; } catch (e) { d = null; }
      this.data = d;
      if (d) storage.set(JSON.stringify(d)); else storage.del();
    }

    get exists() { return !!this.data; }
    /** Quién es el personaje de esta campaña (para notar que otra pestaña la cambió). */
    get identity() { const d = this.data; return d ? `${d.created}|${d.incarnation}|${d.faction}|${d.character && d.character.name}` : ''; }
    get faction() { return this.data ? TD.factions[this.data.faction] : null; }
    get character() { return this.data ? this.data.character : null; }
    get lives() { return this.data ? this.data.lives : MAX_LIVES; }
    get maxLives() { return MAX_LIVES; }

    /** Crea un personaje nuevo del bando indicado, evitando repetir nombres ya usados.
     *  La especie se nombra según el nombre que le tocó (ver speciesForm). */
    makeCharacter(factionId, rng = Math.random) {
      const f = TD.factions[factionId];
      const look = TD.util.pick(f.looks, rng);
      const used = this.data ? this.data.chronicle.filter((e) => e.kind === 'born').map((e) => e.name) : [];
      let name = TD.util.pick(f.names, rng);
      for (let i = 0; i < 30 && used.includes(name); i++) name = TD.util.pick(f.names, rng);
      const species = speciesForm(f, look, name);
      return { name, look: look.look, label: species.label, article: species.article, faction: factionId };
    }

    newGame() {
      const character = this.makeCharacter('gatos');
      this.data = {
        version: 2,
        created: Date.now(),
        faction: 'gatos',
        character,
        lives: MAX_LIVES,
        incarnation: 1,
        progress: { gatos: {}, roedores: {} },
        wars: {},
        warShown: {},
        past: [],
        chronicle: [],
      };
      const text = TD.factions.gatos.firstLife(character.name, character);
      this.log('born', text, { name: character.name, faction: 'gatos' });
      this.save();
      return { character, text };
    }

    log(kind, text, extra = {}) {
      this.data.chronicle.push({ kind, text, time: Date.now(), incarnation: this.data.incarnation, faction: this.data.faction, ...extra });
      if (this.data.chronicle.length > 500) this.data.chronicle.splice(0, this.data.chronicle.length - 500);
    }

    /** Anota un hecho una sola vez por encarnación y nivel (un jefe o un eco no caen dos veces en la misma vida). */
    logOnce(kind, text, level) {
      const inc = this.data.incarnation;
      if (this.data.chronicle.some((e) => e.kind === kind && e.incarnation === inc && e.level === level)) return false;
      this.log(kind, text, { level });
      this.save();
      return true;
    }

    /** Registra `lost` oportunidades perdidas en el nivel `levelName`.
     *  Devuelve un relato por cada una: { k, text, ninth, remaining }.
     *  `special` permite un texto propio para la primera de ellas (por ejemplo, un eco).
     *  `levelDeaths` son los relatos propios del nivel que quedan por contar (campo "deaths" del nivel): se
     *  gastan en orden, uno por oportunidad, antes que los del bando. La octava y la novena conservan los suyos. */
    loseLives(lost, levelName, special = null, levelDeaths = null) {
      const f = this.faction;
      const out = [];
      const n = Number.isFinite(lost) ? lost : 0;
      for (let i = 0; i < n && this.data.lives > 0; i++) {
        const k = MAX_LIVES - this.data.lives + 1; // número de la oportunidad que se pierde (1..9)
        this.data.lives--;
        const ninth = k >= MAX_LIVES;
        let text = ninth ? f.ninth(this.character.name, levelName) : f.deaths[Math.min(k - 1, f.deaths.length - 1)];
        if (!ninth && i === 0 && special) text = special;
        else if (!ninth && k <= 7 && Array.isArray(levelDeaths) && levelDeaths.length) text = levelDeaths.shift();
        out.push({ k, text, ninth, remaining: this.data.lives });
        this.log(ninth ? 'ninth' : 'death', text, { k, level: levelName });
      }
      this.save();
      return out;
    }

    setLives(n) {
      if (!Number.isFinite(n)) return;
      this.data.lives = Math.max(0, Math.min(MAX_LIVES, Math.round(n)));
      this.save();
    }

    /** Marca un nivel como ganado. Devuelve { stars, warWon, firstWar }.
     *  loot: { stolen, escaped } si hubo ladrones. Tres estrellas exigen no perder oportunidades ni botín. */
    completeLevel(level, livesLost, loot = null) {
      const lost = Number.isFinite(livesLost) ? livesLost : 0;
      const escaped = loot && Number.isFinite(loot.escaped) ? loot.escaped : 0;
      const stars = lost === 0 && escaped === 0 ? 3 : lost <= 2 ? 2 : 1;
      const p = this.data.progress[level.faction];
      const prev = p[level.id];
      p[level.id] = {
        won: true,
        stars: Math.max(stars, prev ? prev.stars : 0),
        bestLost: prev ? Math.min(prev.bestLost, lost) : lost,
        times: (prev ? prev.times : 0) + 1,
      };
      const f = this.faction;
      const how = lost === 0
        ? ` sin perder ni ${f.livesWord === 'vida' ? 'una' : 'un'} ${f.livesWord}`
        : ` perdiendo ${lost} ${lost === 1 ? f.livesWord : f.livesPlural}`;
      let lootLine = '';
      if (loot && loot.stolen > 0) {
        lootLine = escaped > 0
          ? ` Los ladrones se llevaron ${TD.util.plural(escaped, f.currencyOne, f.currency)}.`
          : ` Los ladrones no se llevaron nada: todo lo robado volvió.`;
      }
      this.log('win', `${this.character.name} defendió ${level.name}${how}.${lootLine}`, { level: level.name, stars });
      this.save();
      // La guerra se celebra cuando el jugador VE la pantalla (markWarShown), no aquí:
      // así cerrar el juego en el resultado no la pierde.
      return { stars, warWon: this.isWarWon(level.faction), firstWar: this.warPending() };
    }

    isWarWon(factionId) {
      const levels = TD.levelsOf(factionId);
      return levels.length > 0 && levels.every((l) => this.data.progress[factionId][l.id] && this.data.progress[factionId][l.id].won);
    }

    /** La guerra del bando actual está ganada y todavía no se le mostró al jugador. */
    warPending() {
      if (!this.data) return false;
      const f = this.data.faction;
      return this.isWarWon(f) && (this.data.warShown[f] || 0) < TD.levelsOf(f).length;
    }

    /** Deja constancia de la guerra ganada (una vez por bando y por conjunto de niveles). */
    markWarShown() {
      const f = this.data.faction;
      if (!this.warPending()) return;
      this.data.warShown[f] = TD.levelsOf(f).length;
      this.data.wars[f] = (this.data.wars[f] || 0) + 1;
      this.log('war', this.faction.warWon(this.character.name));
      this.save();
    }

    levelProgress(level) { return this.data ? this.data.progress[level.faction][level.id] || null : null; }

    isUnlocked(level) {
      if (this.dev) return true;
      const levels = TD.levelsOf(level.faction);
      const i = levels.indexOf(level);
      if (i <= 0) return true;
      const prev = this.data.progress[level.faction][levels[i - 1].id];
      return !!(prev && prev.won);
    }

    nextLevel(level) {
      const levels = TD.levelsOf(level.faction);
      return levels[levels.indexOf(level) + 1] || null;
    }

    /** Eco para un nivel: la vida pasada más reciente del jugador en el bando que ahora ataca. */
    echoFor(level) {
      const f = TD.factions[level.faction];
      const past = f ? this.pastOf(f.enemy)[0] : null;
      return past ? { name: past.name, look: past.look } : null;
    }

    /** Encarnaciones pasadas del bando indicado, de la más reciente a la más antigua. */
    pastOf(factionId) {
      return this.data ? this.data.past.filter((p) => p.faction === factionId).reverse() : [];
    }

    /** La Rueda gira: cambia de bando y crea un personaje nuevo con nueve oportunidades.
     *  reason: 'death' (se agotó la novena) o 'choice' (decisión propia). */
    turnWheel(reason, lastLevel = null) {
      const old = { ...this.character };
      const oldF = this.faction;
      const newFactionId = oldF.enemy;
      this.data.past.push({
        name: old.name, look: old.look, label: old.label, article: old.article,
        faction: this.data.faction, incarnation: this.data.incarnation, end: reason, level: lastLevel,
      });
      if (this.data.past.length > 60) this.data.past.splice(0, this.data.past.length - 60);
      const character = this.makeCharacter(newFactionId);
      this.log('wheel', reason === 'choice'
        ? `${old.name} dejó que la Rueda girara por voluntad propia.`
        : `La Rueda giró: ${old.name} se apagó y el mundo siguió su curso.`);
      this.data.faction = newFactionId;
      this.data.character = character;
      this.data.lives = MAX_LIVES;
      this.data.incarnation++;
      const text = oldF.awaken(character.name, character);
      this.log('born', text, { name: character.name, faction: newFactionId });
      this.save();
      return { old, character, text, reason };
    }
  }

  Campaign.KEY = KEY;
  TD.Campaign = Campaign;
})();
