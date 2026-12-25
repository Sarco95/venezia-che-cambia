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

test('homepage: carta 1944 e satellite allineati, tre percorsi', async ({ page }) => {
  const errori = erroriConsole(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Venezia che cambia' })).toBeVisible();
  // la linea tra carta e satellite si sposta da tastiera
  const cursore = page.getByRole('slider', { name: /Confine tra la carta del 1944/ });
  await cursore.focus();
  await cursore.press('Home');
  await expect(page.locator('[data-apertura]')).toHaveAttribute('style', /--pos:\s*0%/);
  // solo tre percorsi, nessun grafico
  for (const nome of [/Il territorio che cambia/, /La città scomparsa/, /Ieri e oggi/]) {
    await expect(page.locator('.percorsi').getByRole('link', { name: nome })).toBeVisible();
  }
  await expect(page.locator('main svg, main canvas')).toHaveCount(0);
  expect(errori).toEqual([]);
});

test('territorio: percorso guidato, linea di divisione e cambiamenti', async ({ page }) => {
  const errori = erroriConsole(page);
  await page.goto('/territorio/');
  await page.getByRole('button', { name: 'Inizia il percorso' }).click();
  await expect(
    page.getByRole('heading', { level: 2, name: 'Ottant’anni di territorio' }),
  ).toBeVisible();
  await expect(page).toHaveURL(/t=comune/);
  await page.getByRole('button', { name: 'Tappa successiva' }).click();
  await expect(page.getByRole('heading', { level: 2, name: /Mestre/ })).toBeVisible();
  const linea = page.getByRole('slider', { name: /Linea tra 1944 e 2026/ });
  await linea.focus();
  await linea.press('Home');
  await expect(linea).toHaveAttribute('aria-valuenow', '3');
  await page.getByText('Acqua e terra', { exact: false }).first().click();
  await expect(page.locator('.tt__legenda')).toContainText('acqua permanente diventata terra');
  // il collegamento conserva le scelte
  await expect(page).toHaveURL(/s=acqua-terra/);
  expect(errori).toEqual([]);
});

test('scomparsa: scheda esemplare con foto storica, oggi, cronologia e fonti', async ({ page }) => {
  const errori = erroriConsole(page);
  await page.goto('/scomparsa/ponte-in-ferro-degli-scalzi/');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Il ponte in ferro degli Scalzi' }),
  ).toBeVisible();
  await expect(page.locator('.coppia figure')).toHaveCount(2);
  await expect(page.locator('.cronologia li')).toHaveCount(3);
  await expect(page.locator('.scheda__fonti a[href^="https://"]')).toHaveCount(3);
  await expect(
    page.getByRole('link', { name: 'Guardalo nella macchina del tempo' }),
  ).toHaveAttribute('href', /\/territorio\/#v=12\.3228,45\.4411/);
  expect(errori).toEqual([]);
});

test('atlante: mappa, cambio anno, cartiglio e URL condivisibile', async ({ page }) => {
  const errori = erroriConsole(page);
  const falliti: string[] = [];
  page.on('requestfailed', (r) => falliti.push(`${r.url()} ${r.failure()?.errorText}`));
  await page.goto('/atlante/#l=edificato-ghsl&a=1975');
  await expect(page.locator('.maplibregl-canvas')).toBeVisible();
  // la mappa occupa tutto il foglio (regressione: l'ordine dei CSS la riduceva a 300 px)
  const altezza = (s: string) =>
    page
      .locator(s)
      .first()
      .evaluate((e) => e.getBoundingClientRect().height);
  expect(await altezza('.maplibregl-canvas')).toBeGreaterThan(
    (await altezza('.atlante__mappe')) - 2,
  );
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
  await page.locator('a[href="/territori/m6/"]').first().click();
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
  '/trasformazioni/la-citta-che-produce/',
  '/trasformazioni/la-laguna-che-cambia/',
  '/trasformazioni/la-citta-scomparsa/',
  '/storie/',
  '/storie/porto-marghera/',
  '/luoghi/',
  '/luoghi/molino-stucky/',
  '/scomparsa/',
  '/scomparsa/ponte-in-ferro-degli-scalzi/',
  '/territorio/',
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

test('storie: testo completo, fonti e lettura senza mappa', async ({ page }) => {
  const errori = erroriConsole(page);
  await page.goto('/storie/');
  await expect(page.getByRole('link', { name: /Una laguna ridisegnata/ })).toBeVisible();
  await page.goto('/storie/una-laguna-ridisegnata/');
  // ogni passo è nel HTML e rimanda a fonti esistenti
  const passi = page.locator('[data-passo]');
  expect(await passi.count()).toBeGreaterThanOrEqual(3);
  for (const href of await page
    .locator('.passo__nota a')
    .evaluateAll((a) => a.map((x) => x.getAttribute('href')))) {
    await expect(page.locator(href as string)).toHaveCount(1);
  }
  await expect(page.locator('.storia__mappa .maplibregl-canvas')).toBeVisible();
  await page.getByRole('button', { name: 'Leggi senza mappa' }).click();
  await expect(page.locator('.storia__mappa')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Mostra la mappa' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(errori.filter((e) => !/WebGL|GPU|swiftshader/i.test(e))).toEqual([]);
});

test('che cosa è cambiato: quantità per territorio', async ({ page, isMobile }) => {
  await page.goto('/atlante/#m=cambiamenti');
  if (isMobile) await page.getByRole('button', { name: 'Livelli' }).click();
  await expect(page.getByText(/ettari|ha\b/).first()).toBeVisible();
});

test('esportazione: genera una vera immagine PNG', async ({ page, isMobile }) => {
  test.skip(isMobile, 'esportazione verificata sul desktop');
  test.setTimeout(150_000);
  await page.goto('/atlante/#l=edificato-ghsl&a=2000');
  await expect(page.locator('.maplibregl-canvas')).toBeVisible();
  await page.getByRole('button', { name: 'Livelli' }).click();
  await page.getByText('Esporta immagine o video').click();
  await page.getByLabel('Quadrato 1:1').check();
  await page.getByRole('button', { name: 'Crea il file' }).click();
  const link = page.getByRole('link', { name: /Scarica: Immagine PNG/ });
  await expect(link).toBeVisible({ timeout: 90_000 });
  const [d] = await Promise.all([page.waitForEvent('download'), link.click()]);
  expect(d.suggestedFilename()).toBe('venezia-che-cambia_edificato-ghsl_2000_1x1.png');
  const percorso = await d.path();
  const { readFile } = await import('node:fs/promises');
  const b = await readFile(percorso);
  expect(b.subarray(1, 4).toString()).toBe('PNG');
  expect(b.readUInt32BE(16)).toBe(1080);
});

test('misura di un’area: solo superficie edificata, metodo dichiarato', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'disegno verificato sul desktop');
  const m = await (await page.request.get('/data/manifest.json')).json();
  test.skip(!m.griglia_ghsl, 'griglia GHSL non ancora pubblicata');
  await page.goto('/atlante/#l=edificato-ghsl&a=2000&m=area');
  await expect(page.locator('.maplibregl-canvas')).toBeVisible();
  await page.getByRole('button', { name: 'Livelli' }).click();
  const box = await page.locator('.atlante__mappa').first().boundingBox();
  if (!box) throw new Error('mappa assente');
  const cx = box.x + box.width / 2 - 120;
  const cy = box.y + box.height / 2 - 40;
  for (const [dx, dy] of [
    [-150, -120],
    [150, -120],
    [150, 120],
    [-150, 120],
  ] as const) {
    await page.mouse.click(cx + dx, cy + dy);
    await page.waitForTimeout(250);
  }
  await page.getByRole('button', { name: "Chiudi l'area" }).click();
  const area = page.locator('.area');
  await expect(area).toContainText('Metodo del centro della cella');
  await expect(area).toContainText('Nessuna stima di popolazione');
  await expect(area.locator('tbody tr')).toHaveCount(4);
});

test('nessun overflow orizzontale', async ({ page }) => {
  for (const p of [
    '/',
    '/territori/',
    '/metodologia/',
    '/trasformazioni/la-terra-che-scompare/',
    '/trasformazioni/la-citta-scomparsa/',
    '/storie/i-vuoti-della-citta/',
    '/luoghi/',
    '/luoghi/burano/',
    '/scomparsa/',
    '/scomparsa/ponte-in-ferro-degli-scalzi/',
    '/territorio/',
  ]) {
    await page.goto(p);
    const over = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(over, p).toBeLessThanOrEqual(1);
  }
});

test('luoghi: scheda con fotografie, crediti e visore a schermo intero', async ({ page }) => {
  const errori = erroriConsole(page);
  await page.goto('/luoghi/');
  await page
    .getByRole('link', { name: /Molino Stucky/ })
    .first()
    .click();
  await expect(page.getByRole('heading', { level: 1, name: /Molino Stucky/ })).toBeVisible();
  // ogni fotografia dichiara licenza e fonte
  const prima = page
    .locator('figure.foto:has(figcaption a[href*="commons.wikimedia.org"])')
    .first();
  await expect(prima).toBeVisible();
  await expect(prima.locator('figcaption')).toContainText(/CC|Public domain|pubblico dominio/i);
  // il visore si apre, scorre con le frecce e si chiude restituendo il fuoco
  const apri = prima.getByRole('button', { name: /Apri a schermo intero/ });
  await apri.click();
  const visore = page.getByRole('dialog');
  await expect(visore).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Escape');
  await expect(visore).toBeHidden();
  await expect(apri).toBeFocused();
  expect(errori).toEqual([]);
});
