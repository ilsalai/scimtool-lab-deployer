# Nueve Vidas · la app para App Store y Google Play

Esta carpeta es el envoltorio que convierte el juego web en una app de iPhone, iPad y Android con
[Capacitor](https://capacitorjs.com). El juego sigue viviendo en `../nueve-vidas` y se sigue
abriendo en el navegador igual que siempre: aquí no hay una segunda copia del código, solo lo
necesario para empaquetarlo.

```
games/
├── nueve-vidas/                 el juego (única fuente; también es la versión web)
│   ├── js/nativo.js             puente con la app: en el navegador no hace nada
│   ├── privacidad.html          política de privacidad (la piden las dos tiendas)
│   └── tools/                   icono.mjs, capturas-tienda.mjs, prueba-nativo.mjs… (no viajan a la app)
└── nueve-vidas-app/             esta carpeta
    ├── package.json             Capacitor y sus plugins viven solo aquí
    ├── capacitor.config.json    nombre, identificador y ajustes de la app
    ├── scripts/preparar-www.mjs copia el juego a www/ y le agrega Capacitor
    ├── resources/               ícono y pantalla de inicio (ya generados)
    ├── nativo/                  archivos para copiar dentro del proyecto de Xcode
    ├── tienda/                  textos de las fichas (FICHA.md) y el script que los mide
    ├── www/                     GENERADO: lo que va dentro de la app
    ├── android/                 GENERADO por "npx cap add android"
    └── ios/                     GENERADO por "npx cap add ios"
```

Está escrito para quien nunca publicó una app. Sigue los pasos en orden; cada comando se ejecuta
dentro de `games/nueve-vidas-app`.

> **Qué se probó y qué no.** El script que arma `www/`, el puente `js/nativo.js` (con un teléfono de
> mentira), el ícono y las capturas se probaron en esta máquina. Los nombres de las variables
> globales, de los métodos y de los ajustes de Capacitor se comprobaron contra los paquetes reales
> (núcleo 9.2.0 y plugins 9.0.x). Nada de lo que necesita Xcode, Android Studio o un teléfono de
> verdad se pudo probar aquí: lo marcado con *(a confirmar)* hay que mirarlo en el dispositivo.

## 0. Lo que necesitas antes de empezar

| Para | Necesitas |
|---|---|
| Las dos tiendas | [Node](https://nodejs.org) 24 o posterior |
| Google Play | Cualquier computadora con Android Studio 2026.1.4 o posterior, un teléfono Android (Android 10 o posterior) y una cuenta de Play Console: 25 USD, una sola vez |
| App Store | Una Mac con Apple silicon, macOS Tahoe 26.6 o posterior, Xcode 27 y el Apple Developer Program: 99 USD al año |

Date de alta en las tiendas el primer día: las cuentas pueden tardar en aprobarse. Una cuenta
personal nueva de Google tiene que hacer una prueba cerrada con al menos 12 personas durante 14
días seguidos antes de poder publicar, así que ese reloj conviene echarlo a andar pronto.

## 1. Instalar Capacitor (una vez)

```bash
cd games/nueve-vidas-app
npm install
```

Crea `node_modules/` y un `package-lock.json`. El primero no se sube al repositorio; el segundo sí.

## 2. Elegir el identificador de la app (es para siempre)

Abre `capacitor.config.json` y cambia `appId`. Es el *bundle ID* en Apple y el nombre de paquete en
Google, y ninguno de los dos se puede cambiar después de publicar.

- Usa al revés un dominio que controles. Si no tienes, `io.github.tuusuario.nuevevidas`.
- Solo minúsculas, números y puntos. Sin guiones.

El script del paso 4 se niega a seguir mientras el identificador sea el de ejemplo.

**No cambies nunca** `server.androidScheme`, `server.iosScheme` ni `server.hostname` (hoy no están
en el archivo y así deben quedar): la partida guardada pertenece a esa dirección interna y, si
cambia, la app deja de encontrarla.

Lo demás de ese archivo ya está decidido:

| Ajuste | Para qué |
|---|---|
| `backgroundColor: #17100b` | El nogal oscuro del juego detrás de todo: nunca se ve un destello blanco al abrir |
| `ios.scrollEnabled: false` | Quita el rebote de página web |
| `ios.preferredContentMode: mobile` | En iPad, que se comporte como en el teléfono y no como un sitio de escritorio |
| `SplashScreen.launchAutoHide` + `launchShowDuration: 3000` | La pantalla de inicio se quita sola a los 3 segundos como red de seguridad; el juego la quita antes, en cuanto el menú está pintado |
| `SystemBars.insetsHandling: css` | Android le pasa al juego los márgenes de la cámara y de la barra de gestos |
| `SystemBars.hidden: true` | Sin barra de estado ni de navegación: el juego ocupa toda la pantalla |

## 3. Completar la política de privacidad

Las dos tiendas exigen una política de privacidad publicada **y** visible dentro de la app, aunque
el juego no recopile nada (y no recopila nada).

1. Abre `../nueve-vidas/privacidad.html` y reemplaza los dos textos resaltados: quién publica el
   juego y un correo de contacto. Borra también el `class="pendiente" data-pendiente="…"` de esas
   dos etiquetas. Conviene un correo creado para el juego, no el personal.
2. Publícala. Con GitHub Pages queda en
   `https://<usuario>.github.io/<repositorio>/games/nueve-vidas/privacidad.html`. Esa dirección es la
   que se pega en App Store Connect y en Play Console.
3. Revisa la fecha de «Última actualización».
4. Comprueba que el juego la enlaza. La página ya viaja dentro de la app, pero al escribir esto
   ningún botón la abre todavía: falta un enlace `<a href="privacidad.html">Privacidad</a>` en el menú
   o en «Cómo se juega» (`../nueve-vidas/js/ui.js`). Sin él, las tiendas pueden rechazar la app.

El paso 4 no deja pasar una política con datos por completar.

## 4. Armar la copia del juego

```bash
npm run preparar
```

Copia `../nueve-vidas` a `www/` y la deja lista para la app:

- deja fuera `tools/`, los `.md`, las plantillas y el guardado en la nube de la versión web;
- de la carpeta del juego solo lleva las páginas y lo que ellas usan: si quedó ahí una carpeta de
  capturas o de pruebas, no viaja (y lo avisa);
- quita de las páginas lo que es solo de la web;
- se detiene si algo de lo copiado nombra una dirección `http(s)://` (la app tiene que abrir en
  modo avión), si un archivo enlazado no existe, o si quedó algún rastro de la versión web;
- agrega los `<script>` de Capacitor antes del juego.

Si falla, dice qué archivo y qué línea. Corrige en `../nueve-vidas` y vuelve a ejecutarlo: `www/`
nunca se edita a mano, se regenera.

Para mirar la copia en el navegador o pasarle las pruebas antes de tener todo lo anterior resuelto:

```bash
node scripts/preparar-www.mjs --sin-capacitor       # copia de prueba, NO sirve para la app
RAIZ=www node ../nueve-vidas/tools/smoke.mjs        # recorre el juego en Chromium
```

## 5. Crear los proyectos nativos (una vez)

```bash
npx cap add android
npx cap add ios          # solo en macOS
```

Aparecen las carpetas `android/` e `ios/`: son proyectos normales de Android Studio y de Xcode.

## 6. Ícono y pantalla de inicio

Los archivos de origen ya están en `resources/`, dibujados con el arte del propio juego:

| Archivo | Qué es |
|---|---|
| `icon-only.png` | El ícono completo, 1024 × 1024, sin transparencia |
| `icon-foreground.png` / `icon-background.png` | Las dos capas del ícono adaptable de Android |
| `splash.png` / `splash-dark.png` | La pantalla de inicio, 2732 × 2732 |
| `tienda/play-icono-512.png` | El ícono que pide la ficha de Google Play (se sube a mano en Play Console) |
| `tienda/play-destacado-1024x500.png` | El gráfico destacado de la misma ficha: los dos bandos y el emblema, sin texto |

Para generar a partir de ellos todos los tamaños que usa cada sistema:

```bash
npm run recursos
```

Después, mira el resultado: en Xcode, *App → Assets → AppIcon*; en Android Studio, la carpeta
`res/mipmap-*`. Revisa el ícono en un teléfono real, también en modo oscuro.

Si algún día cambia el arte del gato, el ícono se vuelve a dibujar solo:

```bash
node ../nueve-vidas/tools/icono.mjs                       # reescribe resources/
node ../nueve-vidas/tools/icono.mjs resources --vista /tmp/vista   # además lo muestra a 180 y 60 px
```

## 7. Android Studio: qué tocar

```bash
npm run sync             # arma www/ y lo copia a los proyectos nativos
npx cap open android     # abre Android Studio
```

1. **Que sea un juego y vaya en horizontal.** En `android/app/src/main/AndroidManifest.xml`:

   ```xml
   <application android:appCategory="game" …>
     <activity android:name=".MainActivity" android:screenOrientation="sensorLandscape" …>
   ```

   `appCategory="game"` no es un adorno: desde Android 17, en tabletas y plegables el sistema
   ignora la orientación que pide una app, salvo que esté marcada como juego.
2. **Versión.** En `android/app/build.gradle`: `versionName` es la que ve el público (`"1.0.0"`) y
   `versionCode` un número entero que tiene que subir en cada archivo que envíes a Google.
3. **Probar en el teléfono.** Activa las *Opciones de desarrollador* y la *Depuración USB* en el
   teléfono, conéctalo y pulsa ▶ en Android Studio (o `npm run android` desde la terminal). Para
   ver la consola del juego: `chrome://inspect` en Chrome de la computadora.
4. **Barras que se esconden solas (opcional).** El juego oculta las barras del sistema al arrancar
   y cada vez que vuelves a la app. Si al deslizar desde el borde reaparecen y se quedan encima
   del juego, agrega esto en `android/app/src/main/java/…/MainActivity.java`, dentro de `onCreate`
   y después de `super.onCreate(…)` *(a confirmar en el dispositivo)*:

   ```java
   // arriba, con los demás import:
   import androidx.core.view.WindowCompat;
   import androidx.core.view.WindowInsetsControllerCompat;

   // dentro de onCreate: las barras asoman al deslizar y se van solas
   WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView())
       .setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
   ```
5. **Firmar.** Crea tu llave de subida una vez, fuera del repositorio, y guarda una copia junto con
   su contraseña:

   ```bash
   keytool -genkeypair -v -keystore ~/llaves/nueve-vidas-subida.jks -alias subida \
           -keyalg RSA -keysize 2048 -validity 10000
   ```

   Luego, en Android Studio: *Build → Generate Signed App Bundle / APK → Android App Bundle*, eliges
   esa llave y la variante *release*. Sale un archivo `.aab`. Google guarda la llave definitiva de
   la app (*Play App Signing*); tú solo guardas la de subida.
6. **Subir.** En Play Console: crea la app, sube el `.aab` a *Prueba interna* y pruébalo. Después,
   la prueba cerrada (12 personas, 14 días) y la solicitud de producción.
7. **Formularios de Play Console** (*Contenido de la app*): seguridad de los datos → no se recopilan
   ni se comparten datos; política de privacidad → la dirección del paso 3; anuncios → no; público
   objetivo → 13 años o más; clasificación de contenido → el cuestionario (hay combate de
   caricatura todo el tiempo).

## 8. Xcode: qué tocar

```bash
npm run ios              # arma www/, sincroniza y abre Xcode
```

1. **Firma.** *App → Signing & Capabilities*: elige tu *Team*. El *Bundle Identifier* tiene que ser
   el `appId` del paso 2.
2. **Orientación.** *App → General → Deployment Info*: en iPhone, solo *Landscape Left* y
   *Landscape Right*; en iPad, las cuatro (Apple ya no deja fijar la orientación en iPad, y el
   juego tiene un diseño en columna para cuando la ventana es alta). En `ios/App/App/Info.plist`
   queda así:

   ```xml
   <key>UISupportedInterfaceOrientations</key>
   <array>
     <string>UIInterfaceOrientationLandscapeLeft</string>
     <string>UIInterfaceOrientationLandscapeRight</string>
   </array>
   <key>UISupportedInterfaceOrientations~ipad</key>
   <array>
     <string>UIInterfaceOrientationPortrait</string>
     <string>UIInterfaceOrientationPortraitUpsideDown</string>
     <string>UIInterfaceOrientationLandscapeLeft</string>
     <string>UIInterfaceOrientationLandscapeRight</string>
   </array>
   ```
3. **Tres claves más en `Info.plist`:**
   - `ITSAppUsesNonExemptEncryption` = `NO` (el juego no cifra nada; así Apple no lo pregunta en
     cada subida);
   - `UIViewControllerBasedStatusBarAppearance` = `YES` (lo necesita Capacitor para ocultar la barra
     de estado; la plantilla ya lo trae, solo comprueba que siga ahí);
   - comprueba que exista `UILaunchStoryboardName` o `UILaunchScreen`: sin pantalla de inicio la
     subida se rechaza.
4. **Manifiesto de privacidad.** Arrastra `nativo/PrivacyInfo.xcprivacy` (de esta carpeta) al
   grupo *App* de Xcode y marca *Copy items if needed* y el *target* App. Declara que no hay
   rastreo ni datos recopilados, y el único motivo por el que la app toca una API vigilada: guarda
   la copia de la partida en `UserDefaults` (motivo `CA92.1`).
5. **Versión.** *App → General → Identity*: *Version* es la que ve el público (`1.0.0`); *Build*
   tiene que subir en cada archivo que envíes.
6. **Probar en el iPhone.** Conéctalo, elígelo arriba y pulsa ▶. Para ver la consola del juego:
   Safari de la Mac → *Desarrollo* → tu iPhone.
7. **Subir.** *Product → Archive* y, en la ventana que se abre, *Distribute App → App Store Connect
   → Upload*. A los minutos aparece en TestFlight.
8. **App Store Connect.** Privacidad de la app → «no recopilamos datos»; dirección de la política
   del paso 3; clasificación por edad → violencia caricaturesca o fantástica *frecuente* (un tower
   defense pelea todo el tiempo), que hoy da 13+; no uses la categoría Niños.

## 9. Guardar los proyectos nativos

`android/` e `ios/` están en el `.gitignore` para que el repositorio no los reciba a medio hacer.
Cuando los tengas configurados (pasos 7 y 8), **borra esas dos líneas del `.gitignore` y súbelos**:
ahí vive todo lo que tocaste a mano. Las llaves de firma (`*.jks`, `*.p12`, `*.mobileprovision`…)
no se suben nunca; el `.gitignore` ya las bloquea.

## 10. El día a día

1. Cambias el juego en `../nueve-vidas` y lo pruebas en el navegador, como siempre.
2. `npm run android` (lo instala en el teléfono conectado) o `npm run ios` (abre Xcode).

| Comando | Qué hace |
|---|---|
| `npm run preparar` | Arma `www/` a partir del juego |
| `npm run sync` | Lo anterior y copia `www/` a los proyectos nativos |
| `npm run android` | Lo anterior e instala la app en el teléfono Android conectado |
| `npm run ios` | Lo anterior y abre Xcode |
| `npm run recursos` | Genera los tamaños de ícono y pantalla de inicio |

## 11. Capturas para las fichas

```bash
node ../nueve-vidas/tools/capturas-tienda.mjs ./capturas
```

Saca ocho escenas (dos batallas de los gatos, una con jefe; el menú; la campaña; la victoria; la
Rueda; el nacimiento del otro lado; una batalla de los roedores) en cada tamaño que piden las
tiendas, en PNG sin transparencia:

| Carpeta | Tamaño | Para |
|---|---|---|
| `iphone-6.3` | 2622 × 1206 | App Store, iPhone (obligatoria) |
| `iphone-6.9` | 2868 × 1320 | App Store, iPhone grande |
| `ipad-13` | 2752 × 2064 | App Store, iPad (obligatoria si la app corre en iPad) |
| `iphone-duo-exterior`, `iphone-duo-interior` | 2034 × 1398 y 2853 × 2007 | App Store, iPhone Duo |
| `play-telefono` | 1920 × 1080 | Google Play |
| `play-tableta` | 2560 × 1440 | Google Play, tabletas |

Sirven tal cual para Google Play. Para App Store conviene repetir las definitivas en el simulador
de Xcode (⌘S): ahí la tipografía y los márgenes de la pantalla son los reales. El gráfico destacado
que Google Play pide aparte (1024 × 500) está en `resources/tienda/`.

### Los textos de la ficha

`tienda/FICHA.md` trae lo que hay que pegar en App Store Connect y en Play Console, en español y
en inglés: nombre, subtítulo, descripciones, palabras clave, la categoría, las respuestas del
cuestionario de edades, las de privacidad y la nota para el revisor. También lista las decisiones
que son tuyas (precio, público objetivo, nombre alternativo).

```bash
node tienda/medir.mjs      # cuenta cada campo contra el límite de su tienda
```

## 12. Qué hace distinto el juego dentro de la app

Todo está en `../nueve-vidas/js/nativo.js`, que en el navegador no hace nada:

- **Guardado que no se pierde.** El sistema puede vaciar el almacenamiento de una app web cuando
  falta espacio. Cada guardado se copia al almacenamiento nativo y, al abrir la app, lo que falte
  vuelve antes de que el juego lea la partida. «Nueva partida» borra también esa copia.
- **Botón Atrás de Android.** En partida abre la pausa, en pausa continúa, en los menús vuelve
  atrás y en el menú principal manda la app al fondo.
- **Pausa al perder el foco.** Una llamada o el centro de control pausan la partida y callan el
  sonido, aunque la página no llegue a ocultarse.
- **Vibración** en el estampón, la vida perdida, la caída de un jefe y la victoria. Se apaga con
  «Sacudida en los golpes», en la pausa.
- **Pantalla encendida** mientras corren las oleadas.

Se puede comprobar sin teléfono, con un Capacitor de mentira:

```bash
node ../nueve-vidas/tools/prueba-nativo.mjs
```

## 13. Antes de enviar a revisión

- [ ] Primera apertura en modo avión, en iPhone, iPad y Android.
- [ ] Cerrar la app a la fuerza a mitad de un nivel y volver a abrirla: la partida sigue entera y
      las vidas perdidas siguen perdidas.
- [ ] Recibir una llamada (o invocar al asistente) durante una oleada: el juego se pausa y, al
      volver, el sonido regresa.
- [ ] Mandar la app al fondo y regresar: aparece la pausa y no suena nada mientras está oculta.
- [ ] Interruptor de silencio del iPhone y volumen a cero.
- [ ] Girar el teléfono: se queda en horizontal. En iPad, girar y usar pantalla dividida.
- [ ] El botón Atrás de Android en cada pantalla.
- [ ] La isla dinámica a la izquierda y a la derecha: ningún botón debajo.
- [ ] Los menús en el teléfono más chico que tengas a mano: ningún botón cortado. Antes, sin
      teléfono: `node ../nueve-vidas/tools/menus.mjs ./capturas` no debe dejar avisos «¡OJO!».
- [ ] 15 minutos seguidos en un Android de gama media: fluido y sin calentarse.
- [ ] Ícono en claro, oscuro y tintado. Pantalla de inicio sin destello blanco.
- [ ] La política de privacidad se abre dentro del juego y desde su dirección pública.
- [ ] Versión y número de compilación subidos en Xcode y en `build.gradle`.
- [ ] `PrivacyInfo.xcprivacy` incluido e `ITSAppUsesNonExemptEncryption = NO`.
- [ ] Capturas en todos los tamaños obligatorios.

## 14. Si algo sale mal

| Qué pasa | Qué mirar |
|---|---|
| `npm run preparar` se detiene | El mensaje dice archivo y línea. Lo habitual: falta `npm install`, el identificador de ejemplo, o la política sin completar |
| La app se queda en la pantalla de inicio más de 3 segundos | Conecta el inspector (pasos 7.3 y 8.6) y mira la consola: el juego no llegó a arrancar |
| La app abre y la partida no se guarda entre aperturas | ¿Hiciste `npm run sync` con la copia de verdad? Una copia `--sin-capacitor` no lleva el puente |
| La pantalla se apaga durante una oleada | El juego pide el bloqueo al navegador interno y no todos lo conceden *(a confirmar)*. Instala `npm install @capacitor-community/keep-awake` y `npm run sync`: el juego lo usa solo, sin tocar código *(a confirmar que ese plugin funcione con Capacitor 9)* |
| En Android se ven las barras del sistema | El juego las oculta al arrancar y al volver a la app *(a confirmar en cada teléfono)*. Si reaparecen al deslizar desde el borde y no se van, agrega la línea del paso 7.4 |
| Tras una llamada no suena | El juego reanuda el sonido al volver y, si el motor de audio quedó trabado, lo reemplaza por uno nuevo; si aun así calla, toca la pantalla y revisa el interruptor de silencio |
| Xcode rechaza la subida por el ícono | El ícono no puede tener transparencia: vuelve a generar con `npm run recursos` a partir de `resources/icon-only.png`, que no la tiene |

**Lo que no hay que hacer:** cambiar el identificador o la dirección interna después de publicar;
subir llaves al repositorio; cargar código o tipografías desde internet (rompe el modo avión y la
revisión de Apple); editar `www/` a mano.
