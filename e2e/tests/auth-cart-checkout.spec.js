const { test, expect } = require("@playwright/test");

test.describe("Auth, Cart & Checkout Flow", () => {
  test("@regression buyer registers, logs in, gets free shipping >= $100.000, and completes purchase", async ({
    page,
    request,
  }) => {
    page.on("dialog", (dialog) => dialog.accept());

    const uniqueEmail = `e2e-buyer-${Date.now()}@test.com`;
    const password = "BuyerPassword123!";

    const regRes = await request.post("/api/register", {
      data: {
        nombre: "Comprador E2E",
        email: uniqueEmail,
        password,
      },
    });
    expect(regRes.ok()).toBeTruthy();

    await page.goto("/productos");
    await expect(page.locator(".tarjeta-producto").first()).toBeVisible({ timeout: 15000 });

    // Login via UI modal
    await page.locator(".header-usuario").click();
    await page.locator('.loginForm input[type="email"]').fill(uniqueEmail);
    await page.locator('.loginForm input[type="password"]').fill(password);
    await page.locator('.loginForm button[type="submit"]').click();

    await expect(page.locator(".header-usuario.logueado")).toBeVisible({ timeout: 10000 });

    // Add first seeded product (Precio >= 150.000 -> free shipping)
    await page.locator(".tarjeta-producto .btnAgregarCarrito").first().click();

    await page.goto("/carrito");
    await expect(page.locator("main .envio-gratis-activo")).toBeVisible();
    await expect(page.locator("main .envio-gratis-badge")).toHaveText("GRATIS");

    await page.locator("main .btn-comprar").click();
    await expect(page).toHaveURL(/\/checkout/);

    await page.getByPlaceholder("Nombre completo *").fill("Comprador E2E");
    await page.getByPlaceholder("DNI *").fill("30123456");
    await page.getByPlaceholder("Teléfono *").fill("1155551234");
    await page.getByPlaceholder("Calle y número *").fill("Av. San Juan 2847");
    await page.getByPlaceholder("Localidad *").fill("CABA");
    await page.getByPlaceholder("Provincia *").fill("Buenos Aires");

    await page.locator(".btn-continuar").click();
    await page.locator(".metodo-pago").filter({ hasText: "Transferencia Bancaria" }).click();
    await page.locator(".btn-confirmar").click();

    await expect(page).toHaveURL(/\/confirmacion-compra/, { timeout: 15000 });

    await page.locator(".header-usuario.logueado").click();
    await page.locator(".user-dropdown button", { hasText: "Mis Compras" }).click();
    await expect(page).toHaveURL(/\/mis-compras/, { timeout: 10000 });
    await expect(page.locator("td.nro-compra").first()).toContainText(/#\d+/, { timeout: 10000 });
  });
});
