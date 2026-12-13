/* Nueve Vidas · puente con la app nativa (Capacitor).
 * En el navegador no existe globalThis.Capacitor: este archivo no hace nada y
 * la página arranca igual que siempre. Dentro de la app de las tiendas:
 *  - guarda una copia de la partida y de los ajustes (claves nueveVidas.*) en
 *    el almacenamiento nativo, porque el sistema puede vaciar el del WebView
 *    cuando falta espacio, y la restaura al arrancar;
 *  - quita la pantalla de inicio cuando el menú ya está pintado;
 *  - avisa del botón Atrás de Android y de cuándo la app deja de verse;
 *  - hace vibrar el teléfono en los golpes que importan, con mesura.
 * Lo único que también sirve en la web es mantener la pantalla encendida
 * durante una oleada (despierta), porque eso es una API del navegador.
 *
 * El puente no conoce la interfaz: avisa (alAtras, alPausar, alReanudar, alRestaurar) y
 * js/main.js conecta esos avisos con TD.ui. Los plugins llegan como variables
 * globales que deja cada <script> de Capacitor (los inyecta
 * nueve-vidas-app/scripts/preparar-www.mjs). */
(function () {
  const TD = (globalThis.TD = globalThis.TD || {});
  const cap = globalThis.Capacitor;
  const doc = globalThis.document;
  const activo = !!(cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform());

  function plugin(global, nombre) {
    if (!activo) return null;
    const g = globalThis[global];
    return (g && g[nombre]) || (cap.Plugins && cap.Plugins[nombre]) || null;
  }
  const Prefs = plugin('capacitorPreferences', 'Preferences');
  const App = plugin('capacitorApp', 'App');
  const Splash = plugin('capacitorSplashScreen', 'SplashScreen');
  const Haptics = plugin('capacitorHaptics', 'Haptics');
  const Barras = plugin('capacitorExports', 'SystemBars');
  const Vela = plugin('capacitorKeepAwake', 'KeepAwake'); // opcional: @capacitor-community/keep-awake

  /** Llama a un plugin sin que un fallo del puente llegue al juego. */
  function pedir(p, metodo, datos) {
    try { return Promise.resolve(p[metodo](datos)).catch(() => undefined); } catch (e) { return Promise.resolve(undefined); }
  }
  const ahora = () => (globalThis.performance ? performance.now() : Date.now());

  /* --------------------------------------------- copia del guardado */
  const PREFIJO = 'nueveVidas.';
  const ESPERA = 3000; // ms. Si el puente no contesta al arrancar, se juega con lo que haya.
  const HECHO = Promise.resolve();
  const leer = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const escribir = (k, v) => { try { localStorage.setItem(k, v); return localStorage.getItem(k) === v; } catch (e) { return false; } };
  function locales() {
    const out = [];
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(PREFIJO)) out.push(k); } } catch (e) { /* sin almacenamiento */ }
    return out;
  }
  /** Cuándo se guardó una partida. Lo que no lleva fecha (los ajustes) vale 0. */
  const fecha = (s) => { try { return Number(JSON.parse(s).updated) || 0; } catch (e) { return 0; } };

  const copia = new Map(); // lo que se sabe que hay en el almacenamiento nativo
  const pend = new Map();  // lo que falta mandar: clave → { valor } o { borrar: true }
  let cola = HECHO, turno = null;
  function programar() {
    // Varios guardados en el mismo instante (perder una vida y anotarla en la Crónica) viajan una sola vez.
    if (!turno) turno = Promise.resolve().then(() => { turno = null; return vaciar(); });
    return turno;
  }
  function vaciar() {
    for (const [k, op] of pend) {
      // Una detrás de otra: un borrado nunca puede adelantarse al guardado anterior.
      cola = cola.then(() => (op.borrar ? Prefs.remove({ key: k }) : Prefs.set({ key: k, value: op.valor })))
        .then(() => { if (op.borrar) copia.delete(k); else copia.set(k, op.valor); }, () => {
          // Es un respaldo: lo que no llegó lo vuelve a mandar respaldar() al salir de la app. Un borrado
          // se deja anotado para eso, salvo que la clave ya vuelva a tener algo (una partida nueva).
          if (op.borrar && !pend.has(k) && leer(k) == null) pend.set(k, op);
        });
    }
    pend.clear();
    return cola;
  }

  /* ------------------------------------------------------- avisos */
  const oyentes = { atras: [], pausa: [], regreso: [], tarde: [] };
  const alta = (lista) => (fn) => { lista.push(fn); return () => { const i = lista.indexOf(fn); if (i >= 0) lista.splice(i, 1); }; };
  /** Llama a todos; devuelve true si alguno dijo que lo resolvió. */
  function avisar(lista) {
    let alguno = false;
    for (const fn of [...lista]) { try { if (fn()) alguno = true; } catch (e) { console.error(e); } }
    return alguno;
  }

  let fuera = false; // la app no se ve: otra app encima, una llamada, la pantalla bloqueada
  function seFue() {
    if (fuera) return;
    fuera = true;
    avisar(oyentes.pausa);
    soltar();
    nativo.respaldar(); // los ajustes que cambiaron viajan ahora, antes de que el sistema congele la app
  }
  function volvio() {
    if (!fuera) return;
    fuera = false;
    ocultarBarras(); // algunos Android las devuelven al regresar
    avisar(oyentes.regreso);
    encender();
  }
  /** Sin decir cuál, Capacitor oculta las dos: la de estado y la de navegación (igual que `hidden` en la configuración). */
  function ocultarBarras() { if (Barras) pedir(Barras, 'hide'); }
  /** Sin nada que cerrar en el juego, Atrás manda la app al fondo, como hace Android con cualquier otra. */
  function salir() {
    Promise.resolve().then(() => App.minimizeApp()).catch(() => App.exitApp()).catch(() => { /* sin salida: se queda donde está */ });
  }

  /* ----------------------------------------------------- vibración */
  const ESTILO = { leve: 'LIGHT', medio: 'MEDIUM', fuerte: 'HEAVY' };
  const AVISO = { exito: 'SUCCESS', aviso: 'WARNING', error: 'ERROR' };
  const FUERZA = { leve: 1, medio: 2, fuerte: 3, aviso: 2, exito: 3, error: 3 };
  /** Los eventos del juego que el jugador tiene que sentir en la mano: el estampón, la vida perdida,
   *  la caída de un jefe y la victoria. Los disparos y los zarpazos, no: serían un zumbido continuo. */
  const GOLPES = { splash: 'medio', leak: 'fuerte', bossKill: 'fuerte', victory: 'exito' };
  let ultima = { t: -1e9, f: 0 };

  /* ----------------------------------------------- pantalla encendida */
  // Durante una oleada nadie toca la pantalla y el teléfono la apagaría. Se le pide que no lo haga
  // solo mientras hay oleada; al terminar, al pausar o al salir, vuelve a su costumbre.
  let quiere = false, centinela = null, pidiendo = false, negada = false, velando = false, atento = false;
  function permitida() {
    if (negada) return false;
    // Una página incrustada sin permiso lo anotaría como error en la consola en cada intento.
    const pol = doc && (doc.permissionsPolicy || doc.featurePolicy);
    try { if (pol && typeof pol.allowsFeature === 'function' && !pol.allowsFeature('screen-wake-lock')) negada = true; } catch (e) { /* sin esa consulta */ }
    return !negada;
  }
  function liberar(c) { try { const p = c.release(); if (p && typeof p.catch === 'function') p.catch(() => {}); } catch (e) { /* ya estaba suelta */ } }
  function encender() {
    if (!quiere || fuera || (doc && doc.hidden)) return;
    if (Vela) { if (!velando) { velando = true; pedir(Vela, 'keepAwake'); } return; }
    const wl = globalThis.navigator && navigator.wakeLock;
    if (!wl || typeof wl.request !== 'function' || centinela || pidiendo || !permitida()) return;
    pidiendo = true;
    let p;
    try { p = wl.request('screen'); } catch (e) { p = Promise.reject(e); }
    Promise.resolve(p).then((c) => {
      pidiendo = false;
      if (!c) return;
      if (!quiere) { liberar(c); return; } // la oleada terminó antes de que el sistema contestara
      centinela = c;
      // El navegador la suelta por su cuenta si la página deja de verse: se anota para volver a pedirla.
      if (typeof c.addEventListener === 'function') c.addEventListener('release', () => { if (centinela === c) centinela = null; });
    }, (e) => {
      pidiendo = false;
      // Ahorro de batería, o no hay permiso: no se insiste en esta sesión.
      if (e && e.name === 'NotAllowedError' && !(doc && doc.hidden)) negada = true;
    });
  }
  function soltar() {
    if (centinela) { const c = centinela; centinela = null; liberar(c); }
    if (velando) { velando = false; pedir(Vela, 'allowSleep'); }
  }

  let quitada = false;

  const nativo = {
    /** true solo dentro de la app de iOS o Android. */
    activo,
    plataforma: activo && typeof cap.getPlatform === 'function' ? cap.getPlatform() : 'web',

    /** Al arrancar la app, antes de leer la campaña: lo que el WebView haya perdido vuelve desde la copia
     *  nativa, y si la copia es más nueva que lo que hay (el último guardado no llegó al disco) gana la copia.
     *  Resuelve con las claves restauradas. Nunca falla y nunca tarda más de ESPERA: si el teléfono contesta
     *  después, el juego ya arrancó, y entonces solo vuelve lo que siga faltando (y se avisa: alRestaurar). */
    preparar() {
      if (!Prefs) return Promise.resolve([]);
      let vencido = false, reloj = null;
      const trabajo = (async () => {
        const lista = await Prefs.keys();
        const claves = ((lista && lista.keys) || []).filter((k) => typeof k === 'string' && k.startsWith(PREFIJO));
        const valores = await Promise.all(claves.map((k) => Prefs.get({ key: k }).then((r) => (r ? r.value : null), () => null)));
        const vueltas = [];
        claves.forEach((k, i) => {
          const v = valores[i];
          if (typeof v !== 'string') return;
          copia.set(k, v);
          const local = leer(k);
          // Si el juego ya arrancó sin esperar (vencido), lo que está usando no se le cambia bajo los pies.
          if (local !== v && (local == null || (!vencido && fecha(v) > fecha(local))) && escribir(k, v)) vueltas.push(k);
        });
        nativo.respaldar(); // y al revés: lo que el WebView tiene y la copia no (o lo tiene más viejo)
        // Sin este aviso, un WebView vaciado más un teléfono lento dejarían al jugador ante «Empezar»,
        // y su primer guardado pisaría la partida que estaba en camino.
        if (vencido && vueltas.length) avisar(oyentes.tarde);
        return vueltas;
      })().catch(() => []);
      const limite = new Promise((res) => { reloj = setTimeout(() => { vencido = true; res([]); }, ESPERA); });
      return Promise.race([trabajo, limite]).then((r) => { clearTimeout(reloj); return r; });
    },

    /** Copia un valor recién guardado. La campaña la manda en cada guardado (js/campaign.js). */
    guardar(clave, valor) {
      if (!Prefs) return HECHO;
      valor = String(valor);
      if (!pend.has(clave) && copia.get(clave) === valor) return HECHO;
      pend.set(clave, { valor });
      return programar();
    },
    /** Borra la copia. Sin esto, «Nueva partida» resucitaría la partida anterior al volver a abrir la app. */
    borrar(clave) {
      if (!Prefs) return HECHO;
      pend.set(clave, { borrar: true });
      return programar();
    },
    /** Copia todo lo que cambió en las claves nueveVidas.* (los ajustes de sonido, música, calidad y
     *  sacudida no avisan cuando se guardan). Corre al arrancar y cada vez que la app deja de verse. */
    respaldar() {
      if (!Prefs) return HECHO;
      for (const k of locales()) {
        const v = leer(k);
        if (v != null && !pend.has(k) && copia.get(k) !== v) pend.set(k, { valor: v });
      }
      return pend.size ? programar() : cola;
    },

    /** El menú ya está en pantalla: se quita la pantalla de inicio. */
    listo() {
      if (!Splash || quitada) return;
      quitada = true;
      let hecho = false;
      const quitar = () => { if (!hecho) { hecho = true; pedir(Splash, 'hide', { fadeOutDuration: 200 }); } };
      // Dos cuadros: el primero lleva el menú al DOM, el segundo ya lo pintó. Sin destello entre medio.
      const raf = globalThis.requestAnimationFrame;
      if (raf) raf(() => raf(quitar));
      setTimeout(quitar, 300); // por si la vista no pinta cuadros mientras está tapada
    },

    /** Un golpe en la mano: 'leve' | 'medio' | 'fuerte', o un aviso: 'exito' | 'aviso' | 'error'.
     *  Devuelve true si vibró. Apagar «Sacudida en los golpes» apaga también esto. */
    vibrar(tipo = 'leve') {
      const f = FUERZA[tipo];
      if (!Haptics || !f || fuera) return false;
      if (TD.anim && TD.anim.settings && TD.anim.settings.shake === false) return false;
      // Con mesura: tres por segundo como mucho, salvo que llegue un golpe más fuerte que el anterior.
      const t = ahora(), hueco = t - ultima.t;
      if (hueco < 60 || (hueco < 320 && f <= ultima.f)) return false;
      ultima = { t, f };
      if (ESTILO[tipo]) pedir(Haptics, 'impact', { style: ESTILO[tipo] });
      else pedir(Haptics, 'notification', { type: AVISO[tipo] });
      return true;
    },
    /** Un evento del juego (los de TD.Game): vibra si es de los que importan. */
    golpe(evento) { const tipo = GOLPES[evento]; return tipo ? nativo.vibrar(tipo) : false; },

    /** La interfaz dice si hay una oleada corriendo: mientras la haya, la pantalla no se apaga. */
    despierta(si) {
      quiere = !!si;
      if (!quiere) { soltar(); return; }
      if (!atento && doc) { atento = true; doc.addEventListener('visibilitychange', () => { if (!doc.hidden) encender(); }); }
      encender();
    },

    /** Botón Atrás de Android. `fn` devuelve true si lo resolvió; si nadie lo hace, la app se va al fondo. */
    alAtras: alta(oyentes.atras),
    /** La app deja de verse (también con una llamada o el centro de control, que no ocultan la página). */
    alPausar: alta(oyentes.pausa),
    alReanudar: alta(oyentes.regreso),
    /** La copia llegó con el juego ya arrancado (ver preparar) y devolvió algo que faltaba. */
    alRestaurar: alta(oyentes.tarde),
  };
  TD.nativo = nativo;
  if (!activo) return;

  ocultarBarras();
  if (App) {
    const oir = (evento, fn) => { try { const r = App.addListener(evento, fn); if (r && typeof r.catch === 'function') r.catch(() => {}); } catch (e) { /* sin ese aviso */ } };
    // Con un oyente registrado, Capacitor deja de cerrar la app por su cuenta: hay que decidir aquí.
    oir('backButton', () => { if (!avisar(oyentes.atras)) salir(); });
    // iOS avisa primero que la app pierde el foco y Android que se detiene: con los dos se cubre todo.
    oir('pause', seFue);
    oir('resume', volvio);
    oir('appStateChange', (s) => { if (s && s.isActive === false) seFue(); else if (s && s.isActive) volvio(); });
  }
  // Si el juego no llega a pintar el menú (un error antes de arrancar), que no se quede para siempre
  // detrás de la pantalla de inicio.
  if (Splash) setTimeout(() => nativo.listo(), 8000);
})();
