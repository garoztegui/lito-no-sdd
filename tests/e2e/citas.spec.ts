import { expect, test } from '@playwright/test';
import { fechaConTurnoDisponible } from './horarios';

test('permite elegir horarios del mismo día a partir de cuatro horas', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Crear cuenta.' }).click();
  const registro = page.getByRole('form', { name: 'Registro' });
  await registro.getByLabel('Nombre completo').fill('Cliente Ejemplo');
  await registro.getByLabel('Email').fill(`plazos-${crypto.randomUUID()}@example.test`);
  await registro.getByLabel('Teléfono').fill('099123456');
  await registro.getByLabel('Contraseña').fill('ClaveSegura123');
  await registro.getByRole('button', { name: 'CREAR' }).click();
  await expect(registro).toBeHidden();
  await page.route('**/rest/v1/rpc/disponibilidad_semanal', route => route.fulfill({ json: [{ dia: 3, hora: 13 }, { dia: 3, hora: 14 }, { dia: 3, hora: 15 }] }));
  await page.route('**/rest/v1/rpc/horarios_ocupados', route => route.fulfill({ json: [] }));
  await page.route('**/rest/v1/rpc/horarios_bloqueados', route => route.fulfill({ json: [] }));
  await page.clock.setFixedTime(new Date('2026-11-18T13:00:00Z'));
  await page.getByRole('button', { name: 'Reservar cita', exact: true }).click();
  await expect(page.getByLabel('Fecha')).toHaveValue('2026-11-18');
  await expect(page.getByRole('button', { name: '13:00 Disponible' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: '14:00 Disponible' })).toBeVisible();
  await expect(page.getByRole('button', { name: '15:00 Disponible' })).toBeVisible();
});

test('un cliente solicita un turno disponible', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Crear cuenta.' }).click();
  const registro = page.getByRole('form', { name: 'Registro' });
  await registro.getByLabel('Nombre completo').fill('Cliente Ejemplo');
  await registro.getByLabel('Email').fill(`prueba-${crypto.randomUUID()}@example.com`);
  await registro.getByLabel('Teléfono').fill('099123456');
  await registro.getByLabel('Contraseña').fill('ClaveSegura123');
  await registro.getByRole('button', { name: 'CREAR' }).click();
  await expect(registro).toBeHidden();
  await page.reload();
  await page.getByRole('button', { name: 'Reservar cita', exact: true }).click();

  const fecha = new Date(Date.now() + (35 + Math.floor(Math.random() * 25)) * 86400000);
  while ([0, 6].includes(fecha.getUTCDay())) fecha.setUTCDate(fecha.getUTCDate() + 1);
  await page.getByLabel('Fecha').fill(fecha.toISOString().slice(0, 10));
  await page.getByLabel('Servicio').selectOption({ label: 'Masaje deportivo' });
  await expect(page.getByRole('button', { name: /^\d\d:00 (Disponible|Ocupado)$/ })).toHaveCount(12);
  const disponible = page.getByRole('button', { name: /Disponible$/ }).first();
  const hora = (await disponible.innerText()).slice(0, 5);
  await disponible.click();
  await expect(page.getByRole('button', { name: `${hora} Seleccionado` })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Solicitar cita' }).click();
  await expect(page.getByRole('dialog', { name: 'Aviso' }).getByText('Solicitud enviada. Tu cita está pendiente.')).toBeVisible();
  await page.getByRole('dialog', { name: 'Aviso' }).getByRole('button', { name: 'Aceptar' }).click();
  await expect(page.getByRole('button', { name: `${hora} Ocupado` })).toBeDisabled();
});

test('si falla la consulta no se muestran horarios como disponibles', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Crear cuenta.' }).click();
  const registro = page.getByRole('form', { name: 'Registro' });
  await registro.getByLabel('Nombre completo').fill('Cliente Ejemplo');
  await registro.getByLabel('Email').fill(`prueba-${crypto.randomUUID()}@example.com`);
  await registro.getByLabel('Teléfono').fill('099123456');
  await registro.getByLabel('Contraseña').fill('ClaveSegura123');
  await registro.getByRole('button', { name: 'CREAR' }).click();
  await expect(registro).toBeHidden();
  await page.route('**/rest/v1/rpc/horarios_ocupados', route => route.fulfill({ status: 503, body: '{}' }));
  await page.reload();
  await page.getByRole('button', { name: 'Reservar cita', exact: true }).click();
  const fecha = new Date(Date.now() + 40 * 86400000);
  while ([0, 6].includes(fecha.getUTCDay())) fecha.setUTCDate(fecha.getUTCDate() + 1);
  await page.getByLabel('Fecha').fill(fecha.toISOString().slice(0, 10));
  await expect(page.getByRole('dialog', { name: 'Aviso' }).getByText('No se pudieron consultar los horarios. Intentá nuevamente.')).toBeVisible();
  await page.getByRole('dialog', { name: 'Aviso' }).getByRole('button', { name: 'Aceptar' }).click();
  await expect(page.getByRole('button', { name: /Disponible$/ })).toHaveCount(0);
});

test('un horario tomado mientras otro cliente lo solicita muestra un error', async ({ browser }) => {
  const contextos = await Promise.all([browser.newContext({ baseURL: 'http://localhost:3000' }), browser.newContext({ baseURL: 'http://localhost:3000' })]);
  const paginas = await Promise.all(contextos.map(contexto => contexto.newPage()));
  for (const page of paginas) {
    await page.goto('/');
    await page.getByRole('link', { name: 'Crear cuenta.' }).click();
    const registro = page.getByRole('form', { name: 'Registro' });
    await registro.getByLabel('Nombre completo').fill('Cliente Ejemplo');
    await registro.getByLabel('Email').fill(`prueba-${crypto.randomUUID()}@example.com`);
    await registro.getByLabel('Teléfono').fill('099123456');
    await registro.getByLabel('Contraseña').fill('ClaveSegura123');
    await registro.getByRole('button', { name: 'CREAR' }).click();
    await expect(registro).toBeHidden();
    await page.reload();
    await page.getByRole('button', { name: 'Reservar cita', exact: true }).click();
  }
  const fecha = fechaConTurnoDisponible();
  for (const page of paginas) {
    await page.getByLabel('Fecha').fill(fecha);
    await page.getByLabel('Servicio').selectOption({ label: 'Espalda' });
    await expect(page.getByRole('button', { name: /Disponible$/ }).first()).toBeVisible();
  }
  const disponible = paginas[0].getByRole('button', { name: /Disponible$/ }).first();
  const hora = (await disponible.innerText()).slice(0, 5);
  await disponible.click();
  await paginas[1].getByRole('button', { name: `${hora} Disponible` }).click();
  await paginas[0].getByRole('button', { name: 'Solicitar cita' }).click();
  await expect(paginas[0].getByRole('dialog', { name: 'Aviso' }).getByText('Solicitud enviada. Tu cita está pendiente.')).toBeVisible();
  await paginas[0].getByRole('dialog', { name: 'Aviso' }).getByRole('button', { name: 'Aceptar' }).click();
  await paginas[1].getByRole('button', { name: 'Solicitar cita' }).click();
  await expect(paginas[1].getByRole('dialog', { name: 'Aviso' }).getByText('No se pudo solicitar la cita. El horario puede haber dejado de estar disponible.')).toBeVisible();
  await paginas[1].getByRole('dialog', { name: 'Aviso' }).getByRole('button', { name: 'Aceptar' }).click();
  await expect(paginas[1].getByRole('button', { name: `${hora} Ocupado` })).toBeDisabled();
  await Promise.all(contextos.map(contexto => contexto.close()));
});

test('si la solicitud no responde se informa y termina la espera', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Crear cuenta.' }).click();
  const registro = page.getByRole('form', { name: 'Registro' });
  await registro.getByLabel('Nombre completo').fill('Cliente Ejemplo');
  await registro.getByLabel('Email').fill(`prueba-${crypto.randomUUID()}@example.com`);
  await registro.getByLabel('Teléfono').fill('099123456');
  await registro.getByLabel('Contraseña').fill('ClaveSegura123');
  await registro.getByRole('button', { name: 'CREAR' }).click();
  await expect(registro).toBeHidden();
  await page.reload();
  await page.getByRole('button', { name: 'Reservar cita', exact: true }).click();
  await page.getByLabel('Fecha').fill(fechaConTurnoDisponible());
  await page.getByLabel('Servicio').selectOption({ label: 'Espalda' });
  await page.getByRole('button', { name: /Disponible$/ }).first().click();
  let liberar!: () => void;
  const espera = new Promise<void>(resolve => { liberar = resolve; });
  await page.route('**/', async route => {
    if (route.request().method() === 'POST' && route.request().headers()['next-action']) { await espera; await route.abort(); }
    else await route.continue();
  });
  await page.clock.install();
  const llamada = page.waitForRequest(request => request.method() === 'POST' && !!request.headers()['next-action']);
  await page.getByRole('button', { name: 'Solicitar cita' }).click();
  await llamada;
  try {
    await page.clock.fastForward(16000);
    await expect(page.getByText('No pudimos confirmar la solicitud. Revisá los horarios antes de intentar nuevamente.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Enviando...' })).toHaveCount(0);
  } finally { liberar(); }
});

test('si la consulta de horarios no responde permite reintentar', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Crear cuenta.' }).click();
  const registro = page.getByRole('form', { name: 'Registro' });
  await registro.getByLabel('Nombre completo').fill('Cliente Ejemplo');
  await registro.getByLabel('Email').fill(`prueba-${crypto.randomUUID()}@example.com`);
  await registro.getByLabel('Teléfono').fill('099123456');
  await registro.getByLabel('Contraseña').fill('ClaveSegura123');
  await registro.getByRole('button', { name: 'CREAR' }).click();
  await expect(registro).toBeHidden();
  let liberar!: () => void;
  const espera = new Promise<void>(resolve => { liberar = resolve; });
  await page.route('**/rest/v1/rpc/horarios_ocupados', async route => { await espera; await route.abort(); });
  await page.clock.install();
  const llamada = page.waitForRequest('**/rest/v1/rpc/horarios_ocupados');
  await page.reload();
  await page.getByRole('button', { name: 'Reservar cita', exact: true }).click();
  await llamada;
  await expect(page.getByText('Consultando horarios...')).toBeVisible();
  try {
    await page.clock.fastForward(16000);
    await expect(page.getByRole('region', { name: 'Solicitar una cita' }).getByRole('button', { name: 'Reintentar' })).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'Aviso' }).getByText('No se pudieron consultar los horarios. Intentá nuevamente.')).toBeVisible();
    await page.getByRole('dialog', { name: 'Aviso' }).getByRole('button', { name: 'Aceptar' }).click();
  } finally { liberar(); }
});
