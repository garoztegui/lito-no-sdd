import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('solo un administrador puede cambiar la disponibilidad del juego', () => {
  const migracion = readFileSync('supabase/migrations/20261130175142_configuracion_juego.sql', 'utf8');
  const sql = String.raw`begin;
select to_regclass('public.configuracion_juego') is not null as juego_instalado \gset
\if :juego_instalado
  delete from public.configuracion_juego;
  insert into public.configuracion_juego default values;
\else
${migracion}
\endif

insert into auth.users (id,email,raw_user_meta_data,raw_app_meta_data) values
('a6d1b196-0e60-4276-8c6f-498c63f4aea1','juego-admin@example.test','{"nombre":"Admin Juego","telefono":"099123456","sexo":"Mujer"}','{}'),
('b6d1b196-0e60-4276-8c6f-498c63f4aea1','juego-cliente@example.test','{"nombre":"Cliente Juego","telefono":"099123456","sexo":"Mujer"}','{}');
update public.perfiles set es_administrador = true where id = 'a6d1b196-0e60-4276-8c6f-498c63f4aea1';

set local role authenticated;
select set_config('request.jwt.claim.sub','b6d1b196-0e60-4276-8c6f-498c63f4aea1',true);
do $$ begin
  if (select habilitado_usuarios from public.configuracion_juego) is distinct from true then
    raise exception 'El juego debe estar habilitado inicialmente';
  end if;
  update public.configuracion_juego set habilitado_usuarios = false where id;
  if found then raise exception 'El cliente modificó la configuración'; end if;
end $$;

select set_config('request.jwt.claim.sub','a6d1b196-0e60-4276-8c6f-498c63f4aea1',true);
update public.configuracion_juego set habilitado_usuarios = false where id;

select set_config('request.jwt.claim.sub','b6d1b196-0e60-4276-8c6f-498c63f4aea1',true);
do $$ begin
  if (select habilitado_usuarios from public.configuracion_juego) is distinct from false then
    raise exception 'El cliente debe leer la configuración guardada por el administrador';
  end if;
end $$;

set local role anon;
do $$ begin
  perform 1 from public.configuracion_juego;
  raise exception 'El visitante anónimo leyó la configuración';
exception when insufficient_privilege then null;
end $$;
rollback;`;
  const salida = execFileSync('docker', ['exec','-i','supabase_db_litov2','psql','-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1'], { input: sql, encoding: 'utf8' });
  assert.match(salida, /ROLLBACK/);
});
