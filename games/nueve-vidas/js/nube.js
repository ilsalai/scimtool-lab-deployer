/* Nueve Vidas · la partida en la nube (solo dentro de claude.ai).
 * Cuando la página corre como artefacto de claude.ai con la capacidad "db",
 * la partida también se guarda en un documento privado del jugador
 * (data/users/<id>/partida), así lo sigue entre el teléfono y la computadora.
 * Fuera de claude.ai no hace nada y manda el almacenamiento del navegador.
 * Todo lo que el juego sabe de claude.ai vive en este archivo: la app de las
 * tiendas se arma sin él (ver nueve-vidas-app/scripts/preparar-www.mjs).
 *
 * Reglas: nunca se escribe antes de la primera lectura confirmada; gana la
 * copia con el "updated" más nuevo; una escritura a la vez y solo si algo
 * cambió; si llega una copia más nueva en plena partida, se aplica al salir. */
(function () {
  const TD = (globalThis.TD = globalThis.TD || {});
  const MAX_BYTES = 200000; // los documentos tienen un tope de 256 KiB

  const nube = {
    status: 'local', // local | conectando | nube
    ref: null,
    ready: false,
    writing: false,
    pending: false,
    lastJson: null,
    deferred: undefined,
    timer: null,

    /** Recarga en caliente: claude.ai puede recargar la página por una versión nueva y devolverle lo que
     *  guardó antes. Llama a `fn` con eso (o con un objeto vacío) cuando la página ya puede arrancar. */
    alArrancar(fn) {
      const hot = globalThis.claude && globalThis.claude.hot;
      if (hot && typeof hot.ready === 'function') hot.ready(fn);
      else fn((hot && hot.data) || {});
    },
    /** Qué guardar para la próxima recarga en caliente: `fn` devuelve la foto del momento. */
    recordar(fn) {
      const hot = globalThis.claude && globalThis.claude.hot;
      if (hot && typeof hot.snapshot === 'function') hot.snapshot(fn);
    },

    /** Se llama una vez al arrancar. Si no hay claude.ai, base de datos o identidad, se queda en local. */
    async start() {
      const c = globalThis.claude;
      if (!c || typeof c.use !== 'function') return;
      let db = null, user = null, id = null;
      try { [db, user] = await Promise.all([c.use('db'), c.use('user')]); } catch (e) { return; }
      if (!db || !user) return;
      try { id = await user.id(); } catch (e) { id = null; }
      if (!id) return; // sin sesión no hay espacio privado: se juega igual, en local
      try { this.ref = db.doc('data/users/' + id + '/partida'); } catch (e) { this.ref = null; return; }
      this.status = 'conectando';
      this.unsub = this.ref.onSnapshot((snap) => this.onSnap(snap), () => { this.status = 'local'; this.ref = null; this.ready = false; });
      setInterval(() => this.applyDeferred(), 2000);
    },

    campaign() { return TD.ui && TD.ui.campaign; },
    inLevel() { const ui = TD.ui; return !!(ui && ui.game && !ui.game.finished); },

    onSnap(snap) {
      const md = snap.metadata || {};
      if (md.hasPendingWrites) return;          // eco de una escritura propia todavía sin confirmar
      if (!this.ready && md.fromCache) return;  // una copia vieja del dispositivo no cuenta como lectura
      const body = snap.exists ? snap.data() : null;
      const remoteUpdated = (body && Number(body.updated)) || 0;
      const camp = this.campaign();
      const local = camp && camp.data;
      const localUpdated = (local && Number(local.updated)) || 0;
      const first = !this.ready;
      this.ready = true;
      this.status = 'nube';
      if (body && remoteUpdated > localUpdated) this.adopt(body);
      else if (first && local && localUpdated > remoteUpdated) this.schedule(0);
    },

    /** Llegó una copia más nueva (de otro dispositivo o de antes). Si hay una partida en curso, espera. */
    adopt(body) {
      if (this.inLevel()) { this.deferred = body; return; }
      this.apply(body);
    },
    applyDeferred() {
      if (this.deferred === undefined || this.inLevel()) return;
      const body = this.deferred; this.deferred = undefined;
      const camp = this.campaign();
      const localUpdated = (camp && camp.data && Number(camp.data.updated)) || 0;
      if ((Number(body.updated) || 0) > localUpdated) this.apply(body);
    },
    apply(body) {
      const camp = this.campaign();
      if (!camp) return;
      camp.replaceData(body.save || null);
      this.lastJson = camp.data ? JSON.stringify(camp.data) : null;
      const ui = TD.ui;
      // si el jugador está en un menú, se redibuja con la partida que llegó
      if (ui && !ui.game && ui.screen && ui.screen !== 'pause') ui.showMenu();
    },

    /** La campaña acaba de guardarse en el navegador: se sube un momento después. */
    saved() { if (this.ref) this.schedule(1500); },
    schedule(ms) {
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.flush(), ms);
    },
    async flush() {
      if (!this.ready || !this.ref) return;
      if (this.writing) { this.pending = true; return; }
      const camp = this.campaign();
      if (!camp || !camp.data) return;
      let json = JSON.stringify(camp.data);
      if (json === this.lastJson) return;
      let save = JSON.parse(json);
      if (json.length > MAX_BYTES && Array.isArray(save.chronicle)) {
        // la Crónica completa queda en el navegador; en la nube viajan las entradas más recientes
        while (JSON.stringify(save).length > MAX_BYTES && save.chronicle.length > 50) save.chronicle.splice(0, 50);
      }
      this.writing = true;
      try {
        await this.ref.set({ v: 1, updated: Number(camp.data.updated) || Date.now(), save });
        this.lastJson = json;
      } catch (e) {
        if (e && e.code === 'unavailable') this.schedule(2500 + Math.random() * 2000); // reintento único y tranquilo
      } finally {
        this.writing = false;
        if (this.pending) { this.pending = false; this.schedule(400); }
      }
    },

    /** "Nueva partida": el borrado también tiene que llegar a los otros dispositivos. */
    async reset() {
      this.lastJson = null;
      if (!this.ready || !this.ref) return;
      clearTimeout(this.timer);
      try { await this.ref.set({ v: 1, updated: Date.now(), save: null }); } catch (e) { /* se reintenta con la próxima partida */ }
    },

    /** Publicado como artefacto, el juego es una sola página: privacidad.html no viaja con él. */
    get sinPaginas() { return !!globalThis.claude; },

    /** Fila «Compartir» de la pausa: solo existe donde la plataforma pone el botón. */
    compartir() {
      return globalThis.claude ? '<div class="btn-row quality"><span class="hint">Compartir</span><claude-share></claude-share></div>' : '';
    },
  };

  TD.nube = nube;
})();
