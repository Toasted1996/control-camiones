# Control de camiones

App para el dueño de unos camiones: viajes y manifiestos, cuentas de cobro y pagos, gastos, conductores, mantenimientos y papeles que vencen. Funciona en el celular (se puede instalar) y en el computador.

Usa Next.js, Supabase (base de datos e ingreso) y Netlify (publicación y aviso diario).

## Correr en tu equipo

Necesitas Node.js 22.

1. `npm install`
2. Copia `.env.example` como `.env.local` y llena los valores (ver [Variables](#variables)).
3. `npm run dev` y abre http://localhost:3000.

Las pruebas se corren con `npm test`.

## Configurar Supabase

1. Crea el proyecto en Supabase.
2. Aplica las migraciones con la CLI:
   - `npx supabase login`
   - `npx supabase link --project-ref <ref-del-proyecto>`
   - `npx supabase db push`
3. En el panel, desactiva el registro público y crea a mano el usuario del dueño. Los pasos están en [supabase/README.md](supabase/README.md).

## Publicar en Netlify

1. Conecta el repositorio. La configuración de construcción ya está en `netlify.toml`.
2. En **Site configuration → Environment variables**, agrega las variables de abajo.
3. Publica la rama `main`.

Las migraciones nuevas se aplican en Supabase **antes** de publicar el código que las usa.

El aviso diario lo llama la función programada `netlify/functions/avisos.mts`, que solo corre en el sitio publicado.

## Variables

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

## Respaldo de los datos

El plan gratuito de Supabase no hace copias de seguridad. En la app: **Más → Descargar respaldo** baja un archivo `respaldo-AAAA-MM-DD.json` con todos los datos.

- Descárgalo con regularidad y guárdalo fuera del teléfono.
- El archivo tiene datos privados del negocio: no lo compartas.
- La app **no restaura** el respaldo. Recuperar los datos es un trabajo manual.
- No incluye las suscripciones a los avisos: se activan de nuevo en cada teléfono.
