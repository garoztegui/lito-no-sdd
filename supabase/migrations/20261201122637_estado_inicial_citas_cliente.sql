revoke insert on public.citas from public, anon, authenticated;
grant insert (inicio, servicio) on public.citas to authenticated;

create policy "Solicitudes de clientes empiezan pendientes" on public.citas
  as restrictive for insert to authenticated
  with check (estado = 'pendiente');
