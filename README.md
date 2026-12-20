# Control de camiones

App web para llevar desde el celular las cuentas de un pequeño negocio de transporte de carga: viajes, cobros, gastos, conductores, mantenimientos y papeles que vencen.

> Las capturas usan **datos de ejemplo**: placas, nombres, empresas, montos y datos de pago son inventados.

## El problema

El dueño de tres camiones llevaba todo a mano. Para saber cómo iba el negocio tenía que sumar y buscar:

- Cuánto le deben, quién y desde cuándo.
- Cuánto dejó cada camión después de gastos y comisiones.
- Cuánto se le debe a cada conductor y cuánto debe devolver de un anticipo.
- Cuándo vence el SOAT, la técnico-mecánica, el seguro o una licencia.
- Cuándo toca el cambio de aceite.

Un olvido aquí cuesta plata: una cuenta que nadie cobra o un camión detenido por un papel vencido. Además, quien la usa no es una persona técnica y la usa sobre todo desde el teléfono.

## Cómo lo abordé

1. **Entender las reglas del negocio antes de programar.** Un viaje puede ser de ida o de ida y regreso; cada trayecto tiene su manifiesto y su cuenta de cobro; hay anticipos, abonos, retenciones y plazos; la comisión del conductor es un porcentaje del viaje.
2. **Diseño y maquetas aprobados antes del código**, y un plan dividido en tareas pequeñas.
3. **Reglas de dinero aisladas y probadas.** Saldos, comisiones, ganancia y fechas viven en funciones propias con pruebas automáticas.
4. **La base de datos protege los datos.** Solo se entra con sesión, y las reglas importantes (por ejemplo, no cambiar un viaje con cuenta ya emitida) se aplican en la base y no solo en la pantalla.
5. **Probar usando la app y ajustar.** De una revisión de usabilidad salieron mejoras como el botón «Nuevo viaje» en Inicio y el aviso de viajes sin cuenta de cobro.

## Stack

| Capa | Tecnología |
|---|---|
| Aplicación | Next.js 16 (App Router), React 19, TypeScript |
| Estilos | Tailwind CSS 4 |
| Datos e ingreso | Supabase: PostgreSQL, autenticación y seguridad por filas (RLS) |
| Avisos | Web Push y una función programada |
| Publicación | Netlify |
| Pruebas | Vitest |

La app es una PWA: se puede instalar en la pantalla de inicio del celular sin pasar por una tienda.

## La solución

Una sola app donde se registra cada cosa una vez y las cuentas salen solas:

- Al guardar un viaje se calculan la comisión, el saldo y la ganancia del camión.
- La cuenta de cobro se genera con los datos del viaje y se guarda como PDF.
- Los pagos y anticipos actualizan lo que falta por cobrar.
- Papeles, mantenimientos y cuentas vencidas generan avisos.

## Cómo se ve y cómo se usa

### 1. Inicio: el mes de un vistazo

Ganancia, plata por cobrar y vencida, comisiones pendientes, avisos y la ganancia de cada camión. Al tocar una placa se abre ese camión.

<img src="img/01-inicio.png" width="320" alt="Pantalla de inicio con el resumen del mes">

### 2. Registrar un viaje

Se elige camión y conductor, se escribe la empresa (si es nueva, se crea sola) y los datos del manifiesto. «Igual que el último viaje» llena lo que se repite.

<img src="img/02-nuevo-viaje.png" width="320" alt="Formulario de nuevo viaje">

### 3. Buscar viajes

Búsqueda por manifiesto o cliente, con filtros por camión, mes y estado de cobro.

<img src="img/03-viajes.png" width="320" alt="Lista de viajes con filtros">

### 4. Seguir un viaje

Cuánto se ha pagado, cuánto falta, la comisión del conductor y cuánto debe devolver del anticipo. Desde aquí se registran pagos y gastos.

<img src="img/04-detalle-viaje.png" width="320" alt="Detalle de un viaje">

### 5. Emitir la cuenta de cobro

Se arma con los datos del viaje y se imprime o se guarda como PDF.

<img src="img/05-cuenta-de-cobro.png" width="320" alt="Cuenta de cobro">

### 6. Cobrar

Cuentas pendientes, vencidas y pagadas, con los días de atraso y el botón para registrar el pago.

<img src="img/06-cobros.png" width="320" alt="Pantalla de cobros">

### 7. Cada camión

Ganancia real del mes (viajes menos comisiones y gastos), lista de gastos y mantenimientos por kilómetros o por días.

<img src="img/07-camion.png" width="320" alt="Resumen de un camión">
<img src="img/08-mantenimientos.png" width="320" alt="Mantenimientos programados">

### 8. Vencimientos y conductores

Papeles ordenados por fecha y comisiones por conductor.

<img src="img/09-vencimientos.png" width="320" alt="Papeles que vencen">
<img src="img/10-conductores.png" width="320" alt="Conductores y comisiones">

### 9. Más

Acceso a vencimientos, conductores y clientes, avisos del teléfono, cambio de clave y descarga de un respaldo de los datos.

<img src="img/11-mas.png" width="320" alt="Pantalla Más">

## Puesta en marcha

### Correr en tu equipo

Necesitas Node.js 22.

1. `npm install`
2. Copia `.env.example` como `.env.local` y llena los valores (ver [Variables](#variables)).
3. `npm run dev` y abre http://localhost:3000.

Las pruebas se corren con `npm test`.

### Configurar Supabase

1. Crea el proyecto en Supabase.
2. Aplica las migraciones con la CLI:
   - `npx supabase login`
   - `npx supabase link --project-ref <ref-del-proyecto>`
   - `npx supabase db push`
3. En el panel, desactiva el registro público y crea a mano el usuario del dueño. Los pasos están en [supabase/README.md](supabase/README.md).

### Publicar en Netlify

1. Conecta el repositorio. La configuración de construcción ya está en `netlify.toml`.
2. En **Site configuration → Environment variables**, agrega las variables de abajo.
3. Publica la rama `main`.

Las migraciones nuevas se aplican en Supabase **antes** de publicar el código que las usa.

El aviso diario lo llama la función programada `netlify/functions/avisos.mts`, que solo corre en el sitio publicado.

### Variables

| Variable | Qué es | ¿Secreta? |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto de Supabase | No |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Llave pública (anon) de Supabase | No |
| `SUPABASE_SERVICE_ROLE_KEY` | Llave de servicio; la usa la tarea de avisos y se salta los permisos | **Sí** |
| `CRON_SECRET` | Texto largo al azar que protege la tarea de avisos | **Sí** |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Llave pública de los avisos push | No |
| `VAPID_PRIVATE_KEY` | Llave privada de los avisos push | **Sí** |
| `VAPID_SUBJECT` | Contacto para los avisos, como `mailto:correo@ejemplo.com` | No |

Las llaves de los avisos se generan una vez con `npx web-push generate-vapid-keys`.

Las secretas van solo en `.env.local` y en Netlify, nunca en el repositorio.

### Respaldo de los datos

El plan gratuito de Supabase no hace copias de seguridad. En la app: **Más → Descargar respaldo** baja un archivo `respaldo-AAAA-MM-DD.json` con todos los datos.

- Descárgalo con regularidad y guárdalo fuera del teléfono.
- El archivo tiene datos privados del negocio: no lo compartas.
- La app **no restaura** el respaldo. Recuperar los datos es un trabajo manual.
- No incluye las suscripciones a los avisos: se activan de nuevo en cada teléfono.

## Lo que sigue

- Un perfil para el dueño, que pueda registrar sin editar ni borrar (diseñado, aún sin construir).
- Exportar a Excel.
- Resolver la entrega de avisos en iPhone, que hoy falla (en Android llegan).
