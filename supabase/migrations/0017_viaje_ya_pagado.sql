-- =============================================================================
-- 0017_viaje_ya_pagado.sql — Viaje ya pagado, guardado en un solo paso
-- =============================================================================
-- Antes, "Ya está pagado" creaba el viaje y después, en otra llamada, el pago: si la segunda fallaba, el
-- viaje quedaba como deuda. Ahora crear_viaje (0015) acepta `ya_pagado: true` en `datos` y registra, en la
-- misma transacción, un pago tipo 'saldo' por el total de cada cuenta del viaje, con la fecha del viaje y
-- sin retenciones. Solo vale para viajes que se pagan al finalizar; con otra condición la función falla y
-- no se guarda nada. El resto de la función es igual a la de 0015.
-- IMPORTANTE: aplicar esta migración ANTES de publicar la app: sin ella la función ignoraría `ya_pagado` y
-- el viaje quedaría guardado sin pago.
-- =============================================================================

create or replace function public.crear_viaje(datos jsonb)
returns uuid
language plpgsql
security invoker
as $$
declare
  v_viaje uuid;
  v_pagado boolean := coalesce((datos->>'ya_pagado')::boolean, false);
begin
  if v_pagado and datos->>'condicion_pago' <> 'al_finalizar' then
    raise exception 'Solo un viaje que se paga al finalizar se puede registrar ya pagado';
  end if;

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

  if v_pagado then
    insert into public.pagos (cuenta_id, fecha, monto, tipo)
    select c.id, (datos->>'fecha')::date, c.total, 'saldo'
      from public.cuentas_cobro c
      join public.tramos t on t.id = c.tramo_id
     where t.viaje_id = v_viaje;
  end if;

  return v_viaje;
end;
$$;
