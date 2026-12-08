import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { ToolRegistry } from "../../src/tools/registry.js";

describe("ToolRegistry", () => {
  it("registra herramientas y evita duplicados", () => {
    const registry = new ToolRegistry();
    const def = {
      name: "demo_tool",
      description: "Herramienta demo",
      inputSchema: z.object({ q: z.string() }),
      execute: async () => "ok",
    };

    registry.register(def);
    expect(registry.has("demo_tool")).toBe(true);
    expect(registry.listNames()).toEqual(["demo_tool"]);
    expect(() => registry.register(def)).toThrow(/ya está registrada/);
  });

  it("inyecta runtimeContext en toAiSdkTools sin exponerlo al LLM", async () => {
    const registry = new ToolRegistry();
    const executeSpy = vi.fn(async ({ q }, ctx) => ({ q, clientId: ctx.clientId }));

    registry.register({
      name: "consultar",
      description: "Consulta",
      inputSchema: z.object({ q: z.string() }),
      execute: executeSpy,
    });

    const sdkTools = registry.toAiSdkTools({ clientId: "cliente-123" });
    const result = await sdkTools.consultar.execute({ q: "mesa" });

    expect(executeSpy).toHaveBeenCalledWith(
      { q: "mesa" },
      { clientId: "cliente-123" }
    );
    expect(result).toEqual({ q: "mesa", clientId: "cliente-123" });
  });
});
