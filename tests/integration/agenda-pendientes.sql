begin;
insert into auth.users (id, email, raw_user_meta_data) values
  ('42000000-0000-4000-8000-000000000001', 'admin-pendientes@example.test', '{"nombre":"Admin Prueba","telefono":"099123456","sexo":"Mujer"}'),
  ('42000000-0000-4000-8000-000000000002', 'cliente-pendientes@example.test', '{"nombre":"Cliente Prueba","telefono":"099123456","sexo":"Hombre"}');
update public.perfiles set es_administrador = true where id = '42000000-0000-4000-8000-000000000001';

insert into public.citas (id, cliente_id, inicio, servicio, estado)
select ('43000000-0000-4000-8000-00000000000' || caso.numero)::uuid,
  '42000000-0000-4000-8000-000000000002', now() + private.plazo_reserva() + caso.diferencia, 'Espalda', caso.estado
from (values
  ('1', interval '3 hours', 'pendiente'), ('2', interval '1 hour', 'pendiente'),
  ('3', interval '0 hours', 'pendiente'), ('4', interval '2 hours', 'propuesta'),
  ('5', interval '4 hours', 'confirmada')
) as caso(numero, diferencia, estado);

set local role authenticated;
select set_config('request.jwt.claim.sub','42000000-0000-4000-8000-000000000001',true);
do $$ begin
  if (select array_agg(id::text order by inicio, id) from public.agenda_administrador()
      where nombre = 'Cliente Prueba' and id::text like '43000000-%' and estado = 'pendiente') is distinct from
      array['43000000-0000-4000-8000-000000000002', '43000000-0000-4000-8000-000000000001'] then
    raise exception 'La consulta debe devolver solo las solicitudes vigentes, en orden de inicio';
  end if;
end $$;
select set_config('request.jwt.claim.sub','42000000-0000-4000-8000-000000000002',true);
do $$ begin
  if exists(select 1 from public.agenda_administrador() where estado = 'pendiente') then
    raise exception 'Un cliente pudo leer las solicitudes administrativas';
  end if;
end $$;
rollback;
