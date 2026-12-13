-- =============================================================================
-- 0015_editar_borrar_viaje.sql — Corregir y borrar viajes
-- =============================================================================
-- Un viaje se puede corregir o borrar mientras no afecte dinero ya registrado: cuenta de cobro sin
-- emitir, sin abonos (el anticipo no cuenta, es parte del viaje) y con la comisión aún por pagar.
-- Corregir conserva el id del viaje (sus gastos siguen ligados) y rehace tramos, cuentas y anticipos.
-- =============================================================================

-- El bucle de crear_viaje (0003), aparte para que crear y corregir guarden exactamente igual.
create function public.insertar_tramos(p_viaje uuid, datos jsonb)
returns void
language plpgsql
security invoker
as $$
declare
  v_tramo  uuid;
  v_cuenta uuid;
  t        jsonb;
begin
  for t in select * from jsonb_array_elements(datos->'tramos') loop
    insert into public.tramos
      (viaje_id, sentido, manifiesto, origen, destino, monto,
       comision_pct, comision_monto)
    values
      (p_viaje, t->>'sentido', t->>'manifiesto', t->>'origen', t->>'destino',
       (t->>'monto')::bigint, (t->>'comision_pct')::numeric,
       (t->>'comision_monto')::bigint)
    returning id into v_tramo;

    insert into public.cuentas_cobro (tramo_id, total)
    values (v_tramo, (t->>'monto')::bigint)
    returning id into v_cuenta;

    -- El anticipo de cada tramo se registra como pago en la cuenta de ese tramo.
    if coalesce((t->>'anticipo')::bigint, 0) > 0 then
      insert into public.pagos (cuenta_id, fecha, monto, tipo)
      values (v_cuenta, (datos->>'fecha')::date, (t->>'anticipo')::bigint, 'anticipo');
    end if;
  end loop;
end;
$$;

create or replace function public.crear_viaje(datos jsonb)
returns uuid
language plpgsql
security invoker
as $$
declare
  v_viaje uuid;
begin
  insert into public.viajes
    (camion_id, conductor_id, cliente_id, fecha, tipo, condicion_pago,
     anticipo_cliente, km, nota)
  values
    ((datos->>'camion_id')::uuid, (datos->>'conductor_id')::uuid,
     (datos->>'cliente_id')::uuid, (datos->>'fecha')::date,
     datos->>'tipo', datos->>'condicion_pago',
     -- Anticipo del viaje = suma de los anticipos de sus tramos (ida y regreso).
     (select coalesce(sum(coalesce((x->>'anticipo')::bigint, 0)), 0)
        from jsonb_array_elements(datos->'tramos') x),
     (datos->>'km')::integer, datos->>'nota')
  returning id into v_viaje;

  perform public.insertar_tramos(v_viaje, datos);
  return v_viaje;
end;
$$;

-- Lanza un error si el viaje ya no se puede corregir ni borrar. Bloquea el viaje y sus cuentas hasta
-- terminar la transacción, para que no se emita la cuenta a la mitad.
create function public.exigir_viaje_modificable(p_viaje uuid)
returns void
language plpgsql
security invoker
as $$
begin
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

-- Mismo `datos` que crear_viaje. No toca km ni nota: el formulario no los maneja.
create function public.editar_viaje(p_viaje uuid, datos jsonb)
returns void
language plpgsql
security invoker
as $$
begin
  perform public.exigir_viaje_modificable(p_viaje);

  update public.viajes set
    camion_id = (datos->>'camion_id')::uuid,
    conductor_id = (datos->>'conductor_id')::uuid,
    cliente_id = (datos->>'cliente_id')::uuid,
    fecha = (datos->>'fecha')::date,
    tipo = datos->>'tipo',
    condicion_pago = datos->>'condicion_pago',
    anticipo_cliente = (select coalesce(sum(coalesce((x->>'anticipo')::bigint, 0)), 0)
                          from jsonb_array_elements(datos->'tramos') x)
   where id = p_viaje;

  -- Las cuentas y sus anticipos caen en cascada con los tramos.
  delete from public.tramos where viaje_id = p_viaje;
  perform public.insertar_tramos(p_viaje, datos);
end;
$$;

-- Los gastos del viaje no se borran: quedan como gastos sueltos del camión (on delete set null).
create function public.borrar_viaje(p_viaje uuid)
returns void
language plpgsql
security invoker
as $$
begin
  perform public.exigir_viaje_modificable(p_viaje);
  delete from public.viajes where id = p_viaje;
end;
$$;

revoke execute on function public.insertar_tramos(uuid, jsonb) from public, anon;
revoke execute on function public.exigir_viaje_modificable(uuid) from public, anon;
revoke execute on function public.editar_viaje(uuid, jsonb) from public, anon;
revoke execute on function public.borrar_viaje(uuid) from public, anon;
grant execute on function public.insertar_tramos(uuid, jsonb) to authenticated;
grant execute on function public.exigir_viaje_modificable(uuid) to authenticated;
grant execute on function public.editar_viaje(uuid, jsonb) to authenticated;
grant execute on function public.borrar_viaje(uuid) to authenticated;
