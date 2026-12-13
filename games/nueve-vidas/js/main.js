/* Nueve Vidas · arranque. Valida el contenido y levanta la interfaz. */
(function () {
  const TD = globalThis.TD;
  const nat = TD.nativo; // puente con la app de las tiendas; en la web existe pero no hace nada

  // Compatibilidad: roundRect no existe en navegadores viejos.
  if (globalThis.CanvasRenderingContext2D && !CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
      const rr = Math.min(r, w / 2, h / 2);
      this.moveTo(x + rr, y);
      this.arcTo(x + w, y, x + w, y + h, rr); this.arcTo(x + w, y + h, x, y + h, rr);
      this.arcTo(x, y + h, x, y, rr); this.arcTo(x, y, x + w, y, rr);
      this.closePath();
    };
  }

  /** ¿Lo abrió alguien que está creando contenido? (desde el disco, o con ?dev / ?nivel=) */
  const taller = () => !(nat && nat.activo) && (location.protocol === 'file:' || /[?&](dev|nivel)(=|&|$)/.test(location.search));

  /** El juego no pudo arrancar. Quien lo ve es un jugador: se le dice qué puede hacer, no qué archivo falló. */
  function fatal(err) {
    console.error(err);
    const detalle = String(err && err.message ? err.message : err).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
    const ov = document.getElementById('overlay');
    ov.classList.remove('hidden');
    ov.innerHTML = `<section class="screen screen-fatal"><h2>La Rueda se atascó</h2>
      <p class="lead">El juego no pudo arrancar. No hiciste nada mal: algo se rompió por dentro.</p>
      <p class="hint">Vuelve a intentarlo. Si se repite, puedes borrar la partida guardada y empezar de cero: se pierden el personaje, el progreso y la Crónica.</p>
      ${taller() ? '<p class="hint">Si estás creando un nivel o una unidad, revisa el archivo que acabas de tocar. El mapa debe tener filas del mismo largo, una sola E, al menos una S y un camino de # que las una.</p>' : ''}
      <p class="hint">Detalle del error: ${detalle}</p>
      <div class="btn-row"><button class="btn primary" id="fatal-retry">Volver a intentar</button><button class="btn danger" id="fatal-reset">Borrar la partida guardada</button></div></section>`;
    let yendo = false;
    const recargar = () => { if (!yendo) { yendo = true; location.reload(); } };
    document.getElementById('fatal-retry').addEventListener('click', recargar);
    const borrar = document.getElementById('fatal-reset');
    let seguro = false;
    borrar.addEventListener('click', () => {
      // Dos toques: es lo único que no tiene vuelta atrás, y en una pantalla de error se toca de más.
      if (!seguro) { seguro = true; borrar.textContent = '¿Seguro? Toca otra vez para borrar todo'; return; }
      const clave = TD.Campaign ? TD.Campaign.KEY : 'nueveVidas.campaign.v1';
      try { localStorage.removeItem(clave); } catch (e) { /* sin almacenamiento */ }
      // En la app se espera a que se borre también la copia nativa: si no, volvería al recargar.
      if (nat && nat.activo) { nat.borrar(clave).then(recargar, recargar); setTimeout(recargar, 1500); } else recargar();
    });
    if (nat) nat.listo(); // en la app: que el aviso no quede tapado por la pantalla de inicio
  }

  /** Sonido, música y sacudida leen su ajuste al cargarse su archivo. Si la app restauró el
   *  almacenamiento después de eso, se vuelven a leer antes de pintar nada. */
  function releer() {
    const dato = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
    if (TD.audio) TD.audio.enabled = dato('nueveVidas.sound') !== '0';
    if (TD.music) TD.music.enabled = dato('nueveVidas.music') !== '0';
    const sacudida = dato('nueveVidas.shake');
    if (TD.anim && (sacudida === '0' || sacudida === '1')) TD.anim.settings.shake = sacudida === '1';
  }

  /** Arranca la interfaz. `hot` es lo que la página guardó antes de una recarga por una versión nueva
   *  (lo entrega js/nube.js donde existe; si no, un objeto vacío). */
  function start(hot) {
    try {
      // Lo que el registro rechazó mientras se cargaban los datos solo quedó en la consola: se muestra aquí.
      const rejected = TD.contentErrors || [];
      if (rejected.length) throw new Error(rejected[0] + (rejected.length > 1 ? ` (y ${rejected.length - 1} más, en la consola)` : ''));
      if (!TD.levels.length) throw new Error('No hay niveles cargados. Agrega los <script> de js/levels/ en index.html.');
      // Construir cada nivel una vez detecta mapas rotos o enemigos inexistentes antes de jugar.
      for (const lv of TD.levels) new TD.Game(lv);
      // Si la recarga trajo una partida más nueva que la del navegador, se usa esa.
      if (hot && hot.save && TD.Campaign) {
        const probe = new TD.Campaign();
        if (!probe.exists || (Number(hot.save.updated) || 0) > (Number(probe.data.updated) || 0)) probe.replaceData(hot.save);
      }
      TD.ui = new TD.UI();
      // Si se estaba jugando un nivel, se vuelve a su presentación para retomarlo enseguida.
      const lv = hot && hot.level && TD.levels.find((l) => l.id === hot.level);
      if (lv && TD.ui.campaign.exists && TD.ui.campaign.data.faction === lv.faction && TD.ui.campaign.lives > 0) TD.ui.showIntro(lv);
    } catch (err) {
      fatal(err);
      return;
    }
    const nube = TD.nube;
    if (nube) {
      // Si la página se recarga por una versión nueva, que vuelva a donde estaba.
      if (nube.recordar) nube.recordar(() => {
        const ui = TD.ui;
        return {
          save: ui && ui.campaign ? ui.campaign.data : null,
          level: ui && ui.game && !ui.game.finished && ui.level ? ui.level.id : null,
        };
      });
      nube.start();
    }
    if (nat && nat.activo) {
      // Dentro de la app, el teléfono avisa de cosas que una página no llega a ver.
      nat.alAtras(() => typeof TD.ui.atras === 'function' && TD.ui.atras());
      // Una llamada o el centro de control tapan el juego sin ocultar la página: pausa y silencio igual.
      nat.alPausar(() => { const ui = TD.ui; if (ui.game && !ui.screen) ui.togglePause(); TD.audio.suspend(); });
      // Al volver, el sonido regresa solo: dentro de la app no hace falta esperar un toque del jugador.
      nat.alReanudar(() => TD.audio.unlock());
      // El teléfono contestó tarde y el juego había arrancado sin partida: la que faltaba aparece ahora.
      nat.alRestaurar(() => { const ui = TD.ui; if (ui.campaign.exists) return; ui.campaign.load(); if (ui.campaign.exists && ui.screen === 'menu') ui.showMenu(); });
      nat.listo();
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    // Quien aloja la página puede devolverle lo de antes de una recarga (js/nube.js); si no, se arranca sin más.
    const arrancar = () => (TD.nube && TD.nube.alArrancar ? TD.nube.alArrancar(start) : start({}));
    // En la web no hay nada que esperar: se arranca en este mismo instante, como siempre.
    // En la app, primero vuelve lo que el WebView haya perdido; después se lee la campaña.
    if (nat && nat.activo) nat.preparar().then((vueltas) => { if (vueltas && vueltas.length) releer(); }).catch(() => {}).then(arrancar);
    else arrancar();
  });
})();
