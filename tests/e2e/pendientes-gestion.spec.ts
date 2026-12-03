import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';
import { fechaConTurnoDisponible } from './horarios';

test('permite tomar acción sobre una cita pendiente desde su lista', async ({ page }) => {
  const email = `pendientes-${crypto.randomUUID()}@example.test`;
  const sql = (consulta: string) => execFileSync('docker', ['exec', 'supabase_db_litov2', 'psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-t', '-A', '-c', consulta], { encoding: 'utf8' }).trim();
  const inicio = sql(`select slot from generate_series(
    (current_date + 40 + time '10:00') at time zone 'America/Montevideo',
    (current_date + 70 + time '10:00') at time zone 'America/Montevideo',
    interval '1 day'
  ) slot where not exists (
    select 1 from public.citas where inicio = slot and estado in ('pendiente', 'confirmada', 'propuesta')
  ) order by slot limit 3`).split(/\r?\n/);
  expect(inicio).toHaveLength(3);

  try {
    await page.goto('/');
    await page.getByRole('link', { name: 'Crear cuenta.' }).click();
    const registro = page.getByRole('form', { name: 'Registro' });
    await registro.getByLabel('Nombre completo').fill('Cliente Pendientes');
    await registro.getByLabel('Email').fill(email);
    await registro.getByLabel('Teléfono').fill('099123456');
    await registro.getByLabel('Contraseña').fill('ClaveSegura123');
    await registro.getByRole('button', { name: 'CREAR' }).click();
    await expect(registro).toBeHidden();
    sql(`update public.perfiles set es_administrador=true where id=(select id from auth.users where email='${email}');
      insert into public.citas (cliente_id,inicio,servicio,estado)
      select id, slot::timestamptz, 'Espalda', 'pendiente' from auth.users
      cross join unnest(array['${inicio.join("','")}']) slot where email='${email}'`);

    await page.goto('/agenda-admin/pendientes');
    const fila = page.getByRole('row').filter({ hasText: 'Cliente Pendientes' });
    const boton = fila.first().getByRole('button', { name: /Tomar acción/ });
    await expect(boton).toHaveText('Tomar acción');
    await boton.click();
    const gestion = page.getByRole('dialog', { name: 'Gestionar cita de Cliente Pendientes' });
    await expect(gestion.getByRole('button', { name: 'Aceptar solicitud' })).toBeVisible();
    await expect(gestion.getByRole('button', { name: 'Rechazar solicitud' })).toBeVisible();
    await expect(gestion.getByRole('button', { name: 'Proponer otro horario' })).toBeVisible();
    await gestion.getByRole('button', { name: 'Cerrar' }).click();
    await expect(gestion).toBeHidden();
    await expect(boton).toBeFocused();

    const casos = [
      { accion: 'Aceptar solicitud', mensaje: 'Solicitud aceptada', restantes: 2 },
      { accion: 'Rechazar solicitud', mensaje: 'Solicitud rechazada', restantes: 1 },
      { accion: 'Proponer otro horario', mensaje: 'Propuesta de horario registrada', restantes: 0 },
    ];
    for (const { accion, mensaje, restantes } of casos) {
      const fechaCita = await fila.first().locator('time').getAttribute('datetime');
      await boton.click();
      await gestion.getByRole('button', { name: accion }).click();
      if (accion === 'Rechazar solicitud') {
        await page.getByRole('dialog', { name: 'Confirmar rechazo' }).getByRole('button', { name: 'Sí', exact: true }).click();
      }
      if (accion === 'Proponer otro horario') {
        await gestion.getByLabel('Fecha').fill(fechaConTurnoDisponible());
        await gestion.getByRole('button', { name: /Disponible/ }).first().click();
        await gestion.getByRole('button', { name: 'Confirmar propuesta' }).click();
      }
      const aviso = page.getByRole('dialog', { name: 'Aviso' });
      await expect(aviso.getByText(mensaje)).toBeVisible();
      await aviso.getByRole('button', { name: 'Aceptar' }).click();
      await expect(page).toHaveURL(url => url.pathname === '/agenda-admin/pendientes');
      await expect(fila).toHaveCount(restantes);
      await expect(fila.locator(`time[datetime="${fechaCita}"]`)).toHaveCount(0);
    }
  } finally {
    sql(`delete from public.citas where cliente_id=(select id from auth.users where email='${email}'); update public.perfiles set es_administrador=false where id=(select id from auth.users where email='${email}'); delete from auth.users where email='${email}'`);
  }
});
