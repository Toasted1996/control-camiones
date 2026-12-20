# Plan: Control de camiones multi-dueño, con roles

Estado: **planificación**. Nada de esto está construido todavía.
Fecha: 11 de diciembre de 2026.

## 1. Objetivo

Hoy la app es de un solo dueño: cualquiera que inicia sesión ve y hace todo.
El objetivo es que **varios dueños de camiones** usen la misma app, cada uno con su negocio separado, y que dentro de cada negocio cada persona haga solo lo que le corresponde según su rol.

Contexto del negocio:

- Es un **piloto**: hay que construirlo rápido, validarlo con una persona cercana y, si funciona, ofrecerlo y hacerle publicidad.
- Hay expectativa de cobrar, pero el cobro **todavía no está planificado** y queda fuera de este plan.
- El público es **dueños de camiones**. Si el piloto funciona y aparece otro tipo de negocio, se verá en una rama o versión aparte.

## 2. Decisiones tomadas (preguntas y respuestas)

| # | Pregunta | Decisión |
|---|----------|----------|
| 1 | ¿Qué roles hay? | **Administrador**, **dueño** y **conductor**. El conductor registra sus gastos y ve el origen, el destino y si el viaje es de ida o de ida y regreso. |
| 2 | ¿Qué puede hacer cada rol? | **Administrador:** crear, ver, editar y borrar (CRUD completo) en los catálogos. **Dueño:** solo crear y ver viajes y gastos, y emitir cuentas de cobro; el formulario de la cuenta de cobro sigue existiendo. **Conductor:** crear y ver sus gastos. |
| 3 | ¿Cómo entra un dueño nuevo? | Lo da de alta el **superadministrador**. No hay registro abierto. El cobro y los planes quedan para más adelante. |
| 4 | ¿Quién crea los usuarios? | El superadministrador y el administrador son **la misma persona**: el creador de la app crea todos los usuarios (primer plan). |
| 5 | ¿Un usuario puede estar en varios negocios? | No. **Un negocio pertenece a un dueño**, que tiene uno o más camiones y uno o más conductores. |
| 6 | Si dos dueños le trabajan al mismo cliente, ¿comparten la ficha? | No. **Cada negocio tiene sus propios clientes**, con su propio plazo y sus retenciones. |
| 7 | ¿Los datos de quien cobra (nombre, NIT, cuenta) quedan fijos? | No por ahora: **cada negocio los edita**. Dejarlos fijos para un negocio se conversa caso a caso. |
| 8 | ¿A quién le llegan los avisos? | Al **dueño** y a los **conductores**. |
| 9 | ¿Qué pasa con las pantallas ya hechas (agregar camión y conductor)? | Se quedan. Lo que hay que tener muy claro son **las rutas, los tokens y los permisos**. |

## 3. Roles y permisos

Siglas: C = crear, R = ver, U = editar, D = borrar. «—» = sin acceso.

| Recurso | Administrador (superadmin) | Dueño | Conductor |
|---|---|---|---|
| Negocios (empresas) | CRUD | R (el suyo) | — |
| Usuarios | CRUD | — | — |
| Camiones | CRUD | R | R (el suyo) |
| Conductores | CRUD | R | R (él mismo) |
| Clientes | CRUD | R (ver 6.1) | — |
| Viajes y tramos | CRUD | C R | R (los suyos: origen, destino, ida o ida y regreso, sin montos) |
| Gastos | CRUD | C R | C R (los suyos) |
| Cuentas de cobro (emitir) | CRUD | C R | — |
| Pagos recibidos | CRUD | ver 6.2 | — |
| Papeles (vencimientos) | CRUD | ver 6.3 | R (los suyos: licencia y papeles de su camión) |
| Mantenimientos y km | CRUD | ver 6.3 | ver 6.3 |
| Datos de quien cobra | CRUD | R U (el suyo) | — |
| Configuración de avisos | CRUD | ver 6.3 | — |
| Avisos push | — | Los recibe | Los recibe (ver 6.4) |

Reglas generales:

- El **dueño no edita ni borra**. Si se equivoca, la corrección la hace el administrador.
- El **conductor nunca ve plata del negocio**: tarifas, saldos, cobros ni ganancia. Si ve su propia comisión es una decisión pendiente (6.5).
- Todo permiso se aplica **en la base de datos (RLS)**. Esconder un botón en la pantalla no protege nada.

## 4. Rutas, tokens y permisos

Esta es la parte que debe quedar más clara.

### 4.1 Dónde se aplica cada control (capas)

1. **Base de datos (RLS y funciones):** es la única capa que de verdad protege. Cada consulta se filtra por el negocio y el rol del usuario, aunque alguien llame a la API de Supabase directamente con su token.
2. **Acciones del servidor:** antes de llamar a la base, revisan el rol y devuelven un error claro («No tienes permiso…»). Es una segunda defensa y sirve para dar mejores mensajes.
3. **`proxy.ts`:** decide qué rutas puede abrir cada rol y redirige si no corresponde. Es comodidad y orden; no protege los datos.
4. **Pantallas:** muestran solo los botones y enlaces del rol. Es solo experiencia de uso.

### 4.2 Tokens y sesión

- **Sesión:** sigue con Supabase Auth (correo y clave). El token de acceso (JWT) dura alrededor de 1 hora y `proxy.ts` lo renueva. Se mantiene el cierre de sesión forzado cada 10 días (cookie `httpOnly`).
- **Rol y negocio en el token:** con un *Custom Access Token Hook* de Supabase se agregan `empresa_id` y `rol` al JWT. Se usan **solo para enrutar** en `proxy.ts` y en las pantallas, sin otra consulta.
- **Las reglas RLS no confían en el token**, porque un cambio de rol o una desactivación tardaría hasta 1 hora en verse. RLS consulta la tabla de membresías con funciones `security definer` (`mi_empresa()`, `mi_rol()`), que leen el estado actual.
- **Desactivar a alguien:** se marca `activo = false` en su membresía (corta el acceso a los datos de inmediato por RLS) y se le cierra la sesión en Supabase (Admin API: `signOut` o `ban`).
- **Llave de servicio (`SUPABASE_SERVICE_ROLE_KEY`):** solo la usan, en el servidor, la consola del administrador (crear usuarios) y la tarea de avisos. Toda consulta hecha con ella **debe filtrar por `empresa_id` a mano**, porque se salta RLS.
- **Cron de avisos:** sigue protegido con `CRON_SECRET`.

### 4.3 Mapa de rutas por rol

| Ruta | Administrador | Dueño | Conductor |
|---|---|---|---|
| `/ingreso` | ✔ | ✔ | ✔ |
| `/` (Inicio con resumen de plata) | ✔ | ✔ | → `/conductor` |
| `/viajes`, `/viajes/[id]` | ✔ | ✔ | — |
| `/viajes/nuevo` | ✔ | ✔ | — |
| `/viajes/[id]/cuenta` (emitir y ver) | ✔ | ✔ | — |
| `/cobros`, `/pagos/nuevo` | ✔ | ✔ / ver 6.2 | — |
| `/gastos/nuevo` | ✔ | ✔ | ✔ (solo su camión, sin elegir viaje de otro) |
| `/camiones/[id]` (detalle con ganancia) | ✔ | ✔ (solo ver) | — |
| `/camiones/nuevo`, `/conductores/nuevo` | ✔ | — | — |
| `/conductores`, `/clientes` (editar) | ✔ | solo ver | — |
| `/vencimientos`, mantenimientos y km | ✔ | ver 6.3 | ver 6.3 |
| `/mas` (avisos push, cerrar sesión) | ✔ | ✔ | ✔ (versión corta) |
| `/conductor` (nuevo: sus viajes y gastos) | — | — | ✔ |
| `/admin/...` (nuevo: negocios, usuarios, catálogos) | ✔ | — | — |
| `/api/cron/avisos` | Solo con `CRON_SECRET` | | |

El administrador trabaja **sobre un negocio a la vez**: en `/admin` elige el negocio y desde ahí usa las mismas pantallas, con todos los permisos.

## 5. Cambios en la base de datos

### 5.1 Tablas nuevas

- `empresas`: id, nombre, datos de quien cobra (nombre, documento, cuenta bancaria, dirección, teléfono), activo, creado_en.
- `membresias`: usuario_id (de `auth.users`), empresa_id, rol (`dueno` | `conductor`), conductor_id (solo si el rol es conductor), activo. Cada usuario tiene una sola membresía (decisión 5).
- `superadmins`: usuario_id. El administrador no pertenece a un negocio: lo ve todo.

### 5.2 Columna `empresa_id` en las tablas que existen

camiones, conductores, clientes, viajes, tramos, cuentas_cobro, pagos, gastos, mantenimientos, mantenimientos_programados, documentos, push_suscripciones y config.
Va `not null`, con índice, y se llena automáticamente desde la membresía del usuario (valor por defecto o trigger) para que la app no tenga que mandarla.

### 5.3 Reglas únicas que hoy son globales y pasan a ser por negocio

- `camiones.placa` pasa a `unique (empresa_id, placa)`. Hay que decidir si una placa puede estar en dos negocios, por ejemplo si se vende el camión.
- `tramos.manifiesto` pasa a `unique (empresa_id, manifiesto)`.
- `cuentas_cobro.numero`: una numeración por negocio, con su propio consecutivo.
- Clientes normalizados: `buscar_o_crear_cliente` busca solo dentro del negocio.
- `config`: deja de ser una sola fila y pasa a una por negocio (llave `empresa_id`).

### 5.4 RLS

Se reemplaza la regla actual `solo_autenticado` (`using (true)`) por reglas por rol y por operación:

- **select:** `empresa_id = mi_empresa()`. Para el conductor, además, solo lo suyo: sus viajes, su camión, sus gastos.
- **insert:** el dueño, en viajes, tramos, gastos y cuentas de cobro; el conductor, solo en gastos de su camión.
- **update y delete:** solo el superadministrador.
- **Conductor sin montos:** que no vea montos no se logra con RLS por filas. Se resuelve con una vista solo para el conductor (`viajes_conductor`, con origen, destino, sentido y fecha) y sin permiso de lectura sobre `tramos` ni `viajes`.

### 5.5 Funciones de la base que hay que revisar

`crear_viaje`, `emitir_cuenta`, `buscar_o_crear_cliente`, `marcar_mantenimiento` y `normalizar_nombre`, además de las vistas de saldos (`cuentas_saldo`, `viajes_lista`, `cobros_totales`, `comision_por_pagar`). Todas deben respetar el negocio y el rol. Las vistas ya usan `security_invoker`, así que heredan RLS.

### 5.6 Datos actuales

Una migración crea el primer negocio («piloto»), asigna todas las filas que ya existen a ese negocio y crea la membresía del dueño actual.

## 6. Decisiones pendientes

1. **Clientes desde el formulario de viaje:** hoy, al escribir una empresa nueva en el viaje, se crea sola. Con «catálogo solo para el administrador», ¿el dueño puede seguir creando clientes así? Propuesta: sí, solo crear (sin editar plazo ni retenciones).
2. **Pagos recibidos:** ¿el dueño puede registrar los pagos que le hacen sus clientes? Propuesta: sí, crear y ver, sin editar.
3. **Papeles, mantenimientos y km:** ¿quién los registra y renueva: el dueño, el conductor o solo el administrador? Propuesta: el dueño crea y ve; el conductor puede anotar el km del odómetro.
4. **Qué avisos le llegan al conductor:** propuesta: su licencia y los papeles y mantenimientos de su camión; nunca deudas de clientes.
5. **Comisión del conductor:** ¿el conductor ve su propia comisión, o lo que se le debe?
6. **Correcciones del dueño:** como no puede editar ni borrar, ¿cómo pide una corrección? Propuesta inicial: le escribe al administrador. Más adelante: borrar algo registrado hace poco, por ejemplo en los primeros 10 minutos.
7. **Placa en dos negocios:** ¿se permite, por ejemplo por la venta de un camión?
8. **Cómo recibe su acceso un usuario nuevo:** clave temporal que el administrador le comparte, o invitación por correo de Supabase.

## 7. Etapas propuestas

1. **Modelo y migración de datos:** empresas, membresías, superadministradores, `empresa_id` en todas las tablas, reglas únicas por negocio y paso de los datos actuales al negocio piloto. Sin cambios de permisos todavía.
2. **Seguridad en la base:** funciones `mi_empresa()` y `mi_rol()`, RLS por rol y operación, revisión de las funciones y la vista del conductor. Pruebas de RLS con un usuario de cada rol (con la CLI de Supabase en local).
3. **Tokens y rutas:** Custom Access Token Hook, `proxy.ts` por rol, revisión del rol en las acciones del servidor y redirección del conductor a `/conductor`.
4. **Consola del administrador (`/admin`):** crear negocios y usuarios (Admin API, en el servidor) y elegir el negocio sobre el que se trabaja.
5. **Pantallas por rol:** ocultar editar y borrar al dueño, la pantalla del conductor (sus viajes y gastos) y los datos de quien cobra editables por negocio.
6. **Avisos por negocio:** cada suscripción guarda su negocio y su usuario; la tarea de avisos recorre los negocios y envía a cada uno lo suyo, separando dueño y conductor.
7. **Piloto:** dar de alta el negocio de la persona cercana, acompañarla en el uso y recoger lo que pida.

## 8. Riesgos

- **Fuga de datos entre negocios:** es el riesgo principal. Se mitiga con RLS en todas las tablas, pruebas automáticas por rol y revisando cada uso de la llave de servicio.
- **Token con rol viejo:** el rol en el JWT puede tener hasta 1 hora de atraso. Por eso RLS consulta la membresía actual y no el token.
- **Migración de los datos actuales:** hay que respaldar la base antes de correrla y probarla primero en una copia.
- **Construir rápido:** conviene no hacer todavía el cobro, los planes ni el registro abierto, y mantener al administrador como única persona que crea usuarios.
