import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import env from '@next/env';
import { createClient } from '@supabase/supabase-js';
import { cargarCitasExportacion } from '../../app/agenda-admin/exportar/consultas.ts';

test('PostgREST acepta la proyección y el orden de ambas consultas de exportación', async () => {
  env.loadEnvConfig(process.cwd(), true);
  const url = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL);
  assert.ok(['http://127.0.0.1:57521', 'http://localhost:57521'].includes(url.origin));
  const supabase = createClient(url.href, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const email = 'exportacion-' + randomUUID() + '@example.test';
  let id;
  try {
    const { data, error } = await supabase.auth.signUp({
      email,
      password: randomUUID(),
      options: { data: { nombre: 'Persona de prueba', telefono: '099123456', sexo: 'Mujer' } },
    });
    id = data.user?.id;
    assert.ifError(error);
    assert.ok(data.session, 'El usuario sintético debe poder consultar como cliente autenticado');

    // La cuenta de prueba no es administradora. Las consultas deben ejecutarse y devolver cero citas.
    assert.deepEqual(await cargarCitasExportacion(supabase, '2026-11-01'), []);
  } finally {
    if (id && /^[0-9a-f-]{36}$/i.test(id)) {
      execFileSync('docker', ['exec', 'supabase_db_litov2', 'psql', '-U', 'postgres',
        '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-c', "delete from auth.users where id = '" + id + "'"],
      { stdio: 'pipe' });
    }
  }
});
