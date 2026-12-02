-- =============================================================================
-- 0013_comision_estados.sql — La comisión del conductor tiene tres estados
-- =============================================================================
-- por_pagar  : aún no se le paga (estado de partida; se decide al cerrar el viaje)
-- descontada : el conductor se la quedó del anticipo; solo estas se restan al calcular lo que devuelve
-- pagada     : se le pagó aparte; no toca el anticipo
-- Los tramos que ya existen siguen en por_pagar.
-- =============================================================================

alter table public.tramos drop constraint tramos_comision_estado_check;
alter table public.tramos add constraint tramos_comision_estado_check
  check (comision_estado in ('por_pagar', 'descontada', 'pagada'));

-- Comisión por pagar de cada conductor, sumada en la base (la API corta las listas en 1.000 filas).
-- Un conductor sin comisiones pendientes no aparece: en la app cuenta como 0.
create view public.comision_por_pagar with (security_invoker = true) as
select v.conductor_id, sum(t.comision_monto)::bigint as por_pagar
from public.tramos t
join public.viajes v on v.id = t.viaje_id
where t.comision_estado = 'por_pagar'
group by v.conductor_id;

revoke all on public.comision_por_pagar from anon;
grant select on public.comision_por_pagar to authenticated;
