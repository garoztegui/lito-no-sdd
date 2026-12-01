import { expect, test, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';

for (const administrador of [false, true]) {
  test(`${administrador ? 'Administrador' : 'Cliente'} puede jugar una partida de 15 segundos`, async ({ page }) => {
    const email = `juego-${crypto.randomUUID()}@example.test`;
    const sql = (consulta: string) => execFileSync('docker', ['exec', 'supabase_db_litov2', 'psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-c', consulta]);
    try {
    await page.goto('/');
    await page.getByRole('link', { name: 'Crear cuenta.' }).click();
    const registro = page.getByRole('form', { name: 'Registro' });
    await registro.getByLabel('Nombre completo').fill('Jugador Prueba');
    await registro.getByLabel('Email').fill(email);
    await registro.getByLabel('Teléfono').fill('099123456');
    await registro.getByLabel('Contraseña').fill('ClaveSegura123');
    await registro.getByRole('button', { name: 'CREAR' }).click();
    await expect(registro).toBeHidden();
    if (administrador) {
      sql(`update public.perfiles set es_administrador=true where id=(select id from auth.users where email='${email}')`);
      await page.reload();
    }
    await page.getByRole('button', { name: 'Jugar a ser Lito' }).click();
    await page.getByRole('button', { name: 'Atrapa el nudo' }).click();
    await expect(page.getByText('Tiempo: 15 s')).toBeVisible();
    await page.clock.install();
    await page.getByRole('button', { name: 'JUGAR', exact: true }).click();
    await page.getByRole('button', { name: 'Atrapar nudo' }).click();
    await expect(page.getByText('Puntos: 1')).toBeVisible();
    await page.clock.fastForward(15000);
    await expect(page.getByRole('status')).toHaveText('Hiciste 1 puntos');
    await expect(page.getByRole('button', { name: 'Atrapar nudo' })).toHaveCount(0);
    await page.getByLabel('Nombre de juego').fill('Jugador Prueba');
    await page.getByRole('button', { name: 'Guardar puntaje' }).click();
    await expect(page.getByText('Tu récord: 1 puntos')).toBeVisible();
    await page.getByRole('button', { name: 'JUGAR DE NUEVO' }).click();
    await page.clock.fastForward(15000);
    await expect(page.getByRole('status')).toHaveText('Hiciste 0 puntos');
    await expect(page.getByText('Tu récord: 1 puntos')).toBeVisible();
    await page.getByRole('button', { name: 'Ver ranking' }).click();
    await expect(page.getByRole('region', { name: 'Ranking' }).getByText('Jugador Prueba: 1 puntos')).toBeVisible();
    } finally {
      sql(`update public.perfiles set es_administrador=false where id=(select id from auth.users where email='${email}'); delete from auth.users where email='${email}'`);
    }
  });
}

async function iniciarRecorridoDePrueba(page: Page, nombre: string) {
  const boton = page.getByRole('button', { name: nombre, exact: true });
  await boton.evaluate(elemento => {
    elemento.addEventListener('click', () => {
      const original = Math.random;
      const valores = [0.5, 0.9, 0.5, 0.1, 0.5, 0.9];
      let indice = 0;
      Math.random = () => valores[indice++] ?? 0.5;
      setTimeout(() => { Math.random = original; }, 0);
    }, { once: true });
  });
  await boton.click();
}

test('Saltar contracturados permite saltar y termina al chocar', async ({ page }) => {
  const email = `salto-${crypto.randomUUID()}@example.test`;
  const sql = (consulta: string) => execFileSync('docker', ['exec', 'supabase_db_litov2', 'psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-c', consulta]);
  try {
    await page.goto('/');
    await page.getByRole('link', { name: 'Crear cuenta.' }).click();
    const registro = page.getByRole('form', { name: 'Registro' });
    await registro.getByLabel('Nombre completo').fill('Jugador Salto');
    await registro.getByLabel('Email').fill(email);
    await registro.getByLabel('Teléfono').fill('099123456');
    await registro.getByLabel('Contraseña').fill('ClaveSegura123');
    await registro.getByRole('button', { name: 'CREAR' }).click();
    await expect(registro).toBeHidden();
    await page.getByRole('button', { name: 'Jugar a ser Lito' }).click();
    await page.getByRole('button', { name: 'Saltar contracturados' }).click();
    await iniciarRecorridoDePrueba(page, 'JUGAR');
    const lito = page.locator('.salto-lito');
    await page.keyboard.press('Space');
    await expect.poll(async () => parseFloat(await lito.evaluate(elemento => getComputedStyle(elemento).bottom))).toBeGreaterThan(30);
    await page.getByRole('button', { name: 'Saltar', exact: true }).click();
    const contracturado = page.locator('.salto-contracturado').first();
    await expect(contracturado).toBeVisible();
    await expect.poll(async () => Number.parseFloat(await contracturado.evaluate(elemento => elemento.style.left)), { timeout: 6000, intervals: [40] }).toBeLessThan(36);
    await page.keyboard.press('Space');
    await expect(page.getByText('Puntos: 1')).toBeVisible({ timeout: 3000 });
    await expect(page.getByRole('status')).toHaveText('Hiciste 1 puntos', { timeout: 8000 });
    await expect(page.getByRole('button', { name: 'JUGAR DE NUEVO' })).toBeVisible();
    await page.getByRole('button', { name: 'Volver a elegir juego' }).click();
    await expect(page.getByRole('button', { name: 'Atrapa el nudo' })).toBeVisible();
  } finally {
    sql(`delete from auth.users where email='${email}'`);
  }
});

test('un obstáculo detiene a Lito y los contracturados siguen avanzando', async ({ page }) => {
  const email = `obstaculos-${crypto.randomUUID()}@example.test`;
  const sql = (consulta: string) => execFileSync('docker', ['exec', 'supabase_db_litov2', 'psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-c', consulta]);
  try {
    await page.goto('/');
    await page.getByRole('link', { name: 'Crear cuenta.' }).click();
    const registro = page.getByRole('form', { name: 'Registro' });
    await registro.getByLabel('Nombre completo').fill('Jugador Obstáculos');
    await registro.getByLabel('Email').fill(email);
    await registro.getByLabel('Teléfono').fill('099123456');
    await registro.getByLabel('Contraseña').fill('ClaveSegura123');
    await registro.getByRole('button', { name: 'CREAR' }).click();
    await expect(registro).toBeHidden();
    await page.getByRole('button', { name: 'Jugar a ser Lito' }).click();
    await page.getByRole('button', { name: 'Saltar contracturados' }).click();
    await iniciarRecorridoDePrueba(page, 'JUGAR');
    const persona = page.locator('.salto-contracturado').first();
    await expect(persona).toBeVisible();
    await expect.poll(async () => Number.parseFloat(await persona.evaluate(el => el.style.left)), { timeout: 6000, intervals: [40] }).toBeLessThan(36);
    await page.keyboard.press('Space');
    await expect(page.getByText('Puntos: 1')).toBeVisible();
    const obstaculo = page.locator('.salto-obstaculo').first();
    await expect(page.getByText('¡Saltá el obstáculo para seguir!')).toBeVisible({ timeout: 5000 });
    const posicion = await obstaculo.evaluate(el => el.style.left);
    await expect.poll(() => obstaculo.evaluate(el => el.style.left)).toBe(posicion);
    await expect(page.getByText('Hiciste 1 puntos')).toBeVisible({ timeout: 5000 });
    await iniciarRecorridoDePrueba(page, 'JUGAR DE NUEVO');
    await expect(page.getByText('Tiempo: 15 s')).toBeVisible();
    const siguiente = page.locator('.salto-contracturado').first();
    await expect(siguiente).toBeVisible();
    await expect.poll(async () => Number.parseFloat(await siguiente.evaluate(el => el.style.left)), { timeout: 6000, intervals: [40] }).toBeLessThan(36);
    await page.keyboard.press('Space');
    await expect(page.getByText('¡Saltá el obstáculo para seguir!')).toBeVisible({ timeout: 5000 });
    await page.keyboard.press('Space');
    await expect(page.getByText('¡Saltá el obstáculo para seguir!')).toBeHidden();
    await expect.poll(async () => Number.parseFloat(await page.locator('.salto-obstaculo').first().evaluate(el => el.style.left)), { timeout: 2000, intervals: [40] }).toBeLessThan(20);
  } finally {
    sql(`delete from auth.users where email='${email}'`);
  }
});
