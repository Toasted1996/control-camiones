-- =============================================================================
-- 0012_categorias_gasto.sql — Categorías de gasto
-- =============================================================================
-- Gastos del camión: combustible, peajes, neumáticos, aceite y filtros, mantenimiento y repuestos.
-- "otros" ya no se ofrece al registrar (la app lo rechaza), pero se sigue aceptando aquí para no
-- romper los gastos ya guardados con ese tipo; se muestran como "Otros (anteriores)".
-- =============================================================================

alter table public.gastos drop constraint gastos_tipo_check;
alter table public.gastos add constraint gastos_tipo_check
  check (tipo in ('combustible', 'peajes', 'neumaticos', 'aceite', 'mantenimiento', 'otros'));
