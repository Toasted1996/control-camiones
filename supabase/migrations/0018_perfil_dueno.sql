-- =============================================================================
-- 0018_perfil_dueno.sql — Perfil del dueño: registra, pero no corrige ni borra
-- =============================================================================
-- Hay dos tipos de cuenta con sesión:
--   * administrador: app_metadata.rol = 'admin' en su token. Puede todo, como hasta ahora.
--   * dueño: cualquier otra cuenta. Ve todo y registra (viajes, clientes nuevos, pagos, gastos, papeles,
--     mantenimientos, cuentas de cobro) y hace las tareas diarias (comisión pagada, renovar papeles,
--     marcar mantenimiento, actualizar km). No edita ni borra lo ya guardado, ni agrega camiones o
--     conductores, ni cambia los ajustes de avisos.
-- es_admin() también es verdadero sin token (CLI o panel con rol postgres) y con service_role (la tarea
-- de avisos), que se saltan RLS de todos modos.
-- IMPORTANTE: marcar primero la cuenta del administrador (raw_app_meta_data) y aplicar esta migración
-- después; el administrador debe cerrar sesión y volver a entrar para que su token traiga la marca.
-- =============================================================================

create function public.es_admin()
returns boolean
language sql
stable
set search_path = ''
as $$
  select auth.jwt() is null
      or auth.jwt() ->> 'role' = 'service_role'
      or auth.jwt() -> 'app_metadata' ->> 'rol' = 'admin';
$$;

-- Políticas por operación. select: toda cuenta con sesión. Cada fila de la lista dice qué condición
-- exige insert, update (using) y delete; 'true' = el dueño también, es_admin = solo el administrador.
do $$
declare
  r record;
  admin constant text := 'public.es_admin()';
begin
  for r in
    select * from (values
      ('viajes',                     'true',  admin,                          admin),
      ('clientes',                   'true',  admin,                          admin),
      ('pagos',                      'true',  admin,                          admin),
      ('gastos',                     'true',  admin,                          admin),
      ('mantenimientos',             'true',  admin,                          admin),
      ('tramos',                     'true',  'true',                         admin),
      ('documentos',                 'true',  'true',                         admin),
      ('mantenimientos_programados', 'true',  'true',                         admin),
      ('cuentas_cobro',              'true',  'public.es_admin() or not emitida', admin),
      ('camiones',                   admin,   'true',                         admin),
      ('conductores',                admin,   admin,                          admin),
      ('config',                     admin,   admin,                          admin),
      ('push_suscripciones',         'true',  'true',                         'true')
    ) as x(tabla, ins, upd, del)
  loop
    execute format('drop policy solo_autenticado on public.%I', r.tabla);
    execute format('create policy leer on public.%I for select to authenticated using (true)', r.tabla);
    execute format('create policy crear on public.%I for insert to authenticated with check (%s)', r.tabla, r.ins);
    -- with check (true): al emitir una cuenta la fila nueva ya no cumple "not emitida".
    execute format('create policy cambiar on public.%I for update to authenticated using (%s) with check (true)', r.tabla, r.upd);
    execute format('create policy borrar on public.%I for delete to authenticated using (%s)', r.tabla, r.del);
  end loop;
end $$;

-- Donde el dueño puede actualizar, solo toca las columnas de sus tareas diarias.
create function public.solo_columnas()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.es_admin() then
    return new;
  end if;
  if (to_jsonb(new) - tg_argv) is distinct from (to_jsonb(old) - tg_argv) then
    raise exception 'Solo el administrador puede cambiar esos datos';
  end if;
  return new;
end;
$$;

create trigger solo_columnas before update on public.tramos
  for each row execute function public.solo_columnas('comision_estado');
create trigger solo_columnas before update on public.camiones
  for each row execute function public.solo_columnas('km_actual', 'km_actualizado_en');
create trigger solo_columnas before update on public.documentos
  for each row execute function public.solo_columnas('vence', 'completado', 'ultimo_aviso_en');
create trigger solo_columnas before update on public.mantenimientos_programados
  for each row execute function public.solo_columnas('ultimo_km', 'ultima_fecha', 'ultimo_aviso_en');
create trigger solo_columnas before update on public.cuentas_cobro
  for each row execute function public.solo_columnas('emitida', 'fecha_emision', 'vence', 'documento');

-- El dueño marca la comisión solo desde «por pagar»; volverla atrás es del administrador.
create function public.comision_dueno()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not public.es_admin() and new.comision_estado <> old.comision_estado and old.comision_estado <> 'por_pagar' then
    raise exception 'Solo el administrador puede volver una comisión a «por pagar»';
  end if;
  return new;
end;
$$;

create trigger comision_dueno before update on public.tramos
  for each row execute function public.comision_dueno();

-- Corregir y borrar un viaje es del administrador. editar_viaje y borrar_viaje pasan por aquí.
-- Igual que en 0015, con la comprobación de rol primero.
create or replace function public.exigir_viaje_modificable(p_viaje uuid)
returns void
language plpgsql
security invoker
as $$
begin
  if not public.es_admin() then
    raise exception 'Solo el administrador puede corregir o borrar viajes';
  end if;

  perform 1 from public.viajes where id = p_viaje for update;
  if not found then
    raise exception 'El viaje no existe';
  end if;

  perform 1
    from public.cuentas_cobro c join public.tramos t on t.id = c.tramo_id
   where t.viaje_id = p_viaje
     for update of c;

  if exists (
    select 1 from public.cuentas_cobro c join public.tramos t on t.id = c.tramo_id
     where t.viaje_id = p_viaje and c.emitida
  ) then
    raise exception 'La cuenta de cobro ya está emitida: el viaje no se puede cambiar';
  end if;

  if exists (
    select 1 from public.pagos p
      join public.cuentas_cobro c on c.id = p.cuenta_id
      join public.tramos t on t.id = c.tramo_id
     where t.viaje_id = p_viaje and p.tipo <> 'anticipo'
  ) then
    raise exception 'El viaje tiene abonos registrados: bórralos primero';
  end if;

  if exists (select 1 from public.tramos where viaje_id = p_viaje and comision_estado <> 'por_pagar') then
    raise exception 'La comisión ya está descontada o pagada: vuélvela a «por pagar» primero';
  end if;
end;
$$;
