/* Nueve Vidas · entidades: roedores, gatos y proyectiles.
 * Sin dependencias del DOM: la misma lógica corre en el navegador y en Node. */
(function () {
  const TD = (globalThis.TD = globalThis.TD || {});
  const TILE = TD.TILE;
  const { dist, clamp } = TD.util;

  TD.CAT_NAMES = [
    'Bigotes', 'Michi', 'Pelusa', 'Garfio', 'Nube', 'Tizón', 'Canela', 'Olivo', 'Mora', 'Ceniza',
    'Trueno', 'Lúa', 'Félix', 'Noa', 'Tigre', 'Mancha', 'Pirata', 'Salem', 'Ámbar', 'Musgo',
    'Trufa', 'Sombra', 'Chispa', 'Nácar', 'Rufo', 'Brisa', 'Coco', 'Simba', 'Misifú', 'Pancho',
    'Kiwi', 'Zarina', 'Bruno', 'Greta', 'Ígor', 'Luna', 'Dante', 'Frida', 'Romeo', 'Olga',
    'Nico', 'Mimi', 'Tom', 'Benito', 'Gala', 'Lolo', 'Odín', 'Pepa', 'Hugo', 'Zoe',
  ];

  /* ------------------------------------------------------------------ Roedor */
  class Enemy {
    /** extra: { look, label, echo } permite que un enemigo concreto tenga aspecto y nombre propios (los ecos). */
    constructor(game, def, pathIndex, startDist = 0, extra = null) {
      this.game = game;
      this.def = def;
      this.look = (extra && extra.look) || def.look;
      this.label = (extra && extra.label) || null;
      this.echo = (extra && extra.echo) || null;
      // Ladrones: al llegar a la base no gastan vidas; roban y vuelven por donde vinieron.
      this.returning = false;
      this.escaped = false;
      this.carried = 0;
      this.walked = 0;
      // Nieve en el lomo (def.douses): se la sacude una sola vez, sobre el primer fuego cuyo calor pisa.
      this.shook = false;
      this.id = game.nextId++;
      this.pathIndex = pathIndex;
      this.path = game.map.paths[pathIndex];
      this.dist = startDist;
      this.maxHp = def.hp * (game.hpMult || 1);
      this.hp = this.maxHp;
      this.slows = [];   // frenos vigentes (ver applySlow)
      this.dead = false;
      this.leaked = false;
      this.hidden = false;
      this.hideTimer = def.hide ? def.hide.up : 0;
      this.summonTimer = def.summon ? def.summon.every : 0;
      this.age = 0;
      this.hitFlash = 0;
      this.hitDelay = 0;   // el destello de un golpe que todavía no se ve
      this.koHold = 0;
      this.seed = Math.random() * 1000;
      this.x = 0; this.y = 0; this.dx = 1; this.dy = 0; this.face = 1;
      this._updatePos();
    }

    get alive() { return !this.dead && !this.leaked && !this.escaped; }
    get carrying() { return this.carried > 0; }
    get isThief() { return this.def.steals != null; }
    /** Se le puede apuntar (vivo y a la vista). */
    get targetable() { return this.alive && !this.hidden; }
    /** Distancia que le falta para hacer daño, en píxeles: hasta la base, o hasta escapar si vuelve con botín. */
    get remaining() { return this.returning ? this.dist : this.path.length - this.dist; }
    get radiusPx() { return this.def.radius * TILE; }
    get isSlowed() { return !!this._activeSlow(); }
    /** El freno que manda ahora, { factor, until }, o null si camina a su paso. */
    get slow() { return this._activeSlow(); }

    /** Frenado vigente: el más fuerte de los que no vencieron. Cuando ese expira, manda el siguiente. */
    _activeSlow() {
      const now = this.game.time;
      let best = null, stale = false;
      for (const s of this.slows) {
        if (s.until <= now) stale = true;
        else if (!best || s.factor > best.factor) best = s;
      }
      if (stale) this.slows = this.slows.filter((s) => s.until > now);
      return best;
    }

    speedNow() {
      // Solo va lento si de verdad carga algo: con las manos vacías vuelve a su paso.
      let s = (this.returning && this.carrying && this.def.speedLoaded ? this.def.speedLoaded : this.def.speed) * TILE;
      const sl = this._activeSlow();
      if (sl) s *= 1 - sl.factor;
      return s;
    }

    update(dt) {
      this._step(dt);
      if (this.def.douses && !this.shook && this.alive && !this.hidden) this.douse();
    }

    /** Con nieve en el lomo: se la sacude sobre la primera unidad de calor encendida cuyo calor pisa y la
     *  apaga unos segundos. Una brasa viva (nivel 3) no se apaga, pero igual se queda con la nieve: es un
     *  señuelo. Las hogueras del mapa no son unidades y no se apagan nunca. */
    douse() {
      const d = this.def.douses;
      for (const t of this.game.towers) {
        if (!t.lit || dist(this.x, this.y, t.x, t.y) > t.rangePx + 0.5) continue;
        this.shook = true;
        const resisted = !!t.stats.ember;
        if (!resisted) { t.dousedUntil = this.game.time + d.time; t.dousedFor = d.time; this.game.stats.doused++; }
        this.game.addEffect({ type: 'steam', x: t.x, y: t.y - 10, life: 0.9 });
        this.game.emit('douse', { enemy: this, tower: t, resisted });
        return;
      }
    }

    _step(dt) {
      if (!this.alive) return;
      this.age += dt;
      this.hitFlash = Math.max(0, this.hitFlash - dt);
      if (this.hitDelay > 0) { this.hitDelay -= dt; if (this.hitDelay <= 0) this.hitFlash = 0.12; }

      if (this.def.hide) {
        this.hideTimer -= dt;
        if (this.hideTimer <= 0) {
          this.hidden = !this.hidden;
          this.hideTimer = this.hidden ? this.def.hide.down : this.def.hide.up;
          this.game.addEffect({ type: this.def.hide.style === 'shadow' ? 'smoke' : 'dirt', x: this.x, y: this.y, life: 0.5 });
        }
      }
      if (this.def.summon) {
        this.summonTimer -= dt;
        if (this.summonTimer <= 0) {
          this.summonTimer = this.def.summon.every;
          for (let i = 0; i < this.def.summon.count; i++) {
            this.game.spawnEnemy(this.def.summon.enemy, this.pathIndex, Math.max(0, this.dist - TILE * (0.4 + i * 0.3)));
          }
          this.game.addEffect({ type: 'ring', x: this.x, y: this.y, color: 'rgba(200,60,60,0.6)', radius: TILE * 1.2, life: 0.5 });
          this.game.emit('summon', this);
        }
      }

      const step = this.speedNow() * dt;
      this.walked += step;
      if (this.returning) {
        // Vuelve con el botín hacia la entrada.
        this.dist -= step;
        if (this.dist <= 0) {
          this.dist = 0;
          this.escaped = true;
          this._updatePos();
          this.game.onEscape(this);
          return;
        }
        this._updatePos();
        return;
      }
      this.dist += step;
      if (this.dist >= this.path.length) {
        if (this.isThief) {
          this.dist = this.path.length;
          this.returning = true;
          this._updatePos();
          this.game.onSteal(this);
          return;
        }
        this.leaked = true;
        this._updatePos();
        this.game.onLeak(this);
        return;
      }
      this._updatePos();
    }

    _updatePos() {
      const p = this.game.map.posAt(this.path, this.dist);
      this.x = p.x; this.y = p.y;
      // Al volver mira hacia la salida.
      this.dx = this.returning ? -p.dx : p.dx;
      this.dy = this.returning ? -p.dy : p.dy;
      // Hacia dónde mira: la última dirección horizontal (en un tramo vertical no se da la vuelta).
      if (Math.abs(this.dx) > 0.3) this.face = this.dx > 0 ? 1 : -1;
    }

    /** Aplica daño teniendo en cuenta la armadura. Devuelve el daño real. */
    /** delay: segundos hasta que el golpe se ve (el cuerpo a cuerpo pega al saltar y se ve al aterrizar). */
    takeDamage(amount, { pierce = false, source = null, delay = 0 } = {}) {
      if (!this.alive) return 0;
      const dmg = pierce ? amount : Math.max(1, amount - this.def.armor);
      this.hp -= dmg;
      if (delay > 0) this.hitDelay = delay; else this.hitFlash = 0.12;
      this.koHold = delay;
      // Para el retroceso visual: de dónde vino el golpe y qué tan fuerte fue.
      if (source) { this.hitFromX = source.x; this.hitFromY = source.y; }
      this.hitPower = Math.min(1, dmg / Math.max(1, this.maxHp) * 3 + 0.25);
      if (source) source.damageDealt += dmg;
      if (this.hp <= 0) {
        this.hp = 0;
        this.dead = true;
        if (source) source.kills++;
        this.game.onKill(this, source);
      }
      return dmg;
    }

    /** Frena al enemigo: le quita `factor` de su velocidad durante `duration` segundos.
     *  Los frenos no se suman: manda el más fuerte, y uno más débil pero más largo entra cuando ese vence. */
    applySlow(factor, duration) {
      const now = this.game.time, until = now + duration;
      // Fuera los vencidos y los que el nuevo deja sin efecto (no más fuertes y no más largos):
      // así la lista nunca pasa de un freno por nivel de intensidad.
      this.slows = this.slows.filter((s) => s.until > now && !(s.factor <= factor && s.until <= until));
      // Si uno vigente es al menos igual de fuerte y dura al menos lo mismo, el nuevo no aporta nada.
      if (!this.slows.some((s) => s.factor >= factor && s.until >= until)) this.slows.push({ factor, until });
    }
  }

  /* -------------------------------------------------------------------- Gato */
  const WINDUP = 0.28;        // segundos de anticipación visibles antes de atacar
  const STRIKE_DELAY = 0.09;  // del salto al zarpazo

  class Tower {
    constructor(game, def, c, r) {
      this.game = game;
      this.def = def;
      this.id = game.nextId++;
      this.c = c; this.r = r;
      const p = game.map.center(c, r);
      this.x = p.x; this.y = p.y;
      this.level = 0;
      this.cooldown = 0.3;
      this.targeting = def.targeting || 'first';
      this.invested = def.cost;
      const faction = TD.factions[def.faction];
      this.name = TD.util.pick((faction && faction.names) || TD.CAT_NAMES, game.rng);
      this.facing = 1;
      this.anim = 0;       // animación de ataque (1 → 0)
      this.engaged = false; // hay a quién atacar y el ataque está por salir (anticipación)
      this.strike = null;  // zarpazo en el aire: cae un instante después del salto
      this.leapX = 0; this.leapY = 0; // hacia dónde saltó (para el dibujo)
      this.target = null;
      this.kills = 0;
      this.damageDealt = 0;
      this.seed = game.rng() * 100;
      // Frío (solo en niveles con "cold"): lejos del fuego, cada ataque tarda unos segundos más.
      this.warm = true;       // lo recalcula Game.updateWarmth()
      this.dousedUntil = 0;   // un fuego apagado por la nieve vuelve a prender en este instante (game.time)
      this.dousedFor = 0;     // cuánto duraba ese apagón (para dibujar la cuenta regresiva)
      if (def.attack === 'heat') this.cooldown = 1.5 + (this.seed % 1);
    }

    get stats() { return this.def.levels[this.level]; }
    get rangePx() { return this.stats.range * TILE; }
    get maxLevel() { return this.def.levels.length - 1; }
    get canUpgrade() { return this.level < this.maxLevel; }
    get upgradeCost() { return this.canUpgrade ? this.def.levels[this.level + 1].cost : 0; }
    get sellValue() { return Math.floor(this.invested * 0.7); }
    /** Es una unidad de calor (no ataca: abriga a las que tiene cerca). */
    get isHeat() { return this.def.attack === 'heat'; }
    /** Un fuego encendido: da calor. La nieve lo apaga unos segundos. */
    get lit() { return this.def.attack === 'heat' && !(this.dousedUntil > this.game.time); }
    /** Cuánto de su ritmo conserva: 1 al calor (o sin frío); lejos del fuego, el período 1/rate crece en coldDelay segundos. */
    get chill() { const d = this.game.coldDelay || 0; return !d || this.warm ? 1 : 1 / (1 + this.stats.rate * d); }

    upgrade() {
      if (!this.canUpgrade) return false;
      this.invested += this.upgradeCost;
      this.level++;
      return true;
    }

    canSee(e) {
      if (!e.alive) return false;
      if (e.hidden && !this.def.detectsHidden) return false;
      return true;
    }
    inRange(e) {
      return dist(this.x, this.y, e.x, e.y) <= this.rangePx + e.radiusPx * 0.5;
    }

    candidates() {
      const out = [];
      for (const e of this.game.enemies) if (this.canSee(e) && this.inRange(e)) out.push(e);
      return out;
    }

    acquire() {
      let best = null, bestScore = Infinity;
      for (const e of this.game.enemies) {
        if (!this.canSee(e) || !this.inRange(e)) continue;
        let score;
        switch (this.targeting) {
          // Ladrones primero: los que ya llevan botín (el más cerca de escapar), luego los que vienen a robar.
          case 'loot': score = (e.carrying ? -2e6 : e.isThief && !e.returning ? -1e6 : 0) + e.remaining; break;
          case 'last': score = -e.remaining; break;
          case 'strong': score = -e.hp * 1000 + e.remaining; break;
          case 'near': score = dist(this.x, this.y, e.x, e.y); break;
          default: score = e.remaining; // 'first'
        }
        // Un ladrón que vuelve sin nada ya no puede hacer daño: solo se le dispara si no hay nadie más.
        if (e.returning && !e.carrying) score += 1e9;
        if (score < bestScore) { bestScore = score; best = e; }
      }
      return best;
    }

    _land(dt) {
      const s = this.strike;
      s.t -= dt;
      if (s.t > 0) return;
      this.strike = null;
      // El daño ya cayó al saltar; aquí solo llega lo que se ve. Si la presa sigue viva, el zarpazo la sigue.
      const e = s.target, x = e.alive ? e.x : s.x, y = e.alive ? e.y : s.y;
      this.game.addEffect({ type: 'slash', x, y, life: 0.34, dir: this.facing, faction: this.def.faction, power: s.power });
      this.game.emit('strike', this);
    }

    update(dt) {
      if (this.def.attack === 'heat') {
        // No ataca: de vez en cuando atiza el fuego (solo se ve y suena).
        this.anim = Math.max(0, this.anim - dt * 3);
        this.cooldown -= dt;
        if (this.cooldown <= 0) { this.cooldown = 2.5 + (this.seed % 1); if (this.lit) { this.anim = 1; this.game.emit('stoke', this); } }
        return;
      }
      dt *= this.chill; // entumecida: su reloj entero corre más lento, también la animación
      this.cooldown -= dt;
      this.anim = Math.max(0, this.anim - dt * 3);
      if (this.strike) this._land(dt);
      if (this.cooldown > WINDUP) { this.engaged = false; return; }
      if (this.cooldown > 0) {
        // Anticipación: ya mira a quien va a atacar, para no tensar la honda hacia el lado vacío.
        const next = this.def.attack === 'pulse' ? this.candidates()[0] : this.acquire();
        this.engaged = !!next;
        if (next && this.anim <= 0) this.facing = next.x >= this.x ? 1 : -1;
        return;
      }
      const st = this.stats;

      if (this.def.attack === 'pulse') {
        const list = this.candidates();
        if (!list.length) { this.engaged = false; return; }
        this.facing = list[0].x >= this.x ? 1 : -1;
        for (const e of list) {
          if (st.slow) e.applySlow(st.slow, st.slowDuration || 2);
          if (st.damage) e.takeDamage(st.damage, { pierce: !!this.def.pierce, source: this });
        }
        this.anim = 1;
        this.cooldown = 1 / st.rate;
        this.game.addEffect({ type: 'ring', x: this.x, y: this.y - 6, radius: this.rangePx, color: this.def.pulseColor || 'rgba(170,200,255,0.8)', life: 0.6 });
        this.game.emit('pulse', this);
        return;
      }

      const target = this.acquire();
      if (!target) { this.engaged = false; return; }
      this.target = target;
      this.facing = target.x >= this.x ? 1 : -1;
      this.anim = 1;
      this.cooldown = 1 / st.rate;

      if (this.def.attack === 'melee') {
        // El daño cae ya, al elegir la presa: así dos luchadores no gastan su golpe en el mismo enemigo
        // ni se cuela nadie entre el salto y el zarpazo. Lo que se ve (el zarpazo, el destello, el
        // retroceso, la caída) llega un instante después, cuando aterriza (ver _land).
        target.takeDamage(st.damage, { pierce: !!this.def.pierce, source: this, delay: STRIKE_DELAY });
        this.strike = { target, t: STRIKE_DELAY, x: target.x, y: target.y, power: target.hitPower || 0.5 };
        this.leapX = target.x; this.leapY = target.y;
        this.game.emit('pounce', this);
      } else {
        this.game.projectiles.push(new Projectile(this.game, this, target));
        this.game.emit(this.def.attack === 'lob' ? 'lob' : 'shoot', this);
      }
    }
  }

  /* --------------------------------------------------------------- Proyectil */
  class Projectile {
    constructor(game, tower, target) {
      const st = tower.stats;
      this.game = game;
      this.tower = tower;
      this.target = target;
      this.kind = tower.def.projectile || (tower.def.attack === 'lob' ? 'sardina' : tower.def.pierce ? 'dardo' : 'piedra');
      this.x = tower.x; this.y = tower.y - 14;
      this.tx = target.x; this.ty = target.y;
      this.speed = (tower.def.projSpeed || 8) * TILE;
      this.damage = st.damage;
      this.splash = (st.splash || 0) * TILE;
      this.pierce = !!tower.def.pierce;
      this.lob = tower.def.attack === 'lob';
      this.total = Math.max(1, dist(this.x, this.y, this.tx, this.ty));
      this.travel = 0;
      this.done = false;
    }

    get progress() { return clamp(this.travel / this.total, 0, 1); }

    update(dt) {
      if (this.done) return;
      if (this.target && this.target.alive) { this.tx = this.target.x; this.ty = this.target.y; }
      const d = dist(this.x, this.y, this.tx, this.ty);
      const step = this.speed * dt;
      if (d <= step || d < 1.5) { this.x = this.tx; this.y = this.ty; this._impact(); return; }
      this.x += ((this.tx - this.x) / d) * step;
      this.y += ((this.ty - this.y) / d) * step;
      this.travel += step;
    }

    _impact() {
      this.done = true;
      const opts = { pierce: this.pierce, source: this.tower };
      if (this.splash > 0) {
        for (const e of this.game.enemies) {
          if (!this.tower.canSee(e)) continue;
          if (dist(e.x, e.y, this.tx, this.ty) <= this.splash + e.radiusPx) e.takeDamage(this.damage, opts);
        }
        this.game.addEffect({ type: 'splash', x: this.tx, y: this.ty, radius: this.splash, life: 0.5, kind: this.kind });
        this.game.addEffect({ type: 'mark', x: this.tx, y: this.ty, radius: this.splash, life: 3, kind: this.kind });
        this.game.emit('splash', this);
      } else {
        const hit = !!(this.target && this.tower.canSee(this.target));
        if (hit) this.target.takeDamage(this.damage, opts);
        this.game.addEffect({ type: 'hit', x: this.tx, y: this.ty, life: hit && this.kind === 'dardo' ? 0.28 : 0.2, kind: hit ? this.kind : 'piedra' });
        if (hit) this.game.emit('hit', this); // el que falla no suena ni sacude
      }
    }
  }

  TD.Enemy = Enemy;
  TD.Tower = Tower;
  TD.Projectile = Projectile;
})();
