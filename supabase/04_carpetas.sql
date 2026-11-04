-- =====================================================================
-- Al día · Carpetas (con pendientes, ideas y textos adentro)
-- Correr DESPUÉS de 01 y 03. Se puede correr más de una vez.
-- Pegar en: Supabase > SQL Editor > New query > Run
-- =====================================================================

-- Las carpetas, ideas y textos viven en la misma tabla que las tareas,
-- así se sincronizan, andan sin conexión y usan la misma papelera.
do $$
declare c record;
begin
  -- Quitar la regla vieja de "tipo" (solo permitía tarea y evento)
  for c in
    select conname from pg_constraint
    where conrelid = 'public.items'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%tipo%'
  loop
    execute format('alter table public.items drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.items
  add constraint items_tipo_check check (tipo in ('tarea', 'evento', 'carpeta', 'idea', 'texto'));

-- En qué carpeta está cada cosa (null = fuera de carpetas)
alter table public.items add column if not exists carpeta_id uuid;
create index if not exists items_carpeta_idx on public.items (carpeta_id) where carpeta_id is not null;

-- Para revisar: debe mostrar la regla nueva con los 5 tipos
select pg_get_constraintdef(oid) as regla_tipo from pg_constraint
where conrelid = 'public.items'::regclass and conname = 'items_tipo_check';
