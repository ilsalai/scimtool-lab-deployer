/* Nueve Vidas · arranque. Valida el contenido y levanta la interfaz. */
(function () {
  const TD = globalThis.TD;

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

  function fatal(err) {
    console.error(err);
    const ov = document.getElementById('overlay');
    ov.classList.remove('hidden');
    ov.innerHTML = `<section class="screen"><h2>Hay un problema en el contenido del juego</h2>
      <p class="lead">${String(err && err.message ? err.message : err).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))}</p>
      <p class="hint">Revisa el archivo del nivel, de la unidad o del enemigo que acabas de tocar. El mapa debe tener filas del mismo largo, una sola E, al menos una S y un camino de # que las una.</p>
      <p class="hint">Si el problema viene de una partida guardada dañada, puedes borrarla y empezar de cero.</p>
      <div class="btn-row"><button class="btn danger" id="fatal-reset">Borrar partida guardada y recargar</button></div></section>`;
    const btn = document.getElementById('fatal-reset');
    if (btn) btn.addEventListener('click', () => {
      try { localStorage.removeItem(TD.Campaign ? TD.Campaign.KEY : 'nueveVidas.campaign.v1'); } catch (e) { /* sin almacenamiento */ }
      location.reload();
    });
  }

  /** Arranca la interfaz. `hot` es lo que la página guardó antes de una recarga por una versión nueva (solo en claude.ai). */
  function start(hot) {
    try {
      // Lo que el registro rechazó mientras se cargaban los datos solo quedó en la consola: se muestra aquí.
      const rejected = TD.contentErrors || [];
      if (rejected.length) throw new Error(rejected[0] + (rejected.length > 1 ? ` (y ${rejected.length - 1} más: están en la consola)` : ''));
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
    const claude = globalThis.claude;
    if (claude && claude.hot && typeof claude.hot.snapshot === 'function') {
      claude.hot.snapshot(() => {
        const ui = TD.ui;
        return {
          save: ui && ui.campaign ? ui.campaign.data : null,
          level: ui && ui.game && !ui.game.finished && ui.level ? ui.level.id : null,
        };
      });
    }
    if (TD.nube) TD.nube.start();
  }

  window.addEventListener('DOMContentLoaded', () => {
    const claude = globalThis.claude;
    const hot = claude && claude.hot;
    if (hot && typeof hot.ready === 'function') hot.ready(start);
    else start((hot && hot.data) || {});
  });
})();
