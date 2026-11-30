create table public.configuracion_juego (
  id boolean primary key default true check (id),
  habilitado_usuarios boolean not null default true
);

insert into public.configuracion_juego default values;

alter table public.configuracion_juego enable row level security;
revoke all on public.configuracion_juego from public, anon, authenticated;
grant select, update (habilitado_usuarios) on public.configuracion_juego to authenticated;

create policy juego_lectura on public.configuracion_juego
  for select to authenticated using ((select auth.uid()) is not null);

create policy juego_admin_update on public.configuracion_juego
  for update to authenticated
  using (exists (select 1 from public.perfiles where id = (select auth.uid()) and es_administrador))
  with check (exists (select 1 from public.perfiles where id = (select auth.uid()) and es_administrador));
