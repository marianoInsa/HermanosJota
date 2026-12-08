const { test, expect } = require("@playwright/test");

test.describe("ChatWidget & /agente proxy", () => {
  test("@regression mismo origen: warmup, chip inicial, respuesta RAG y fuentes colapsables", async ({
    page,
  }) => {
    await page.goto("/");

    const warmupPromise = page.waitForResponse(
      (res) => res.url().includes("/agente/warmup") && res.request().method() === "POST"
    );
    const launcher = page.locator("button.chat-widget-launcher");
    await launcher.click();

    const warmupRes = await warmupPromise;
    expect(warmupRes.status()).toBe(200);
    await expect(launcher).toContainText("Cerrar");

    const dialog = page.locator("dialog.chat-widget-panel");
    await expect(dialog).toBeVisible();

    const chatPromise = page.waitForResponse(
      (res) => res.url().includes("/agente/chat") && res.request().method() === "POST"
    );
    await page
      .getByRole("button", { name: /qué muebles tienen disponibles/i })
      .click();

    const chatRes = await chatPromise;
    expect(chatRes.status()).toBe(200);

    await expect(dialog.locator(".chat-msg-assistant").nth(1)).toContainText(
      "Consulta recibida en modo simulado"
    );

    const sourcesSummary = dialog.locator(".chat-sources summary");
    await expect(sourcesSummary).toContainText("Fuentes (1)");
    await sourcesSummary.click();
    await expect(dialog.locator(".chat-sources-list")).toContainText(
      "Catálogo Hermanos Jota"
    );
  });

  test("@regression persiste sesión entre rutas/recargas y limpia con Nueva conversación", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /abrir asistente virtual/i }).click();

    const input = page.getByLabel("Escribí tu consulta");
    await input.fill("¿Hacen envíos?");
    const chatPromise = page.waitForResponse(
      (res) => res.url().includes("/agente/chat") && res.request().method() === "POST"
    );
    await page.getByRole("button", { name: /enviar consulta/i }).click();
    expect((await chatPromise).status()).toBe(200);

    await page.locator('.header-nav a[href="/productos"]').click();
    await expect(page).toHaveURL(/\/productos$/);

    await page.reload();
    await page.getByRole("button", { name: /abrir asistente virtual/i }).click();
    await expect(page.locator("dialog.chat-widget-panel")).toContainText(
      "¿Hacen envíos?"
    );

    const deletePromise = page.waitForResponse(
      (res) => res.url().includes("/agente/session/") && res.request().method() === "DELETE"
    );
    await page.getByRole("button", { name: /nueva conversación/i }).click();
    expect((await deletePromise).status()).toBe(200);

    await expect(page.locator("dialog.chat-widget-panel")).not.toContainText(
      "¿Hacen envíos?"
    );
  });

  test("@regression modo oscuro y vista móvil bottom-sheet sin desbordes", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");

    await page.locator("button.theme-toggle").click();
    await expect(page.locator("body")).toHaveAttribute("data-theme", "dark");

    await page.getByRole("button", { name: /abrir asistente virtual/i }).click();
    const panel = page.locator("dialog.chat-widget-panel");
    await expect(panel).toBeVisible();

    const box = await panel.boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
    expect(box.y + box.height).toBeLessThanOrEqual(844);
  });

  test("@regression navegación exclusiva por teclado: Enter abre, envía saludo y Escape cierra", async ({
    page,
  }) => {
    await page.goto("/");

    const launcher = page.getByRole("button", { name: /abrir asistente virtual/i });
    await launcher.focus();
    await page.keyboard.press("Enter");

    const input = page.getByLabel("Escribí tu consulta");
    await expect(input).toBeFocused();

    const chatPromise = page.waitForResponse(
      (res) => res.url().includes("/agente/chat") && res.request().method() === "POST"
    );
    await page.keyboard.type("Hola!");
    await page.keyboard.press("Enter");
    expect((await chatPromise).status()).toBe(200);

    await expect(page.locator("dialog.chat-widget-panel")).toContainText(
      "asistente virtual de Hermanos Jota"
    );

    await page.keyboard.press("Escape");
    await expect(page.locator("dialog.chat-widget-panel")).not.toBeVisible();
    await expect(launcher).toBeFocused();
  });

  test("@regression consulta productos más vendidos y precios reales desde la base de datos", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /abrir asistente virtual/i }).click();

    const dialog = page.locator("dialog.chat-widget-panel");
    await expect(dialog).toBeVisible();

    const input = page.getByLabel("Escribí tu consulta");
    await input.fill("¿Cuáles son los productos más vendidos y sus precios?");

    const chatPromise = page.waitForResponse(
      (res) => res.url().includes("/agente/chat") && res.request().method() === "POST"
    );
    await page.getByRole("button", { name: /enviar consulta/i }).click();

    const chatRes = await chatPromise;
    expect(chatRes.status()).toBe(200);

    const lastAssistantMsg = dialog.locator(".chat-msg-assistant").last();
    await expect(lastAssistantMsg).toContainText("$");
    await expect(lastAssistantMsg).toContainText("ARS");

    const sourcesSummary = lastAssistantMsg.locator(".chat-sources summary");
    await expect(sourcesSummary).toContainText("Fuentes (1)");
    await sourcesSummary.click();
    await expect(lastAssistantMsg.locator(".chat-sources-list")).toContainText(
      "Catálogo en vivo Hermanos Jota"
    );
  });
});
