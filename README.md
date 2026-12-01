# EcoMonitor · Landing 3D

Landing de presentación de producto, controlada por scroll, para **EcoMonitor**: la maqueta de un parque inteligente a escala con Internet de las Cosas (Implementación de Internet de las Cosas, Tecnológico de Monterrey, Campus Monterrey).

> Estado: **Checkpoint 3** (inicio como la primera versión, dashboard en vivo y API de solo lectura para Aiven). El pulido y la publicación llegan en el checkpoint 4.

## Cómo correrlo

Requiere Node 20 o más nuevo.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # pruebas unitarias (vitest)
npm run build      # compila a dist/
npm run preview    # sirve dist/ en http://localhost:4173
```

## Conectar los datos reales (Aiven)

La página funciona sola con datos de muestra. Para ver las lecturas reales hay que correr la API de `backend/`.

1. **Usuario de solo lectura.** En Aiven (o MySQL Workbench conectado como `avnadmin`) corre `backend/sql/usuario_lectura.sql`
   después de cambiar la contraseña. Ese usuario solo puede leer sensores, actuadores, NodeMCU, zonas y alertas;
   no puede ver `Empleado` (contraseñas, correos, teléfonos) ni escribir nada.
2. **Certificado.** En Aiven → tu servicio MySQL → *Overview*, descarga el **CA certificate** y guárdalo como `backend/ca.pem`.
3. **Variables.** Copia `backend/.env.example` como `backend/.env` y llena host, puerto, usuario y contraseña.
   El `.env` y el `ca.pem` nunca se suben a GitHub.
4. **API.**
   ```bash
   cd backend
   python -m venv .venv && source .venv/bin/activate   # en Windows: .venv\Scripts\activate
   pip install -r requirements.txt
   python app.py            # http://localhost:5000/api/kpis
   python -m pytest -q      # pruebas de la API (no necesitan la base)
   ```
5. **Página.** En la raíz, copia `.env.example` como `.env` (trae `VITE_API_URL=http://localhost:5000`) y corre `npm run dev`.
   El dashboard dice "En vivo desde MySQL en Aiven" y se actualiza cada minuto.
   La página de tablas, en http://localhost:5173/lecturas/, muestra las 5 tablas de lectura y se actualiza cada 20 s.

> En macOS el puerto 5000 lo ocupa el Receptor de AirPlay (responde 403). Pon `PORT=5001` en `backend/.env` y `VITE_API_URL=http://localhost:5001` en `.env`.

### Endpoints (todos GET, de solo lectura)

| Ruta | Qué devuelve |
|---|---|
| `/api/kpis?desde&hasta` | humedad del suelo (%), alertas de incendio, AQI promedio, vasos, luz ambiental |
| `/api/series/aire` | AQI promedio por hora del día |
| `/api/series/humedad` | humedad promedio por hora del día |
| `/api/series/bebedero` | vasos por día y acumulado (botellas ahorradas) |
| `/api/series/oscurece` | primera activación de la tira LED por día |
| `/api/alarmas?pagina&limite` | bitácora de veces que sonó el buzzer |
| `/api/lecturas/<tabla>?pagina&limite&desde&hasta` | filas de `humedad`, `aire`, `luz`, `led` (Activacion_led), `flama` o `infrarrojo`, de la más nueva a la más vieja (caché de 10 s) |
| `/api/estado` | última lectura de cada sistema y los NodeMCU (la usa la maqueta 3D) |
| `/api/zonas`, `/api/rango` | zonas del parque y primer/último día con lecturas |

`desde` y `hasta` van en formato `AAAA-MM-DD`. Todas las consultas son parametrizadas, la sesión es `READ ONLY`,
la conexión usa SSL, CORS solo acepta los sitios de `ALLOWED_ORIGINS` y cada respuesta se guarda 30 s en caché.

**Supuestos que conviene confirmar:** la columna `humedad_pct` guarda la lectura cruda del sensor (0–1023, más alto = más seco) y se muestra
como `(1023 − lectura) / 1023 × 100`, igual que en Looker (si ya guarda %, pon `HUMEDAD_ES_ADC=0`); el AQI es el promedio de `Lectura_aire.valor_sensor`;
los vasos son las lecturas del infrarrojo con `objeto_detectado = 1`; las alertas son las activaciones del buzzer con `encendido = 1`.

## Stack

- Vite + React + TypeScript
- React Three Fiber, `@react-three/drei`, `@react-three/postprocessing` (N8AO, Bloom, Vignette, ToneMapping ACES)
- GSAP + ScrollTrigger (línea de tiempo con `scrub`) y ScrollToPlugin (navegación)
- `maath/easing` (`damp3`) para amortiguar la cámara
- Zustand para el estado de la escena y el periodo del dashboard
- TanStack Query (actualización cada 60 s) y Recharts para el dashboard
- Flask + PyMySQL + DBUtils (pool) para la API

## Estructura

```
src/
  config/maqueta.ts          Medidas (cm), posiciones de objetos, 5 sistemas y colores
  content/sections.ts        Secciones de la narrativa: textos, lado de la tarjeta y toma de cámara
  state/sceneStore.ts        Zustand: sección activa, progreso, modo noche, sistema seleccionado, movimiento reducido
  scroll/
    scrollState.ts           Estado mutable que GSAP escribe y la escena lee cada cuadro (sin renders de React)
    useScrollTimeline.ts     ScrollTriggers: progreso global, línea de tiempo de construcción y tarjetas
    cameraMath.ts            Funciones puras scroll → cámara (con pruebas en cameraMath.test.ts)
  three/
    Experience.tsx           Canvas, niebla, posprocesado
    Lights.tsx               Luz de plano técnico → luz de producto, entorno con Lightformers, sombra de contacto
    CameraRig.tsx            Cámara sobre CatmullRomCurve3, damp3, parallax con el mouse y setViewOffset
    Blueprint.tsx            Plano técnico: retícula, contorno, cotas y los 5 sistemas numerados
    MdfBox.tsx               Caja de MDF procedural con finger joints, rejilla, orificio de cable y 2 niveles
    Surface.tsx              Tierra, pasto, camino de grava y tiras LED (versión base)
    geometry/fingerJoints.ts Geometría de los muros con uniones de caja
    materials/mdfTexture.ts  Textura procedural de MDF
  lecturas/                  Página /lecturas/: las 5 tablas de lectura en vivo (cada 20 s), sin Three.js
  components/
    Sections.tsx             Secciones HTML con sus tarjetas
    ProgressNav.tsx          Indicador lateral de progreso (un punto por capítulo, clicable)
    Loader.tsx               Pantalla de carga con barra de useProgress
    WebGLFallback.tsx        Foto real si WebGL no está disponible o la escena falla
  three/objetos/              Letrero con LCD, bebedero con servo, alerta de fuego, riego, LDR, disco y tubo
  three/vegetacion/           Pasto instanciado (≥30k hojas con viento), piedritas, cipreses, árbol de flores, arbustos, cardos
  three/efectos/Efectos.tsx   Micro-animaciones: agua del riego, flama y ondas del buzzer, vaso y agua del bebedero, luciérnagas
  three/Electronica.tsx       Nivel inferior: 5 NodeMCU con su IP, cables, tanque y bomba (vista explotada)
  data/muestra.ts             Datos de muestra del brief (se reemplazan por la API en el checkpoint 3)
public/
  fotos/                      Fotos reales (giradas y reducidas) y sus miniaturas
  texturas/                   Recortes reales de grava y pasto sacados de las fotos
  marca/logo.png              Logo con fondo transparente
```

## Cómo funciona el scroll

- Cada sección mide 170vh y su tarjeta se queda fija (`position: sticky`) mientras se lee.
- `scrollState.seccion` es la posición continua en secciones (2.5 = mitad de la sección 2).
- La cámara se queda quieta la primera mitad de cada sección (en la portada solo el 12%) y vuela a la siguiente toma en la segunda mitad.
- La posición de la cámara y el punto al que mira recorren dos `CatmullRomCurve3` con un punto por sección, así que no hay saltos.
- La construcción (muros → niveles → luz → suelo → camino → LEDs) es una línea de tiempo de GSAP con `scrub` sobre las secciones 1 y 2.
- Con `prefers-reduced-motion`, no hay parallax, la cámara corta a la toma de la sección activa en vez de volar y las tarjetas solo hacen fade.

## Checkpoint 2: qué hay

- **Materiales**: el suelo usa las texturas reales con "texture bombing" (tres muestras giradas y mezcladas con ruido) y zonas de pasto seco. PLA terracota satinado, PLA blanco mate, LCD emisiva y LEDs con Bloom.
- **Detalle vivo**: 32,000 hojas de pasto instanciadas (14,000 en celular) con gradiente de raíz a punta y viento en el shader; 3,400 piedritas en relieve; cipreses con hojas como tarjetas con alpha y `customDepthMaterial`.
- **Narrativa**: foto real con línea de escaneo, materiales y vegetación que crece con rebote, recorrido a 2 cm sobre el camino, los 5 sistemas con micro-animación, vista explotada con la electrónica y modo noche con luciérnagas.
- **Interacción**: arrastra para girar en las secciones con vista de producto (vuelve a la toma al cambiar de sección), parallax con el mouse.
- `?captura` en la URL quita el amortiguado de la cámara (solo para capturas automáticas).

## Publicación (GitHub Pages)

Cada push a `main` construye y publica la página con `.github/workflows/pages.yml` en
`https://pamela236.github.io/EcoMonitor/`. Sin la variable `VITE_API_URL` la página usa datos de muestra
y lo indica en pantalla. Cuando la API de Flask esté desplegada, agrega `VITE_API_URL` en
Settings → Secrets and variables → Actions → Variables y vuelve a correr el workflow.
