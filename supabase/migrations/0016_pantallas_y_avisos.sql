-- =============================================================================
-- 0016_pantallas_y_avisos.sql
-- =============================================================================
-- 1) viajes_lista trae camion_id, para filtrar la lista de Viajes por camión en la base.
--    No se puede con "create or replace" (la columna nueva queda antes de "estado"), así que se
--    recrea. Nada depende de ella; los permisos se vuelven a dar abajo.
-- 2) comision_pagada: lo que se le ha pagado de comisión a cada conductor (igual que comision_por_pagar).
-- 3) mantenimientos_programados.ultimo_aviso_en: para no repetir el mismo aviso push todos los días.
-- =============================================================================

drop view public.viajes_lista;

create view public.viajes_lista with (security_invoker = true) as
select
  x.*,
  case
    when x.pagado >= x.total then 'pagado'
    when not x.emitida       then 'sin_cobrar'
    when x.pagado > 0        then 'abonado'
    else 'cobrado'
  end as estado
from (
  select
    v.id,
    v.fecha,
    v.creado_en,
    v.camion_id,
    cl.nombre                                                          as cliente,
    string_agg(t.manifiesto, ' / ')                                    as manifiestos,
    sum(t.monto)::bigint                                               as total,
    coalesce(sum(c.pagado), 0)::bigint                                 as pagado,
    coalesce(bool_or(c.emitida) filter (where t.sentido = 'ida'), false) as emitida
  from public.viajes v
  join public.clientes cl on cl.id = v.cliente_id
  join public.tramos t on t.viaje_id = v.id
  left join public.cuentas_saldo c on c.tramo_id = t.id
  group by v.id, cl.nombre
) x;

revoke all on public.viajes_lista from anon;
grant select on public.viajes_lista to authenticated;

create view public.comision_pagada with (security_invoker = true) as
select v.conductor_id, sum(t.comision_monto)::bigint as pagada
from public.tramos t
join public.viajes v on v.id = t.viaje_id
where t.comision_estado = 'pagada'
group by v.conductor_id;

revoke all on public.comision_pagada from anon;
grant select on public.comision_pagada to authenticated;

alter table public.mantenimientos_programados add column ultimo_aviso_en date;
