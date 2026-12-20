---
name: videos-motion-camiones
description: Crea videos cortos de motion graphics para la app Control de camiones, con su identidad visual (verde #14524a, fondo crema, Manrope, placa amarilla colombiana, camión animado, carretera). Úsala cuando pidan un video, reel, TikTok, estado de WhatsApp, promo, anuncio, tutorial animado, intro, logo animado o cortinilla de la app, aunque no digan "motion graphics"; por ejemplo "hazme un reel mostrando cómo se emite una cuenta de cobro", "quiero un video para venderle la app a otros transportadores" o "anima el logo". Propone guion primero, construye con Remotion, HyperFrames o launch-motion y entrega un MP4 vertical.
---

# Videos de motion graphics para Control de camiones

Esta skill produce videos verticales cortos que se ven como la app: mismo color, misma letra, mismos personajes (la placa y el camión). El público son dueños de camiones y transportadores en Colombia que ven el video en el celular, muchas veces sin sonido. Todo lo que sigue sale de ahí.

## Qué se entrega

- MP4 vertical 1080×1920, 30 fps, entre 15 y 30 segundos. Es el formato de Reels, TikTok y estados de WhatsApp, que es donde se va a ver.
- El proyecto del video en su carpeta, para poder corregirlo después.
- Tres tipos de pieza, cada una con su estructura (ver "Estructuras"): promo para vender la app, tutorial de uso, intro o branding.

## Identidad visual

Tómala del código de la app, no de memoria, porque puede cambiar: `src/app/globals.css` (tokens y estilos de la placa) y `src/app/layout.tsx` (fuente). Hoy es así:

| Elemento | Valor |
|---|---|
| Primario | `#14524a` (verde) |
| Fondo | `#f4f2ec` (crema) |
| Tinta | `#1b1f23` |
| Placa | amarillo `#fcd116`, borde negro 3px, "COLOMBIA" arriba, texto 800 |
| Caja de carga | `#c98b3b` con borde `#8a5a1c` |
| Fuente | Manrope (pesos 400, 700, 800) |

El ícono de la app (`public/icono-512.png`) es el camión cargado sobre verde: úsalo como cierre de marca, redibujado en vector para que no se pixele. Sobre fondo verde, el borde de la carrocería va en `#0b2e2a` como en el ícono; con el verde primario se pierde. Mejora el camión en detalle (rines, faro, humo, suspensión), pero sin salirte del estilo plano del ícono: un camión realista ya no se parece a la app.

### Base reutilizable

Ya existe un proyecto Remotion con todo esto resuelto y probado: `C:\Users\giort\OneDrive\Escritorio\videos-control-camiones\2026-12-13-pruebas\`. Para un video nuevo, copia esa carpeta (sin `node_modules`, `salida` ni `cuadros`), corre `npm install` y cambia solo `src/videos.tsx` y `src/config.ts`. Rehacer las piezas cuesta horas y repite errores ya corregidos.

- `src/camion.tsx`: `CamionPro` (rines que giran según `recorrido`, suspensión, luces, humo, cajas que caen) y `Paisaje` (vista lateral con paralaje: nubes, cerros, árboles, carretera).
- `src/telefono3d.tsx`: Android genérico en 3D con `@remotion/three` y la pantalla HTML pegada al vidrio.
- `src/pantallas.tsx`: pantallas de la app (viaje, cuenta de cobro, diálogo de confirmar, cobros, pantalla de bloqueo de Android con el aviso) con las clases Tailwind reales.
- `src/piezas.tsx`: títulos cinéticos, placa, sello, carretera en perspectiva, cierre de marca.

Los componentes de la app (`Placa.tsx`, `CamionAnimado.tsx`) se animan con CSS. En Remotion eso no sirve: el render captura cuadro por cuadro y la animación CSS no sigue el reloj del video. Por eso la base los redibuja con `useCurrentFrame()`, `interpolate` y `spring`.

### Teléfono y pantallas

- El teléfono es un Android genérico modelado en código: sin marca, sin licencia y sin modelos descargados. El usuario no quiere pagar licencias ni mostrar marcas de terceros; mantén el teléfono sin logos ni diseños reconocibles de una marca. La pantalla no es una textura: es HTML encima del 3D, deformado con `matrix3d` (homografía) a partir de las 4 esquinas del vidrio proyectadas con la misma cámara. Así queda nítida y usa las clases reales. Si la pantalla mira hacia atrás (en un giro), se oculta y se ve el dorso con las cámaras.
- Las pantallas se recrean con las clases Tailwind de `src/app/...` (`@remotion/tailwind-v4` con los tokens de `globals.css` en `src/estilos.css`), no con capturas: la app local apunta a la base real y una captura se llevaría datos de clientes.
- Las coordenadas de los toques se miden, no se adivinan: la composición `Medir` renderiza las pantallas planas a 1:1 y ahí se lee la `y` de cada botón.
- Los títulos van después del teléfono en el JSX y con borde del color del fondo, para que queden encima cuando se acerca.
- La barra de estado, la pantalla de bloqueo y las notificaciones son de estilo Android (cámara perforada, reloj grande, tarjeta "Camiones · ahora"), porque así se ve en el teléfono de la mayoría de transportadores.

## Proceso

### 1. Entender el pedido

Saca del mensaje: tipo de pieza, mensaje principal y para quién es. Si falta algo que cambie el guion (por ejemplo, qué función mostrar en un tutorial), pregunta una sola vez, todo junto. Lo demás asúmelo y dilo en el guion. Formato y duración ya están decididos arriba; no los preguntes salvo que el usuario pida otra cosa. Palabras como "cortico" o "bacano" no son dudas: "cortico" es 15 s, "bacano" es más ritmo y más movimiento dentro de la marca.

Antes del guion, mira la app de verdad, porque un tutorial con botones que no existen enseña mal y una promo con funciones inventadas promete de más:

- Tutorial: lee la pantalla de esa función en `src/app/...` y copia los textos exactos de botones y títulos, incluidas las confirmaciones (por ejemplo, emitir una cuenta pide "Sí, emitir").
- Promo: escoge las funciones del resumen de `README.md` (viajes y manifiestos, cuentas de cobro y pagos, gastos, conductores, mantenimientos, papeles que vencen con avisos al celular). Si no te dicen cuáles, elige las 2 o 3 que más le duelen a un transportador: cobrar a tiempo y que no se le venzan los papeles.

### 2. Guion antes de construir

Escribe el guion como tabla y espera aprobación. Construir y renderizar cuesta tiempo; corregir una tabla no.

```
Pieza: Tutorial — emitir una cuenta de cobro (20 s)
| # | Tiempo   | En pantalla                                   | Texto en pantalla                 | Movimiento                  |
|---|----------|-----------------------------------------------|-----------------------------------|-----------------------------|
| 1 | 0–3 s    | Placa ABC123 entra y rebota                   | ¿Ya cobraste ese viaje?           | Placa cae con spring        |
| 2 | 3–7 s    | Detalle del viaje: Bogotá → Medellín          | 1. Abre el viaje                  | Tarjeta sube, dedo toca     |
| 3 | 7–11 s   | Pantalla "Cuenta de cobro", datos para el pago | 2. Revisa los datos              | Filas aparecen una a una    |
| 4 | 11–16 s  | "Emitir cuenta de cobro" → "Sí, emitir"       | 3. Emite                          | Toque, confirmación, sello  |
| 5 | 16–20 s  | Logo + camión cargando                        | Control de camiones               | Cajas caen, cierre en verde |
Supuestos: sin voz, solo música suave; datos inventados.
```

Al lado del guion, di qué herramienta vas a usar y por qué (ver el paso 3).

### 3. Elegir herramienta

Las tres están instaladas; carga la skill correspondiente y sigue sus reglas técnicas, porque esta skill solo pone la marca y el proceso.

- Remotion (`remotion:remotion-best-practices`, `remotion:remotion-create`, `remotion:remotion-render`): la opción por defecto. Úsala cuando el video reutilice la placa, el camión o pantallas de la app, porque son componentes React y se copian casi tal cual.
- HyperFrames (`hyperframes:hyperframes`): para intros, logos animados y piezas de branding donde un bloque del registro ya resuelve buena parte del movimiento.
- launch-motion (`launch-motion:launch-motion`): para la promo de venta, porque ya trae la estructura de un video de lanzamiento de 30 s. Adapta su ritmo a la marca de esta app, no al revés. Sus reglas de movimiento (rebote leve, escalonado, nada quieto, dedo en arco con presión) aplican a todos los videos. Su formato (1920×1080 a 60 fps) no: aquí manda el vertical 1080×1920 a 30 fps de esta skill.

Si dudas, Remotion.

### 4. Construir

- Carpeta: fuera del repo de la app, en `C:\Users\giort\OneDrive\Escritorio\videos-control-camiones\<fecha>-<nombre-corto>\`. Así las dependencias de video no tocan el `package.json` de la app ni su despliegue en Netlify.
- Zonas seguras: deja libres unos 250 px arriba y 400 px abajo, donde Reels y TikTok ponen su interfaz. Ahí no va texto ni logo.
- Reparte la altura en franjas para que nada se monte: título entre 250 y 500, protagonista (teléfono, placa, camión) entre 550 y 1250, texto de cierre y botón entre 1250 y 1520. El SVG del camión deja espacio vacío arriba para las cajas que caen; mide dónde termina la carrocería, no la caja del SVG.
- El dedo que toca un botón se va unos 10 cuadros después del toque; si se queda, tapa el texto del botón.
- Texto encima de la carretera lleva un borde del color del fondo (por ejemplo `-webkit-text-stroke` con `paint-order: stroke fill`), porque las rayas amarillas lo cruzan.
- Texto: frases de 2 a 6 palabras, mínimo 64 px, máximo una idea por escena. Se lee en un celular, rápido y casi siempre sin sonido.
- Idioma: español de Colombia, tuteo, igual que la app ("Registra tu viaje", "Emite la cuenta").
- Movimiento: entradas con `spring` suave y un elemento protagonista por escena. Entre escenas, transiciones de `@remotion/transitions` que van por CSS (`slide`, `wipe`, `pushCut`); las de shader (`zoomBlur`, `blurSlide`...) dependen de funciones experimentales del navegador. Un giro completo del teléfono sirve para cambiar de pantalla, una vez por video.
- Desenfoque de movimiento (`CameraMotionBlur`) solo en lo que se mueve rápido: placas que caen, sellos, el camión que llega. Envuelve la capa ya posicionada, no lo de adentro: cada muestra es una capa a pantalla completa y rompe el centrado del contenedor.

### 5. Revisar y renderizar

1. Renderiza cuadros clave a media escala (`npx remotion still ... --frame=N --scale=0.5`), únelos en una sola hoja con `ffmpeg -filter_complex hstack` y mírala: texto legible, nada en zonas seguras, colores exactos, nada superpuesto. Incluye el último cuadro de cada cierre, porque ahí es donde todo ya entró y se monta. En la prueba real, esta revisión encontró cuatro fallos que el código no dejaba ver.
2. Renderiza a MP4 1080×1920 (`--codec=h264 --crf=16`). Con el 3D y el desenfoque tarda varios minutos: córrelo en segundo plano.
3. Comprueba duración y resolución del archivo final (por ejemplo con `ffprobe`) antes de decir que está listo.
4. Entrega la ruta completa del MP4 y una lista corta de lo que asumiste.

## Estructuras

Promo (25–30 s): gancho con un dolor real del transportador (3 s) → la app lo resuelve, 2 o 3 funciones con la pantalla animada (18 s) → cierre con logo y llamada a la acción (5 s).

Tutorial (15–30 s): pregunta o resultado al inicio (3 s) → pasos numerados, uno por escena, recreando la pantalla de la app (hasta 22 s) → cierre con logo (3 s). Si los pasos no caben en 30 s, propón dividirlo en dos videos.

Intro o branding (3–8 s): placa o camión como protagonista, termina en el nombre de la app sobre fondo crema o verde. Debe funcionar en bucle o como cortinilla al inicio de otros videos.

## Datos y privacidad

Por defecto usa datos inventados: placas con formato colombiano tipo `ABC123`, nombres y clientes ficticios, valores redondos. La base de Supabase tiene datos reales del negocio (clientes, pagos, conductores) y un video se comparte en redes, así que no la consultes ni copies de ella, ni siquiera para "que se vea real". Las pantallas se recrean con datos inventados (ver "Teléfono y pantallas"); no uses capturas de la app.

Si el usuario pide sus propios datos (por ejemplo, las placas de sus camiones), es su decisión: avísale en una línea que quedarán visibles para quien vea el video, pídele que te los escriba él y usa solo esos. Datos de terceros (clientes, conductores, valores de cobros) no van aunque los pida; propón inventados.

## Límites

- No publiques ni envíes el video a ninguna red o persona; entrégalo y que el usuario decida.
- No instales nada de video dentro del repo de la app.
- Música y sonidos: solo con licencia libre o generados; si no hay, entrega sin audio y dilo.
- Si algo del guion aprobado no se puede hacer bien con la herramienta elegida, dilo y propone el cambio antes de improvisar.
