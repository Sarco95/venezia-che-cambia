import { test, expect, type Page, type ConsoleMessage } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const erroriConsole = (page: Page) => {
  const errori: string[] = [];
  page.on('console', (m: ConsoleMessage) => {
    if (m.type() === 'error') errori.push(m.text());
  });
  page.on('pageerror', (e) => errori.push(e.message));
  return errori;
};

test('homepage: introduzione saltabile e navigazione', async ({ page }) => {
  const errori = erroriConsole(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Venezia che cambia' })).toBeVisible();
  const salta = page.getByRole('button', { name: "Salta l'introduzione" });
  if (await salta.isVisible()) {
    await salta.click();
    await expect(salta).toBeHidden();
  }
  await expect(page.getByRole('link', { name: "Esplora l'atlante" }).first()).toBeVisible();
  // seconda visita: niente introduzione
  await page.reload();
  await expect(salta).toBeHidden();
  expect(errori).toEqual([]);
});

test('atlante: mappa, cambio anno, cartiglio e URL condivisibile', async ({ page }) => {
  const errori = erroriConsole(page);
  const falliti: string[] = [];
  page.on('requestfailed', (r) => falliti.push(`${r.url()} ${r.failure()?.errorText}`));
  await page.goto('/atlante/#l=edificato-ghsl&a=1975');
  await expect(page.locator('.maplibregl-canvas')).toBeVisible();
  const cartiglio = page.getByRole('region', { name: /Cartiglio/ });
  await expect(cartiglio.locator('.cartiglio__anno')).toHaveText('1975');
  await expect(cartiglio).toContainText('Dato osservato');
  // tastiera sul righello
  const righello = page.getByRole('slider', { name: /Anno del livello/ });
  await righello.focus();
  await page.keyboard.press('ArrowRight');
  await expect(cartiglio.locator('.cartiglio__anno')).toHaveText('1980');
  await expect(cartiglio).toContainText('Dato interpolato');
  await page.keyboard.press('End');
  await expect(cartiglio).toContainText('Proiezione');
  await expect.poll(() => page.evaluate(() => location.hash)).toContain('a=2030');
  expect(errori.filter((e) => !/WebGL|GPU|swiftshader/i.test(e))).toEqual([]);
  expect(falliti.filter((f) => !/ERR_ABORTED/.test(f))).toEqual([]);
});

test('atlante: riproduzione, pausa e loop', async ({ page }) => {
  await page.goto('/atlante/#l=edificato-ghsl&a=1975');
  await page.getByRole('checkbox', { name: 'Ripeti' }).check();
  await page.getByLabel('Velocità').selectOption('2');
  await page.getByRole('button', { name: 'Riproduci' }).click();
  await expect(page.locator('.cartiglio__anno')).not.toHaveText('1975', { timeout: 10_000 });
  await page.getByRole('button', { name: 'Pausa' }).click();
  const fermo = await page.locator('.cartiglio__anno').textContent();
  await page.waitForTimeout(2500);
  await expect(page.locator('.cartiglio__anno')).toHaveText(fermo ?? '');
  await page.getByRole('button', { name: 'Stop' }).click();
  await expect(page.locator('.cartiglio__anno')).toHaveText('1975');
});

test('atlante: confronto prima e dopo sincronizzato', async ({ page, isMobile }) => {
  await page.goto('/atlante/#l=edificato-ghsl&a=1975&m=confronto&b=2020');
  await expect(page.locator('.maplibregl-canvas')).toHaveCount(2);
  const tendina = page.getByRole('slider', { name: /Confronto/ });
  await tendina.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(tendina).toHaveAttribute('aria-valuenow', '48');
  if (!isMobile) {
    await page.getByRole('button', { name: 'Livelli' }).click();
    await page.getByLabel('Affiancato').check();
    await expect.poll(() => page.evaluate(() => location.hash)).toContain('c=affiancato');
  }
});

test('atlante: cambio di livello', async ({ page }) => {
  await page.goto('/atlante/');
  await page.getByRole('button', { name: 'Livelli' }).click();
  await page.getByRole('radio', { name: /Copertura del suolo/ }).check();
  await expect(page.locator('.cartiglio')).toContainText('Copertura del suolo');
  await expect.poll(() => page.evaluate(() => location.hash)).toContain('l=copertura-suolo');
});

test('schede territoriali e confronto', async ({ page }) => {
  await page.goto('/territori/');
  await page.getByRole('link', { name: 'Marghera' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Marghera' })).toBeVisible();
  await expect(page.getByText('Residenti al censimento 2021')).toBeVisible();
  await page.goto('/territori/confronta/');
  await page.getByLabel('Primo territorio').selectOption('m1');
  await page.getByLabel('Secondo territorio').selectOption('m6');
  await expect(page.locator('#tabella-confronto')).toContainText('Marghera');
  await expect(page.locator('#tabella-confronto')).toContainText('p.p.');
});

test('scaricamento dei dati', async ({ request }) => {
  const r = await request.get('/data/manifest.json');
  expect(r.ok()).toBeTruthy();
  const m = await r.json();
  expect(m.layers.length).toBeGreaterThan(0);
  // richiesta Range su un archivio PMTiles, come fa il browser
  const sorgente = m.layers[0].istanti[0].sorgente;
  const parz = await request.get(`/data/${sorgente}`, { headers: { Range: 'bytes=0-126' } });
  expect(parz.status()).toBe(206);
  expect((await parz.body()).subarray(0, 7).toString()).toBe('PMTiles');
});

for (const percorso of [
  '/',
  '/territori/',
  '/territori/m4/',
  '/metodologia/',
  '/progetto/',
  '/trasformazioni/la-citta-costruita/',
  '/trasformazioni/la-citta-delle-persone/',
]) {
  test(`accessibilità ${percorso}`, async ({ page }) => {
    await page.goto(percorso);
    await page.evaluate(() => {
      try {
        localStorage.setItem('vcc-apertura', '1');
      } catch {
        /* */
      }
    });
    await page.reload();
    const r = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
  });
}

test('nessun overflow orizzontale', async ({ page }) => {
  for (const p of ['/', '/territori/', '/metodologia/', '/trasformazioni/la-terra-che-scompare/']) {
    await page.goto(p);
    const over = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(over, p).toBeLessThanOrEqual(1);
  }
});
