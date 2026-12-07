const { test, expect } = require("@playwright/test");

test.describe("UI Improvements & Regressions", () => {
  test("@regression Header logo/texto redirige a / y Footer expone enlaces wa.me, mailto y Maps", async ({
    page,
  }) => {
    await page.goto("/productos");

    await page.locator(".header-marca #logo").click();
    await expect(page).toHaveURL(/\/$/);

    await page.goto("/productos");
    await page.locator(".header-marca p").click();
    await expect(page).toHaveURL(/\/$/);

    const footer = page.locator("footer");
    const phoneLink = footer.getByRole("link", { name: "+54 11 4567-8900" });
    await expect(phoneLink).toHaveAttribute("href", "https://wa.me/541145678900");
    await expect(phoneLink).toHaveAttribute("target", "_blank");

    const emailLink = footer.getByRole("link", { name: "info@hermanosjota.com.ar" });
    await expect(emailLink).toHaveAttribute("href", "mailto:info@hermanosjota.com.ar");

    const mapLink = footer.getByRole("link", { name: /Barrio de San Cristóbal/i });
    await expect(mapLink).toHaveAttribute(
      "href",
      /https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=Av\.\+San\+Juan\+2847/
    );
    await expect(mapLink).toHaveAttribute("target", "_blank");
  });

  test("@regression Hero unifica rutas a /productos y slide 3 hace scroll a #contacto-form debajo del header", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 768, height: 700 });
    await page.goto("/");

    const slides = page.locator(".carrusel .slide");
    await expect(slides).toHaveCount(3);
    await expect(slides.nth(0).locator("a")).toHaveAttribute("href", "/productos");
    await expect(slides.nth(1).locator("a")).toHaveAttribute("href", "/productos");

    const dot3 = page.locator("#indicadores .indicador").nth(2);
    await dot3.click();

    const ctaContacto = page.locator('a[href="/contacto#contacto-form"]');
    await ctaContacto.click();

    await expect(page).toHaveURL(/\/contacto#contacto-form$/);
    await expect(page.locator("#contacto-form")).toBeVisible({ timeout: 15000 });

    await expect
      .poll(() => page.evaluate(() => window.scrollY), { timeout: 5000 })
      .toBeGreaterThan(100);

    await expect
      .poll(async () => (await page.locator("#contacto-form").boundingBox()).y, {
        timeout: 5000,
      })
      .toBeLessThan(280);

    const headerBox = await page.locator("header.header-sticky").boundingBox();
    const formBox = await page.locator("#contacto-form").boundingBox();
    expect(formBox.y).toBeGreaterThanOrEqual(headerBox.height - 8);
    expect(formBox.y).toBeLessThan(280);
  });

  test("@regression Scroll reset global al cambiar de ruta y al clicar misma ruta activa", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator(".tarjeta-producto").first()).toBeVisible({ timeout: 15000 });

    await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, left: 0, behavior: "instant" }));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(300);

    await page.locator('.header-nav a[href="/productos"]').click();
    await expect(page).toHaveURL(/\/productos$/);
    await expect(page.locator(".tarjeta-producto").first()).toBeVisible({ timeout: 15000 });
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);

    await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, left: 0, behavior: "instant" }));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(300);

    await page.locator('.header-nav a[href="/productos"]').click();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);

    await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, left: 0, behavior: "instant" }));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(300);

    await page.locator(".header-marca").click();
    await expect(page).toHaveURL(/\/$/);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  });

  test("Skeleton loaders se muestran durante carga lenta en Home y Productos", async ({
    page,
  }) => {
    await page.route("**/api/productos", async (route) => {
      await new Promise((r) => setTimeout(r, 800));
      await route.continue();
    });

    await page.goto("/");
    await expect(
      page.locator('.product-list-grid.skeleton[aria-busy="true"]')
    ).toHaveCount(2);
    await expect(page.locator(".tarjeta-producto-skeleton")).toHaveCount(6);

    await expect(page.locator(".tarjeta-producto").first()).toBeVisible({ timeout: 15000 });
    await expect(page.locator(".tarjeta-producto-skeleton")).toHaveCount(0);

    await page.goto("/productos");
    await expect(page.locator("aside.filtros")).toBeVisible();
    await expect(page.locator(".tarjeta-producto-skeleton")).toHaveCount(6);

    await expect(page.locator(".tarjeta-producto").first()).toBeVisible({ timeout: 15000 });
    await expect(page.locator(".tarjeta-producto-skeleton")).toHaveCount(0);
  });

  test("Productos recorta aside.filtros al tamaño de su contenido en desktop", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/productos");
    await expect(page.locator(".tarjeta-producto").first()).toBeVisible({ timeout: 15000 });

    const asideBox = await page.locator("aside.filtros").boundingBox();
    const catalogoBox = await page.locator("section.catalogo").boundingBox();
    const btnLimpiarBox = await page.locator("aside.filtros .btn-limpiar").boundingBox();

    expect(asideBox.height).toBeLessThan(catalogoBox.height * 0.65);
    expect(
      asideBox.y + asideBox.height - (btnLimpiarBox.y + btnLimpiarBox.height)
    ).toBeLessThanOrEqual(45);
  });

  test("Contacto organiza 2 columnas simétricas, Ubicación abajo y mapa Leaflet claro/oscuro", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/contacto");

    await expect(page.locator(".leaflet-container")).toBeVisible({ timeout: 15000 });
    await expect(page.locator(".hj-map-pin")).toBeVisible();

    const leftBox = await page.locator(".contacto-columna-izquierda").boundingBox();
    const rightBox = await page.locator(".contacto-columna-derecha").boundingBox();
    const formBox = await page.locator("#contacto-form").boundingBox();
    const digitalBox = await page.locator(".contacto-bloque-digital").boundingBox();
    const ubicacionBox = await page.locator(".contacto-ubicacion-seccion").boundingBox();

    expect(Math.abs(leftBox.width - rightBox.width)).toBeLessThanOrEqual(2);
    expect(leftBox.width).toBeLessThan(640);
    expect(leftBox.width).toBeGreaterThan(450);

    expect(Math.abs(leftBox.height - rightBox.height)).toBeLessThanOrEqual(4);
    expect(Math.abs(leftBox.y - rightBox.y)).toBeLessThanOrEqual(2);

    expect(formBox.y).toBeLessThan(digitalBox.y);
    expect(ubicacionBox.y).toBeGreaterThanOrEqual(leftBox.y + leftBox.height - 1);

    const mapCanvas = page.locator(".mapa-ubicacion-canvas");
    const mapBox = await mapCanvas.boundingBox();
    expect(mapBox.height).toBeGreaterThanOrEqual(350);

    await page.locator(".hj-map-pin").click({ force: true });
    await expect(page.locator(".hj-map-popup")).toContainText("Hermanos Jota — Casa Taller");

    await expect(page.locator(".leaflet-tile-pane img").first()).toBeAttached({
      timeout: 10000,
    });

    const initialTheme = await mapCanvas.getAttribute("data-map-theme");
    const initialTileSrc = await page
      .locator(".leaflet-tile-pane img")
      .first()
      .getAttribute("src");

    await page.locator(".theme-toggle").click();

    const toggledTheme = await mapCanvas.getAttribute("data-map-theme");
    expect(toggledTheme).not.toBe(initialTheme);

    await expect
      .poll(async () =>
        page.locator(".leaflet-tile-pane img").first().getAttribute("src")
      )
      .not.toBe(initialTileSrc);
  });
});
