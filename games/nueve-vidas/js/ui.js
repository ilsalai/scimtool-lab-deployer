/* Nueve Vidas · interfaz: pantallas, HUD, tienda, panel de unidad y controles. */
(function () {
  const TD = (globalThis.TD = globalThis.TD || {});
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const plural = TD.util.plural;

  const ICONS = {
    paw: '<svg viewBox="0 0 24 24"><circle cx="6.5" cy="8.5" r="2.3"/><circle cx="11" cy="5.5" r="2.3"/><circle cx="16" cy="6.5" r="2.3"/><circle cx="19.5" cy="11" r="2.1"/><path d="M12.5 10.5c-3.6 0-6.8 3.3-6.8 6.2 0 1.9 1.5 3.3 3.4 3.3 1.2 0 2.1-.6 3.4-.6s2.2.6 3.4.6c1.9 0 3.4-1.4 3.4-3.3 0-2.9-3.2-6.2-6.8-6.2z"/></svg>',
    star: '<svg viewBox="0 0 24 24"><path d="M12 2l2.9 6.6 7.1.7-5.4 4.8 1.6 7L12 17.3 5.8 21l1.6-7L2 9.3l7.1-.7z"/></svg>',
    can: '<svg viewBox="0 0 24 24"><path d="M5 5.5C5 4.1 8.1 3 12 3s7 1.1 7 2.5v13c0 1.4-3.1 2.5-7 2.5s-7-1.1-7-2.5z"/><ellipse cx="12" cy="5.5" rx="7" ry="2.5" fill="rgba(255,255,255,.35)"/></svg>',
    seed: '<svg viewBox="0 0 24 24"><path d="M12 3c4 3 7 7.5 7 11a7 7 0 0 1-14 0c0-3.5 3-8 7-11z"/></svg>',
    lock: '<svg viewBox="0 0 24 24"><path d="M7 10V8a5 5 0 0 1 10 0v2h1a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2zm2 0h6V8a3 3 0 0 0-6 0z"/></svg>',
  };
  // En los menús los iconos son pixel art generado en js/menu-art.js (css/menus.css les pone la imagen);
  // el HUD y la tienda siguen con los de arriba, que se tiñen con el color del texto.
  const pxi = (name) => `<i class="pxi pxi-${name}"></i>`;
  const PIX = { paw: pxi('huella'), star: pxi('milagro'), can: pxi('lata'), seed: pxi('semilla'), lock: pxi('candado') };
  const ROLE_LABEL = { basic: 'Tirador', melee: 'Cuerpo a cuerpo', control: 'Control', splash: 'Daño en área', sniper: 'Francotirador', support: 'Apoyo · calor' };
  const CHRON_KINDS = ['born', 'death', 'ninth', 'win', 'war', 'wheel', 'echo', 'boss', 'fieles', 'rueda'];
  /** Rótulo con versión corta para teléfonos angostos (css/menus.css decide cuál se ve). */
  const lbl = (long, short) => `<span class="l-largo">${long}</span><span class="l-corto">${short}</span>`;
  const starsHTML = (n, big = false) => Array.from({ length: 3 }, (_, i) => `<i class="pxi pxi-${big ? 'estrellon' : 'estrella'}${i < n ? '' : ' off'}"></i>`).join('');
  /** Segundos de frío, dichos como en los avisos: «medio segundo», «un segundo». */
  const coldWords = (d) => (d === 0.5 ? 'medio segundo' : d === 1 ? 'un segundo' : `${TD.util.fmt1(d)} segundos`);

  class UI {
    constructor() {
      this.campaign = new TD.Campaign();
      this.dev = /[?&]dev(=|&|$)/.test(location.search);
      this.campaign.dev = this.dev;
      this.game = null; this.renderer = null; this.level = null;
      this.placing = null; this.selected = null; this.hover = null;
      this.speed = 1; this.screen = null; this.lastTs = 0; this.livesAtLevelStart = 9;
      this._cans = null; this._lives = null; this._wave = null;
      this.canvas = $('#game');
      this.bind();
      this.syncCover();
      this.setFactionClass(this.campaign.exists ? this.campaign.data.faction : 'gatos');
      const m = location.search.match(/[?&]nivel=([\w-]+)/);
      const direct = m && TD.levels.find((l) => l.id === m[1] || String(l.order) === m[1]);
      if (direct) this.jumpTo(direct); else this.showMenu();
      requestAnimationFrame((ts) => this.loop(ts));
    }

    /** Acceso directo para diseñar niveles: index.html?nivel=<id> */
    jumpTo(level) {
      if (!this.campaign.exists) this.campaign.newGame();
      if (this.campaign.data.faction !== level.faction) {
        this.campaign.data.faction = level.faction;
        this.campaign.data.character = this.campaign.makeCharacter(level.faction);
        this.campaign.data.lives = 9;
        this.campaign.save();
      }
      this.showIntro(level);
    }

    /** Suelta la partida en curso (o terminada) y limpia selección y colocación. */
    dropGame() {
      this.placing = null; this.selected = null; this.hover = null; this.touchTile = null;
      this.game = null; this.renderer = null;
      this.refreshTowerPanel();
    }

    setFactionClass(f) { document.getElementById('app').className = 'faction-' + f; }

    /* ---------------------------------------------------------- eventos */
    bind() {
      const cv = this.canvas;
      cv.addEventListener('pointermove', (e) => {
        if (!this.renderer) return;
        const p = this.renderer.pointFromEvent(e);
        const m = this.game.map;
        this.hover = p.c >= 0 && p.r >= 0 && p.c < m.cols && p.r < m.rows ? { c: p.c, r: p.r } : null;
        // En táctil, la casilla armada sigue al dedo: tras un arrastre, la palomita está donde se soltó.
        if (e.pointerType === 'touch' && this.placing) this.touchTile = this.hover ? { c: this.hover.c, r: this.hover.r } : null;
      });
      cv.addEventListener('pointerleave', (e) => {
        // En táctil el dedo "sale" al levantarlo: se conserva la casilla para mostrar el alcance.
        if (e.pointerType === 'touch' && this.placing) return;
        this.hover = null;
      });
      cv.addEventListener('pointerdown', (e) => {
        if (!this.game || this.screen) return;
        TD.audio.unlock();
        if (e.button === 2) { this.cancelPlacing(); return; }
        const p = this.renderer.pointFromEvent(e);
        this.hover = { c: p.c, r: p.r };
        // Táctil: el primer toque muestra dónde y con qué alcance; el segundo sobre la misma casilla coloca.
        if (e.pointerType === 'touch' && this.placing) {
          const same = this.touchTile && this.touchTile.c === p.c && this.touchTile.r === p.r;
          if (!same) { this.touchTile = { c: p.c, r: p.r }; return; }
        }
        this.touchTile = null;
        this.clickTile(p.c, p.r);
      });
      cv.addEventListener('contextmenu', (e) => e.preventDefault());
      document.addEventListener('pointerdown', () => TD.audio.unlock(), { capture: true });
      window.addEventListener('resize', () => { this.fitCanvas(); this.syncCover(); });
      // Quien no puede girar la pantalla (una tableta en ventana partida) juega en columna.
      $('#btn-rotate-skip').addEventListener('click', () => { document.body.classList.add('no-rotate'); this.syncCover(); this.fitCanvas(); });
      // Pasar la ventana a una pantalla con otra densidad no dispara «resize»: se vigila aparte.
      const watchDpr = () => {
        try { matchMedia(`(resolution: ${globalThis.devicePixelRatio || 1}dppx)`).addEventListener('change', () => { this.fitCanvas(); watchDpr(); }, { once: true }); } catch (e) { /* navegador viejo */ }
      };
      watchDpr();
      // Si el juego queda oculto (otra app, pantalla bloqueada, otra pestaña): pausa y silencio.
      // Al volver, el sonido regresa solo (la página ya tuvo su gesto): si no, reanudar con el teclado dejaba el juego mudo.
      document.addEventListener('visibilitychange', () => { if (document.hidden) this.alOcultarse(); else if (TD.audio.ctx && !this.covered) TD.audio.unlock(); });
      document.addEventListener('keydown', (e) => this.onKey(e));
      // Otra pestaña guardó la campaña: se relee para no pisar sus cambios con una copia vieja.
      window.addEventListener('storage', (e) => {
        if (e.key !== TD.Campaign.KEY) return;
        const before = this.campaign.identity;
        this.campaign.load();
        // Otra pestaña giró la Rueda, empezó de cero o borró la partida: lo abierto aquí ya no vale.
        if (this.campaign.identity !== before) { this.dropGame(); this.showMenu(); return; }
        if (this.game && !this.game.finished) this.game.lives = Math.min(this.game.lives, this.campaign.lives);
        else if (this.screen === 'menu') this.showMenu();
        else if (this.screen === 'levels') this.showLevels();
      });

      $('#btn-menu').addEventListener('click', () => this.togglePause());
      $('#btn-pause').addEventListener('click', () => this.togglePause());
      $('#btn-sound').addEventListener('click', () => this.refreshSoundButton(TD.audio.toggle()));
      this.refreshSoundButton(TD.audio.enabled);
      for (const b of document.querySelectorAll('#speed button')) b.addEventListener('click', () => this.setSpeed(Number(b.dataset.speed)));
      $('#btn-speed').addEventListener('click', () => this.setSpeed((this.speed % 3) + 1));
      $('#btn-wave').addEventListener('click', () => this.startWave());
      $('#btn-upgrade').addEventListener('click', () => { if (!this.game || !this.selected || !this.game.upgrade(this.selected)) TD.audio.play('error'); });
      $('#btn-sell').addEventListener('click', () => { if (this.game && this.selected) this.game.sell(this.selected); });
      $('#tp-targeting').addEventListener('click', (e) => {
        const b = e.target.closest('button[data-v]');
        if (!b || !this.selected) return;
        this.selected.targeting = b.dataset.v;
        TD.audio.play('click');
        this.refreshTowerPanel();
      });
      $('#overlay').addEventListener('click', (e) => {
        const b = e.target.closest('[data-action]');
        if (!b) return;
        TD.audio.unlock(); TD.audio.play('click');
        this.action(b.dataset.action, b.dataset);
      });
    }

    onKey(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return; // atajos del navegador (zoom, pestañas, imprimir)
      if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
      TD.audio.unlock(); // una tecla también es un gesto: quien juega con teclado no debe quedarse sin sonido
      const k = e.key;
      if (k === 'm' || k === 'M') { this.refreshSoundButton(TD.audio.toggle()); if (this.screen === 'pause') this.showPause(); return; }
      if (k === 'p' || k === 'P') { if (!this.screen || this.screen === 'pause') this.togglePause(); return; }
      if (k === 'Escape') {
        if (this.screen === 'pause') { this.hideOverlay(); return; }
        if (this.screen) { const back = $('#overlay [data-back]'); if (back) back.click(); return; } // en un menú, Esc vuelve atrás
        if (this.placing || this.selected) { this.cancelPlacing(); this.select(null); } else if (this.game) this.togglePause();
        return;
      }
      if (this.screen && /^Arrow/.test(k)) { if (this.moveFocus(k === 'ArrowRight' || k === 'ArrowDown' ? 1 : -1)) e.preventDefault(); return; }
      if (!this.game || this.screen) return;
      if (/^[1-9]$/.test(k)) {
        const def = this.game.availableTowers.find((t) => t.hotkey === k) || this.game.availableTowers[Number(k) - 1];
        if (def) this.setPlacing(this.placing === def ? null : def);
      } else if (k === ' ') { e.preventDefault(); this.startWave(); }
      else if (k === 'u' || k === 'U') { if (this.selected && !this.game.upgrade(this.selected)) TD.audio.play('error'); }
      else if (k === 'x' || k === 'X' || k === 'Delete') { if (this.selected) this.game.sell(this.selected); }
      else if (k === '+' || k === '=') this.setSpeed(Math.min(3, this.speed + 1));
      else if (k === '-') this.setSpeed(Math.max(1, this.speed - 1));
    }

    /** El juego dejó de verse (otra app, pantalla bloqueada, una llamada): pausa y silencio. */
    alOcultarse() {
      if (this.game && !this.game.finished && !this.screen) this.showPause();
      TD.audio.suspend();
    }
    /** ¿El aviso de girar el teléfono tapa el juego? Lo decide el CSS; aquí solo se lee. */
    get covered() { return getComputedStyle($('#rotate')).display !== 'none'; }
    /** Al aparecer el aviso de girar: pausa y silencio, como si se ocultara. Al irse, vuelve el sonido. */
    syncCover() {
      const cov = this.covered, was = !!this._covered;
      this._covered = cov;
      if (cov && !was) this.alOcultarse();
      else if (!cov && was && TD.audio.ctx && !document.hidden) TD.audio.unlock();
      this.syncInert();
    }
    /** Lo que queda detrás de un menú o del aviso de girar no recibe foco ni toques. */
    syncInert() {
      const cov = !!this._covered;
      $('#hud').inert = $('#stage').inert = cov || !!this.screen;
      $('#overlay').inert = cov;
    }

    /** Botón Atrás de Android (lo avisa la app; ver js/nativo.js y js/main.js). Devuelve true si la
     *  interfaz lo resolvió; con false, en el menú principal, el sistema manda la app al fondo. */
    atras() {
      const s = this.screen;
      if (s === 'menu') return false;
      if (!s) {
        if (!this.game) return false;
        if (this.game.finished) return true;                        // ya viene el resultado, o la Rueda
        // Igual que Esc: primero suelta lo que se tenga en la mano; si no hay nada, pausa.
        if (this.placing || this.selected) { this.cancelPlacing(); this.select(null); } else this.showPause();
        return true;
      }
      if (s === 'pause') this.hideOverlay();
      else if (s === 'intro' || s === 'result') this.action('levels');
      else if (s === 'wheel' || s === 'born' || s === 'war') { /* relatos: se cierran con su propio botón */ }
      else if (this.game && !this.game.finished) this.showPause();  // una pantalla nueva abierta sobre la batalla
      else this.action('menu');                                     // niveles, Crónica, ayuda, confirmación
      return true;
    }

    action(name, data) {
      switch (name) {
        case 'new-game': { const r = this.campaign.newGame(); this.setFactionClass('gatos'); this.showBorn({ character: r.character, text: r.text, first: true }); break; }
        case 'confirm-reset': this.showConfirmReset(); break;
        case 'reset': this.campaign.reset(); this.dropGame(); this.showMenu(); break;
        case 'menu': if (this.game && this.game.finished) this.dropGame(); this.showMenu(); break;
        case 'levels': if (this.game && this.game.finished) this.dropGame(); this.showLevels(); break;
        case 'chronicle': this.showChronicle(); break;
        case 'help': this.showHelp(); break;
        case 'intro': { const lv = TD.levels.find((l) => l.id === data.level); if (lv) this.showIntro(lv); break; }
        case 'play': {
          const lv = TD.levels.find((l) => l.id === data.level);
          // Otra pestaña pudo cambiar de bando mientras esta pantalla estaba abierta.
          if (lv && this.campaign.exists && lv.faction === this.campaign.data.faction) this.startLevel(lv);
          else if (lv) { this.dropGame(); this.showMenu(); }
          break;
        }
        case 'resume': this.hideOverlay(); break;
        case 'restart': if (this.level) this.startLevel(this.level); break;
        case 'quit': this.dropGame(); this.showLevels(); break;
        case 'wheel': {
          const c = this.campaign, reason = data.reason || 'death';
          // La Rueda solo gira si de verdad toca: sin vidas, o con la guerra ganada y por decisión propia.
          if (!c.exists || (reason === 'death' ? c.lives > 0 : !c.isWarWon(c.data.faction))) { this.dropGame(); this.showMenu(); break; }
          const info = c.turnWheel(reason, this.level ? this.level.name : null);
          this.dropGame();
          TD.audio.play('wheel');
          this.showBorn(info);
          break;
        }
        case 'war': this.showWar(); break;
        case 'sound': this.refreshSoundButton(TD.audio.toggle()); this.showPause(); break;
        case 'music': if (TD.music) TD.music.toggle(); this.syncMusic(); this.showPause(); break;
        case 'shake': TD.anim.setShake(!TD.anim.settings.shake); this.showPause(); break;
        case 'quality':
          TD.Renderer.saveQuality(data.q);
          if (this.renderer) this.renderer.setQuality(data.q);
          this.redraw = true;
          this.showPause();
          break;
        case 'switch-dev': {
          const f = this.campaign.faction.enemy;
          this.campaign.data.faction = f;
          this.campaign.data.character = this.campaign.makeCharacter(f);
          this.campaign.data.lives = 9;
          this.campaign.save();
          this.dropGame();
          this.showLevels();
          break;
        }
        default: break;
      }
    }

    /* -------------------------------------------------------- pantallas */
    /** Abre una pantalla. `scene` dice qué telón lleva detrás (js/menu-scenes.js): el diorama del bando o
     *  la Rueda. Sin él, se ve la partida en curso o, si no hay, el diorama quieto. */
    setScreen(name, html, scene = null) {
      this.screen = name;
      const ov = $('#overlay');
      ov.classList.remove('hidden');
      ov.innerHTML = `<section class="screen screen-${name}">${html}</section>`;
      ov.scrollTop = 0;
      // Con una pantalla abierta, el HUD y el tablero no reciben foco ni clics.
      this.syncInert();
      // Primero el telón (al montarse descarta lo pendiente de la pantalla anterior); después, los dibujos de esta.
      if (TD.menuScenes) TD.menuScenes.mount(ov, name, scene || (this.game ? { scene: 'tablero' } : this.dioramaBehind()));
      this.paintAll(ov);
      // Un cuerpo que no cabe entero se desvanece abajo mientras quede algo por leer.
      for (const el of ov.querySelectorAll('.cuerpo')) {
        const more = () => el.toggleAttribute('data-mas', el.scrollHeight - el.clientHeight - el.scrollTop > 6);
        el.addEventListener('scroll', more, { passive: true });
        more(); setTimeout(more, 400);   // la letra propia llega un instante después y cambia las medidas
      }
      // El foco va a la acción principal; nunca a un botón destructivo.
      const first = ov.querySelector('[data-autofocus]:not(:disabled)') || ov.querySelector('.btn.primary:not(:disabled)') || ov.querySelector('button:not(.danger):not(:disabled)');
      if (first) first.focus({ preventScroll: true });
      this.syncMusic();
      return ov.firstElementChild;
    }
    hideOverlay() {
      this.screen = null;
      const ov = $('#overlay');
      if (TD.menuScenes) TD.menuScenes.unmount();
      ov.classList.add('hidden');
      ov.innerHTML = '';
      this.syncInert();
      this.syncMusic();
    }
    /** Bando que tiñe los menús ahora mismo. */
    get sceneFaction() { return this.campaign.exists ? this.campaign.data.faction : 'gatos'; }
    /** Telón del diorama, quieto y atenuado, para las pantallas que son una hoja sobre el mundo. */
    dioramaBehind(faction = this.sceneFaction) {
      const ch = this.campaign.character;
      return { scene: 'diorama', faction, look: ch && ch.faction === faction ? ch.look : null, still: true };
    }
    /** Mueve el foco al botón siguiente (o anterior) de la pantalla abierta. Devuelve si lo movió. */
    moveFocus(step) {
      const list = [...$('#overlay').querySelectorAll('button:not(:disabled)')].filter((b) => b.offsetParent !== null);
      if (list.length < 2) return false; // con un solo botón (la Crónica, la ayuda) las flechas siguen desplazando la hoja
      const i = list.indexOf(document.activeElement);
      list[i < 0 ? 0 : (i + step + list.length) % list.length].focus();
      return true;
    }

    /** Elige qué suena según la pantalla y la partida: menú, la Rueda, o el tema del nivel con su intensidad. */
    syncMusic() {
      // De paso: con las oleadas en marcha y sin pausa, la pantalla del teléfono no se apaga (js/nativo.js).
      if (TD.nativo) TD.nativo.despierta(!!this.game && !this.game.finished && this.game.state !== 'build' && !this.screen);
      const m = TD.music;
      if (!m) return;
      const g = this.game;
      if (!g || g.finished || (this.screen && this.screen !== 'pause')) {
        m.play(this.screen === 'wheel' || this.screen === 'born' ? 'rueda' : 'menu', 0);
        return;
      }
      const th = TD.THEMES[g.level.theme] || {};
      let intensity = 0;
      if (g.state === 'wave' && this.screen !== 'pause') intensity = !g.nextWave || g.enemies.some((e) => e.def.boss) ? 2 : 1;
      m.play(th.music || g.level.faction, intensity);
    }

    paintAll(root = document) {
      for (const cv of root.querySelectorAll('canvas.avatar[data-look]')) {
        if (cv.dataset.unit && TD.towers[cv.dataset.unit]) TD.art.paintUnit(cv, TD.towers[cv.dataset.unit], Number(cv.dataset.level) || 0);
        else if (cv.dataset.pose === 'walk') TD.art.paintWalker(cv, cv.dataset.look, cv.dataset.enemy);
        else TD.art.paintPortrait(cv, cv.dataset.look, { base: cv.dataset.base || null, bust: cv.dataset.bust === '1' });
      }
      if (TD.menuArt) TD.menuArt.paint(root); // rótulo, viñetas de nivel y piezas de escenario
    }

    /** Las nueve oportunidades. En los menús son pixel art; en el HUD (icons = ICONS), los de trazo. */
    livesHTML(n, f, icons = PIX) {
      const icon = f.id === 'gatos' ? icons.paw : icons.star;
      let s = '';
      for (let i = 0; i < 9; i++) s += `<span class="life ${i < n ? '' : 'lost'}">${icon}</span>`;
      return s;
    }

    /** Retrato de cuerpo entero en su medallón dorado (40×40 píxeles de arte; el CSS lo amplía). */
    medal(look) { return `<span class="medal"><canvas class="avatar" width="40" height="40" data-look="${look}"></canvas></span>`; }
    /** Solo la cabeza, en un marco pequeño. */
    bust(look) { return `<span class="bust"><canvas class="avatar" width="24" height="24" data-look="${look}" data-bust="1"></canvas></span>`; }

    /** Ficha del personaje. kind: '' (normal), 'big' (retrato grande) o 'chip' (compacta, con busto). */
    characterCard(kind = '') {
      const ch = this.campaign.character, f = this.campaign.faction, lives = this.campaign.lives;
      return `<div class="char-card ${kind}">
        ${kind === 'chip' ? this.bust(ch.look) : this.medal(ch.look)}
        <div class="char-text">
          <div class="char-name">${esc(ch.name)}</div>
          <div class="char-sub">${esc(ch.article)} ${esc(ch.label)} · ${esc(f.clan)}</div>
          <div class="lives" role="img" aria-label="${lives} de 9 ${f.livesPlural}">${this.livesHTML(lives, f)}</div>
          <div class="char-sub char-count">${lives} ${lives === 1 ? f.livesWord : f.livesPlural} · encarnación ${this.campaign.data.incarnation}</div>
        </div></div>`;
    }

    showMenu() {
      const c = this.campaign;
      this.setFactionClass(c.exists ? c.data.faction : 'gatos');
      // Si se cerró el juego con la novena perdida, la Rueda tiene que girar antes de seguir.
      if (c.exists && c.lives <= 0) return this.showWheel();
      // Y si se cerró justo al ganar la guerra, primero se cuenta.
      if (c.exists && c.warPending()) return this.showWar();
      const fac = this.sceneFaction;
      // Las tiendas piden la política de privacidad a la vista dentro de la app. Donde la página no viaja
      // con el juego (lo dice js/nube.js), el enlace no sale.
      const priv = TD.nube && TD.nube.sinPaginas ? '' : '<a class="btn ghost" href="privacidad.html">Privacidad</a>';
      const body = c.exists
        ? `<div class="hoja menu-card">${this.characterCard()}</div>
          <div class="menu-actions">
            <button class="btn primary big" data-action="levels">Continuar</button>
            <button class="btn" data-action="chronicle">Crónica</button>
            <button class="btn" data-action="help">${lbl('Cómo se juega', 'Ayuda')}</button>
            <button class="btn ghost" data-action="confirm-reset">${lbl('Nueva partida', 'Nueva')}</button>
            ${priv}
          </div>`
        : `<div class="hoja menu-card"><p class="lead">Hace diez mil estaciones los Bípedos desaparecieron. Quedaron sus ruinas, sus latas que no se pudren y una guerra muy vieja: la de los gatos y los roedores.</p></div>
          <div class="menu-actions">
            <button class="btn primary big" data-action="new-game">${lbl('Empezar · tu primera vida', 'Empezar')}</button>
            <button class="btn${priv ? '' : ' wide'}" data-action="help">${lbl('Cómo se juega', 'Ayuda')}</button>
            ${priv}
          </div>`;
      // El título es un diorama vivo: el telón se pinta en js/menu-scenes.js y se acomoda alrededor de este tablero.
      this.setScreen('menu', `
        <header class="title-block">
          <h1 class="logo" aria-label="Nueve Vidas"><canvas data-art="logo" data-faction="${fac}" width="152" height="36"></canvas></h1>
          <p class="tagline">Gatos contra roedores en una tierra que evolucionó sin humanos</p>
        </header>
        <div class="menu-board">${body}</div>
        <p class="footnote">Un gato tiene nueve vidas. Un roedor, nueve milagros. Cuando se acaban, la Rueda gira y despiertas del otro lado.</p>`,
      { scene: 'diorama', faction: fac, look: c.exists ? c.character.look : null });
    }

    showConfirmReset() {
      this.setScreen('confirm', `<h2>¿Empezar de cero?</h2><p class="lead">Se borra la Crónica, el personaje actual y el progreso de los dos bandos. La Rueda no recuerda nada.</p>
        <div class="btn-row"><button class="btn danger" data-action="reset">Sí, borrar todo</button><button class="btn" data-action="menu" data-back>No, volver</button></div>`, this.dioramaBehind());
    }

    /** El mapa del territorio: cada nivel es una estación del sendero, con una viñeta de su tablero. */
    /** rowT y rowSlide: tamaño de casilla ya decidido para la fila, y si se desliza (segunda pasada, tras medir). */
    showLevels(rowT = 0, rowSlide = false) {
      const c = this.campaign;
      if (!c.exists) return this.showMenu();
      if (c.lives <= 0) return this.showWheel();
      if (c.warPending()) return this.showWar();
      const f = c.faction;
      this.setFactionClass(f.id);
      const levels = TD.levelsOf(f.id);
      // La estación donde está el personaje: el primer nivel abierto sin ganar (o el último, con la guerra hecha).
      let here = levels.findIndex((lv) => c.isUnlocked(lv) && !c.levelProgress(lv));
      if (here < 0) here = levels.length - 1;
      // El sendero se acomoda a la ventana: en zigzag a dos alturas si hay alto, en fila en un teléfono
      // apaisado y en dos columnas si la pantalla está de pie. Las viñetas miden lo que eso deja.
      const n = Math.max(1, levels.length);
      const z = TD.menuScenes ? TD.menuScenes.zoom() : 1, iw = innerWidth / z, ih = innerHeight / z; // en monitores grandes los menús van ampliados
      const mode = iw < ih ? 'col' : ih < 640 ? 'row' : 'zig';
      // Cada viñeta es el plano del nivel; `t` es lo que mide una casilla suya, en píxeles de arte.
      const fit = (wArt, hArt) => Math.max(3, Math.min(7, Math.floor((wArt - 8) / 18), Math.floor((hArt - 8) / 12)));
      let t, slide = false;
      // Con la guerra ganada el pie del mapa lleva un botón: en pantallas bajas las viñetas ceden un tamaño.
      const rowTop = Math.max(3, (ih < 340 ? 3 : ih < 400 ? 4 : 5) - (ih < 400 && c.isWarWon(f.id) ? 1 : 0));
      if (mode === 'zig') t = fit(Math.floor(Math.min(iw - 150, 1020) / ((n + 1) / 2) / 2) - 6, Math.floor(((ih - 250) / 2 - 100) / 2));
      else if (mode === 'row') {
        // En fila: el tamaño más grande con el que caben todas; si ni a 3 caben, la fila se desliza de lado.
        const room = iw - 68, wide = (k) => n * ((18 * k + 8) * 2 + 12) + 20;
        t = rowTop;
        while (t > 3 && wide(t) > room) t--;
        if (wide(t) > room) { t = Math.min(rowTop, 4); slide = true; }
        if (rowT) { t = rowT; slide = rowSlide; }
      }
      else t = fit(Math.floor((iw - 110) / 2 / 2), 999);
      const { w: vw, h: vh } = TD.menuArt ? TD.menuArt.vignetteSize(t) : { w: 18 * t + 8, h: 12 * t + 8 };
      const cards = levels.map((lv, i) => {
        const prog = c.levelProgress(lv), unlocked = c.isUnlocked(lv), now = i === here && unlocked;
        const paws = Array.from({ length: 5 }, (_, k) => `<span class="${k < (lv.difficulty || 1) ? 'on' : ''}">${PIX.paw}</span>`).join('');
        return `<button class="level-card station ${unlocked ? '' : 'locked'} ${prog ? 'won' : ''} ${now ? 'next' : ''}" style="--c:${i + 1}" ${unlocked ? `data-action="intro" data-level="${lv.id}"` : 'disabled title="Gana el nivel anterior para llegar hasta aquí"'}${now ? ' data-autofocus' : ''}>
          <span class="st-pic">
            <canvas class="art" data-art="vignette" data-level="${lv.id}" data-gold="${prog ? 1 : 0}" width="${vw}" height="${vh}" style="--w:${vw};--h:${vh}"></canvas>
            <span class="lc-num">${i + 1}</span>
            ${prog ? `<span class="st-stars stars" role="img" aria-label="Mejor resultado: ${prog.stars} de 3 estrellas" title="Mejor resultado">${starsHTML(prog.stars)}</span>` : ''}
            ${unlocked ? '' : `<span class="lock">${PIX.lock}</span>`}
            ${now ? `<canvas class="avatar st-token" width="36" height="30" data-look="${c.character.look}" data-pose="walk"></canvas>` : ''}
          </span>
          <span class="lc-body">
            <span class="lc-name">${esc(lv.name)}</span>
            <span class="lc-sub">${esc(lv.subtitle || '')}</span>
            <span class="lc-meta"><span class="paws" title="Dificultad">${paws}</span></span>
          </span></button>`;
      }).join('');
      this.setScreen('levels', `
        <header class="map-head">
          <div class="tablon map-title"><div class="kicker">${esc(f.campaignTitle)}</div><h2>${lbl(`Campaña de los ${esc(f.unitsWord.toLowerCase())}`, esc(f.unitsWord))}</h2></div>
          ${this.characterCard('chip')}
          <button class="btn ghost" data-action="menu" data-back>Menú</button>
        </header>
        <div class="hoja map-sheet">
          <div class="map-land ${mode}${slide ? ' slide' : ''}">
            <canvas class="map-trail" width="1" height="1" aria-hidden="true"></canvas>
            <div class="level-grid stations ${mode}${slide ? ' slide' : ''}" style="--sw:${vw * 2 + 12}px">${cards}</div>
          </div>
          ${levels.length ? '' : '<p class="hint">Este bando todavía no tiene niveles. Crea uno en js/levels/ (mira _plantilla.js).</p>'}
          <div class="map-note${c.isWarWon(f.id) ? ' won' : ''}">
            <p class="hint">${cap(f.livesPlural)} que no se recuperan entre niveles: cada enemigo que llega ${esc(f.baseTo)} gasta ${f.livesOne}. ${f.ninthAt}, la Rueda gira.</p>
            ${c.isWarWon(f.id) ? `<p class="hint">${esc(cap(f.clan))} ya ganó su guerra. Puedes seguir patrullando o dejar que la Rueda gire y vivir del otro lado.</p>
            <button class="btn" data-action="wheel" data-reason="choice" title="Empiezas una vida nueva en el otro bando, con nueve oportunidades">Dejar que la Rueda gire</button>` : ''}
            ${this.dev ? '<button class="btn ghost" data-action="switch-dev">[dev] Cambiar de bando</button>' : ''}
          </div>
        </div>`, this.dioramaBehind(f.id));
      // La cuenta de arriba no sabe de muescas ni de márgenes seguros. Si la fila se pasó por poco,
      // se vuelve a armar un tamaño más chica; si ni la más chica cabe, se desliza de lado.
      const sheet = $('#overlay .map-sheet');
      if (mode === 'row' && !slide && sheet && sheet.scrollWidth > sheet.clientWidth + 1) {
        const over = sheet.scrollWidth - sheet.clientWidth;
        if (t > 3 && over <= n * 36 * (t - 3)) return this.showLevels(t - 1);
        return this.showLevels(Math.min(rowTop, 4), true);
      }
      // En fila (teléfono) puede haber más estaciones que ancho: la que toca queda a la vista.
      const next = $('#overlay .station.next') || $('#overlay .station.won:last-of-type');
      if (next && next.scrollIntoView) next.scrollIntoView({ block: 'nearest', inline: 'center' });
    }

    showIntro(lv) {
      const f = TD.factions[lv.faction], c = this.campaign;
      if (c.exists && c.lives <= 0) return this.showWheel();
      this.setFactionClass(lv.faction);
      const chip = (canvas, name, desc) => `<div class="unit-chip" title="${esc(desc)}">${canvas}<span>${esc(name)}</span></div>`;
      const units = (lv.towers || TD.towerOrder.filter((id) => TD.towers[id].faction === lv.faction)).map((id) => TD.towers[id]).filter(Boolean)
        .map((t) => chip(`<canvas class="avatar" width="48" height="46" data-look="${t.look}" data-unit="${t.id}"></canvas>`, t.name, t.desc)).join('');
      const ids = [...new Set(lv.waves.flatMap((w) => (Array.isArray(w) ? w : w.groups).map((g) => g.enemy)))];
      const enemies = ids.map((id) => TD.enemies[id]).filter(Boolean)
        .map((e) => chip(`<canvas class="avatar" width="48" height="38" data-look="${e.look}" data-pose="walk" data-enemy="${e.id}"></canvas>`, e.name, e.desc)).join('');
      const echo = c.exists ? c.echoFor(lv) : null;
      const { w: pw, h: ph } = TD.menuArt ? TD.menuArt.vignetteSize(this.compact ? 3 : 7) : { w: 134, h: 92 };
      const coin = PIX[f.currencyIcon] || PIX.can;
      // La hoja tiene cuerpo y pie: el cuerpo se desliza si no cabe; el pie, con la cuenta y el botón, no tapa nada.
      this.setScreen('intro', `
        <div class="cuerpo">
          <div class="intro-head">
            <canvas class="art postal" data-art="vignette" data-level="${lv.id}" data-gold="${c.exists && c.levelProgress(lv) ? 1 : 0}" width="${pw}" height="${ph}" style="--w:${pw};--h:${ph}"></canvas>
            <div class="intro-title">
              <div class="kicker">${esc(lv.subtitle || '')}</div>
              <h2>${esc(lv.name)}</h2>
              <p class="lead">${esc(lv.intro || '')}</p>
            </div>
          </div>
          <div class="two-col">
            <div><h4>Tus ${esc(f.unitsWord.toLowerCase())}</h4><div class="chips">${units}</div></div>
            <div><h4>Qué viene</h4><div class="chips">${enemies}</div></div>
          </div>
          ${echo ? `<p class="echo-note"><canvas class="avatar" width="48" height="36" data-look="${echo.look}" data-pose="walk" data-enemy="eco"></canvas><span>Entre ellos viene alguien que conoces: <b>el eco de ${esc(echo.name)}</b>. Fuiste tú, en otra vida.</span></p>` : ''}
        </div>
        <div class="pie">
          <div class="counts" role="group" aria-label="${lv.waves.length} oleadas, ${c.lives} ${c.lives === 1 ? f.livesWord : f.livesPlural} en juego, empiezas con ${lv.startCans ?? 150} ${f.currency}">
            <span><b>${lv.waves.length}</b> oleadas</span>
            <span>${f.id === 'gatos' ? PIX.paw : PIX.star}<b>${c.lives}</b> <i class="l-largo">${c.lives === 1 ? f.livesWord : f.livesPlural}</i></span>
            <span>${coin}<b>${lv.startCans ?? 150}</b> <i class="l-largo">${esc(f.currency)}</i></span>
          </div>
          <div class="btn-row"><button class="btn ghost" data-action="levels" data-back>Volver</button><button class="btn primary big" data-action="play" data-level="${lv.id}">¡A defender!</button></div>
        </div>`,
      this.dioramaBehind(lv.faction));
    }

    showPause() {
      const q = this.renderer ? this.renderer.quality : TD.Renderer.loadQuality();
      const qb = (id, label) => `<button class="btn small ${q === id ? 'primary' : 'ghost'}" data-action="quality" data-q="${id}" aria-pressed="${q === id}">${label}</button>`;
      // Interruptores: madera si está puesto, papel si no. El color del bando queda para «Continuar» y la calidad elegida.
      const tog = (action, on, yes, no) => `<button class="btn small tog ${on ? 'on' : 'ghost'}" data-action="${action}" aria-pressed="${!!on}">${on ? yes : no}</button>`;
      const f = this.campaign.faction;
      // Al cambiar una opción la pantalla se vuelve a pintar: el foco se queda en el botón que se tocó.
      const act = this.screen === 'pause' ? document.activeElement : null;
      const keep = act && act.dataset && act.dataset.action ? `[data-action="${act.dataset.action}"]${act.dataset.q ? `[data-q="${act.dataset.q}"]` : ''}` : null;
      this.setScreen('pause', `<h2 class="sign">Pausa</h2>
        <div class="pause-grid">
          <div class="pause-main">
            ${this.characterCard()}
            <div class="btn-col"><button class="btn primary big" data-action="resume">Continuar</button><button class="btn" data-action="restart">${lbl('Reiniciar nivel', 'Reiniciar')}</button><button class="btn ghost" data-action="quit">${lbl('Salir a los niveles', 'Salir')}</button></div>
            <p class="hint">${cap(f.livesPlural)} ${f.lostVerb}s no vuelven al reiniciar: son del personaje, no del nivel.${this.touch ? ' ¿No oyes nada? Revisa el volumen y el interruptor de silencio del teléfono.' : ''}</p>
          </div>
          <div class="pause-opts">
            <div class="opt wide"><span class="opt-label">Efectos visuales</span><span class="seg">${qb('alto', 'Altos')}${qb('medio', 'Medios')}${qb('bajo', 'Bajos')}</span></div>
            <div class="opt"><span class="opt-label">Sonido</span>${tog('sound', TD.audio.enabled, 'Activado', 'Silenciado')}</div>
            <div class="opt"><span class="opt-label">Música</span>${tog('music', TD.music && TD.music.enabled, 'Activada', 'Silenciada')}</div>
            <div class="opt"><span class="opt-label">${lbl('Sacudida en los golpes', 'Sacudida')}</span>${tog('shake', TD.anim.settings.shake, 'Activada', 'Apagada')}</div>
            <p class="hint fine">Altos: sombras, luz, rayos y desenfoque. Medios: sin desenfoque. Bajos: lo mínimo, para equipos modestos. Si el juego va lento, baja solo.</p>
            ${this.touch ? '' : '<p class="hint fine">Atajos: 1-6 elegir unidad · clic colocar · clic derecho o Esc cancelar · Espacio enviar oleada · P pausa · U mejorar · X vender · M sonido · + / − velocidad</p>'}
          </div>
        </div>
        ${TD.nube && TD.nube.compartir ? TD.nube.compartir() : ''}`);
      const again = keep && $('#overlay').querySelector(keep);
      if (again) again.focus({ preventScroll: true });
    }

    showResult(res) {
      const g = this.game, f = this.campaign.faction, lv = this.level;
      const lost = this.livesAtLevelStart - g.lives;
      const next = this.campaign.nextLevel(lv);
      const buttons = res.firstWar
        ? '<button class="btn primary big" data-action="war">Continuar</button>'
        : `${next ? `<button class="btn primary big" data-action="intro" data-level="${next.id}">Siguiente nivel</button>` : ''}
           <button class="btn" data-action="intro" data-level="${lv.id}">Repetir</button>
           <button class="btn ghost" data-action="levels">Niveles</button>`;
      const lostWord = lost === 1 ? `${f.livesWord} ${f.lostVerb}` : `${f.livesPlural} ${f.lostVerb}s`;
      const num = (n) => `<b data-count="${n}">${n}</b>`;
      this.setScreen('result', `
        <div class="cuerpo">
          <div class="result-head">
            <h2 class="triunfo">¡Victoria!</h2>
            <div class="stars-big" role="img" aria-label="${res.stars} de 3 estrellas">${starsHTML(res.stars, true)}</div>
            <div class="kicker">${esc(lv.name)} · ${esc(f.baseDefended)}</div>
            ${lost === 0 ? `<p class="sello">Sin perder ni ${f.livesOne}</p>` : ''}
          </div>
          <div class="result-grid">
            <div class="result-data">
              <div class="stats-grid">
                <div>${num(lost)}<span>${lostWord}</span></div>
                <div>${num(g.stats.kills)}<span>bajas</span></div>
                <div>${num(g.stats.earned)}<span>${esc(f.currency)} ganadas</span></div>
                <div>${num(g.towers.length)}<span>${esc(f.unitsWord.toLowerCase())} en el campo</span></div>
              </div>
              ${g.stats.stolen > 0 ? `<p class="loot-line">${esc(cap(f.currency))} robadas <b>${g.stats.stolen}</b> · recuperadas <b>${g.stats.recovered}</b> · perdidas <b>${g.stats.escaped}</b></p>` : ''}
              ${this.characterCard()}
            </div>
            ${lv.outro ? `<p class="outro">${esc(lv.outro)}</p>` : ''}
          </div>
        </div>
        <div class="pie"><div class="btn-row">${buttons}</div></div>`);
      this.countUp($('#overlay'));
    }

    /** Las cifras de la victoria suben desde cero en unos pasos, como quien cuenta el botín. Con «menos
     *  movimiento» o sin temporizadores (pruebas), quedan puestas de entrada. */
    countUp(root) {
      const els = [...root.querySelectorAll('[data-count]')].filter((el) => Number(el.dataset.count) > 0);
      const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!els.length || calm) return;
      const STEPS = 9;
      let i = 0;
      for (const el of els) el.textContent = '0';
      const id = setInterval(() => {
        i++;
        const live = this.screen === 'result';
        for (const el of els) el.textContent = String(live && i < STEPS ? Math.round((Number(el.dataset.count) * i) / STEPS) : el.dataset.count);
        if (!live || i >= STEPS) clearInterval(id);
      }, 70);
    }

    showWheel() {
      const c = this.campaign, f = c.faction, ch = c.character;
      const last = [...c.data.chronicle].reverse().find((e) => e.kind === 'ninth');
      const text = last ? last.text : f.ninth(ch.name, this.level ? this.level.name : 'la batalla');
      const enemy = TD.factions[f.enemy], before = c.pastOf(f.enemy)[0];
      // Detrás gira la Rueda del molino: arriba queda quien se apagó; abajo, quien fuiste antes (si lo hubo).
      this.setScreen('wheel', `
        <div class="hoja stage-panel">
          <div class="cuerpo">
          <h1 class="title small">La Rueda gira</h1>
          <div class="char-card faded">
            ${this.medal(ch.look)}
            <div class="char-text"><div class="char-name">${esc(ch.name)}</div><div class="char-sub">${esc(ch.article)} ${esc(ch.label)} · ${esc(f.clan)}</div><div class="lives">${this.livesHTML(0, f)}</div></div>
          </div>
          <p class="lead">${esc(text)}</p>
          <p class="hint">Los ${esc(enemy.unitsWord.toLowerCase())} ganan esta guerra. Tu siguiente vida es del otro bando.</p>
          </div>
          <div class="pie"><div class="btn-row"><button class="btn primary big" data-action="wheel" data-reason="death">Despertar</button></div></div>
        </div>`, { scene: 'rueda', faction: f.id, top: ch.look, bottom: before ? before.look : null, lit: 0, dead: true });
    }

    showBorn(info) {
      const ch = info.character, f = TD.factions[ch.faction];
      this.setFactionClass(ch.faction);
      const before = info.old || this.campaign.pastOf(f.enemy)[0] || null;
      // La esfera de la Rueda da media vuelta y se encienden nueve faroles: las nueve oportunidades nuevas.
      this.setScreen('born', `
        <div class="hoja stage-panel">
          <div class="cuerpo">
          <div class="kicker">${info.first ? 'Tu primera vida' : `Encarnación ${this.campaign.data.incarnation}`}</div>
          <h2>${esc(ch.name)}</h2>
          <div class="char-card big">
            ${this.medal(ch.look)}
            <div class="char-text"><div class="char-sub">${esc(ch.article)} ${esc(ch.label)} · ${esc(f.clan)}</div><div class="lives">${this.livesHTML(9, f)}</div><div class="char-sub">9 ${f.livesPlural}</div></div>
          </div>
          <p class="lead">${esc(info.text)}</p>
          </div>
          <div class="pie"><div class="btn-row"><button class="btn primary big" data-action="levels">Continuar</button></div></div>
        </div>`, { scene: 'rueda', faction: ch.faction, top: ch.look, bottom: before ? before.look : null, lit: 9, dawn: true });
    }

    showWar() {
      const f = this.campaign.faction, ch = this.campaign.character;
      this.campaign.markWarShown();
      if (this.game && this.game.finished) this.dropGame();
      this.setScreen('war', `
        <div class="cuerpo">
          <div class="kicker">${esc(f.campaignTitle)}</div>
          <h2>${esc(cap(f.clan))} gana la guerra</h2>
          ${this.characterCard('big')}
          <p class="lead">${esc(f.warWon(ch.name))}</p>
        </div>
        <div class="pie"><div class="btn-row"><button class="btn primary big" data-action="levels">Seguir con ${esc(ch.name)}</button><button class="btn" data-action="wheel" data-reason="choice">${lbl('Dejar que la Rueda gire', 'Girar la Rueda')}</button></div></div>`,
      { scene: 'diorama', faction: f.id, look: ch.look, fiesta: true });
    }

    showChronicle() {
      const c = this.campaign;
      if (!c.exists) return this.showMenu();
      // Cada encarnación abre con el retrato de quien fuiste entonces.
      const lookOf = (inc) => { const p = c.data.past.find((x) => x.incarnation === inc); return p ? p.look : inc === c.data.incarnation ? c.character.look : null; };
      let html = '', inc = null;
      for (const e of c.data.chronicle) {
        if (e.incarnation !== inc) {
          if (inc !== null) html += '</div>';
          inc = e.incarnation;
          const f = TD.factions[e.faction] || c.faction, look = lookOf(inc);
          html += `<div class="chron-life faction-${f.id}"><h4 class="chron-inc">${look ? this.bust(look) : ''}<span>Encarnación ${inc} · ${esc(f.unitsWord)}</span></h4>`;
        }
        html += `<div class="chron-entry ${e.kind}"><span class="chron-ico"><i class="pxi pxi-c-${CHRON_KINDS.includes(e.kind) ? e.kind : 'born'}"></i></span><span>${esc(e.text)}</span></div>`;
      }
      if (inc !== null) html += '</div>';
      this.setScreen('chronicle', `
        <div class="screen-head"><h2>Crónica de la Rueda</h2><button class="btn ghost" data-action="menu" data-back>Volver</button></div>
        <div class="chronicle">${html || '<p class="hint">Todavía no hay nada escrito.</p>'}</div>`, this.dioramaBehind());
    }

    showHelp() {
      // Cada regla va con su dibujo, del bando que se está jugando.
      const cats = this.sceneFaction !== 'roedores';
      const av = (attrs, w = 48, h = 48) => `<canvas class="avatar" width="${w}" height="${h}" ${attrs}></canvas>`;
      const unit = (id) => av(`data-look="${TD.towers[id].look}" data-unit="${id}"`);
      const item = (pic, text) => `<div class="help-item"><div class="help-pic">${pic}</div><p>${text}</p></div>`;
      const keys = this.touch
        ? item(unit(cats ? 'maullador' : 'silbadora'), '<b>Con el dedo.</b> Elige una unidad y toca una casilla libre junto al camino: el primer toque muestra el alcance y el segundo la coloca. Toca la tarjeta otra vez para cancelar.')
        : item('<span class="keycaps"><kbd>1</kbd><kbd>U</kbd><kbd>X</kbd><kbd>P</kbd></span>', '<b>Atajos.</b> 1-6 elegir unidad · clic colocar · clic derecho o Esc cancelar · Espacio enviar oleada · P pausa · U mejorar · X vender · M sonido · + / − velocidad.');
      this.setScreen('help', `
        <div class="screen-head"><h2>Cómo se juega</h2><button class="btn ghost" data-action="menu" data-back>Volver</button></div>
        <div class="help">
          ${item(`<canvas class="art" data-art="prop" data-prop="${cats ? 'despensa' : 'granero'}" width="48" height="52" style="--w:48;--h:52"></canvas>`, '<b>Defiende la base.</b> Los enemigos entran por las madrigueras y siguen el camino hasta tu Despensa (si eres gato) o tu Granero (si eres roedor). Coloca unidades en las casillas libres junto al camino para detenerlos.')}
          ${item(`<span class="help-lives">${pxi('huella')}${pxi('huella')}${pxi('huella')}${pxi('milagro')}${pxi('milagro')}${pxi('milagro')}</span>`, '<b>Nueve oportunidades.</b> Un gato tiene nueve vidas; un roedor, nueve escapes milagrosos. Cada enemigo que llega a la base gasta una, y no se recuperan entre niveles. A la novena, la Rueda gira: el otro bando gana la guerra y despiertas como un personaje nuevo... del otro lado, con nueve oportunidades frescas.')}
          ${item(`<span class="help-coins">${pxi('lata')}${pxi('semilla')}</span>`, '<b>Economía.</b> Cada baja deja latas (o semillas). Completar una oleada da un bono, y adelantar la siguiente antes de que termine la cuenta regresiva da uno extra.')}
          ${item(unit(cats ? 'vigia' : 'hondera'), '<b>Unidades.</b> Cada bando tiene cinco: un tirador barato, un luchador cuerpo a cuerpo que detecta enemigos ocultos y rompe armaduras, uno de control que frena en área, uno de daño en área contra enjambres y un francotirador que ignora cualquier pellejo. Se mejoran dos veces y se pueden vender por el 70 %.')}
          ${item(unit(cats ? 'lince' : 'jerbo'), '<b>Prioridad.</b> Al seleccionar una unidad puedes elegir a quién apunta: al más adelantado, al más atrasado, al más fuerte, al más cercano o a los ladrones primero.')}
          ${item(av(`data-look="${cats ? 'chipmunk_loot' : 'bandit_loot'}" data-pose="walk"`, 48, 40), '<b>Ladrones.</b> Desde el capítulo 4 algunos enemigos no gastan oportunidades: llegan a tu base, roban 30 latas o semillas y vuelven por donde entraron, más lentos, con el saco a cuestas. Si los cazas antes de que salgan, lo robado vuelve. La entrada pasa a ser tu última línea.')}
          ${item(`<canvas class="art" data-art="prop" data-prop="${cats ? 'brasero' : 'fogata'}" width="48" height="52" style="--w:48;--h:52"></canvas>`, '<b>Frío.</b> Desde el capítulo 5 es invierno: lejos del fuego, tus unidades tardan hasta un segundo más entre ataque y ataque, y a las que disparan rápido es a las que más les pesa. Dan calor las hogueras del mapa y la Fogonera o la Atizadora, que no atacan. Al colocar, las casillas al calor se ven naranjas. Sobre el agua helada se construye, pero no prende fuego. Lemmings y monteses se sacuden la nieve sobre el primer fuego cuyo calor pisan y lo apagan ocho segundos; al rojo vivo (nivel 3), ya no.')}
          ${item(`<span class="eco">${av(`data-look="${cats ? 'rat' : 'tabby'}" data-pose="walk"`, 48, 40)}</span>`, '<b>Ecos.</b> Cuando ya viviste en el otro bando, tu vida anterior aparece una vez por nivel entre los enemigos, con su nombre. Es más dura que el resto. Derribarla queda escrito en la Crónica.')}
          ${keys}
        </div>`, this.dioramaBehind());
    }

    /* -------------------------------------------------------- la partida */
    startLevel(level) {
      if (this.campaign.exists && this.campaign.lives <= 0) return this.showWheel();
      this.level = level;
      this.touchTile = null;
      this.setFactionClass(level.faction);
      this.game = new TD.Game(level, { onEvent: (t, p, g) => this.handleEvent(t, p, g), lives: this.campaign.lives, echo: this.campaign.echoFor(level) });
      this.stealToastWave = -1; this.lastEscapeToast = 0;
      this.levelDeaths = [...(level.deaths || [])]; // los relatos propios del nivel se gastan antes que los del bando
      this.douseToastWave = -1; this.emberToastWave = -1; this.lastCrackle = -9; this.coldBuildToast = false; this._coldKey = null;
      this.renderer = new TD.Renderer(this.canvas, this.game);
      this.placing = null; this.selected = null; this.hover = null;
      this.livesAtLevelStart = this.game.lives;
      this._cans = null; this._lives = null; this._wave = null;
      this.setSpeed(1);
      $('#toasts').innerHTML = '';
      $('#hud-level').textContent = level.name;
      $('#hud-name').textContent = this.campaign.character.name;
      $('#stat-cans').title = cap(this.game.faction.currency);
      $('#cans-icon').innerHTML = ICONS[this.game.faction.currencyIcon] || ICONS.can;
      TD.art.paintPortrait($('#hud-avatar'), this.campaign.character.look, { bust: true });
      this.buildShop();
      this.refreshTowerPanel();
      this.refreshWavePanel();
      this.refreshCold();
      this.updateHUD();
      this.hideOverlay();
      this.fitCanvas();
      this.canvas.style.cursor = 'crosshair';
    }

    fitCanvas() {
      if (!this.renderer) return;
      const wrap = $('#canvas-wrap'), cs = getComputedStyle(wrap);
      const w = wrap.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const h = wrap.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      // En columna (ventanas altas) el alto del contenedor lo da el propio canvas: solo manda el ancho.
      // Aun así se le pone tope, para que debajo quepan el botón de la oleada y la tienda sin desplazar.
      const column = getComputedStyle($('#stage')).flexDirection === 'column';
      const room = globalThis.innerHeight - $('#hud').offsetHeight - (globalThis.innerWidth >= 600 ? 330 : 240); // lo que piden debajo la unidad elegida y la oleada
      this.renderer.fit(Math.max(200, w), column ? Math.max(240, room) : h > 160 ? h : 1e9);
      this.redraw = true; // cambiar de tamaño vacía el lienzo: hay que pintarlo aunque haya un menú abierto
    }

    togglePause() {
      if (!this.game) return;
      if (this.screen === 'pause') { this.hideOverlay(); return; }
      if (this.screen) return;
      if (this.game.finished) return;
      this.showPause();
    }

    setSpeed(n) {
      this.speed = n;
      for (const b of document.querySelectorAll('#speed button')) b.classList.toggle('active', Number(b.dataset.speed) === n);
      const one = $('#btn-speed'); // en el teléfono, un solo botón que va rotando
      one.textContent = `×${n}`; one.classList.toggle('fast', n > 1);
      one.setAttribute('aria-label', `Velocidad ×${n}`);
    }
    refreshSoundButton(on) { const b = $('#btn-sound'); b.textContent = on ? '♪ Sonido' : '♪ Silencio'; b.classList.toggle('off', !on); }

    setPlacing(def) {
      this.placing = def || null;
      this.touchTile = null;
      if (def) this.select(null);
      this.refreshShop();
      this.canvas.style.cursor = def ? 'copy' : 'crosshair';
    }
    cancelPlacing() { this.setPlacing(null); }
    select(t) { this.selected = t || null; this.refreshTowerPanel(); }
    /** ¿Diseño de teléfono (columna angosta a la derecha)? Las etiquetas largas se acortan. */
    get compact() { try { return matchMedia('(orientation: landscape) and (max-height: 540px), (orientation: landscape) and (max-width: 800px)').matches; } catch (e) { return false; } }
    /** ¿Se juega con el dedo? (para los textos de ayuda y el tamaño de los controles) */
    get touch() { try { return matchMedia('(pointer: coarse)').matches; } catch (e) { return false; } }

    clickTile(c, r) {
      const g = this.game;
      if (g.finished) return;
      if (this.placing) {
        const reason = g.buildReason(this.placing, c, r);
        if (reason) { TD.audio.play('error'); this.toast(reason, 'small', 1500); return; }
        g.build(this.placing, c, r);
        this.setPlacing(null);
        return;
      }
      this.select(g.towerAt(c, r));
    }

    startWave() {
      if (!this.game || this.screen) return;
      if (this.game.startNextWave(true)) this.refreshWavePanel();
    }

    /* ------------------------------------------------------------ tienda */
    buildShop() {
      const f = this.game.faction;
      $('#shop-title').textContent = f.unitsWord;
      $('#shop-hint').textContent = this.touch
        ? 'Elige una unidad y toca una casilla libre junto al camino: el primer toque muestra el alcance y el segundo la coloca. Toca la tarjeta otra vez para cancelar.'
        : 'Elige una unidad y haz clic en una casilla libre junto al camino. Para cancelar: clic derecho, Esc o la tarjeta otra vez.';
      const wrap = $('#shop-cards');
      wrap.innerHTML = '';
      for (const def of this.game.availableTowers) {
        const card = document.createElement('button');
        card.className = 'card';
        card.dataset.id = def.id;
        card.title = def.desc;
        card.innerHTML = `<canvas class="avatar" width="76" height="72" data-look="${def.look}" data-unit="${def.id}"></canvas>
          <div class="card-body"><div class="card-name">${esc(def.name)}</div><div class="card-role">${ROLE_LABEL[def.role] || ''}</div>
          <div class="card-cost">${ICONS[f.currencyIcon] || ICONS.can}<span>${def.cost}</span></div></div><span class="hotkey">${def.hotkey || ''}</span>`;
        card.addEventListener('click', () => { TD.audio.unlock(); this.setPlacing(this.placing === def ? null : def); });
        wrap.appendChild(card);
      }
      this.paintAll(wrap);
      this.refreshShop();
    }
    refreshShop() {
      if (!this.game) return;
      for (const card of $('#shop-cards').children) {
        const def = TD.towers[card.dataset.id];
        card.classList.toggle('disabled', this.game.cans < def.cost);
        card.classList.toggle('active', this.placing === def);
      }
    }

    /* ---------------------------------------------------- panel de unidad */
    refreshTowerPanel() {
      const panel = $('#tower-panel'), t = this.selected;
      const on = !!(t && this.game && this.game.towers.includes(t));
      document.body.classList.toggle('has-sel', on); // en el teléfono, la unidad elegida ocupa el lugar de la tienda
      if (!on) { panel.classList.add('hidden'); return; }
      panel.classList.remove('hidden');
      const st = t.stats;
      $('#tp-name').textContent = t.name;
      $('#tp-type').textContent = `${t.def.name} · nivel ${t.level + 1} de ${t.maxLevel + 1} · ${ROLE_LABEL[t.def.role] || ''}`;
      TD.art.paintUnit($('#tp-avatar'), t.def, t.level);
      const nx = t.canUpgrade ? t.def.levels[t.level + 1] : null;
      const f1 = TD.util.fmt1;
      const g = this.game, heat = t.isHeat, d = g.cold ? g.coldDelay : 0, tight = this.compact;
      const coldRate = `${f1(st.rate / (1 + st.rate * d))}/s`; // la cadencia que le queda lejos del fuego
      const rows = heat ? this.heatRows(t, nx) : [
        ['Daño', st.damage, nx && nx.damage],
        ['Alcance <small>casillas</small>', f1(st.range), nx && f1(nx.range)],
        // con frío, al lado va la cadencia fría; en el teléfono no cabe ahí y la dice la fila del calor
        [d > 0 && !tight ? `Cadencia <small>con frío ${coldRate}</small>` : 'Cadencia', `${f1(st.rate)}/s`, nx && `${f1(nx.rate)}/s`],
      ];
      if (g.cold && !heat) rows.push(['Calor', t.warm || !d ? 'Al calor' : tight ? `Tirita · ${coldRate}` : `Tirita: +${d === 0.5 ? '½' : f1(d)} s por ataque`, null, t.warm || !d ? 'warm' : 'cold']);
      if (st.splash) rows.push(['Área <small>casillas</small>', f1(st.splash), nx && f1(nx.splash)]);
      if (st.slow) rows.push(['Frena', `${Math.round(st.slow * 100)} % · ${f1(st.slowDuration)} s`, nx && `${Math.round(nx.slow * 100)} % · ${f1(nx.slowDuration)} s`]);
      if (t.def.pierce) rows.push(['Especial', 'Ignora la armadura', null, 'special']);
      if (t.def.detectsHidden) rows.push(['Especial', 'Detecta ocultos', null, 'special']);
      $('#tp-stats').innerHTML = rows.map(([k, v, n, cls]) => `<div class="tp-row${cls ? ' ' + cls : ''}"><span>${k}</span><b>${v}${n != null && String(n) !== String(v) ? ` <i class="next">→ ${n}</i>` : ''}</b></div>`).join('');
      $('#tp-targeting').parentElement.classList.toggle('hidden', heat); // la que da calor no apunta a nadie
      for (const b of $('#tp-targeting').children) {
        const on = b.dataset.v === t.targeting;
        b.classList.toggle('active', on); b.setAttribute('aria-pressed', on);
        if (on) $('#tp-targeting-name').textContent = b.dataset.name;
      }
      const up = $('#btn-upgrade');
      up.textContent = t.canUpgrade ? `Mejorar · ${t.upgradeCost}` : this.compact ? 'Máximo' : 'Nivel máximo';
      up.disabled = !t.canUpgrade || this.game.cans < t.upgradeCost;
      $('#btn-sell').textContent = this.compact ? `Vender +${t.sellValue}` : `Vender · +${t.sellValue}`;
      $('#tp-record').textContent = this.recordText(t);
    }
    recordText(t) { return t.isHeat ? 'No ataca: abriga a las que tiene cerca.' : `${plural(t.kills, 'baja', 'bajas')} · ${Math.round(t.damageDealt)} de daño`; }

    /** Filas del panel para una unidad de calor: hasta dónde abriga, a cuántas y si la nieve la apagó. */
    heatRows(t, nx) {
      const g = this.game, tight = this.compact; // en el teléfono cada fila cabe en una línea: va lo mismo, dicho más corto
      const count = (range) => { // casillas vecinas cuyo centro alcanza
        let n = 0; const k = Math.ceil(range);
        for (let r = -k; r <= k; r++) for (let c = -k; c <= k; c++) if ((c || r) && Math.hypot(c, r) * TD.TILE <= range * TD.TILE + 0.5) n++;
        return n;
      };
      const tiles = (range, next) => {
        const n = count(range);
        if (tight) return next ? String(n) : `${n} casillas`;
        return n === 8 ? 'las 8 de alrededor' : n === 20 ? '5×5 sin esquinas' : n === 24 ? '5×5' : `${n} casillas`;
      };
      const kept = g.towers.filter((o) => !o.isHeat && Math.hypot(o.x - t.x, o.y - t.y) <= t.rangePx + 0.5).length;
      const rows = [
        ['Calor', tiles(t.stats.range), nx && tiles(nx.range, true)],
        ['Abriga', plural(kept, 'unidad', 'unidades')],
      ];
      if (t.stats.ember) rows.push(['Especial', tight ? 'Al rojo vivo' : 'Al rojo vivo: la nieve no la apaga', null, 'special']);
      const left = Math.max(1, Math.ceil(t.dousedUntil - g.time));
      if (!t.lit) rows.push(['Estado', tight ? `Apagada · ${left} s` : `Apagada · vuelve en ${left} s`, null, 'cold']);
      return rows;
    }

    /** El chip del frío en la barra: solo en los niveles con frío; dice cuánto pesa ahora. */
    refreshCold() {
      const g = this.game, chip = $('#hud-cold');
      if (!chip || !g) return;
      chip.classList.toggle('hidden', !g.cold);
      document.body.classList.toggle('has-cold', !!g.cold); // en los teléfonos más chicos, la barra y la tienda se aprietan para que quepa todo
      if (!g.cold) return;
      const d = g.coldDelay;
      $('#hud-cold-n').textContent = d === 0.5 ? '+½' : `+${TD.util.fmt1(d)}`;
      chip.title = `Frío: lejos del fuego, tus unidades tardan ${d === 0.5 ? '½' : TD.util.fmt1(d)} s más entre ataque y ataque`;
    }

    /* ------------------------------------------------------- panel oleada */
    refreshWavePanel() {
      const g = this.game;
      if (!g) return;
      const nxt = g.nextWave, cur = g.waves[g.waveIndex];
      const show = nxt || cur;
      $('#wave-title').textContent = nxt
        ? (g.state === 'build' ? `Primera oleada de ${g.totalWaves}` : `Próxima oleada: ${nxt.index + 1} de ${g.totalWaves}`)
        : `Última oleada (${g.totalWaves} de ${g.totalWaves})`;
      const counts = {}, echoes = [];
      for (const grp of show.groups) {
        if (grp.extra && grp.extra.echo) echoes.push(grp.extra);
        else counts[grp.enemy] = (counts[grp.enemy] || 0) + grp.count;
      }
      const prev = $('#wave-preview');
      prev.innerHTML = Object.entries(counts).map(([id, n]) => {
        const e = TD.enemies[id];
        return `<div class="pv ${e.steals != null ? 'thief' : e.douses ? 'snow' : ''}" title="${esc(e.name)}: ${esc(e.desc)}"><canvas class="avatar" width="48" height="36" data-look="${e.look}" data-pose="walk" data-enemy="${id}"></canvas><b>×${n}</b></div>`;
      }).join('') + echoes.map((x) => `<div class="pv echo" title="${esc(x.label)}: alguien que fuiste. Si cruza, te cuesta una oportunidad."><canvas class="avatar" width="48" height="36" data-look="${x.look}" data-pose="walk" data-enemy="eco"></canvas><b>${esc(x.label)}</b></div>`).join('');
      this.paintAll(prev);
      $('#wave-text').textContent = show.text || '';
      this.refreshCountdown();
    }

    refreshCountdown() {
      const g = this.game;
      if (!g) return;
      const btn = $('#btn-wave'), fill = $('#countdown-fill');
      let label, disabled = false, width = '0%';
      if (g.state === 'build') label = this.compact ? 'Iniciar oleada' : 'Iniciar la primera oleada';
      else if (g.state === 'countdown') { label = `¡Enviar ya! +${plural(Math.ceil(g.countdown), g.faction.currencyOne, g.faction.currency)}`; width = `${(g.countdown / g.countdownTotal) * 100}%`; }
      else if (g.state === 'wave') { label = g.nextWave ? 'Oleada en curso…' : '¡Última oleada! Resiste.'; disabled = true; width = '100%'; }
      else { label = g.state === 'victory' ? 'Victoria' : 'Fin'; disabled = true; }
      if (btn.textContent !== label) btn.textContent = label;
      if (btn.disabled !== disabled) btn.disabled = disabled;
      if (fill.style.width !== width) fill.style.width = width;
    }

    updateHUD() {
      const g = this.game;
      if (!g) return;
      if (this._cans !== g.cans) { this._cans = g.cans; $('#hud-cans').textContent = g.cans; this.refreshShop(); if (this.selected) { const up = $('#btn-upgrade'); up.disabled = !this.selected.canUpgrade || g.cans < this.selected.upgradeCost; } }
      const wave = `${g.currentWaveNumber}/${g.totalWaves}`;
      if (this._wave !== wave) { this._wave = wave; $('#hud-wave').textContent = wave; }
      if (this._lives !== g.lives) {
        this._lives = g.lives;
        $('#hud-lives').innerHTML = this.livesHTML(g.lives, g.faction, ICONS);
        $('#hud-lives-n').innerHTML = `<span class="life">${g.faction.id === 'gatos' ? ICONS.paw : ICONS.star}</span><b>${g.lives}</b>`;
      }
      if (this.selected && this.game.towers.includes(this.selected)) {
        const t = this.selected;
        $('#tp-record').textContent = this.recordText(t);
        if (g.cold) { // el panel cuenta si está al calor, a cuántas abriga y cuánto le falta a un fuego apagado
          const key = t.isHeat ? `${t.lit ? 'on' : Math.ceil(t.dousedUntil - g.time)}|${g.towers.length}` : `${t.warm ? 1 : 0}|${g.coldDelay}`;
          if (this._coldKey !== key) { this._coldKey = key; this.refreshTowerPanel(); }
        }
      }
      this.refreshCountdown();
    }

    toast(text, kind = 'small', ms) {
      const box = $('#toasts');
      const t = document.createElement('div');
      t.className = `toast ${kind}`;
      t.textContent = text;
      box.appendChild(t);
      while (box.children.length > 2) box.removeChild(box.firstChild);
      const life = ms || (kind === 'death' ? 5500 : kind === 'wave' ? 4000 : 2200);
      setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 350); }, life);
    }

    /* ------------------------------------------------- eventos del juego */
    handleEvent(type, payload, game) {
      if (game !== this.game) return;
      if (TD.nativo) TD.nativo.golpe(type); // en la app, el teléfono vibra con los golpes que importan
      const au = TD.audio;
      switch (type) {
        case 'build':
          au.play('build'); this.refreshShop();
          // La primera que queda lejos del fuego en un nivel con frío: se avisa una vez qué le pasa.
          if (game.cold && game.coldDelay > 0 && !payload.isHeat && !payload.warm && !this.coldBuildToast) {
            this.coldBuildToast = true;
            this.toast(`${payload.name} está lejos del fuego: tardará ${coldWords(game.coldDelay)} más entre ataque y ataque.`, 'wave', 5200);
          }
          break;
        case 'upgrade': au.play('upgrade'); this.refreshTowerPanel(); break;
        case 'sell': au.play('sell'); this.select(null); break;
        case 'shoot': { const gear = (payload.def.art || {}).gear; au.play(gear === 'honda' ? 'snap' : gear === 'cerbatana' || gear === 'pajita' ? 'blow' : 'shoot'); break; }
        case 'lob': au.play('lob'); break;
        case 'splash': au.play('thud'); TD.anim.shake(2.4, 0.26, this.speed); TD.anim.freeze(0.06, this.speed); TD.anim.pow(game, payload.tx, payload.ty, payload.kind); break;
        case 'pounce': au.play('pounce'); break;
        case 'strike': au.play('slash'); TD.anim.shake(1.6, 0.16, this.speed); TD.anim.freeze(0.05, this.speed); TD.anim.pow(game, payload.leapX, payload.leapY, payload.def.faction === 'roedores' ? 'roedores' : 'gatos'); break;
        case 'hit': if (payload.kind === 'dardo') { au.play('pierce'); TD.anim.shake(1.2, 0.12, this.speed); } else au.play('hit'); break;
        case 'pulse': { const gear = (payload.def.art || {}).gear; au.play(gear === 'megafono' ? 'honk' : gear === 'silbato' ? 'whistle' : 'pulse'); break; }
        case 'kill': au.play('kill'); break;
        case 'summon': au.play('summon'); break;
        case 'bonus': au.play('bonus'); break;
        case 'waveStart': au.play('wave'); if (payload.text) this.toast(payload.text, 'wave'); this.refreshWavePanel(); this.syncMusic(); this.noteWatchers(game); break;
        case 'cold': this.onCold(payload, game); break;
        case 'douse': this.onDouse(payload, game); break;
        case 'stoke': if (game.time - this.lastCrackle >= 2) { this.lastCrackle = game.time; au.play('crackle'); } break;
        case 'waveClear': this.toast(`Oleada ${payload.wave.index + 1} completa: +${plural(payload.bonus, game.faction.currencyOne, game.faction.currency)}`, 'small'); this.refreshWavePanel(); this.syncMusic(); break;
        case 'spawn': if (payload.def.boss) this.syncMusic(); break;
        case 'leak': this.onLeak(payload); break;
        case 'steal': this.onSteal(payload); break;
        case 'escape': this.onEscape(payload); break;
        case 'recover': au.play('recover'); break;
        case 'echoKill': {
          const f = game.faction, text = f.echoKill(this.campaign.character.name, payload.echo.name);
          this.toast(text, 'wave', 6500);
          this.campaign.logOnce('echo', text, this.level.name);
          break;
        }
        case 'bossKill': {
          TD.anim.shake(3.2, 0.45); TD.anim.freeze(0.12, this.speed); TD.anim.pow(game, payload.x, payload.y, 'jefe'); TD.anim.thump(40);
          const text = `${cap(payload.def.fallName || payload.def.name)} cayó. ${payload.def.lastWords || ''}`.trim();
          this.toast(text, 'wave', 6500);
          this.campaign.logOnce('boss', text, this.level.name);
          this.syncMusic();
          break;
        }
        case 'victory': this.onVictory(); this.syncMusic(); break;
        case 'defeat': this.onDefeat(); this.syncMusic(); break;
        default: break;
      }
    }

    onSteal({ enemy, amount }) {
      TD.audio.play(amount > 0 ? 'steal' : 'error');
      const g = this.game, f = g.faction, d = enemy.def;
      // Un aviso por oleada; el resto se lee en los textos que flotan sobre la base.
      if (this.stealToastWave === g.waveIndex) return;
      this.stealToastWave = g.waveIndex;
      const who = `${cap(d.article || 'un')} ${d.name}`;
      this.toast(amount > 0
        ? `¡${who} se lleva ${plural(amount, f.currencyOne, f.currency)}! Que no ${f.exitPhrase}: si cae antes, lo robado vuelve.`
        : `${who} llegó ${f.baseTo}... y no encontró nada que robar.`, 'wave', 4500);
    }

    /** El frío cambió con la oleada: el chip lo dice siempre; el aviso, solo si la oleada no trae el suyo. */
    onCold({ delay, prev }, game) {
      this.refreshCold();
      this.refreshTowerPanel();
      const wave = game.waves[game.waveIndex];
      if (wave && wave.text) return;
      this.toast(delay > prev ? `El frío aprieta: lejos del fuego, ahora es ${coldWords(delay)} más entre ataque y ataque.`
        : delay > 0 ? `El frío afloja: lejos del fuego, ahora es ${coldWords(delay)} más.` : 'El frío da una tregua: por ahora nadie tirita.', 'wave', 5000);
    }

    /** Un enemigo se sacudió la nieve sobre un fuego. Suena siempre; el aviso, uno por oleada. */
    onDouse({ enemy, tower, resisted }, game) {
      TD.audio.play('hiss');
      if (this.selected === tower) this.refreshTowerPanel();
      const fire = tower.def.base === 'fogata' ? 'la fogata' : 'el brasero', d = enemy.def;
      if (resisted) {
        if (this.emberToastWave === game.waveIndex) return;
        this.emberToastWave = game.waveIndex;
        this.toast(`${cap(fire)} de ${tower.name} está al rojo vivo: la nieve se hizo vapor.`, 'small', 3600);
        return;
      }
      if (this.douseToastWave === game.waveIndex) return;
      this.douseToastWave = game.waveIndex;
      const secs = d.douses.time === 8 ? 'ocho segundos' : `${TD.util.fmt1(d.douses.time)} segundos`;
      this.toast(`¡${cap(d.article || 'un')} ${d.name.toLowerCase()} apagó ${fire} de ${tower.name}! Vuelve a prender en ${secs}.`, 'wave', 4500);
    }

    /** La primera oleada en que un perro se sienta a mirar queda en la Crónica. */
    noteWatchers(game) {
      const ws = this.level.watchers;
      if (!Array.isArray(ws) || !ws.length || game.currentWaveNumber < Math.min(...ws.map((w) => w.wave || 1))) return;
      const f = game.faction;
      this.campaign.logOnce('fieles', `En ${this.level.name}, unos perros se sentaron en la loma a mirar. No miraban la batalla: miraban ${f.id === 'gatos' ? 'las latas' : 'los sacos'}. Tenían la lengua afuera, como la cara de ${f.id === 'gatos' ? 'las latas' : 'los sacos'} del fondo.`, this.level.name);
    }

    onEscape({ amount }) {
      if (amount <= 0) return;
      TD.audio.play('leak');
      const g = this.game, f = g.faction;
      if (g.time - this.lastEscapeToast < 5) return;
      this.lastEscapeToast = g.time;
      this.toast(`Se escaparon con ${plural(amount, f.currencyOne, f.currency)}. ${f.escapedPhrase}`, 'small', 3200);
    }

    onLeak({ lost, echo }) {
      TD.audio.play('leak');
      TD.anim.shake(2.6, 0.35); TD.anim.thump(30);
      const f = this.campaign.faction;
      const entries = this.campaign.loseLives(lost, this.level.name, echo ? f.echoLeak(echo.name) : null, this.levelDeaths);
      // La primera oportunidad perdida en un nivel con frío: la Rueda se frena y aun así se vuelve.
      if (this.game.cold && entries.length && !entries.some((en) => en.ninth)) {
        this.campaign.logOnce('rueda', f.id === 'gatos'
          ? 'La Rueda gira cada noche más despacio y, aun así, volviste. En el Clan nadie sabe qué pensar.'
          : 'La Rueda gira cada noche más despacio y, aun así, hubo milagro. En la Colonia nadie sabe qué pensar.', this.level.name);
      }
      for (const en of entries) {
        if (en.ninth) continue; // la novena tiene pantalla propia
        this.toast(`${cap(f.livesWord)} ${en.k} de 9 ${f.lostVerb}: «${en.text}»`, 'death');
      }
    }

    onVictory() {
      TD.audio.play('victory');
      const g = this.game;
      this.cancelPlacing();
      const lost = this.livesAtLevelStart - g.lives;
      // Las vidas ya se guardaron una a una al perderlas (loseLives); aquí no se pisan.
      const res = this.campaign.completeLevel(this.level, lost, { stolen: g.stats.stolen, escaped: g.stats.escaped });
      setTimeout(() => { if (this.game === g) this.showResult(res); }, 1300);
    }

    onDefeat() {
      TD.audio.play('defeat');
      const g = this.game;
      this.cancelPlacing(); this.select(null);
      setTimeout(() => { if (this.game === g) this.showWheel(); }, 1800);
    }

    /* ------------------------------------------------------------- bucle */
    loop(ts) {
      requestAnimationFrame((t) => this.loop(t));
      const gap = this.lastTs ? ts - this.lastTs : 0; // milisegundos reales entre cuadros: con eso se mide si el equipo da abasto
      const dt = Math.min(0.05, Math.max(0, gap / 1000) || 0);
      this.lastTs = ts;
      if (!this.game || !this.renderer) return;
      // Detrás de un menú el tablero queda quieto: se dibuja una vez (y otra si cambió de tamaño) y no se gasta batería.
      if (this.screen) { if (this._under === this.screen && !this.redraw) return; this._under = this.screen; } else this._under = null;
      this.redraw = false;
      // Pausa de impacto: unas centésimas congeladas tras un golpe fuerte (la sacudida sigue).
      const still = this.screen || TD.anim.frozen();
      if (!still) for (let i = 0; i < this.speed; i++) this.game.update(dt);
      this.renderer.draw(still ? 0 : dt * this.speed, { hover: this.hover, placing: this.placing, selected: this.selected, confirm: !!(this.placing && this.touchTile && this.hover && this.hover.c === this.touchTile.c && this.hover.r === this.touchTile.r), under: !!this.screen }, still ? 0 : gap);
      this.updateHUD();
    }
  }

  TD.UI = UI;
})();
