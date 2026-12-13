# Nueve Vidas en App Store y Google Play: plan de publicación

*Versión revisada del 13 de diciembre de 2026. Escrito para quien nunca ha publicado una app.*

**Cómo leer este documento.**

- Las fechas, versiones y reglas se comprobaron el 13 de diciembre de 2026 con búsqueda web y leyendo las páginas oficiales. Cada dato importante lleva su fuente, y la lista completa está al final.
- Lo de Capacitor se comprobó además dentro de los paquetes de npm (`@capacitor/core`, `cli`, `ios` y `android` 9.2.0, y los plugins 9.0.x): plantillas, opciones y nombres de API.
- Lo del juego se comprobó en el código, en el commit `699b436` del 13 de diciembre. Hay trabajo sin confirmar en curso sobre la interfaz: revisa que los nombres de archivos y funciones sigan igual antes de cambiar nada.
- Lo marcado **(a confirmar)** no está en una fuente oficial o cambia seguido. Revísalo en la consola de la tienda antes de depender de ello.
- Este plan no modifica nada del repositorio: los fragmentos de código son propuestas.

---

## 0. Resumen en una página

- **Cómo se empaqueta.** Con **Capacitor 9** para iOS y Android, en una carpeta hermana: `games/nueve-vidas-app/`. Capacitor 9.0.0 salió el 30 de noviembre de 2026; la versión más reciente es la 9.2.0, del 11 de diciembre ([npm](https://www.npmjs.com/package/@capacitor/core)). El juego sigue teniendo una sola fuente, `games/nueve-vidas/`: un script copia sus archivos a `www/` y Capacitor los mete dentro de la app. La versión web (GitHub Pages y el artefacto de claude.ai) sigue igual.
- **Qué ya está hecho en el juego** (commit `699b436`):
  - Diseño horizontal de teléfono en fila (tablero y panel lateral). La columna queda solo para ventanas altas o casi cuadradas. En vertical, el teléfono pide girarse.
  - Zonas seguras en `#app`, botones táctiles más grandes y nada de selección de texto ni menú al mantener pulsado.
  - Pausa y silencio al ocultarse la página, tablero quieto detrás de los menús, calidad "media" y ampliación máxima ×3 en pantallas táctiles.
- **Qué falta** (detalle en la sección 7):
  - Copia del guardado en el almacenamiento nativo.
  - El puente con la app (`js/nativo.js`): botón Atrás de Android, pausa con el evento nativo y pantalla de inicio.
  - La política de privacidad dentro del juego.
  - Ayuda táctil en "Cómo se juega", un mensaje de error para jugadores y zonas seguras en las pantallas superpuestas.
  - Los proyectos nativos: orientación, íconos y manifiesto de privacidad.
- **Cuentas y costo.**
  - Apple Developer Program: 99 USD al año.
  - Google Play: 25 USD una sola vez.
  - Para iOS hace falta una **Mac con Apple silicon**: Xcode 27 solo se instala y funciona en esas Macs, y pide macOS Tahoe 26.6 o posterior ([notas de Xcode 27](https://developer.apple.com/documentation/xcode-release-notes/xcode-27-release-notes)).
  - Para depurar en un iPhone con Xcode 27, el iPhone debe tener iOS 17 o posterior.
  - Para Google hace falta un teléfono Android físico, sin *root* y con Android 10 o posterior, para verificar la cuenta personal.
- **Plazos realistas.**
  - App Store: de 2 a 3 semanas desde que empiezas.
  - Google Play: de 4 a 6 semanas. Una cuenta personal nueva tiene que hacer una prueba cerrada con al menos 12 personas durante 14 días seguidos antes de poder publicar.
- **Privacidad.** Hoy el juego no envía nada fuera del dispositivo. En las dos tiendas se declara "no se recopilan datos". Las dos exigen una política de privacidad publicada **y** un enlace a ella dentro de la app, aunque no recopiles nada.
- **Edad.** En Apple, la violencia caricaturesca "infrecuente" da **9+** y la "frecuente" da **13+**. En un tower defense se pelea todo el tiempo: decide con honestidad. En Google, el cuestionario IARC probablemente dé PEGI 7 y ESRB E o E10+ (a confirmar al llenarlo).
- **Los cuatro riesgos mayores.**
  - Que el revisor de Apple lo vea como "una web empaquetada" (directriz 4.2).
  - El iPad: Apple empuja a soportar todas las orientaciones y ventanas de cualquier tamaño.
  - Perder partidas si solo se guardan en `localStorage`.
  - Si cobras, eres "comerciante": las dos tiendas publican tu dirección y teléfono (secciones 4 y 6).

### Qué cambió en 2026 y te afecta

- **Apple, herramientas.**
  - Desde el 28 de abril de 2026, lo que se sube a App Store Connect tiene que estar compilado con Xcode 26 o posterior y el SDK de iOS 26.
  - Desde el 9 de septiembre de 2026, las apps deben tener como mínimo iOS 13 ([Apple: requisitos](https://developer.apple.com/news/upcoming-requirements/)).
  - Xcode 27 solo funciona en Macs con Apple silicon ([notas de Xcode 27](https://developer.apple.com/documentation/xcode-release-notes/xcode-27-release-notes)).
- **Apple, edades.** Las clasificaciones ahora son 4+, 9+, 13+, 16+ y 18+. Responder el cuestionario nuevo es obligatorio desde el 31 de enero de 2026 ([Apple: requisitos](https://developer.apple.com/news/upcoming-requirements/)).
- **Apple, iPhone Duo.**
  - El iPhone plegable está a la venta desde el 23 de octubre de 2026. Xcode 27.1 trae el soporte ([Apple](https://developer.apple.com/news/?id=kkphp5qo)).
  - **Desde abril de 2027 harán falta capturas de iPhone Duo.** La noticia dice "todas las apps y juegos que se envíen". La página de especificaciones lo limita a las apps compiladas con el SDK de iOS 27.1 o posterior ([capturas](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications)). Con Capacitor 9 compilarás con ese SDK, así que cuenta con ello.
- **Apple, SDK de iOS 27.**
  - La pantalla de inicio (*launch screen*) es obligatoria. Sin ella, la subida falla con el error ITMS-90870 ([TN3208](https://developer.apple.com/documentation/technotes/tn3208-preparing-your-apps-launch-screen-to-meet-app-store-requirements)).
  - `UIRequiresFullScreen` ya no impide que el sistema cambie el tamaño de la ventana, ni en iPad ni en iPhone ([TN3192](https://developer.apple.com/documentation/technotes/tn3192-migrating-your-app-from-the-deprecated-uirequiresfullscreen-key)).
- **Apple, leyes de edad.** En Utah (desde el 6 de mayo de 2026) y Luisiana (desde el 1 de julio de 2026), Apple comparte la franja de edad con las apps que la piden mediante la API Declared Age Range. La ley de Texas está suspendida por un juez. Apple presenta la API como una herramienta, no como una obligación general ([Apple](https://developer.apple.com/news?id=f5zj08ey)).
- **Google, versión de Android.** Desde el 31 de agosto de 2026, las apps nuevas y las actualizaciones deben apuntar a Android 16, es decir, API 36. Había prórroga hasta el 1 de noviembre ([Android](https://developer.android.com/google/play/requirements/target-sdk)).
- **Google, compras.** Si vendes algo, desde la misma fecha necesitas la Play Billing Library 8 o posterior ([Android](https://developer.android.com/google/play/billing/deprecation-faq)).
- **Google, comisiones.** Hay una estructura nueva: entró en el Espacio Económico Europeo, el Reino Unido y Estados Unidos el 30 de junio de 2026, y llega al resto del mundo a más tardar el 30 de septiembre de 2027 ([blog de Android](https://android-developers.googleblog.com/2026/03/a-new-era-for-choice-and-openness.html)).
- **Google, comerciante (DSA).** Toda cuenta nueva declara al crearse si es comerciante. Las cuentas que ya existen tienen hasta el 1 de febrero de 2027. Desde el 1 de marzo de 2027, Google muestra en todo el mundo los datos de contacto de los comerciantes, incluidos la dirección y el teléfono de las cuentas individuales ([Google](https://support.google.com/googleplay/android-developer/answer/17594752?hl=en)).
- **Google, 16 KB.** Desde el 1 de febrero de 2027, Play rechaza actualizaciones que no soporten páginas de memoria de 16 KB. Solo afecta si la app trae código nativo `.so`. Los paquetes de Capacitor 9 no traen ninguno; lo revisé ([Android](https://developer.android.com/guide/practices/page-sizes)).
- **Android 17, orientación.** En pantallas de 600 dp o más, las apps que apuntan a API 37 ya no pueden fijar la orientación ni el tamaño. Los juegos marcados con `android:appCategory="game"` quedan exentos ([Android 17](https://developer.android.com/about/versions/17/changes/ff-restrictions-ignored)).
- **Android, verificación de desarrolladores.** Si publicas en Google Play, quedas registrado automáticamente. La exigencia empezó el 30 de septiembre de 2026 en Brasil, Indonesia, Singapur y Tailandia, y será global en 2027 ([Android](https://developer.android.com/developer-verification/guides)).
- **Capacitor 9.**
  - Pide Node 24, Xcode 27, iOS 16, Android Studio 2026.1.4, minSdk 26 y targetSdk 37 ([Capacitor](https://capacitorjs.com/docs/updating/9-0)).
  - La app de iOS arranca desde SwiftUI y ya no usa `Main.storyboard`. `LaunchScreen.storyboard` se queda.
  - El valor por defecto de `SystemBars.insetsHandling` en Android pasó de `css` a `native`, que ya no inyecta las variables `--safe-area-inset-*`.
  - CocoaPods trunk pasó a solo lectura el 2 de diciembre de 2026. Capacitor crea los proyectos de iOS con Swift Package Manager por defecto (lo revisé en el CLI 9.2.0).

---

## 1. Empaquetado

### 1.1 Opciones

| Opción | iOS | Android | Cómo funciona | A favor | En contra |
|---|---|---|---|---|---|
| **Capacitor** (recomendado) | Sí, con WKWebView | Sí, con el WebView del sistema | Los archivos del juego van dentro de la app; abre sin red | Un solo envoltorio para las dos tiendas. Plugins oficiales para guardado nativo, botón Atrás, pantalla de inicio y vibración. Funciona con HTML y JS sin compilar. | Para iOS hace falta una Mac. Agrega una carpeta con dos proyectos nativos. |
| TWA (Trusted Web Activity, con Bubblewrap o PWABuilder) | No | Sí, abre en Chrome | Muestra tu web publicada a pantalla completa | La app pesa muy poco. Si actualizas la web, la app cambia sin pasar por revisión. | Solo sirve para Android. Exige una PWA instalable con *service worker* que funcione sin conexión ([Chrome](https://developer.chrome.com/docs/android/trusted-web-activity/), [web.dev](https://web.dev/articles/using-a-pwa-in-your-android-app)). El archivo `/.well-known/assetlinks.json` tiene que estar en la raíz del dominio: con GitHub Pages solo se puede desde el repositorio `<usuario>.github.io` o con un dominio propio. La partida vive en el almacenamiento de Chrome. |
| Cordova | Sí | Sí | Igual que Capacitor | Conocido y estable | Menos movimiento que Capacitor |
| Tauri 2 (móvil) | Sí | Sí | Igual que Capacitor | Binarios pequeños | Necesita la cadena de herramientas de Rust; demasiado para una primera publicación |

### 1.2 Por qué Capacitor para este juego

1. **Una sola herramienta para las dos tiendas.** Con TWA seguirías necesitando otra cosa para iOS.
2. **El juego va completo dentro del binario.** Abre en modo avión y no descarga código. Eso ayuda con las directrices 4.2 ("más que un sitio web reempaquetado") y 2.5.2 ("no descargar código") de Apple ([directrices](https://developer.apple.com/app-store/review/guidelines/)).
3. **Hay almacenamiento nativo.** La documentación de Capacitor dice que `localStorage` "debe considerarse transitorio" y que el sistema puede reclamarlo si el dispositivo se queda sin espacio. Recomienda Preferences ([guía de almacenamiento](https://capacitorjs.com/docs/guides/storage)).
4. **No obliga a usar un empaquetador.** El núcleo (`@capacitor/core/dist/capacitor.js`) y cada plugin (`dist/plugin.js`) traen una versión lista para cargarse con `<script>`. Cada una define una variable global: `capacitorExports`, `capacitorPreferences`, `capacitorApp`, `capacitorSplashScreen` y `capacitorHaptics`. Lo revisé en los paquetes 9.x.
5. **La versión web no se toca.** Lo nativo vive en otra carpeta.

### 1.3 ¿Capacitor 9 u 8?

| | **Capacitor 9** (recomendado) | Capacitor 8 (alternativa) |
|---|---|---|
| Estado al 13 de diciembre de 2026 | Estable desde el 30 de noviembre; la más reciente es la 9.2.0 | 8.7.1, todavía con arreglos |
| Node | 24 o posterior | 22 o posterior |
| Xcode | 27 o posterior (solo Macs con Apple silicon) | 26 o posterior |
| iOS mínimo | 16 | 15 |
| Android Studio | 2026.1.4 o posterior | Otter 2025.2.1 o posterior |
| minSdk / targetSdk | 26 / 37 | 24 / 36 |

Fuentes: [Capacitor 9](https://capacitorjs.com/docs/updating/9-0), [Capacitor 8](https://capacitorjs.com/docs/v8/updating/8-0) y [npm](https://www.npmjs.com/package/@capacitor/core).

Usa la 9, salvo que solo tengas una Mac Intel. Ventajas:

- Ya apunta a Android 17.
- Usa Xcode 27. Si compilas con Xcode 26 o anterior, en iPhone Duo la app no ocupa el espacio bajo la barra de estado y la cámara ([Apple](https://developer.apple.com/documentation/technologyoverviews/preparing-your-app-for-iphone-duo)).
- No tendrás que migrar en 2027.

**Con una Mac Intel:** Capacitor 8 y Xcode 26 todavía sirven para subir hoy. Apple suele subir el SDK mínimo cada abril; si sigue el patrón, en 2027 pedirá el de iOS 27 y necesitarás Apple silicon (a confirmar).

Los plugins oficiales que usa este plan ya están en 9.0.x: `app`, `preferences`, `splash-screen`, `haptics`, `share` y `filesystem`.

### 1.4 Cómo encaja con la carpeta actual

```
games/
├── nueve-vidas/                  ← el juego: única fuente, sigue siendo la versión web
│   ├── index.html, css/, js/ …
│   ├── js/nativo.js              ← NUEVO: puente con la app; en la web no hace nada
│   ├── privacidad.html           ← NUEVO: política de privacidad (también la sirve GitHub Pages)
│   └── tools/                    ← no viaja a la app
└── nueve-vidas-app/              ← NUEVO: envoltorio nativo
    ├── package.json              ← las dependencias de Capacitor viven solo aquí
    ├── capacitor.config.json
    ├── scripts/preparar-www.mjs  ← copia el juego a www/ y le agrega Capacitor
    ├── assets/                   ← fuentes de íconos y pantallas de inicio (sección 3)
    ├── www/                      ← GENERADO (en .gitignore)
    ├── android/                  ← proyecto de Android Studio (se versiona)
    └── ios/                      ← proyecto de Xcode (se versiona)
```

Agrega esto al `.gitignore` de la raíz. Las llaves y los perfiles **nunca** se suben al repositorio, y GitHub Pages publica todo el repositorio:

```gitignore
games/nueve-vidas-app/node_modules/
games/nueve-vidas-app/www/
*.jks
*.keystore
keystore.properties
*.p8
*.p12
*.mobileprovision
```

El proyecto de iOS que genera Capacitor 9 apunta a `node_modules/@capacitor/ios`. Antes de abrirlo en Xcode, ejecuta `npm install` en `games/nueve-vidas-app/`.

### 1.5 Paso a paso, con los comandos mínimos

Lo que necesitas instalar:

- Node 24.
- Android Studio 2026.1.4 o posterior, que funciona en Windows, macOS o Linux.
- En la Mac: Xcode 27 y luego `xcode-select --install`.

```bash
# 1) Crear el envoltorio (una sola vez)
mkdir -p games/nueve-vidas-app/scripts && cd games/nueve-vidas-app
npm init -y
npm install @capacitor/core@^9 @capacitor/app@^9 @capacitor/preferences@^9 \
            @capacitor/splash-screen@^9 @capacitor/haptics@^9
npm install -D @capacitor/cli@^9 @capacitor/assets@^4
npx cap init "Nueve Vidas" io.github.TU_USUARIO.nuevevidas --web-dir www

# 2) Copiar el juego a www/ (cada vez que cambie el juego)
node scripts/preparar-www.mjs

# 3) Crear los proyectos nativos (una sola vez)
npx cap add android
npx cap add ios                      # en macOS; crea un proyecto con Swift Package Manager

# 4) Íconos y pantallas de inicio a partir de assets/ (sección 3)
npx capacitor-assets generate --ios --android

# 5) Sincronizar y abrir
npx cap sync
npx cap run android                  # instala en un teléfono conectado por USB
npx cap open ios                     # abre Xcode; elige tu iPhone y pulsa Run
```

Atajos recomendados para el `package.json` del envoltorio:

```json
"scripts": {
  "www": "node scripts/preparar-www.mjs",
  "sync": "npm run www && npx cap sync",
  "android": "npm run sync && npx cap run android",
  "ios": "npm run sync && npx cap open ios"
}
```

Fuentes: [configuración del entorno](https://capacitorjs.com/docs/v8/getting-started/environment-setup) y [guía de íconos](https://capacitorjs.com/docs/guides/splash-screens-and-icons). Esta última indica que con npm 12 hay que usar `@capacitor/assets` 4.0.0 o posterior.

- **El identificador (`appId`) es para siempre.** Es el *bundle ID* en Apple y el nombre de paquete en Google, y ninguno se puede cambiar después de publicar.
  - Usa al revés un dominio que controles. Si no tienes uno, usa `io.github.<tu-usuario>.nuevevidas`.
  - Solo minúsculas, números y puntos. Cada parte empieza con una letra. Sin guiones, porque Android no los acepta, y sin guiones bajos, porque Apple no los acepta. Si tu usuario lleva guion, quítalo.
- **El día a día.**
  1. Cambias el juego en `games/nueve-vidas` y lo pruebas en el navegador, como hoy.
  2. Ejecutas `npm run android` o `npm run ios`.
  3. Para depurar en iOS usas Safari → Desarrollo. En Android usas `chrome://inspect`. En las compilaciones de desarrollo la inspección viene activada ([configuración](https://capacitorjs.com/docs/config)).

### 1.6 El script que copia el juego (`games/nueve-vidas-app/scripts/preparar-www.mjs`)

```js
/* Nueve Vidas · copia el juego a www/ para empaquetarlo con Capacitor.
 * Lee de games/nueve-vidas y escribe en games/nueve-vidas-app/www: el original no cambia. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const app = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const juego = path.join(app, '..', 'nueve-vidas');
const www = path.join(app, 'www');

// 1. Solo lo que el juego necesita (sin tools/ ni .md).
fs.rmSync(www, { recursive: true, force: true });
fs.mkdirSync(www, { recursive: true });
for (const item of ['css', 'js', 'fonts', 'privacidad.html']) {
  const src = path.join(juego, item);
  if (fs.existsSync(src)) fs.cpSync(src, path.join(www, item), { recursive: true });
}

// 2. Nada se pide a internet: la app tiene que abrir en modo avión.
const conRed = [];
const revisar = (p) => {
  if (!fs.existsSync(p)) return;
  if (fs.statSync(p).isDirectory()) return fs.readdirSync(p).forEach((n) => revisar(path.join(p, n)));
  if (/\.(js|css)$/.test(p) && /https?:\/\//.test(fs.readFileSync(p, 'utf8'))) conRed.push(path.relative(www, p));
};
revisar(path.join(www, 'js'));
revisar(path.join(www, 'css'));
if (conRed.length) throw new Error('Estos archivos piden algo a internet: ' + conRed.join(', '));

// 3. Capacitor sin empaquetador: núcleo y plugins en su versión para <script>.
const vendor = [
  ['capacitor.js', '@capacitor/core/dist/capacitor.js'],          // global capacitorExports
  ['app.js', '@capacitor/app/dist/plugin.js'],                      // capacitorApp.App
  ['preferences.js', '@capacitor/preferences/dist/plugin.js'],      // capacitorPreferences.Preferences
  ['splash-screen.js', '@capacitor/splash-screen/dist/plugin.js'],  // capacitorSplashScreen.SplashScreen
  ['haptics.js', '@capacitor/haptics/dist/plugin.js'],              // capacitorHaptics.Haptics
];
fs.mkdirSync(path.join(www, 'vendor'));
for (const [dst, src] of vendor) fs.copyFileSync(path.join(app, 'node_modules', src), path.join(www, 'vendor', dst));

// 4. index.html de la app: sin el botón de compartir de claude.ai, sin zoom
//    y con Capacitor cargado antes que el juego.
let html = fs.readFileSync(path.join(juego, 'index.html'), 'utf8');
html = html.replace(/<claude-share><\/claude-share>\s*/g, '');
html = html.replace(/<meta name="viewport"[^>]*>/,
  '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, user-scalable=no">');
if (/(src|href)="https?:/.test(html)) throw new Error('index.html pide algo a internet');
const tags = vendor.map(([f]) => `<script src="vendor/${f}"></script>`).join('\n');
html = html.replace(/<script /, `${tags}\n<script `);
fs.writeFileSync(path.join(www, 'index.html'), html);
console.log('www/ listo:', fs.readdirSync(www).join(', '));
```

Al 13 de diciembre de 2026, `index.html`, `css/` y `js/` no contienen ninguna dirección `http`; lo revisé con `grep`. La web ya declara `viewport-fit=cover` desde el commit `699b436`; el script solo agrega `user-scalable=no` en la copia de la app.

### 1.7 `capacitor.config.json`

```json
{
  "appId": "io.github.TU_USUARIO.nuevevidas",
  "appName": "Nueve Vidas",
  "webDir": "www",
  "backgroundColor": "#15201a",
  "ios": { "scrollEnabled": false },
  "plugins": {
    "SplashScreen": { "launchAutoHide": false, "backgroundColor": "#15201a", "showSpinner": false },
    "SystemBars": { "insetsHandling": "css", "style": "DARK", "hidden": true }
  }
}
```

- **`backgroundColor`** usa el mismo verde oscuro del juego (`--bg`), para que no se vea un destello blanco al abrir.
- **`ios.scrollEnabled: false`** quita el rebote de página web. Comprueba en el dispositivo que la Crónica, que tiene scroll propio, siga desplazándose (a confirmar). `ios.contentInset` ya vale `never` por defecto.
- **SystemBars** viene dentro de `@capacitor/core`; no se instala aparte ([SystemBars](https://capacitorjs.com/docs/apis/system-bars)).
  - **`insetsHandling: "css"`** inyecta en Android las variables `--safe-area-inset-*` con los valores correctos. En Capacitor 9 hay que pedirlo: el valor por defecto, `native`, ya no las inyecta. Con WebView anteriores a Chromium 140, Capacitor rellena el borde por su cuenta.
  - **`hidden: true`** oculta la barra de estado y la de navegación al arrancar. Lo revisé en el código de Android: oculta todas las barras del sistema.
  - Capacitor no cambia el comportamiento de Android al deslizar desde el borde: las barras reaparecen y se quedan. Para que se escondan solas (modo inmersivo), agrega en `MainActivity` una línea nativa con `setSystemBarsBehavior(BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE)` (a confirmar en el dispositivo).
  - En iOS, SystemBars necesita `UIViewControllerBasedStatusBarAppearance = YES`. La plantilla de Capacitor 9 ya lo trae.
- **No cambies nunca `server.iosScheme`, `server.androidScheme` ni `server.hostname`.** Los valores por defecto son `capacitor`, `https` y `localhost` ([configuración](https://capacitorjs.com/docs/config)). El `localStorage` pertenece a ese origen: si lo cambias, la partida anterior queda inaccesible.

### 1.8 `js/nativo.js` y los ganchos en el juego

Este archivo va **en el juego**, cargado en `index.html` justo después de `js/util.js`. En la web y en claude.ai no existe `window.Capacitor`, así que no hace nada. `tools/artefacto.mjs` toma cada `<script src>` de `index.html` y lo publicará junto a los demás sin efecto.

```js
/* Nueve Vidas · puente con la app nativa (Capacitor). En la web no hace nada. */
(function () {
  const TD = (globalThis.TD = globalThis.TD || {});
  const cap = globalThis.Capacitor;
  const activo = !!(cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform());
  const plugin = (g, n) => (activo && globalThis[g] && globalThis[g][n]) || null;
  const Prefs = plugin('capacitorPreferences', 'Preferences');
  const App = plugin('capacitorApp', 'App');
  const Splash = plugin('capacitorSplashScreen', 'SplashScreen');
  const Haptics = plugin('capacitorHaptics', 'Haptics');
  const PREFIJO = 'nueveVidas.';
  const actualizado = (s) => { try { return Number(JSON.parse(s).updated) || 0; } catch (e) { return 0; } };
  let splashFuera = false;

  TD.nativo = {
    activo,
    plataforma: activo ? cap.getPlatform() : 'web',
    /** Al arrancar: cada clave del juego que el WebView perdió, o cuya copia nativa es más nueva, se restaura. */
    async preparar() {
      if (!Prefs) return;
      let claves = [];
      try { ({ keys: claves } = await Prefs.keys()); } catch (e) { return; }
      for (const k of claves) {
        if (!k.startsWith(PREFIJO)) continue;
        try {
          const { value } = await Prefs.get({ key: k });
          if (value == null) continue;
          let local = null;
          try { local = localStorage.getItem(k); } catch (e) { /* sin almacenamiento */ }
          if (local == null || actualizado(value) > actualizado(local)) localStorage.setItem(k, value);
        } catch (e) { /* se juega con lo que haya */ }
      }
    },
    guardar(k, v) { if (Prefs) Prefs.set({ key: k, value: String(v) }).catch(() => {}); },
    borrar(k) { if (Prefs) Prefs.remove({ key: k }).catch(() => {}); },
    /** Quita la pantalla de inicio. Se llama con el menú pintado y también desde fatal(). */
    listo() { if (Splash && !splashFuera) { splashFuera = true; Splash.hide().catch(() => {}); } },
    /** Golpe corto: 'LIGHT' | 'MEDIUM' | 'HEAVY'. Quien la llame debe respetar el ajuste del jugador. */
    vibrar(estilo = 'LIGHT') { if (Haptics) Haptics.impact({ style: estilo }).catch(() => {}); },
  };

  if (!activo) return;
  // Red de seguridad: si el arranque falla antes de llamar a listo(), la app no se queda tapada.
  setTimeout(() => TD.nativo.listo(), 5000);
  if (App) {
    App.addListener('backButton', () => {
      const ui = TD.ui;
      if (ui && typeof ui.atras === 'function' && ui.atras()) return; // la interfaz lo resolvió
      App.minimizeApp();                                            // en el menú principal: al inicio del teléfono
    });
    // Capacitor no pausa el WebView en segundo plano (lo revisé en Bridge.java): se pausa el juego aquí también.
    App.addListener('pause', () => {
      const ui = TD.ui;
      if (ui && ui.game && !ui.game.finished && !ui.screen) ui.showPause();
      if (TD.audio && TD.audio.suspend) TD.audio.suspend();
    });
  }
})();
```

Hay que conectar el puente en cuatro sitios:

1. **Almacenamiento con copia nativa.** En `js/util.js`, crea `TD.store`. Úsalo en todos los sitios que hoy llaman a `localStorage`: `campaign.js` (su objeto `storage`), `audio.js`, `music.js`, `render.js`, `anim.js` (el ajuste de sacudida) y el borrado de emergencia de `main.js`.
   ```js
   TD.store = {
     get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
     set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* sin almacenamiento */ } if (TD.nativo) TD.nativo.guardar(k, v); },
     del(k) { try { localStorage.removeItem(k); } catch (e) { /* idem */ } if (TD.nativo) TD.nativo.borrar(k); },
   };
   ```
   - "Nueva partida" y el borrado de `fatal()` tienen que llamar a `del`. Si no, la copia nativa resucitaría la partida borrada, o la partida dañada, la próxima vez que se abra la app.
   - `preparar()` restaura todas las claves que empiezan con `nueveVidas.`. Así no hay que acordarse de agregar a una lista las claves nuevas. Hoy son `campaign.v1`, `sound`, `music`, `quality` y `shake`.
2. **Arranque en `js/main.js`.** El *listener* de `DOMContentLoaded` pasa a ser `async`. Antes del arranque de hoy, que se queda igual, espera la restauración:
   ```js
   if (TD.nativo && TD.nativo.activo) {
     await TD.nativo.preparar();
     // audio.js, music.js y anim.js leen su preferencia al cargarse: se vuelven a leer por si se restauró
     TD.audio.enabled = TD.store.get('nueveVidas.sound') !== '0';
     if (TD.music) TD.music.enabled = TD.store.get('nueveVidas.music') !== '0';
     const sacudida = TD.store.get('nueveVidas.shake');
     if (TD.anim && (sacudida === '0' || sacudida === '1')) TD.anim.settings.shake = sacudida === '1';
   }
   ```
   - Al final de `start()`, cuando ya existe el menú: `requestAnimationFrame(() => TD.nativo && TD.nativo.listo())`.
   - En `fatal()`: `if (TD.nativo) TD.nativo.listo()`. Con `launchAutoHide: false`, si no lo haces, un error al arrancar dejaría la pantalla de inicio tapando el mensaje.
3. **Botón Atrás.** En `js/ui.js`, un método `atras()` que devuelve `true` si resolvió la pulsación:
   - partida en curso sin pantalla abierta → pausa;
   - `pause` → continuar;
   - `intro` o `result` → niveles;
   - `levels`, `chronicle`, `help` o `confirm` → menú;
   - `wheel`, `born` o `war` → no hace nada, porque son relatos que se cierran con su propio botón;
   - menú principal → `false`, y `nativo.js` manda la app al inicio del teléfono.

   Mientras haya un *listener* de `backButton`, Capacitor desactiva el comportamiento por defecto ([App](https://capacitorjs.com/docs/apis/app)). El plugin usa `OnBackPressedCallback`, compatible con el gesto Atrás predictivo de Android 16 (lo revisé en el paquete 9.0.2).
4. **Segundo plano.** `js/ui.js` ya pausa y silencia con `visibilitychange` (commit `699b436`). El evento `pause` de `nativo.js` cubre el caso de Android, donde Capacitor no pausa el WebView.

### 1.9 Firmar, compilar y subir

**Android:**

```bash
# Una vez: tu llave de subida. Guárdala FUERA del repositorio y respáldala junto con su contraseña.
keytool -genkeypair -v -keystore ~/llaves/nueve-vidas-subida.jks -alias subida \
        -keyalg RSA -keysize 2048 -validity 10000

# En cada versión: sube versionCode (un entero) y versionName en android/app/build.gradle. Luego:
npx cap build android --androidreleasetype AAB \
  --keystorepath ~/llaves/nueve-vidas-subida.jks --keystorealias subida \
  --keystorepass "$CLAVE_KS" --keystorealiaspass "$CLAVE_ALIAS"
```

- Puedes hacerlo también desde Android Studio: *Build → Generate Signed App Bundle*. Para la primera vez es más fácil.
- Las opciones de `cap build` están en la [documentación de Capacitor](https://capacitorjs.com/docs/cli/commands/build); las comprobé en el CLI 9.2.0.
- Google Play usa *Play App Signing*: Google guarda la llave de firma de la app y tú guardas la de subida. Si pierdes la de subida, el dueño de la cuenta puede pedir que se restablezca desde Play Console ([Android](https://developer.android.com/studio/publish/app-signing)).
- No escribas las contraseñas en el comando. Usa variables de entorno o el asistente de Android Studio.

**iOS, en Xcode:**

1. En *App → Signing & Capabilities*, elige tu *Team* y escribe el *Bundle Identifier*, que es el mismo `appId`.
2. Sube la *Version* (`MARKETING_VERSION`) cuando publiques una versión nueva, y el *Build* (`CURRENT_PROJECT_VERSION`) en cada subida.
3. *Product → Archive*, y en el *Organizer*: *Distribute App → App Store Connect → Upload*.
4. La compilación aparece en TestFlight después de unos minutos de procesamiento.

### 1.10 Qué no se rompe

- **GitHub Pages** sigue sirviendo `games/nueve-vidas/` igual.
- **`tools/artefacto.mjs`** (claude.ai) publica `js/nativo.js` sin efecto, y `js/nube.js` sigue funcionando solo dentro de claude.ai.
- **`tools/simulate.js`, `smoke.mjs` y `galeria.mjs`** no cambian.
- **En la app,** `js/nube.js` no hace nada porque no existe `globalThis.claude`. Se puede dejar.

---

## 2. Requisitos de Apple y Google que afectan a un juego web empaquetado

### 2.1 Funcionalidad mínima: que no parezca una página web

- **Apple 4.2:** la app debe tener "funciones, contenido e interfaz que la eleven por encima de un sitio web reempaquetado" y ofrecer "entretenimiento duradero" ([directrices](https://developer.apple.com/app-store/review/guidelines/)).
  - Un juego completo, sin conexión y con campaña debería cumplir.
  - Lo que hace dudar al revisor son los detalles de navegador: texto seleccionable, rebote de página, "clic derecho", atajos de teclado, el botón de compartir de claude.ai, enlaces a la web, una barra de scroll o un destello blanco al abrir.
- **Apple 2.5.2.** Todo el código va dentro del paquete. No descargues código que cambie funciones; por eso no uses "actualizaciones en vivo" al principio.
- **Apple 2.3.3.** Las capturas tienen que mostrar la app en uso, no solo el título o la pantalla de inicio.
- **Apple 2.3.10.** No incluyas nombres, íconos ni imágenes de otras plataformas móviles o tiendas alternativas en la app ni en la ficha. En la práctica: no menciones Android en la ficha de Apple ni iOS en la de Google. claude.ai no es una plataforma móvil, pero el botón de compartir y los enlaces a la web sobran en la app de todos modos.
- **Apple 2.4.1.** Las apps de iPhone deberían funcionar en iPad siempre que se pueda. Los revisores suelen probar en iPad (sección 2.5).

### 2.2 Versiones mínimas y fechas

| Tienda | Regla | Desde | Cómo se cumple |
|---|---|---|---|
| Apple | Subir compilado con Xcode 26 o posterior y SDK de iOS 26 | 28 de abril de 2026 | Capacitor 9 con Xcode 27 ([Apple](https://developer.apple.com/news/upcoming-requirements/)) |
| Apple | Versión mínima de iOS: 13 o posterior | 9 de septiembre de 2026 | Capacitor 9 ya pide iOS 16 |
| Apple | Pantalla de inicio obligatoria con el SDK de iOS 27 | Al compilar con ese SDK | La plantilla de Capacitor 9 ya trae `LaunchScreen.storyboard` y la clave `UILaunchStoryboardName`; lo revisé ([TN3208](https://developer.apple.com/documentation/technotes/tn3208-preparing-your-apps-launch-screen-to-meet-app-store-requirements)) |
| Apple | Capturas de iPhone Duo | Abril de 2027 | Para apps compiladas con el SDK de iOS 27.1 o posterior, según la página de especificaciones (sección 3) |
| Google | targetSdk 36 o más para apps nuevas y actualizaciones | 31 de agosto de 2026 (prórroga hasta el 1 de noviembre) | Capacitor 9 usa 37 ([Android](https://developer.android.com/google/play/requirements/target-sdk)) |
| Google | Play Billing Library 8 o posterior si hay compras | 31 de agosto de 2026 | Lo resuelve el plugin de compras que elijas ([Android](https://developer.android.com/google/play/billing/deprecation-faq)) |
| Google | Declarar si eres comerciante (DSA) | Al crear la cuenta; las cuentas existentes, antes del 1 de febrero de 2027 | Sección 4.3 ([Google](https://support.google.com/googleplay/android-developer/answer/17594752?hl=en)) |
| Google | Soporte de páginas de 16 KB en las actualizaciones | 1 de febrero de 2027 | Capacitor 9 y sus plugins oficiales no traen `.so`. Si agregas plugins con código nativo (anuncios, SQLite), revisa la carpeta `lib/` en el analizador de APK de Android Studio ([Android](https://developer.android.com/guide/practices/page-sizes)) |

### 2.3 Rendimiento y estabilidad

- **Google** mide la calidad con Android vitals. Si más del 1,09 % de los usuarios diarios sufre un cierre, o más del 0,47 % una aplicación que no responde (ANR), o más del 8 % en un modelo concreto de teléfono, Play puede mostrar menos el juego y poner un aviso en la ficha. Desde febrero de 2027 también cuenta el uso de memoria ([Android vitals](https://developer.android.com/games/optimize/vitals)).
- **Apple** rechaza apps que se cierran o fallan durante la revisión (directriz 2.1).
- **Lo que pesa en este juego** (revisado en el commit `699b436`):
  - El canvas se amplía por un factor entero K. En una computadora con calidad "alto", K llega a 4: en un mapa de 18 × 12 casillas, el canvas mide **2432 × 1808 px**. En pantallas táctiles, K llega como máximo a 3: **1824 × 1356 px**. Hay además un segundo canvas del mismo tamaño para el desenfoque.
  - En pantallas táctiles la calidad empieza en "medio" si no hay una guardada.
  - La calidad baja sola, pero solo mide el tiempo de JavaScript al dibujar (más de 24 ms de media durante unos 90 cuadros). No ve el trabajo de la GPU.
  - Detrás de un menú, el tablero se dibuja una vez y se queda quieto.
- **Meta de rendimiento:**
  - 60 cuadros por segundo estables en un Android de gama media de hace 3 o 4 años.
  - Ningún bajón por calentamiento en 15 minutos de juego.
  - Menos de 3 segundos hasta el menú.
- **Herramientas:** `chrome://inspect` → *Performance*, el inspector web de Safari → *Timelines*, el *Profiler* de Android Studio y los *Instruments* de Xcode.

### 2.4 Sin conexión

- **Hoy:**
  - El arte y el sonido se generan por código.
  - Las fuentes son las del sistema: `system-ui`, `-apple-system`, `Roboto`.
  - No hay ninguna petición a red.
  - `js/nube.js` solo actúa si existe `globalThis.claude`.
- **Para que siga así:**
  - Si los menús ganan una tipografía propia, va como archivo local: `fonts/*.woff2` con su licencia, por ejemplo `fonts/OFL.txt`, y `@font-face`.
  - Nunca un `<link>` a Google Fonts ni a un CDN.
  - `preparar-www.mjs` falla si encuentra una dirección `http(s)://`.
- **Permiso de internet en Android.** La plantilla declara `INTERNET`. Déjalo: es un permiso normal que no se le pide al jugador, no cambia ninguna declaración de privacidad, y quitarlo podría romper la carga local en el WebView (a confirmar).
- **Prueba:** instala la app y ábrela por primera vez en modo avión.

### 2.5 Orientación horizontal

- **Teléfonos:** fija la horizontal en la configuración nativa.
  - **iOS**, en `ios/App/App/Info.plist`. La plantilla trae vertical y horizontal; deja solo esto:
    ```xml
    <key>UISupportedInterfaceOrientations</key>
    <array>
      <string>UIInterfaceOrientationLandscapeLeft</string>
      <string>UIInterfaceOrientationLandscapeRight</string>
    </array>
    ```
  - **Android**, en `android/app/src/main/AndroidManifest.xml`:
    ```xml
    <application android:appCategory="game" … >
      <activity android:name=".MainActivity" android:screenOrientation="sensorLandscape" … >
    ```
  - El juego ya muestra "Gira el teléfono para jugar" si un teléfono queda en vertical.
- **iPad:**
  - Desde iPadOS 26, `UIRequiresFullScreen` es obsoleto. Con el SDK de iOS 27 ya no evita que el sistema cambie el tamaño de la app.
  - El sistema sigue respetando las orientaciones que declaras ([TN3192](https://developer.apple.com/documentation/technotes/tn3192-migrating-your-app-from-the-deprecated-uirequiresfullscreen-key)). Pero hay desarrolladores que reciben al subir el aviso "Support for all orientations will soon be required" cuando el iPad declara solo horizontal ([foro de Apple](https://developer.apple.com/forums/thread/810952)).
  - El plugin Screen Orientation de Capacitor solo puede bloquear en iPad con `UIRequiresFullScreen` ([Capacitor](https://capacitorjs.com/docs/apis/screen-orientation)), así que no te apoyes en él.
  - **Plan:** en iPad, declara las cuatro orientaciones (`UISupportedInterfaceOrientations~ipad`, que la plantilla ya trae) y haz que el juego funcione en vertical y en ventanas angostas. El CSS ya pasa a columna (tablero arriba, paneles abajo) cuando la ventana es alta o casi cuadrada.
  - **Alternativa para la 1.0:** publicar solo para iPhone (`TARGETED_DEVICE_FAMILY = 1`). No necesitas capturas de iPad, y en iPad la app abre en modo de compatibilidad. Cómo se ve en iPadOS 27, a confirmar en el simulador.
- **iPhone Duo:**
  - Al abrirlo, cerrarlo o doblarlo, la app pasa de una pantalla a otra y cambia de tamaño. Medio doblado, el pliegue divide la pantalla ([Apple](https://developer.apple.com/documentation/technologyoverviews/preparing-your-app-for-iphone-duo)).
  - Apple pide calcular el diseño según el tamaño de la escena, no según la pantalla. El CSS ya elige fila o columna según la proporción de la ventana.
  - La pantalla interior en horizontal mide 2853 × 2007 px (proporción de 1,42) y la exterior 2034 × 1398 px ([capturas](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications)).
  - Cómo trata el sistema el bloqueo a horizontal y el pliegue sobre el tablero: a confirmar en el simulador de Xcode 27.1 (Device Hub).
- **Tabletas y plegables Android:**
  - Con targetSdk 37, en pantallas de 600 dp o más se ignoran `screenOrientation`, `resizeableActivity` y las proporciones mínima y máxima.
  - **La excepción son los juegos marcados con `android:appCategory="game"`** ([Android 17](https://developer.android.com/about/versions/17/changes/ff-restrictions-ignored)). Por eso va en el manifiesto de arriba.
  - Aun así puede haber pantalla dividida o ventanas libres: el diseño tiene que aguantar cualquier tamaño.

### 2.6 Zonas seguras y barras del sistema

- **Hecho en el commit `699b436`:** `viewport-fit=cover` y el `padding` de `#app` con `--safe-area-inset-*` y `env()` como respaldo.
- **Pendiente:** `#overlay` y `#rotate` usan `position: fixed` y no heredan ese `padding`. Agrégales las mismas zonas seguras, para que ningún botón de los menús quede bajo la Dynamic Island.
- En horizontal, el lado de la Dynamic Island tiene un margen de unos 59 a 62 pt, y abajo queda la barra de inicio, de unos 21 pt (valores aproximados; a confirmar en cada modelo).
- **Android 15 y posteriores** dibujan de borde a borde. Con `insetsHandling: "css"` (sección 1.7), el CSS actual recibe los valores correctos.
- **Barras:** ocultas durante el juego con `hidden: true`. Ver la nota sobre el modo inmersivo en la sección 1.7.
- **Color de fondo:** `#15201a` en todas partes (configuración, pantalla de inicio y `body`) para que nunca se vea un destello blanco.

### 2.7 Audio en WKWebView y en el WebView de Android

- **Desbloqueo por gesto.** `TD.audio.unlock()` se llama en el primer `pointerdown`.
- **Interrupciones** (llamadas, Siri, alarmas, bloqueo de pantalla):
  - WebKit usa un estado no estándar, `interrupted`, y hay reportes de contextos que se quedan trabados en WKWebView ([WebKit 240646](https://bugs.webkit.org/show_bug.cgi?id=240646): "AudioContext fails to resume in WKWebView"; [WebKit 273511](https://bugs.webkit.org/show_bug.cgi?id=273511): "AudioContext stuck on Interrupted"; los dos siguen abiertos).
  - **Hecho en `699b436`:** `unlock()` reanuda en cualquier estado distinto de `running`, y `TD.audio.suspend()` silencia al ocultarse la página.
  - **Pendiente:** si después de `resume()` el `currentTime` no avanza en unos 300 ms, cerrar el contexto, crear uno nuevo y volver a arrancar la música.
- **Segundo plano.**
  - La web ya pausa y silencia con `visibilitychange`.
  - Capacitor no pausa el WebView de Android al pasar a segundo plano (lo revisé en `Bridge.java` 9.2.0). Por eso `nativo.js` escucha también el evento `pause` del plugin App.
  - La música se programa con `setInterval` sobre el reloj del AudioContext. Con el contexto suspendido no programa notas, así que suspenderlo basta.
- **Interruptor de silencio del iPhone.** Capacitor no toca la sesión de audio de iOS (lo revisé en `@capacitor/ios` 9.2.0). Con la categoría por defecto de iOS, el audio web debería respetar el interruptor, que es lo que debe hacer un juego (a confirmar en dispositivo). La pausa ya muestra en pantallas táctiles: "¿No oyes nada? Revisa el volumen y el interruptor de silencio del teléfono".

### 2.8 Guardado: cuánto dura `localStorage` y qué usar

- **`localStorage` en la app.**
  - Vive dentro del contenedor de la app: se conserva al cerrarla y al actualizarla, y se borra al desinstalarla.
  - Capacitor lo considera **transitorio**: el sistema puede reclamarlo si el dispositivo se queda sin espacio. En iOS pasa lo mismo con IndexedDB ([guía de almacenamiento](https://capacitorjs.com/docs/guides/storage)).
- **Lo recomendado: Preferences.**
  - Usa `UserDefaults` en iOS y `SharedPreferences` en Android. No sufre esa limpieza y sirve para datos pequeños. Se borra al desinstalar ([Preferences](https://capacitorjs.com/docs/apis/preferences)).
  - Calculo que la partida pesa, en el peor caso, del orden de 100 a 250 KB, porque la Crónica se recorta a 500 entradas. Cabe.
  - Si algún día crece a más de 1 MB, pásala a un archivo JSON con `@capacitor/filesystem`.
- **Copias de seguridad del sistema.**
  - En Android, *Auto Backup* incluye por defecto las *shared preferences*, hasta 25 MB por app, en el Google Drive del usuario ([Android](https://developer.android.com/identity/data/autobackup)). La plantilla de Capacitor ya trae `android:allowBackup="true"`.
  - En iOS, `UserDefaults` forma parte del contenedor de la app, que entra en los respaldos de iCloud o de la computadora (a confirmar).
- **No cambies el origen.** Si cambias el `appId`, el esquema o el *hostname* después de publicar, el `localStorage` anterior se pierde. La copia en Preferences lo protege.
- **Sincronizar entre dispositivos** (opcional, para después):
  - **iCloud key-value store:** 1 MB en total y 1024 claves ([Apple](https://developer.apple.com/documentation/foundation/nsubiquitouskeyvaluestore)).
  - **Juegos guardados de Play Games Services** ([Android](https://developer.android.com/games/pgs/android/saved-games)). Los límites de tamaño, a confirmar.
  - Las dos opciones necesitan plugins nativos y configuración, y obligan a actualizar las declaraciones de privacidad.
  - Más simple y útil desde ya: **exportar e importar la partida** como un código de texto. Sirve también en la web y permite pasar a la app la partida de quien jugaba en el navegador. La app **no** hereda sola la partida del navegador.

### 2.9 Fuentes tipográficas y recursos empaquetados

- **Hoy** no hay imágenes ni fuentes externas: los íconos de la interfaz son SVG en línea y las fuentes, las del sistema.
- **Si "Menús con carácter" agrega una tipografía:**
  - archivo `woff2` local, precargado y con `font-display: block` para que el título no salte;
  - una licencia que permita incluirla en una app, como la SIL OFL;
  - el archivo de licencia dentro de `fonts/`, y el crédito en la pantalla de créditos.

### 2.10 Pantalla de inicio (*launch screen*)

- Es obligatoria al compilar con el SDK de iOS 27 ([TN3208](https://developer.apple.com/documentation/technotes/tn3208-preparing-your-apps-launch-screen-to-meet-app-store-requirements)).
- La plantilla de Capacitor 9.2.0 ya trae `LaunchScreen.storyboard` y la clave en `Info.plist`. Después de `npx cap add ios`, solo comprueba que siga ahí.

---

## 3. Íconos, pantallas de inicio y capturas

### 3.1 Íconos que necesitas

| Destino | Qué se entrega | Tamaño | Notas |
|---|---|---|---|
| iOS y iPadOS (app) | Una imagen o un archivo de Icon Composer | **1024 × 1024 px** | El sistema genera los tamaños y aplica sus efectos ([HIG](https://developer.apple.com/design/human-interface-guidelines/app-icons)). Entrégalo **opaco**, sin canal alfa. Si no, la subida puede fallar (a confirmar: error ITMS-90717). |
| Android (app) | Ícono adaptativo: primer plano y fondo, más una capa monocroma opcional para los íconos temáticos de Android 13 y posteriores | Capas de 108 dp con una **zona segura central de 66 dp** | Lo que quede fuera del círculo central puede recortarse ([Android](https://developer.android.com/develop/ui/views/launch/icon_design_adaptive)) |
| Ficha de Google Play | Ícono de la tienda | **512 × 512 px**, PNG de 32 bits con alfa, 1024 KB como máximo | Obligatorio. Se sube aparte en Play Console. |
| Ficha de Google Play | Gráfico destacado (*feature graphic*) | **1024 × 500 px**, JPEG o PNG de 24 bits sin alfa | Obligatorio |

Las medidas de Google vienen de su [página de recursos gráficos](https://support.google.com/googleplay/android-developer/answer/9866151).

**Cómo generarlos con `@capacitor/assets`** ([guía](https://capacitorjs.com/docs/guides/splash-screens-and-icons)):

```
games/nueve-vidas-app/assets/
  icon-only.png        1024×1024, opaco (fondo #15201a o el color del bando)
  icon-foreground.png  1024×1024, transparente, con el personaje dentro del ~61 % central (66 de 108)
  icon-background.png  1024×1024, color o degradado liso
  splash.png           2732×2732, el logo centrado en ~1200×1200 y el resto fondo liso
  splash-dark.png      2732×2732 (puede ser igual al anterior)
```

```bash
npx capacitor-assets generate --ios --android
```

`@capacitor/assets` 4.0.0 **no genera la capa monocroma** de Android; lo revisé en el paquete. Agrégala a mano con `<monochrome android:drawable="…"/>` en `res/mipmap-anydpi-v26/ic_launcher.xml`.

**El pixel art se escala solo por enteros y con "vecino más cercano",** para que no se emborrone:

```bash
magick retrato-32.png -filter point -resize 3200% icono-1024.png                        # 32 px → 1024 px
magick icono-1024.png -background "#15201a" -alpha remove -alpha off icon-only.png       # opaco
magick icon-only.png -filter point -resize 50% play-icono-512.png                        # 1024 → 512 exacto
magick -size 1024x500 xc:"#15201a" \( titulo.png -filter point -resize 400% \) \
       -gravity center -composite -alpha off feature-1024x500.jpg                         # gráfico destacado, sin alfa
```

**Que el ícono salga del propio juego.** Puedes escribir un script pequeño con Playwright, `tools/icono.mjs`, parecido a `tools/galeria.mjs`:

1. Abre `index.html`.
2. Crea un canvas.
3. Llama a `TD.art.paintPortrait(canvas, 'tabby', { bust: true })`, que ya amplía por enteros.
4. Guarda el PNG.

Para el primer plano adaptativo, pinta en un canvas de unos 620 px y céntralo en uno de 1024.

**iOS 26 y posteriores (Liquid Glass).**

- Si entregas un mapa de bits, el sistema aplica sus efectos; los detalles finos, como el pixel art, pueden verse distintos.
- Para controlarlo usa Icon Composer, que viene con Xcode ([HIG](https://developer.apple.com/design/human-interface-guidelines/app-icons)).
- Revisa el ícono en modo oscuro y tintado en un iPhone real.

### 3.2 Pantalla de inicio (*splash*)

- **iOS** muestra la pantalla de inicio estática que genera `@capacitor/assets`.
- **Android 12 y posteriores** muestran el ícono reducido sobre un color, no una imagen completa ([guía](https://capacitorjs.com/docs/guides/splash-screens-and-icons)).
- Fondo `#15201a` y `launchAutoHide: false`: el juego llama a `SplashScreen.hide()` cuando el menú ya está pintado, con la red de seguridad de la sección 1.8.

### 3.3 Capturas por tipo de dispositivo

| Tienda y dispositivo | ¿Obligatoria? | Tamaño en horizontal | Cómo obtenerla |
|---|---|---|---|
| App Store: iPhone con Dynamic Island, pantalla mediana (iPhone 17, 17 Pro, 16…) | **Sí** | 2622 × 1206 o 2556 × 1179 | Simulador "iPhone 17 Pro" (⌘S), o Playwright a 874 × 402 con escala 3 |
| App Store: iPhone con Dynamic Island, pantalla grande (17 Pro Max, Air…) | No; si faltan, se usan las de 6,5" (Face ID, pantalla grande), que entonces son obligatorias | 2868 × 1320, 2796 × 1290 o 2736 × 1260 | Simulador, o Playwright a 956 × 440 con escala 3 |
| App Store: iPad de 13" | **Sí, si la app corre en iPad** | 2752 × 2064 o 2732 × 2048 | Simulador "iPad Pro 13"", o Playwright a 1376 × 1032 con escala 2 |
| App Store: iPhone Duo, exterior e interior | **Desde abril de 2027**, con el SDK de iOS 27.1 o posterior | 2034 × 1398 y 2853 × 2007 | Simulador de Xcode 27.1 (Device Hub) |
| Google Play: teléfono | **Sí, de 2 a 8** | Cada lado entre 320 y 3840 px; el lado largo, como máximo 2,3 veces el corto. Para que un juego entre en las recomendaciones: al menos 3 horizontales en 16:9, de 1920 × 1080 o más. | Playwright a 960 × 540 con escala 2 → 1920 × 1080 |
| Google Play: tabletas y Chromebooks | Opcional; si las subes, al menos 4 | 16:9, entre 1080 y 7680 px por lado | Playwright a 1280 × 720 con escala 2 |
| Google Play: plegables | Opcional; de 3 a 8 | Cada lado entre 960 y 3840 px. Para juegos: una de la pantalla interior en 4:3 o 3:4 y una de la exterior en 16:10 o 10:16. | Emulador de plegable de Android Studio |
| Google Play: gráfico destacado | **Sí** | 1024 × 500 | Composición con el título y los sprites |

Fuentes: [especificaciones de Apple](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications) y [recursos gráficos de Google](https://support.google.com/googleplay/android-developer/answer/9866151).

- **Reglas de Apple:**
  - de 1 a 10 capturas por tamaño;
  - JPEG o PNG, sin transparencias;
  - si la interfaz es la misma en todos los tamaños, basta con el mayor que se pide y App Store Connect reduce el resto;
  - tienen que mostrar la app en uso (directriz 2.3.3).
- **Reglas de Google:** JPEG o PNG de 24 bits sin alfa, hasta 8 MB cada una.
- **Qué mostrar (de 5 a 6 capturas):**
  1. Una batalla con unidades y efectos (zarpazos, estampón).
  2. Un jefe.
  3. La pantalla de "La Rueda gira".
  4. La campaña de niveles.
  5. El nacimiento de un personaje.
  6. Un nivel nocturno con su iluminación.
- **Video (opcional):** en Apple, vista previa de 15 a 30 segundos. En Google, un enlace de YouTube público u oculto, sin anuncios; solo se reproducen solos los primeros 30 segundos.
- **Automatizar.** Adapta `tools/galeria.mjs` a un `tools/capturas-tienda.mjs` con estos tamaños: 874 × 402 @3, 956 × 440 @3, 1376 × 1032 @2, 960 × 540 @2, 1280 × 720 @2 y, para iPhone Duo, 678 × 466 @3 y 951 × 669 @3. Con Playwright lo que importa es el tamaño final en píxeles. Las capturas finales de iOS, mejor del simulador, porque reproducen las zonas seguras reales.

---

## 4. Privacidad y cumplimiento

### 4.1 Qué datos maneja hoy el juego

| Dato | ¿Sale del dispositivo? | Dónde vive |
|---|---|---|
| Partida (personaje, progreso, Crónica) y ajustes (sonido, música, calidad, sacudida) | **No** | `localStorage` y, en la app, Preferences |
| Partida en la nube (`js/nube.js`) | Solo en el artefacto de claude.ai. En la app no se ejecuta. | — |
| Analítica, anuncios, cuentas, compras | No existen | — |

Para Apple, "recopilar" significa transmitir datos fuera del dispositivo de forma que tú o terceros puedan acceder a ellos más tiempo del necesario para atender la petición ([Apple](https://developer.apple.com/app-store/user-privacy-and-data-use/)). Para Google, lo que solo se procesa en el dispositivo no se declara ([seguridad de los datos](https://support.google.com/googleplay/android-developer/answer/10787469)). Hoy, en las dos tiendas: **no se recopilan datos**. Si más adelante agregas un SDK de terceros, sus prácticas cuentan como tuyas.

### 4.2 Apple

- **Etiqueta de privacidad.** En App Store Connect → *Privacidad de la app*: "No, no recopilamos datos de esta app" ([Apple](https://developer.apple.com/support/app-privacy-on-the-app-store)).
- **Política de privacidad.** La directriz 5.1.1(i) exige un enlace en App Store Connect **y** dentro de la app, fácil de encontrar ([directrices](https://developer.apple.com/app-store/review/guidelines/)).
- **URL de soporte.** App Store Connect la pide para cada versión. Puede ser una página en GitHub Pages con un correo de contacto.
- **Manifiesto de privacidad.**
  - Archivo `ios/App/App/PrivacyInfo.xcprivacy`, creado en Xcode con *File → New File → App Privacy*.
  - Desde el 1 de mayo de 2024, las subidas tienen que declarar los motivos aprobados de las "API con motivo obligatorio" ([Apple](https://developer.apple.com/news/upcoming-requirements/)).
  - Capacitor trae su propio manifiesto, vacío. Preferences no trae uno y usa `UserDefaults`, con el motivo **CA92.1** ([Capacitor](https://capacitorjs.com/docs/ios/privacy-manifest)). Lo revisé en los paquetes.
  ```xml
  <?xml version="1.0" encoding="UTF-8"?>
  <!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
  <plist version="1.0"><dict>
    <key>NSPrivacyTracking</key><false/>
    <key>NSPrivacyTrackingDomains</key><array/>
    <key>NSPrivacyCollectedDataTypes</key><array/>
    <key>NSPrivacyAccessedAPITypes</key><array>
      <dict>
        <key>NSPrivacyAccessedAPIType</key><string>NSPrivacyAccessedAPICategoryUserDefaults</string>
        <key>NSPrivacyAccessedAPITypeReasons</key><array><string>CA92.1</string></array>
      </dict>
    </array>
  </dict></plist>
  ```
- **Exportación de cifrado.** El juego no cifra nada. Pon `ITSAppUsesNonExemptEncryption = NO` en `Info.plist` y no te harán la pregunta en cada subida ([Apple](https://developer.apple.com/documentation/security/complying-with-encryption-export-regulations)).
- **Comerciante en la Unión Europea (DSA).**
  - Desde el 17 de febrero de 2025, las apps sin estado de comerciante declarado se retiran de la tienda de la UE ([Apple](https://developer.apple.com/news/upcoming-requirements/)).
  - Si eres comerciante, Apple publica en tu ficha de la UE tu dirección, teléfono y correo ([Apple](https://developer.apple.com/help/app-store-connect/manage-compliance-information/manage-european-union-digital-services-act-trader-requirements)).
  - Si no cobras nada, probablemente no lo seas. Si cobras, considera una dirección comercial o un apartado postal, y consulta con un abogado o contador.
- **Etiquetas de accesibilidad.** Son opcionales por ahora ([Apple](https://developer.apple.com/help/app-store-connect/manage-app-accessibility/overview-of-accessibility-nutrition-labels)). Decláralas solo si de verdad se puede jugar entero con esa función.
- **Disponibilidad.** En *Precios y disponibilidad*, decide si la app se ofrece también en Mac con Apple silicon y en Apple Vision Pro. Si no la probaste ahí, desmárcalo.
- **No uses la categoría "Niños".** Tiene reglas estrictas.

### 4.3 Google

- **Sección de seguridad de los datos.** Es obligatoria aunque no recopiles nada: respondes que no recopilas ni compartes y enlazas la política ([Google](https://support.google.com/googleplay/android-developer/answer/10787469)).
- **Política de privacidad** ([política de datos del usuario](https://support.google.com/googleplay/android-developer/answer/10144311)):
  - Es obligatoria aunque la app no maneje datos personales.
  - Va en el campo de Play Console **y** dentro de la app.
  - En una URL pública, activa, no bloqueada por región, que no sea un PDF ni se pueda editar.
  - Debe nombrar al desarrollador que aparece en la ficha, o a la app, y dar un contacto de privacidad. También debe explicar qué datos se tratan, cómo se protegen y cómo se borran.
- **Correo de contacto de la ficha.** Es obligatorio y se muestra en Google Play. Usa uno creado para el juego.
- **Declaración de comerciante (DSA)** ([Google](https://support.google.com/googleplay/android-developer/answer/17594752?hl=en)):
  - Las cuentas nuevas la hacen al crearse.
  - Quien actúa por afición, sin fines comerciales, probablemente no sea comerciante. Las apps de pago, las compras dentro de la app y los anuncios cuentan como actividad con fines de lucro.
  - Si eres comerciante con cuenta individual, desde el 1 de marzo de 2027 Google muestra tu dirección y tu teléfono en todo el mundo.
  - Si declaras que no eres comerciante, Google avisa a los usuarios del EEE y el Reino Unido de que sus derechos de consumidor no aplican contigo. Mentir en esto está prohibido. Si dudas, consulta a un profesional.
- **Otros formularios del *Contenido de la app*:**
  - Anuncios: "No".
  - Acceso a la app: todo disponible sin restricciones.
  - Clasificación de contenido: el cuestionario IARC.
  - Público objetivo, que se explica abajo.
- **Público objetivo.** Elige solo grupos de **13 años o más**, salvo que quieras diseñar el juego para niños. Si incluyes menores de 13, se aplica la política de Familias: por ejemplo, los anuncios solo pueden venir de SDK autocertificados ([Google](https://support.google.com/googleplay/android-developer/answer/12918983)). Si la ficha puede atraer a niños por su arte, Google puede pedirte cumplir Familias igual (a confirmar).

### 4.4 Clasificación por edad

**Apple.** Cuestionario en App Store Connect ([edades](https://developer.apple.com/help/app-store-connect/reference/age-ratings)).

| Respuesta en "violencia caricaturesca o fantástica" | Clasificación resultante |
|---|---|
| Infrecuente | **9+** |
| Frecuente | **13+** |

- La definición de Apple: "conflicto físico o daño de naturaleza exagerada o fantástica, fácil de distinguir de la vida real; por ejemplo, magia animada que daña animales".
- Apple no define "infrecuente" ni "frecuente". En un tower defense se pelea todo el tiempo, así que "Frecuente" (13+) es la respuesta más segura. "Infrecuente" (9+) llega a más público, pero la directriz 2.3.6 pide responder con honestidad.
- Las demás respuestas:
  - Sin lenguaje fuerte: revisa los textos de la Crónica.
  - Sin juego de azar, sin contenido generado por usuarios y sin chat.
  - Si un día agregas anuncios, se declaran como "Publicidad".
- La clasificación puede variar según el país.

**Leyes de edad (Apple y Google).** Utah y Luisiana ya exigen que las tiendas compartan la franja de edad con las apps que la piden. Texas está suspendida por un juez. Apple ofrece la API Declared Age Range y dice que es una herramienta, no una obligación general ([Apple](https://developer.apple.com/news?id=f5zj08ey)). Para un juego sin cuentas, compras ni chat probablemente no tengas que integrar nada (a confirmar). Revisa los avisos de las dos consolas antes de publicar.

**Google (IARC).** Respondes el cuestionario y las autoridades de cada región asignan la clasificación ([Google](https://support.google.com/googleplay/answer/6209544), [PEGI](https://www.pegi.info/what-do-the-labels-mean)).

- ESRB E (Everyone): "puede contener violencia caricaturesca, fantástica o leve mínima".
- ESRB E10+: "puede contener más violencia caricaturesca, fantástica o leve".
- PEGI 3: algo de violencia en un contexto cómico.
- PEGI 7: solo violencia muy leve, implícita o poco realista.
- Lo esperable es **PEGI 7 y ESRB E o E10+** (a confirmar: el resultado depende de las respuestas y las autoridades pueden ajustarlo).

### 4.5 Política de privacidad

**Dónde ponerla:**

- En `games/nueve-vidas/privacidad.html`. GitHub Pages ya la sirve en `https://<usuario>.github.io/<repo>/games/nueve-vidas/privacidad.html`, que es una URL pública en HTML.
- Dentro del juego, con un botón "Privacidad" en el menú o en "Cómo se juega" que muestre el mismo texto sin conexión.

**Plantilla para la app** (ajústala; no es asesoría legal):

> **Política de privacidad de Nueve Vidas.** Última actualización: [fecha].
> Nueve Vidas es un juego de [tu nombre o el de tu estudio, igual que en la ficha de la tienda].
> **Qué datos recopilamos: ninguno.** El juego no tiene cuentas, anuncios, analítica ni conexión con servidores. Tu progreso (personaje, niveles, Crónica y ajustes) se guarda solo en tu dispositivo. Puede incluirse en las copias de seguridad de tu teléfono (iCloud o Google), según tu configuración. Nosotros no lo vemos ni lo recibimos.
> **Seguridad y conservación:** los datos se quedan en el almacenamiento privado de la app en tu dispositivo, mientras la tengas instalada.
> **Niños:** no recopilamos datos de nadie, incluidos los menores.
> **Borrar tus datos:** usa "Nueva partida" o desinstala la app.
> **Cambios:** si una versión futura agrega compras, anuncios o sincronización, actualizaremos esta política antes de publicarla.
> **Contacto de privacidad:** [un correo dedicado al juego].

La versión web puede guardar la partida en la cuenta de claude.ai del jugador. Si quieres explicarlo, hazlo en un párrafo aparte de la página web, no en el texto que se muestra dentro de la app.

Usa un correo creado solo para el juego, no el personal. En una cuenta individual de Apple, el vendedor que aparece en la tienda es tu nombre legal ([Apple](https://developer.apple.com/support/enrollment/)). Si quieres que aparezca un nombre de estudio, necesitas una cuenta de organización (sección 5).

---

## 5. Cuentas, costos y plazos

### 5.1 Cuentas

**Apple Developer Program** ([inscripción](https://developer.apple.com/support/enrollment/)):

- Necesitas una cuenta de Apple con verificación en dos pasos y la mayoría de edad de tu país.
- Cuesta **99 USD al año**, en moneda local donde aplique.
- Puede ser **individual** o de **organización**.
  - Individual: tu nombre legal aparece como vendedor. Paga con una tarjeta a tu nombre.
  - Organización: aparece el nombre de la empresa. Requiere una empresa constituida y un número D-U-N-S, gratuito en la mayoría de los países (plazo a confirmar).
- Cuando te aprueben, en App Store Connect: *Apps → +*. Eliges plataforma iOS, nombre, idioma principal (Español de México), el *bundle ID* y un SKU.
  - El nombre (30 caracteres como máximo) tiene que ser único. Crea la ficha pronto para reservarlo (a confirmar cuánto dura la reserva sin enviar una versión).
- Si cobras, necesitas además el acuerdo de apps de pago, con datos fiscales y bancarios, en *Negocios*.
- **App Store Small Business Program:** comisión del 15 % si tus ingresos del año anterior fueron de 1 millón de USD o menos. Hay que inscribirse ([Apple](https://developer.apple.com/app-store/small-business-program/)).

**Google Play Console** ([registro](https://support.google.com/googleplay/android-developer/answer/6112435)):

- Cuesta **25 USD una sola vez**. Necesitas tener 18 años o más. No aceptan tarjetas de prepago.
- Pueden pedirte una identificación oficial y una tarjeta a tu nombre legal.
- Puede ser **personal** o de **organización**.
  - La de organización necesita un número D-U-N-S, que puede tardar hasta 30 días, y Google muestra en la tienda el nombre legal, la dirección, el correo y el teléfono ([Google](https://support.google.com/googleplay/android-developer/answer/13628312)).
- **Declaración de comerciante** al crear la cuenta (sección 4.3).
- **Verificación del dispositivo** (cuentas personales nuevas): desde la app *Play Console*, en un Android físico, sin *root* y con Android 10 o posterior ([Google](https://support.google.com/googleplay/android-developer/answer/14316361)).
- **Cuentas personales creadas después del 13 de noviembre de 2023:**
  1. Haz una prueba cerrada con **al menos 12 personas inscritas durante 14 días seguidos**.
  2. Después solicita el acceso a producción con un cuestionario de tres partes: la prueba, la app y su preparación ([Google](https://support.google.com/googleplay/android-developer/answer/14151465)).
- **Verificación de desarrolladores de Android:** si publicas en Play, quedas registrado automáticamente ([Android](https://developer.android.com/developer-verification/guides)).

### 5.2 Equipo

| Necesitas | Para qué |
|---|---|
| Mac con Apple silicon, macOS Tahoe 26.6 o posterior y Xcode 27 | Compilar y subir a iOS. Sin Mac, las alternativas son servicios de compilación en la nube con macOS o rentar una Mac remota, pero firmar así es más difícil la primera vez. |
| Android físico con Android 10 o posterior, sin *root* | Obligatorio para verificar la cuenta personal de Google; además, para probar el rendimiento |
| iPhone con iOS 17 o posterior (muy recomendable) y iPad (si publicas para iPad) | Probar audio, zonas seguras, rendimiento e ícono. Xcode 27 solo depura en iOS 17 o posterior. |
| Computadora con Android Studio 2026.1.4 o posterior y Node 24 | Android; funciona en Windows, Mac o Linux |

### 5.3 Pruebas antes de publicar

- **TestFlight** ([Apple](https://developer.apple.com/help/app-store-connect/test-a-beta-version/overview-of-testflight/)):
  - Hasta **100** probadores internos, que son usuarios de tu App Store Connect y no pasan revisión.
  - Hasta **10 000** externos. La primera compilación para externos pasa por la revisión beta.
  - Cada compilación dura **90 días**.
- **Google Play** ([pistas de prueba](https://support.google.com/googleplay/android-developer/answer/9845334)):
  - **Prueba interna:** hasta 100 personas. La compilación llega en minutos. Úsala primero.
  - **Prueba cerrada:** listas de correo de hasta 2000 personas, o un Grupo de Google. Es la que cuenta para los 12 probadores durante 14 días.
  - **Prueba abierta:** pública.
- **Consejo para la prueba cerrada:**
  - Invita a entre 15 y 20 personas con Android, porque algunas se dan de baja.
  - Usa un Grupo de Google como lista.
  - Pide que se queden inscritas los 14 días y que abran el juego varias veces. El cuestionario de producción pregunta cómo fue la prueba.

### 5.4 Revisión

- **Apple** busca revisar al menos el 50 % de los envíos en menos de 24 horas y el 90 % en menos de 48 ([Apple](https://developer.apple.com/help/app-review/after-submitting-for-review/review-status)).
- **Google** tarda desde unas horas hasta 7 días, o más en casos excepcionales. Las cuentas nuevas suelen tardar más. Deja al menos una semana de margen ([Google](https://support.google.com/googleplay/android-developer/answer/9859751)).
- **Rechazos que conviene evitar desde ya:**
  - 4.2: parece una web.
  - 2.1: cierres o errores.
  - Falta el enlace a la política de privacidad dentro de la app (5.1.1 en Apple; política de datos en Google).
  - Capturas que no muestran el juego.
  - Diseño roto en iPad.
  - Menciones a otras plataformas (2.3.10).
- **Notas para el revisor:** "No requiere cuenta. La campaña empieza en el nivel 1. La mecánica central (la Rueda) se activa al perder las nueve vidas: deja pasar enemigos en el nivel 1 para verla en unos minutos."

### 5.5 Calendario sugerido

| Semana | Qué hacer |
|---|---|
| 0 (1 a 3 días) | Elegir nombre, `appId` y cuenta individual u organización. Decidir el modelo de negocio, porque define si eres comerciante. Darte de alta en Apple y en Google, que pueden tardar. Verificar el dispositivo Android. |
| 1 | Crear el envoltorio de Capacitor y correrlo en dispositivos. Terminar los pendientes P0 de la sección 7. |
| 2 | Íconos, capturas, textos de la ficha, política de privacidad y página de soporte. TestFlight interno y prueba interna de Google. **Empezar la prueba cerrada de Google**, que pone en marcha el reloj de 14 días. |
| 3 | Enviar a revisión de Apple (normalmente 1 o 2 días), corregir y publicar en App Store. |
| 4 y 5 | Termina la prueba cerrada, solicitas producción (hasta unos 7 días) y publicas en Google Play. |

### 5.6 Costos

| Concepto | Costo | Notas |
|---|---|---|
| Apple Developer Program | 99 USD al año | Sin él no hay TestFlight ni App Store |
| Google Play Console | 25 USD una vez | — |
| Mac con Apple silicon (si no tienes) | Variable | Sin alternativa sencilla para iOS con Capacitor 9 |
| Android con Android 10 o posterior (si no tienes) | Variable | Obligatorio para la cuenta personal de Google |
| Dominio propio (opcional) | Unos 10 a 20 USD al año (a confirmar) | Correo de contacto, política de privacidad y lo necesario si algún día usas TWA |
| Comisiones de Apple (solo si cobras) | 15 % con el Small Business Program | — |
| Comisiones de Google (solo si cobras) | Hoy, en México y la mayoría de países: 15 % sobre el primer millón de USD al año (a confirmar en Play Console). | Estructura nueva en el EEE, el Reino Unido y EE. UU. desde el 30 de junio de 2026: 20 % en compras dentro de la app para instalaciones nuevas (15 % en programas como Level Up), 10 % en suscripciones y un 5 % aparte si usas la facturación de Google Play. Llega al resto del mundo a más tardar el 30 de septiembre de 2027 ([blog](https://android-developers.googleblog.com/2026/03/a-new-era-for-choice-and-openness.html), [Google](https://support.google.com/googleplay/android-developer/answer/112622)). Las apps de pago y el país que cuenta (el del comprador), a confirmar. |
| Impuestos de tu país (en México, ante el SAT) | — | Consúltalo con un contador si vas a cobrar |

---

## 6. Modelo de negocio

| Modelo | Cómo se vería en Nueve Vidas | Qué implica técnicamente | Privacidad y trámites | A favor | En contra |
|---|---|---|---|---|---|
| **Gratis, sin anuncios ni compras** | Todo el juego gratis | Nada extra | Lo más simple: "no se recopilan datos" y sin acuerdos de pago. Probablemente no seas comerciante en ninguna de las dos tiendas. | El lanzamiento más rápido, el mayor alcance y las primeras opiniones reales | No hay ingresos para cubrir los 99 USD al año |
| **Pago único** | Por ejemplo, de 2,99 a 4,99 USD | Ningún código nuevo: el precio en cada tienda, el acuerdo de apps de pago con datos fiscales y bancarios, y el perfil de pagos de Google. **Se decide antes de publicar: en Google una app gratis no se puede volver de pago** ([Google](https://support.google.com/googleplay/android-developer/answer/6334373)). | Eres comerciante: Apple publica tus datos de contacto en la UE y Google, desde marzo de 2027, tu dirección y teléfono en todo el mundo. | Simple y sin SDK. Respeta el diseño de vidas que no se recuperan. | Muchas menos descargas, más difícil de descubrir, reseñas más exigentes |
| **Gratis con desbloqueo** (demo) | Los capítulos 1 y 2 de los gatos gratis; el resto con una compra única no consumible | StoreKit 2 y Play Billing Library 8 o posterior mediante un plugin (por ejemplo `@revenuecat/purchases-capacitor` 15.2.0, compatible con Capacitor 8 y 9, o `cordova-plugin-purchase`). Un mecanismo para **restaurar compras**, que pide la directriz 3.1.1. Guardar el derecho de compra también en Preferences. Probar con usuarios de prueba de cada tienda. La compra necesita red; el resto del juego, no. | Si el servicio de compras es de un tercero, puede haber que declarar datos como el historial de compras (a confirmar según el proveedor). Eres comerciante, con los mismos datos públicos. | Buen equilibrio: el jugador prueba antes de pagar | Más trabajo y más casos raros: reembolsos, compras familiares, restauración |
| **Gratis con anuncios** | Anuncios recompensados ("+50 latas al empezar el nivel") o intersticiales entre niveles | AdMob mediante `@capacitor-community/admob` 9.0.0. Consentimiento con UMP (GDPR). Permiso de rastreo ATT en iOS si personalizas. Archivo `app-ads.txt` en un sitio tuyo (a confirmar). Los anuncios necesitan red. | Cambia casi todo: hay datos recopilados y compartidos, "rastreo", política nueva, la política de Familias si hay menores y la declaración de "Publicidad". Eres comerciante. | Ingresos sin cobrar al jugador | Con poco tráfico ganas muy poco. Choca con el tono, con relatos de muerte entre anuncios. Vender vidas rompería la Rueda. |

**Cómo decidir:**

- **Si lo que buscas es aprender y llegar a jugadores:** gratis, sin anuncios. Es lo que menos trámites tiene, lo que más rápido sale y no expone tus datos personales.
- **Si buscas recuperar costos con el mínimo de complejidad:** pago único. Pero con 8 niveles compite contra juegos gratuitos enormes, y tendrás que publicar una dirección y un teléfono.
- **Si buscas ingresos sin frenar las descargas:** gratis con desbloqueo. Es el que más trabajo da, pero el que mejor encaja con un juego de campaña.
- **Un camino escalonado razonable:**
  1. La versión 1.0 gratis y sin anuncios, para validar.
  2. Cuando existan los capítulos nuevos (El Invierno Largo, La marcha al Molino), venderlos como desbloqueo único.

  Lo que no podrás hacer en Google es convertir después la app en una de pago.
- **Anuncios:** solo tendrían sentido con mucho tráfico, y siempre sin vender vidas.

---

## 7. Cambios que necesita `games/nueve-vidas` (lista de verificación priorizada)

> Estado revisado en el commit `699b436` del 13 de diciembre de 2026. Hay trabajo sin confirmar en curso sobre la interfaz. Antes de cada envío, vuelve a medir el diseño a 667 × 375, 852 × 393, 874 × 402 y 915 × 412: en el commit `699b436` todo cabe sin scroll y "Iniciar oleada" queda visible en los cuatro tamaños.

### P0: sin esto no conviene enviar a revisión

- [x] **Diseño horizontal de teléfono.** Fila (tablero y panel lateral) en horizontal; columna cuando la ventana es alta o casi cuadrada (`max-aspect-ratio: 6/5`); variante compacta con `(orientation: landscape) and (max-height: 540px)`; la unidad elegida reemplaza a la tienda. Pruébalo también a unos 951 × 669 (iPhone Duo abierto, aproximado), 1180 × 820 y 820 × 1180.
- [x] **Zonas seguras en `#app`** (`viewport-fit=cover`, `--safe-area-inset-*` y `env()`).
- [ ] **Zonas seguras en `#overlay` y `#rotate`.** Son `position: fixed` y no heredan el `padding` de `#app`.
- [x] **Botones táctiles.** 44 px con `(pointer: coarse)`. En el teléfono horizontal, los botones pequeños y los de velocidad quedaron en 40 px. Apple recomienda 44 pt y Android 48 dp: súbelos si caben.
- [x] **Nada de gestos de web:** sin selección de texto, sin menú al mantener pulsado, sin resaltado al tocar, sin rebote y `touch-action: manipulation` en los botones. En la app, sin zoom con dos dedos (`user-scalable=no`, lo pone `preparar-www.mjs`).
- [ ] **Textos táctiles.** La tienda y la pausa ya distinguen dedo y ratón. Falta "Cómo se juega" (`showHelp()` en `js/ui.js`), que sigue mostrando "clic", "clic derecho", "Esc" y la línea de atajos en el teléfono.
- [ ] **Guardado duradero.**
  - `TD.store` y `js/nativo.js` con copia en Preferences y restauración al arrancar (sección 1.8).
  - Incluye `anim.js` y la clave `nueveVidas.shake`.
  - "Nueva partida" y el borrado de `fatal()` borran también la copia nativa.
  - Volver a leer las preferencias de sonido, música y sacudida después de restaurar.
- [x] **Segundo plano en la web:** pausa y `TD.audio.suspend()` con `visibilitychange`; `unlock()` reanuda en cualquier estado distinto de `running`.
- [ ] **Segundo plano en la app:** el evento `pause` del plugin App en `nativo.js`.
- [ ] **Contexto de audio trabado:** si no avanza tras `resume()`, crear uno nuevo (sección 2.7).
- [ ] **Botón Atrás de Android:** `ui.atras()` con el mapa de pantallas de la sección 1.8.
- [ ] **Sin rastro de claude.ai en la app.** `<claude-share>` se quita en la copia, `nube.js` queda inactivo y ningún texto menciona otra plataforma.
- [x] **Sin red.** Ninguna fuente, script ni hoja de estilos externos. Falta probar la primera apertura en modo avión.
- [ ] **Privacidad dentro del juego.** `privacidad.html` y un botón "Privacidad" en el menú o en "Cómo se juega" que muestre el texto sin conexión.
- [ ] **Arranque limpio.**
  - Fondo `#15201a` en la configuración, la pantalla de inicio y `body`.
  - `SplashScreen.hide()` al pintar el menú, desde `fatal()` y con la red de seguridad de 5 segundos.
  - Sin destello blanco.
- [ ] **Orientación nativa.** iPhone solo en horizontal. iPad en las cuatro orientaciones, o una app solo para iPhone. Android con `sensorLandscape` y `android:appCategory="game"` (sección 2.5).
- [x] **No pintar detrás de los menús.** `UI.loop()` dibuja el tablero una vez y se detiene mientras haya una pantalla abierta.
- [ ] **Rendimiento en gama media.**
  - Hecho: calidad inicial "medio" y K ≤ 3 en pantallas táctiles.
  - Falta: medir los cuadros perdidos por la diferencia entre marcas de tiempo de `requestAnimationFrame`, además del tiempo de JavaScript.
  - Meta: 60 cuadros por segundo estables durante 15 minutos en un Android de gama media.
- [ ] **Mensaje de error para el jugador.** La pantalla de `fatal()` en `js/main.js` habla de "el archivo del nivel o de la unidad que acabas de tocar". En la app debe decir algo como "Algo salió mal; puedes borrar la partida y empezar de nuevo".

### P1: muy recomendable para la primera versión

- [ ] **Íconos y pantalla de inicio** generados a partir de los sprites del juego (`tools/icono.mjs`, sección 3.1), con la capa monocroma de Android a mano. Revisa el ícono en modo oscuro y tintado en iOS.
- [ ] **Capturas automatizadas** con `tools/capturas-tienda.mjs` en todos los tamaños de la sección 3.3.
- [ ] **Vibración en los golpes** que importan (estampón, jefe, vida perdida), con un ajuste para apagarla junto al de sacudida: `TD.nativo.vibrar('HEAVY')`, con mesura.
- [ ] **Animaciones de impacto** (zarpazos, estampón):
  - `anim.js` ya apaga la sacudida por defecto con `prefers-reduced-motion`, y la pausa tiene un interruptor.
  - Evita destellos de pantalla completa más de tres veces por segundo (criterio WCAG 2.3.1).
  - Mídelas en un teléfono de gama media.
- [ ] **Pantalla encendida durante las oleadas.**
  - Primero prueba la API Screen Wake Lock (`navigator.wakeLock`) en los dos WebView (a confirmar que esté disponible).
  - Si no hay, el plugin comunitario `@capacitor-community/keep-awake` va en la 8.0.1 y acepta Capacitor 8 o posterior. Que compile y funcione con Capacitor 9, a confirmar.
- [ ] **Prioridad de disparo con botones.** Cambia el `<select id="tp-targeting">` por botones segmentados, más cómodos con el dedo.
- [ ] **Ajustes y créditos:** versión del juego, enlace a la política, créditos y licencias (Capacitor es MIT; la tipografía, OFL si se agrega).
- [x] **Pista en la pausa sobre el interruptor de silencio** (en pantallas táctiles).
- [ ] **Menos basura de memoria.** Guarda en caché los búferes de ruido de `noise()` en `js/audio.js`, como ya hace `music.js`; hoy se crea uno nuevo en cada impacto.

### P2: después del lanzamiento

- [ ] **Exportar e importar partida** como código de texto (`@capacitor/share` en la app; copiar y pegar en la web).
- [ ] **Sincronización entre dispositivos** (iCloud key-value o Play Games Services), actualizando las declaraciones de privacidad.
- [ ] **Logros y marcadores** de Game Center y Play Games.
- [ ] **Manifiesto web (PWA) para la versión web.**
  - `manifest.webmanifest` con `display: fullscreen`, `orientation: landscape`, `background_color: #15201a` e íconos de 192 y 512, incluido uno *maskable*.
  - Un *service worker* que precargue todos los archivos.
  - `npx capacitor-assets generate --pwa` puede generar los íconos.
  - Solo es imprescindible si algún día usas TWA.
- [ ] **Monetización** según el modelo elegido (sección 6).
- [ ] **Ficha en inglés** y, más adelante, el juego traducido.

---

## 8. Lista final antes de enviar a revisión

- [ ] Primera apertura en modo avión, en iPhone, iPad y Android.
- [ ] Cerrar la app a la fuerza a mitad de un nivel y volver a abrirla: la partida sigue entera, y las vidas perdidas siguen perdidas.
- [ ] Recibir una llamada, o activar Siri o una alarma, durante una oleada: el juego se pausa y el sonido vuelve.
- [ ] Mandar la app a segundo plano y regresar: aparece la pausa y no suena nada mientras está oculta, también en Android.
- [ ] Interruptor de silencio del iPhone y volumen a cero.
- [ ] Girar el teléfono: se queda en horizontal. En iPad, girar y usar la pantalla dividida: el diseño se adapta.
- [ ] El botón Atrás de Android en cada pantalla.
- [ ] Zonas seguras con la Dynamic Island a la izquierda y a la derecha, también en los menús.
- [ ] 15 minutos seguidos en un Android de gama media: fluido y sin calentarse demasiado.
- [ ] Ícono en modo claro, oscuro y tintado. Pantalla de inicio sin destello blanco.
- [ ] La política de privacidad se abre desde el juego y desde la URL. La URL de soporte funciona.
- [ ] No queda texto de "clic", ni atajos de teclado en el teléfono, ni botones de desarrollo, ni menciones a claude.ai.
- [ ] Versión y número de compilación subidos en Xcode y en `build.gradle`.
- [ ] `PrivacyInfo.xcprivacy` incluido y `ITSAppUsesNonExemptEncryption = NO`.
- [ ] Declaración de comerciante hecha en las dos tiendas.
- [ ] Capturas en todos los tamaños obligatorios, sin transparencia. Desde abril de 2027, también las de iPhone Duo.

---

## 9. A confirmar

Esto no lo pude verificar en una fuente oficial, o es probable que cambie:

1. Si un ícono con canal alfa sigue haciendo fallar la subida a Apple (ITMS-90717) cuando se usa Icon Composer.
2. Si las pantallas con scroll interno (la Crónica) funcionan con `ios.scrollEnabled: false`.
3. Si hace falta la línea nativa de modo inmersivo en Android para que las barras se escondan solas tras deslizar.
4. Si el WebView de Android dispara `visibilitychange` al pasar a segundo plano. El evento `pause` de `nativo.js` lo cubre de todos modos.
5. El comportamiento del interruptor de silencio con audio web en WKWebView.
6. La disponibilidad de Screen Wake Lock en WKWebView y en el WebView de Android, y si `@capacitor-community/keep-awake` funciona con Capacitor 9.
7. Si quitar el permiso `INTERNET` rompe la carga local en Android (la recomendación es dejarlo).
8. Cómo se comporta en iPhone Duo una app bloqueada en horizontal, y qué pasa con el pliegue sobre el tablero.
9. Cómo se ve en iPadOS 27 una app publicada solo para iPhone.
10. Cuándo el aviso "Support for all orientations will soon be required" pasa a ser un rechazo.
11. Si Apple exigirá el SDK de iOS 27 desde abril de 2027, que dejaría fuera las Macs Intel.
12. La comisión de Google que aplica a México y a las apps de pago hasta que llegue la estructura nueva.
13. Los plazos del número D-U-N-S en Apple y cuánto dura la reserva de un nombre en App Store Connect.
14. Si eres "comerciante" según la DSA. Pregúntalo a un abogado o contador.
15. El resultado real de los cuestionarios de edad: Apple 9+ o 13+ y PEGI 7 / ESRB E o E10+ son estimaciones.
16. Si las leyes de edad de Utah, Luisiana u otros lugares obligan a algo a un juego sin cuentas ni compras.
17. Si Google aplica la política de Familias a una ficha con arte que pueda atraer a niños aunque el público elegido sea de 13 años o más.
18. Los límites de tamaño de los juegos guardados de Play Games Services.
19. Que `UserDefaults` entre en los respaldos de iCloud.

---

## Fuentes

**Apple**
- [Requisitos próximos y vigentes (SDK, iOS mínimo, edades, DSA, motivos de API)](https://developer.apple.com/news/upcoming-requirements/)
- [Clasificaciones por edad actualizadas](https://developer.apple.com/news/?id=ks775ehf) · [Referencia de clasificaciones](https://developer.apple.com/help/app-store-connect/reference/age-ratings)
- [Requisitos de edad en Brasil, Australia, Singapur, Utah y Luisiana (24 de febrero de 2026)](https://developer.apple.com/news?id=f5zj08ey)
- [Especificaciones de capturas](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications)
- [iPhone Duo: preparar y enviar apps (5 de octubre de 2026)](https://developer.apple.com/news/?id=kkphp5qo) · [Preparing your app for iPhone Duo](https://developer.apple.com/documentation/technologyoverviews/preparing-your-app-for-iphone-duo)
- [TN3192: UIRequiresFullScreen obsoleto](https://developer.apple.com/documentation/technotes/tn3192-migrating-your-app-from-the-deprecated-uirequiresfullscreen-key) · [TN3208: pantalla de inicio obligatoria](https://developer.apple.com/documentation/technotes/tn3208-preparing-your-apps-launch-screen-to-meet-app-store-requirements)
- [Foro: "Support for all orientations will soon be required"](https://developer.apple.com/forums/thread/810952) · [Foro: Xcode 27 y Macs Intel](https://developer.apple.com/forums/thread/829619)
- [Notas de la versión de Xcode 27](https://developer.apple.com/documentation/xcode-release-notes/xcode-27-release-notes) · [Versiones de Xcode](https://developer.apple.com/support/xcode/)
- [Directrices de revisión de App Store](https://developer.apple.com/app-store/review/guidelines/) · [Tiempos de revisión](https://developer.apple.com/help/app-review/after-submitting-for-review/review-status)
- [Resumen de TestFlight](https://developer.apple.com/help/app-store-connect/test-a-beta-version/overview-of-testflight/) · [Inscripción y cuota](https://developer.apple.com/support/enrollment/) · [Small Business Program](https://developer.apple.com/app-store/small-business-program/)
- [Requisitos de comerciante (DSA)](https://developer.apple.com/help/app-store-connect/manage-compliance-information/manage-european-union-digital-services-act-trader-requirements) · [Regulación de exportación de cifrado](https://developer.apple.com/documentation/security/complying-with-encryption-export-regulations)
- [Privacidad de la app en App Store](https://developer.apple.com/support/app-privacy-on-the-app-store) · [Privacidad y uso de datos](https://developer.apple.com/app-store/user-privacy-and-data-use/)
- [HIG: íconos de app](https://developer.apple.com/design/human-interface-guidelines/app-icons) · [Etiquetas de accesibilidad](https://developer.apple.com/help/app-store-connect/manage-app-accessibility/overview-of-accessibility-nutrition-labels)
- [NSUbiquitousKeyValueStore](https://developer.apple.com/documentation/foundation/nsubiquitouskeyvaluestore)
- WebKit: [bug 240646](https://bugs.webkit.org/show_bug.cgi?id=240646) · [bug 273511](https://bugs.webkit.org/show_bug.cgi?id=273511)

**Capacitor e Ionic**
- [Actualizar a Capacitor 9](https://capacitorjs.com/docs/updating/9-0) · [Actualizar a Capacitor 8](https://capacitorjs.com/docs/v8/updating/8-0) · [Configuración del entorno](https://capacitorjs.com/docs/v8/getting-started/environment-setup)
- [@capacitor/core en npm](https://www.npmjs.com/package/@capacitor/core)
- [Guía de almacenamiento](https://capacitorjs.com/docs/guides/storage) · [Preferences](https://capacitorjs.com/docs/apis/preferences) · [Manifiesto de privacidad en iOS](https://capacitorjs.com/docs/ios/privacy-manifest)
- [System Bars](https://capacitorjs.com/docs/apis/system-bars) · [Configuración](https://capacitorjs.com/docs/config) · [App](https://capacitorjs.com/docs/apis/app) · [Screen Orientation](https://capacitorjs.com/docs/apis/screen-orientation)
- [Íconos y pantallas de inicio](https://capacitorjs.com/docs/guides/splash-screens-and-icons) · [cap build](https://capacitorjs.com/docs/cli/commands/build)
- Paquetes revisados por dentro: `@capacitor/core`, `cli`, `ios` y `android` 9.2.0; `app`, `preferences` y `splash-screen` 9.0.2; `haptics` 9.0.0; `@capacitor/assets` 4.0.0.

**Google y Android**
- [Nivel de API objetivo](https://developer.android.com/google/play/requirements/target-sdk) · [Play Billing Library: calendario](https://developer.android.com/google/play/billing/deprecation-faq) · [Páginas de 16 KB](https://developer.android.com/guide/practices/page-sizes)
- [Prueba cerrada para cuentas personales nuevas](https://support.google.com/googleplay/android-developer/answer/14151465) · [Verificación del dispositivo](https://support.google.com/googleplay/android-developer/answer/14316361) · [Registro en Play Console](https://support.google.com/googleplay/android-developer/answer/6112435) · [Información necesaria para crear la cuenta (D-U-N-S)](https://support.google.com/googleplay/android-developer/answer/13628312)
- [Declaración de comerciante (DSA)](https://support.google.com/googleplay/android-developer/answer/17594752?hl=en) · [Verificación de desarrolladores de Android](https://developer.android.com/developer-verification/guides)
- [Política de datos del usuario y de privacidad](https://support.google.com/googleplay/android-developer/answer/10144311) · [Sección de seguridad de los datos](https://support.google.com/googleplay/android-developer/answer/10787469) · [SDK de anuncios autocertificados para Familias](https://support.google.com/googleplay/android-developer/answer/12918983)
- [Pasar una app de gratis a pago](https://support.google.com/googleplay/android-developer/answer/6334373) · [Tarifas de servicio](https://support.google.com/googleplay/android-developer/answer/112622) · [Blog: "A new era for choice and openness" (marzo de 2026)](https://android-developers.googleblog.com/2026/03/a-new-era-for-choice-and-openness.html)
- [Android 17: se ignoran las restricciones de orientación](https://developer.android.com/about/versions/17/changes/ff-restrictions-ignored) · [Orientación y tamaño de la app](https://developer.android.com/develop/adaptive-apps/guides/app-orientation-aspect-ratio-resizability)
- [Recursos gráficos de la ficha](https://support.google.com/googleplay/android-developer/answer/9866151) · [Pistas de prueba](https://support.google.com/googleplay/android-developer/answer/9845334) · [Estado de publicación y tiempos de revisión](https://support.google.com/googleplay/android-developer/answer/9859751)
- [Android vitals](https://developer.android.com/games/optimize/vitals) · [Auto Backup](https://developer.android.com/identity/data/autobackup) · [Juegos guardados de Play Games Services](https://developer.android.com/games/pgs/android/saved-games)
- [Íconos adaptativos](https://developer.android.com/develop/ui/views/launch/icon_design_adaptive) · [Firmar tu app](https://developer.android.com/studio/publish/app-signing)
- [Clasificaciones de contenido en Google Play](https://support.google.com/googleplay/answer/6209544) · [Etiquetas PEGI](https://www.pegi.info/what-do-the-labels-mean)
- TWA: [Chrome: Trusted Web Activity](https://developer.chrome.com/docs/android/trusted-web-activity/) · [web.dev: usar una PWA en tu app de Android](https://web.dev/articles/using-a-pwa-in-your-android-app)
