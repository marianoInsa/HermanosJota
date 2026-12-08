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

  test("lanzador cambia entre Asistente y Cerrar, encabezado es compacto, cierra con Escape y ejecuta warmup una vez", async () => {
    global.fetch.mockResolvedValue({
      ok: true,
      json: async () => ({ status: "ready" }),
    });

    const { container } = renderWidget();

    const launcher = screen.getByRole("button", {
      name: /abrir asistente virtual/i,
    });
    expect(launcher).toHaveAttribute("aria-expanded", "false");
    expect(launcher).toHaveTextContent("Asistente");

    fireEvent.click(launcher);

    const textarea = screen.getByLabelText("Escribí tu consulta");
    expect(launcher).toHaveAttribute("aria-expanded", "true");
    expect(launcher).toHaveTextContent("Cerrar");
    expect(document.activeElement).toBe(textarea);

    // Encabezado compacto: solo título + botón Nueva conversación (sin subtítulo ni cruz)
    expect(
      screen.getByRole("heading", { name: "Asistente Hermanos Jota" })
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/consultas sobre catálogo y envíos/i)
    ).not.toBeInTheDocument();
    expect(
      container.querySelector(".chat-widget-close-btn")
    ).toBeNull();
    expect(
      screen.getByRole("button", { name: "Nueva conversación" })
    ).toBeInTheDocument();

    // Mensaje inicial corto y timestamp
    expect(
      screen.getByText(
        "Hola! Soy el asistente virtual de Hermanos Jota. Estoy aquí para ayudarte en lo que necesites."
      )
    ).toBeInTheDocument();
    expect(container.querySelector(".chat-avatar-assistant")).toBeInTheDocument();
    expect(container.querySelector(".chat-msg-time")).toBeInTheDocument();

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        "/agente/warmup",
        expect.objectContaining({ method: "POST" })
      );
    });

    // Cerrar tocando nuevamente el botón lanzador ("Cerrar")
    fireEvent.click(launcher);
    expect(launcher).toHaveAttribute("aria-expanded", "false");
    expect(launcher).toHaveTextContent("Asistente");

    // Reabrir no vuelve a disparar warmup en la misma pestaña, y Escape cierra
    fireEvent.click(launcher);
    expect(global.fetch).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: "Escape" });
    expect(launcher).toHaveAttribute("aria-expanded", "false");
    expect(document.activeElement).toBe(launcher);
  });

  test("muestra chips iniciales, envía consulta, renderiza avatares/timestamps y texto plano sin XSS", async () => {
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

    expect(container.querySelector(".chat-avatar-user")).toBeInTheDocument();
    expect(container.querySelectorAll(".chat-avatar-assistant")).toHaveLength(2);
    expect(container.querySelectorAll("time.chat-msg-time")).toHaveLength(3);
    expect(container.querySelector(".chat-msg img")).toBeNull();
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
    fireEvent.click(screen.getByRole("button", { name: /enviar consulta/i }));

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
    expect(textarea).toHaveAttribute("maxLength", "500");
    expect(screen.getByText("4/500")).toBeInTheDocument();

    fireEvent.keyDown(textarea, { key: "Enter", shiftKey: true });
    expect(global.fetch).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(textarea, {
      key: "Enter",
      keyCode: 229,
      nativeEvent: { isComposing: true },
    });
    expect(global.fetch).toHaveBeenCalledTimes(1);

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
    fireEvent.click(screen.getByRole("button", { name: /enviar consulta/i }));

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
    fireEvent.click(screen.getByRole("button", { name: /enviar consulta/i }));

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
    fireEvent.click(screen.getByRole("button", { name: /enviar consulta/i }));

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

  test("no renderiza botón de copiar en mensajes del asistente", () => {
    window.sessionStorage.setItem(
      "hermanosjota.chat.v1",
      JSON.stringify({
        sessionId: "sess-no-copy-1",
        messages: [
          { id: "m1", role: "assistant", content: "Respuesta de prueba", sources: [] },
        ],
      })
    );
    global.fetch.mockResolvedValue({ ok: true, json: async () => ({}) });

    renderWidget();
    fireEvent.click(screen.getByRole("button", { name: /abrir asistente virtual/i }));

    expect(screen.getByText("Respuesta de prueba")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /copiar/i })
    ).not.toBeInTheDocument();
  });
});
