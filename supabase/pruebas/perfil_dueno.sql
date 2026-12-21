-- Prueba de 0018_perfil_dueno.sql. No es una migración: no se aplica con `db push`.
-- Se ejecuta DESPUÉS de la migración y dentro de la misma transacción, p. ej.:
--   begin; <0018_perfil_dueno.sql>; <este archivo>
-- Crea sus propios datos, prueba como dueño y como administrador y termina en rollback: no deja nada.
-- Cualquier `assert` que falle aborta la transacción con su mensaje.

-- Ayudas (se descartan con el rollback). Corren con los permisos de quien las llama, así que RLS aplica.
create function public.t_falla(q text) returns boolean language plpgsql as $$
begin
  execute q;
  return false;
exception when others then
  return true;
end $$;

create function public.t_filas(q text) returns integer language plpgsql as $$
declare n integer;
begin
  execute q;
  get diagnostics n = row_count;
  return n;
end $$;

-- Datos de prueba (como propietario, sin RLS).
insert into public.camiones (id, placa) values ('aaaaaaaa-0000-0000-0000-000000000001', 'ZZT001');
insert into public.conductores (id, nombre) values ('aaaaaaaa-0000-0000-0000-000000000002', 'Conductor de prueba');
insert into public.clientes (id, nombre) values ('aaaaaaaa-0000-0000-0000-000000000003', 'Cliente de prueba');
insert into public.viajes (id, camion_id, conductor_id, cliente_id, fecha, tipo, condicion_pago) values
  ('aaaaaaaa-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000001',
   'aaaaaaaa-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000003', current_date, 'ida', 'a_plazo');
insert into public.tramos (id, viaje_id, sentido, manifiesto, monto, comision_pct, comision_monto) values
  ('aaaaaaaa-0000-0000-0000-000000000005', 'aaaaaaaa-0000-0000-0000-000000000004', 'ida', 'ZZT-1', 1000, 10, 100);
insert into public.cuentas_cobro (id, tramo_id, total) values
  ('aaaaaaaa-0000-0000-0000-000000000006', 'aaaaaaaa-0000-0000-0000-000000000005', 1000);
insert into public.pagos (id, cuenta_id, fecha, monto, tipo) values
  ('aaaaaaaa-0000-0000-0000-000000000007', 'aaaaaaaa-0000-0000-0000-000000000006', current_date, 50, 'abono');
insert into public.gastos (id, camion_id, fecha, tipo, monto) values
  ('aaaaaaaa-0000-0000-0000-000000000008', 'aaaaaaaa-0000-0000-0000-000000000001', current_date, 'otros', 10);
insert into public.mantenimientos (id, camion_id, descripcion, fecha) values
  ('aaaaaaaa-0000-0000-0000-000000000009', 'aaaaaaaa-0000-0000-0000-000000000001', 'x', current_date);
insert into public.mantenimientos_programados (id, camion_id, descripcion, cada_km) values
  ('aaaaaaaa-0000-0000-0000-00000000000a', 'aaaaaaaa-0000-0000-0000-000000000001', 'Aceite', 10000);
insert into public.documentos (id, camion_id, tipo, vence) values
  ('aaaaaaaa-0000-0000-0000-00000000000b', 'aaaaaaaa-0000-0000-0000-000000000001', 'soat', current_date + 100);
insert into public.push_suscripciones (id, endpoint, p256dh, auth) values
  ('aaaaaaaa-0000-0000-0000-00000000000c', 'zzt-endpoint', 'k', 'a');

-- ===================== DUEÑO (cuenta con sesión sin la marca de administrador) =====================
set local role authenticated;
select set_config('request.jwt.claims',
  '{"role":"authenticated","sub":"bbbbbbbb-0000-0000-0000-000000000001","app_metadata":{}}', true);

do $$
begin
  assert not public.es_admin(), 'el dueño no debe ser administrador';

  -- Ve todo.
  assert (select count(*) from public.viajes) >= 1, 'el dueño debe ver los viajes';

  -- Registra.
  assert not public.t_falla($q$insert into public.clientes (nombre) values ('Cliente nuevo dueño')$q$), 'dueño: crear cliente';
  assert not public.t_falla($q$insert into public.gastos (camion_id, fecha, tipo, monto) values ('aaaaaaaa-0000-0000-0000-000000000001', current_date, 'otros', 5)$q$), 'dueño: crear gasto';
  assert not public.t_falla($q$insert into public.pagos (cuenta_id, fecha, monto, tipo) values ('aaaaaaaa-0000-0000-0000-000000000006', current_date, 20, 'abono')$q$), 'dueño: crear pago';
  assert not public.t_falla($q$insert into public.documentos (camion_id, tipo, vence) values ('aaaaaaaa-0000-0000-0000-000000000001', 'seguro', current_date + 50)$q$), 'dueño: crear papel';
  assert not public.t_falla($q$insert into public.mantenimientos_programados (camion_id, descripcion, cada_dias) values ('aaaaaaaa-0000-0000-0000-000000000001', 'Frenos', 90)$q$), 'dueño: programar mantenimiento';
  assert not public.t_falla($q$select public.crear_viaje('{"camion_id":"aaaaaaaa-0000-0000-0000-000000000001","conductor_id":"aaaaaaaa-0000-0000-0000-000000000002","cliente_id":"aaaaaaaa-0000-0000-0000-000000000003","fecha":"2026-01-01","tipo":"ida","condicion_pago":"a_plazo","tramos":[{"sentido":"ida","manifiesto":"ZZT-NUEVO","monto":500,"comision_pct":10,"comision_monto":50,"anticipo":100}]}'::jsonb)$q$), 'dueño: crear viaje completo';
  assert not public.t_falla($q$select public.emitir_cuenta('aaaaaaaa-0000-0000-0000-000000000004', '{"x":1}'::jsonb)$q$), 'dueño: emitir cuenta';

  -- Tareas diarias.
  assert public.t_filas($q$update public.tramos set comision_estado = 'pagada' where id = 'aaaaaaaa-0000-0000-0000-000000000005'$q$) = 1, 'dueño: marcar comisión pagada';
  assert public.t_filas($q$update public.documentos set vence = current_date + 200, completado = false, ultimo_aviso_en = null where id = 'aaaaaaaa-0000-0000-0000-00000000000b'$q$) = 1, 'dueño: renovar papel';
  assert public.t_filas($q$update public.camiones set km_actual = 500, km_actualizado_en = current_date where id = 'aaaaaaaa-0000-0000-0000-000000000001'$q$) = 1, 'dueño: actualizar km';
  assert not public.t_falla($q$select public.marcar_mantenimiento('aaaaaaaa-0000-0000-0000-00000000000a', '{"fecha":"2026-01-02","km":600,"costo":10,"categoria":"aceite"}'::jsonb)$q$), 'dueño: marcar mantenimiento';
  assert (select km_actual from public.camiones where id = 'aaaaaaaa-0000-0000-0000-000000000001') = 600, 'dueño: marcar mantenimiento sube el km';
  assert not public.t_falla($q$insert into public.push_suscripciones (endpoint, p256dh, auth) values ('zzt-2', 'k', 'a')$q$), 'dueño: activar avisos';
  assert public.t_filas($q$delete from public.push_suscripciones where endpoint = 'zzt-2'$q$) = 1, 'dueño: quitar avisos';

  -- Prohibido: volver la comisión atrás, corregir, borrar, agregar camiones o conductores, ajustes.
  assert public.t_falla($q$update public.tramos set comision_estado = 'por_pagar' where id = 'aaaaaaaa-0000-0000-0000-000000000005'$q$), 'dueño: no puede volver la comisión a por pagar';
  assert public.t_falla($q$update public.tramos set monto = 1 where id = 'aaaaaaaa-0000-0000-0000-000000000005'$q$), 'dueño: no cambia el monto de un tramo';
  assert public.t_falla($q$update public.camiones set placa = 'OTRA' where id = 'aaaaaaaa-0000-0000-0000-000000000001'$q$), 'dueño: no cambia la placa';
  assert public.t_falla($q$update public.documentos set tipo = 'seguro' where id = 'aaaaaaaa-0000-0000-0000-00000000000b'$q$), 'dueño: no cambia otros datos del papel';
  assert public.t_falla($q$update public.mantenimientos_programados set descripcion = 'otro' where id = 'aaaaaaaa-0000-0000-0000-00000000000a'$q$), 'dueño: no cambia el mantenimiento programado';
  assert public.t_falla($q$update public.cuentas_cobro set total = 1 where tramo_id = (select id from public.tramos where manifiesto = 'ZZT-NUEVO')$q$), 'dueño: no cambia el total de la cuenta';
  assert public.t_filas($q$update public.cuentas_cobro set emitida = false where id = 'aaaaaaaa-0000-0000-0000-000000000006'$q$) = 0, 'dueño: no toca una cuenta ya emitida';
  assert public.t_filas($q$update public.viajes set fecha = current_date + 1 where id = 'aaaaaaaa-0000-0000-0000-000000000004'$q$) = 0, 'dueño: no edita viajes';
  assert public.t_filas($q$update public.clientes set contacto = 'x' where id = 'aaaaaaaa-0000-0000-0000-000000000003'$q$) = 0, 'dueño: no edita clientes';
  assert public.t_filas($q$update public.pagos set monto = 1 where id = 'aaaaaaaa-0000-0000-0000-000000000007'$q$) = 0, 'dueño: no edita pagos';
  assert public.t_filas($q$update public.gastos set monto = 1 where id = 'aaaaaaaa-0000-0000-0000-000000000008'$q$) = 0, 'dueño: no edita gastos';
  assert public.t_filas($q$update public.mantenimientos set costo = 1 where id = 'aaaaaaaa-0000-0000-0000-000000000009'$q$) = 0, 'dueño: no edita mantenimientos';
  assert public.t_filas($q$update public.conductores set comision_pct = 1$q$) = 0, 'dueño: no edita conductores';
  assert public.t_filas($q$update public.config set dias_aviso_papeles = 5$q$) = 0, 'dueño: no cambia ajustes de avisos';
  assert public.t_filas($q$delete from public.pagos where id = 'aaaaaaaa-0000-0000-0000-000000000007'$q$) = 0, 'dueño: no borra pagos';
  assert public.t_filas($q$delete from public.gastos where id = 'aaaaaaaa-0000-0000-0000-000000000008'$q$) = 0, 'dueño: no borra gastos';
  assert public.t_filas($q$delete from public.viajes where id = 'aaaaaaaa-0000-0000-0000-000000000004'$q$) = 0, 'dueño: no borra viajes';
  assert public.t_filas($q$delete from public.documentos where id = 'aaaaaaaa-0000-0000-0000-00000000000b'$q$) = 0, 'dueño: no borra papeles';
  assert public.t_filas($q$delete from public.clientes where id = 'aaaaaaaa-0000-0000-0000-000000000003'$q$) = 0, 'dueño: no borra clientes';
  assert public.t_falla($q$insert into public.camiones (placa) values ('ZZT002')$q$), 'dueño: no agrega camiones';
  assert public.t_falla($q$insert into public.conductores (nombre) values ('Otro')$q$), 'dueño: no agrega conductores';
  assert public.t_falla($q$select public.borrar_viaje('aaaaaaaa-0000-0000-0000-000000000004')$q$), 'dueño: borrar_viaje';
  assert public.t_falla($q$select public.editar_viaje('aaaaaaaa-0000-0000-0000-000000000004', '{}'::jsonb)$q$), 'dueño: editar_viaje';
end $$;

-- ===================== ADMINISTRADOR (app_metadata.rol = admin) =====================
reset role;
-- Un viaje sin cuenta emitida ni abonos, para corregir y borrar.
insert into public.viajes (id, camion_id, conductor_id, cliente_id, fecha, tipo, condicion_pago) values
  ('aaaaaaaa-0000-0000-0000-000000000014', 'aaaaaaaa-0000-0000-0000-000000000001',
   'aaaaaaaa-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000003', current_date, 'ida', 'a_plazo');

set local role authenticated;
select set_config('request.jwt.claims',
  '{"role":"authenticated","sub":"bbbbbbbb-0000-0000-0000-000000000002","app_metadata":{"rol":"admin"}}', true);

do $$
begin
  assert public.es_admin(), 'el administrador debe serlo';
  assert public.t_filas($q$update public.clientes set contacto = 'x' where id = 'aaaaaaaa-0000-0000-0000-000000000003'$q$) = 1, 'admin: edita clientes';
  assert public.t_filas($q$update public.camiones set placa = 'ZZT009' where id = 'aaaaaaaa-0000-0000-0000-000000000001'$q$) = 1, 'admin: edita camiones';
  assert public.t_filas($q$update public.tramos set comision_estado = 'por_pagar' where id = 'aaaaaaaa-0000-0000-0000-000000000005'$q$) = 1, 'admin: vuelve la comisión a por pagar';
  assert public.t_filas($q$update public.config set dias_aviso_papeles = 31$q$) = 1, 'admin: cambia ajustes';
  assert not public.t_falla($q$insert into public.conductores (nombre) values ('Otro')$q$), 'admin: agrega conductores';
  assert public.t_filas($q$delete from public.pagos where id = 'aaaaaaaa-0000-0000-0000-000000000007'$q$) = 1, 'admin: borra pagos';
  assert public.t_filas($q$delete from public.gastos where id = 'aaaaaaaa-0000-0000-0000-000000000008'$q$) = 1, 'admin: borra gastos';
  assert not public.t_falla($q$select public.borrar_viaje('aaaaaaaa-0000-0000-0000-000000000014')$q$), 'admin: borra un viaje borrable';
end $$;

-- Sin token (CLI, panel): equivale a administrador.
reset role;
select set_config('request.jwt.claims', '', true);
do $$ begin assert public.es_admin(), 'sin token debe ser administrador'; end $$;

rollback;
