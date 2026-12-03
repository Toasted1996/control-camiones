-- Marca como hecho un mantenimiento programado (p. ej. el cambio de aceite) en una sola transacción:
--   1. guarda el mantenimiento hecho en el historial,
--   2. si tuvo costo, lo registra como gasto del camión (categoría aceite / neumáticos / mantenimiento),
--      que es lo que cuenta en la ganancia: el costo del historial no se suma aparte para no contarlo dos veces,
--   3. reinicia la cuenta del programado (último km y última fecha),
--   4. sube el km actual del camión si la lectura es mayor que la que tenía.
-- datos: { fecha, km (puede ser null si el programado es solo por días), costo, categoria }.
-- security invoker: corre con los permisos de quien llama, así que RLS aplica.
create or replace function public.marcar_mantenimiento(p_programado uuid, p_datos jsonb)
returns void
language plpgsql
security invoker
as $$
declare
  v_prog  public.mantenimientos_programados;
  v_fecha date    := (p_datos->>'fecha')::date;
  v_km    integer := (p_datos->>'km')::integer;
  v_costo bigint  := coalesce((p_datos->>'costo')::bigint, 0);
begin
  select * into v_prog from public.mantenimientos_programados where id = p_programado;
  if not found then
    raise exception 'El mantenimiento no existe';
  end if;
  if v_prog.cada_km is not null and v_km is null then
    raise exception 'Falta el kilometraje';
  end if;

  if v_km < v_prog.ultimo_km then
    raise exception 'El kilometraje no puede ser menor al del último mantenimiento';
  end if;

  insert into public.mantenimientos (camion_id, descripcion, fecha, km, costo)
  values (v_prog.camion_id, v_prog.descripcion, v_fecha, v_km, v_costo);

  if v_costo > 0 then
    insert into public.gastos (camion_id, fecha, tipo, monto, km, nota)
    values (v_prog.camion_id, v_fecha, p_datos->>'categoria', v_costo, v_km, v_prog.descripcion);
  end if;

  update public.mantenimientos_programados
     set ultimo_km = coalesce(v_km, ultimo_km), ultima_fecha = v_fecha
   where id = p_programado;

  if v_km is not null then
    update public.camiones
       set km_actual = v_km, km_actualizado_en = v_fecha
     where id = v_prog.camion_id and km_actual < v_km;
  end if;
end;
$$;
