const { test, expect } = require("@playwright/test");

test.describe("Admin Panel & Contact Form", () => {
  test("admin logs in via UI and views Panel de Administrador", async ({ page }) => {
    page.on("dialog", (dialog) => dialog.accept());

    const adminEmail = process.env.ADMIN_EMAIL || "admin@hermanosjota.local";
    const adminPassword = process.env.ADMIN_PASSWORD || "Admin1234!";

    await page.goto("/");
    await page.locator(".header-usuario").click();
    await page.locator('.loginForm input[type="email"]').fill(adminEmail);
    await page.locator('.loginForm input[type="password"]').fill(adminPassword);
    await page.locator('.loginForm button[type="submit"]').click();

    await expect(page.locator("a.admin-link")).toBeVisible({ timeout: 10000 });
    await page.locator("a.admin-link").click();

    await expect(page).toHaveURL(/\/admin/);
    await expect(page.getByText("Panel de Administrador")).toBeVisible();
    await expect(page.locator(".admin-product-list .producto-card").first()).toBeVisible({
      timeout: 15000,
    });
  });

  test("contact form validates and submits with Google test reCAPTCHA", async ({ page }) => {
    await page.goto("/contacto");

    await page.locator("#nombre").fill("Visitante E2E");
    await page.locator("#email").fill("visitante@example.com");
    await page
      .locator("#mensaje")
      .fill("Consulta automatizada de prueba E2E sobre muebles.");

    await page.locator(".contacto__formulario__boton").click();

    const recaptchaFrame = page.frameLocator('iframe[title="reCAPTCHA"]');
    const checkbox = recaptchaFrame.locator(".recaptcha-checkbox-border");
    await expect(checkbox).toBeVisible({ timeout: 15000 });
    await checkbox.click();

    await expect(
      recaptchaFrame.locator('[role="checkbox"][aria-checked="true"]')
    ).toBeVisible({ timeout: 15000 });

    await page.locator(".contacto__formulario__boton").click();
    await expect(page.locator("#mensaje-exito")).toContainText("¡Mensaje enviado con éxito!", {
      timeout: 15000,
    });
  });
});
