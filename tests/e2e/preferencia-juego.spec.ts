import { expect, test, type Page } from '@playwright/test';

async function iniciarSesion(page: Page, administrador: boolean, preferencia: { habilitado_usuarios: boolean; fallaConsulta?: boolean }) {
  const id = '00000000-0000-4000-8000-000000000043';
  const email = 'juego@example.test';
  const perfil = { id, nombre: 'Ana Ejemplo', telefono: '099123456', sexo: 'Mujer', es_administrador: administrador };
  const user = { id, email, aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() };
  const token = [
    Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url'),
    Buffer.from(JSON.stringify({ sub: id, exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url'),
    'signature',
  ].join('.');

  await page.route('**/auth/v1/token?grant_type=password', route => route.fulfill({ json: {
    access_token: token, refresh_token: 'refresh-test', token_type: 'bearer', expires_in: 3600, user,
  } }));
  await page.route('**/auth/v1/user', route => route.fulfill({ json: user }));
  await page.route('**/rest/v1/perfiles?*', route => route.fulfill({ json: perfil }));
  await page.route('**/rest/v1/configuracion_juego?*', async route => {
    if (preferencia.fallaConsulta) {
      await route.fulfill({ status: 500, json: { message: 'No se pudo leer la configuración' } });
      return;
    }
    if (route.request().method() === 'PATCH') {
      preferencia.habilitado_usuarios = route.request().postDataJSON().habilitado_usuarios;
    }
    await route.fulfill({ json: { habilitado_usuarios: preferencia.habilitado_usuarios } });
  });
  await page.route('**/rest/v1/rpc/preferencias_notificaciones', route => route.fulfill({
    json: { agenda_habilitada: true, hora_agenda: '06:00', solicitudes_habilitadas: true },
  }));

  await page.goto('/');
  const ingreso = page.getByRole('form', { name: 'Iniciar sesión' });
  await ingreso.getByLabel('Email').fill(email);
  await ingreso.getByLabel('Contraseña').fill('password');
  await ingreso.getByRole('button', { name: 'Ingresar', exact: true }).click();
  await expect(page.getByRole('navigation', { name: administrador ? 'Opciones de administración' : 'Opciones de cliente' })).toBeVisible();
}

test('el cliente ve el juego solo cuando está habilitado', async ({ page }) => {
  const preferencia = { habilitado_usuarios: true };
  await iniciarSesion(page, false, preferencia);
  const juego = page.getByRole('button', { name: 'Jugar a ser Lito' });
  await expect(juego).toBeVisible();

  preferencia.habilitado_usuarios = false;
  await page.goto('/?juego=1');
  await expect(page.getByRole('navigation', { name: 'Opciones de cliente' })).toBeVisible();
  await expect(juego).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Jugar a ser Lito' })).toHaveCount(0);

  await page.goto('/configuracion');
  await expect(page.getByRole('region', { name: 'Configuración', exact: true })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Habilitar juego a los usuarios' })).toHaveCount(0);
});

test('el administrador puede guardar la preferencia y seguir jugando con el juego deshabilitado', async ({ page }) => {
  const preferencia = { habilitado_usuarios: true };
  await iniciarSesion(page, true, preferencia);
  await page.goto('/configuracion');
  const configuracion = page.getByRole('region', { name: 'Configurar aplicación' });
  const juego = configuracion.locator('form').getByRole('checkbox', { name: 'Habilitar juego a los usuarios' });
  await expect(juego).toBeChecked();
  await juego.click();
  await expect(juego).not.toBeChecked();
  expect(preferencia.habilitado_usuarios).toBe(false);
  await page.reload();
  await expect(juego).toBeEnabled();
  await expect(juego).not.toBeChecked();

  await page.goto('/');
  await page.getByRole('button', { name: 'Jugar a ser Lito' }).click();
  await expect(page.getByRole('region', { name: 'Jugar a ser Lito' })).toBeVisible();
});

test('el cliente puede recuperar el acceso al juego tras un error al cargar la preferencia', async ({ page }) => {
  const preferencia = { habilitado_usuarios: true, fallaConsulta: true };
  await iniciarSesion(page, false, preferencia);
  const reintentar = page.getByRole('button', { name: 'Reintentar juego' });
  await expect(reintentar).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reservar cita' })).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Jugar a ser Lito' })).toHaveCount(0);

  preferencia.fallaConsulta = false;
  await reintentar.click();
  await expect(page.getByRole('button', { name: 'Jugar a ser Lito' })).toBeVisible();
  await expect(reintentar).toHaveCount(0);
});
