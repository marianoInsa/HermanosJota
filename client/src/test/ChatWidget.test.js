import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ChatWidget from "../components/ChatWidget";

function renderWidget() {
  return render(
    <MemoryRouter>
      <ChatWidget />
    </MemoryRouter>
  );
}

describe("ChatWidget", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    global.fetch = jest.fn();
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: jest.fn().mockResolvedValue(undefined),
      },
    });
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  test("abre y cierra el panel, mueve foco al input, cierra con Escape y ejecuta warmup una vez", async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      json: async () => ({ status: "ready" }),
    });

    renderWidget();

    const launcher = screen.getByRole("button", {
      name: /abrir asistente virtual/i,
    });
    expect(launcher).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(launcher);

    const textarea = screen.getByLabelText("Escribí tu consulta");
    expect(launcher).toHaveAttribute("aria-expanded", "true");
    expect(document.activeElement).toBe(textarea);

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        "/agente/warmup",
        expect.objectContaining({ method: "POST" })
      );
    });

    fireEvent.keyDown(window, { key: "Escape" });
    expect(launcher).toHaveAttribute("aria-expanded", "false");
    expect(document.activeElement).toBe(launcher);

    // Reabrir no vuelve a disparar warmup en la misma pestaña
    fireEvent.click(launcher);
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  test("muestra chips iniciales, envía consulta, renderiza texto plano sin XSS y oculta chips", async () => {
    global.fetch
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ status: "ready" }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          sessionId: "sess-12345678",
          reply: 'Respuesta segura <img src=x onerror="alert(1)">',
          sources: [],
          meta: { providerUsed: "groq" },
        }),
      });

    const { container } = renderWidget();
    fireEvent.click(screen.getByRole("button", { name: /abrir asistente virtual/i }));

    const chip = screen.getByRole("button", {
      name: /qué muebles tienen disponibles/i,
    });
    fireEvent.click(chip);

    await waitFor(() => {
      expect(
        screen.getByText('Respuesta segura <img src=x onerror="alert(1)">')
      ).toBeInTheDocument();
    });

    expect(container.querySelector("img")).toBeNull();
    expect(
      screen.queryByRole("button", { name: /qué muebles tienen disponibles/i })
    ).not.toBeInTheDocument();
  });

  test("renderiza fuentes colapsables validando protocolos HTTP/HTTPS", async () => {
    global.fetch
      .mockResolvedValueOnce({ ok: true, json: async () => ({ status: "ready" }) })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          sessionId: "sess-sources-1",
          reply: "Tenés 10 días corridos para ejercer el arrepentimiento.",
          sources: [
            {
              source: "https://www.argentina.gob.ar/justicia/derechofacil",
              source_type: "web",
              title: "Argentina.gob.ar",
            },
            {
              source: "javascript:alert(1)",
              source_type: "web",
              title: "Link malicioso",
            },
            {
              source: "politica-de-envios.pdf",
              source_type: "pdf",
              page: 2,
              title: "Política de Envíos",
            },
          ],
        }),
      });

    renderWidget();
    fireEvent.click(screen.getByRole("button", { name: /abrir asistente virtual/i }));

    const textarea = screen.getByLabelText("Escribí tu consulta");
    fireEvent.change(textarea, { target: { value: "botón de arrepentimiento" } });
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));

    await waitFor(() => {
      expect(screen.getByText("Fuentes (2)")).toBeInTheDocument();
    });

    const link = screen.getByRole("link", { name: "Argentina.gob.ar" });
    expect(link).toHaveAttribute(
      "href",
      "https://www.argentina.gob.ar/justicia/derechofacil"
    );
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(screen.getByText("Política de Envíos (pág. 2)")).toBeInTheDocument();
    expect(screen.queryByText("Link malicioso")).not.toBeInTheDocument();
  });

  test("respeta Enter, Shift+Enter y composición IME, y actualiza contador", async () => {
    global.fetch
      .mockResolvedValueOnce({ ok: true, json: async () => ({ status: "ready" }) })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          sessionId: "sess-ime-1",
          reply: "Respuesta recibida.",
          sources: [],
        }),
      });

    renderWidget();
    fireEvent.click(screen.getByRole("button", { name: /abrir asistente virtual/i }));

    const textarea = screen.getByLabelText("Escribí tu consulta");
    fireEvent.change(textarea, { target: { value: "Hola" } });
    expect(screen.getByText("4/1000")).toBeInTheDocument();

    // Shift+Enter no envía
    fireEvent.keyDown(textarea, { key: "Enter", shiftKey: true });
    expect(global.fetch).toHaveBeenCalledTimes(1);

    // Enter durante IME no envía
    fireEvent.keyDown(textarea, {
      key: "Enter",
      keyCode: 229,
      nativeEvent: { isComposing: true },
    });
    expect(global.fetch).toHaveBeenCalledTimes(1);

    // Enter normal envía
    fireEvent.keyDown(textarea, { key: "Enter" });
    await waitFor(() => {
      expect(screen.getByText("Respuesta recibida.")).toBeInTheDocument();
    });
  });

  test("persiste historial en sessionStorage y limpia con Nueva conversación", async () => {
    window.sessionStorage.setItem(
      "hermanosjota.chat.v1",
      JSON.stringify({
        sessionId: "sess-persist-1",
        messages: [
          { id: "m1", role: "user", content: "Consulta previa" },
          { id: "m2", role: "assistant", content: "Respuesta previa", sources: [] },
        ],
      })
    );
    global.fetch.mockResolvedValue({ ok: true, json: async () => ({}) });

    renderWidget();
    fireEvent.click(screen.getByRole("button", { name: /abrir asistente virtual/i }));

    expect(screen.getByText("Consulta previa")).toBeInTheDocument();
    expect(screen.getByText("Respuesta previa")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /nueva conversación/i })
    );

    expect(screen.queryByText("Consulta previa")).not.toBeInTheDocument();
    expect(window.sessionStorage.getItem("hermanosjota.chat.v1")).toBeNull();
    expect(global.fetch).toHaveBeenCalledWith(
      "/agente/session/sess-persist-1",
      expect.objectContaining({ method: "DELETE" })
    );
  });

  test("permite cancelar una solicitud en curso", async () => {
    let capturedSignal = null;
    global.fetch
      .mockResolvedValueOnce({ ok: true, json: async () => ({ status: "ready" }) })
      .mockImplementationOnce((_url, init) => {
        capturedSignal = init.signal;
        return new Promise((_resolve, reject) => {
          init.signal.addEventListener("abort", () => {
            const err = new Error("Aborted");
            err.name = "AbortError";
            reject(err);
          });
        });
      });

    renderWidget();
    fireEvent.click(screen.getByRole("button", { name: /abrir asistente virtual/i }));

    const textarea = screen.getByLabelText("Escribí tu consulta");
    fireEvent.change(textarea, { target: { value: "¿Tienen stock?" } });
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));

    const cancelBtn = await screen.findByRole("button", { name: "Cancelar" });
    fireEvent.click(cancelBtn);

    expect(capturedSignal.aborted).toBe(true);
    await waitFor(() => {
      expect(
        screen.queryByRole("button", { name: "Cancelar" })
      ).not.toBeInTheDocument();
    });
  });

  test("muestra aviso progresivo de arranque en frío tras superar 4 segundos", async () => {
    jest.useFakeTimers();
    let resolveChat;
    global.fetch
      .mockResolvedValueOnce({ ok: true, json: async () => ({ status: "ready" }) })
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveChat = resolve;
          })
      );

    renderWidget();
    fireEvent.click(screen.getByRole("button", { name: /abrir asistente virtual/i }));

    const textarea = screen.getByLabelText("Escribí tu consulta");
    fireEvent.change(textarea, { target: { value: "Hola" } });
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));

    expect(
      screen.getByText("Consultando información...")
    ).toBeInTheDocument();

    act(() => {
      jest.advanceTimersByTime(4100);
    });

    expect(
      screen.getByText(/iniciando por primera vez/i)
    ).toBeInTheDocument();

    await act(async () => {
      resolveChat({
        ok: true,
        json: async () => ({
          sessionId: "sess-cold-1",
          reply: "Listo!",
          sources: [],
        }),
      });
    });

    await waitFor(() => {
      expect(screen.getByText("Listo!")).toBeInTheDocument();
    });
  });

  test("muestra error con enlace a /contacto y permite reintentar", async () => {
    global.fetch
      .mockResolvedValueOnce({ ok: true, json: async () => ({ status: "ready" }) })
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        json: async () => ({ error: "Servicio temporalmente caído." }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          sessionId: "sess-retry-1",
          reply: "Recuperado con éxito.",
          sources: [],
        }),
      });

    renderWidget();
    fireEvent.click(screen.getByRole("button", { name: /abrir asistente virtual/i }));

    const textarea = screen.getByLabelText("Escribí tu consulta");
    fireEvent.change(textarea, { target: { value: "¿Hacen envíos?" } });
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Servicio temporalmente caído."
      );
    });

    const contactLink = screen.getByRole("link", { name: "Ir a Contacto" });
    expect(contactLink).toHaveAttribute("href", "/contacto");

    fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));

    await waitFor(() => {
      expect(screen.getByText("Recuperado con éxito.")).toBeInTheDocument();
    });
  });

  test("copia respuesta del asistente al portapapeles sin deshabilitar el botón", async () => {
    window.sessionStorage.setItem(
      "hermanosjota.chat.v1",
      JSON.stringify({
        sessionId: "sess-copy-1",
        messages: [
          { id: "m1", role: "assistant", content: "Texto a copiar", sources: [] },
        ],
      })
    );
    global.fetch.mockResolvedValue({ ok: true, json: async () => ({}) });

    renderWidget();
    fireEvent.click(screen.getByRole("button", { name: /abrir asistente virtual/i }));

    const copyBtn = screen.getByRole("button", {
      name: /copiar respuesta del asistente/i,
    });
    await act(async () => {
      fireEvent.click(copyBtn);
    });

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith("Texto a copiar");
    expect(copyBtn).not.toBeDisabled();
    expect(copyBtn.nextElementSibling).toHaveTextContent("Copiado");
  });
});
