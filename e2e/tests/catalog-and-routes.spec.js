const { test, expect } = require("@playwright/test");

test.describe("Catalog & Critical Routes", () => {
  test("@regression Home loads seeded products and catalog images", async ({ page }) => {
    await page.goto("/");

    const firstCard = page.locator(".tarjeta-producto").first();
    await expect(firstCard).toBeVisible({ timeout: 15000 });

    const firstImg = firstCard.locator("img.img-normal");
    await expect(firstImg).toBeVisible();

    const naturalWidth = await firstImg.evaluate((img) => img.naturalWidth);
    expect(naturalWidth).toBeGreaterThan(0);
  });

  test("@regression Catalog /productos supports reload, search, and detail navigation", async ({ page }) => {
    await page.goto("/productos");
    await page.reload();

    await expect(page.locator(".tarjeta-producto").first()).toBeVisible({ timeout: 15000 });

    const searchInput = page.locator('input[placeholder="Buscar producto..."]');
    await searchInput.fill("Sofá");

    await expect(page.locator(".tarjeta-producto h3").first()).toContainText(/Sofá/i);

    await page.locator(".tarjeta-producto a").first().click();
    await expect(page).toHaveURL(/\/ProductDetail\//);
    await expect(page.locator(".detalle_contenido h2")).toBeVisible();
  });

  test("@regression Critical routes /carrito, /checkout, /admin redirect, and /404", async ({ page }) => {
    await page.goto("/carrito");
    await expect(page.getByText("Carrito de Compras")).toBeVisible();

    await page.goto("/checkout");
    await expect(page).toHaveURL(/\/checkout/);

    await page.goto("/admin");
    await expect(page).toHaveURL(/\/$/);

    await page.goto("/ruta-inexistente-404");
    await expect(page.getByText("404 - Página No Encontrada")).toBeVisible();
  });
});
