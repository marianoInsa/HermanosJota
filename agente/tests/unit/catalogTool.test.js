import { describe, expect, it, vi } from "vitest";
import {
  CATALOG_TOOL_NAME,
  createCatalogTool,
} from "../../src/tools/catalogTool.js";
import { ToolRegistry } from "../../src/tools/registry.js";

describe("catalogTool (consultar_catalogo_db)", () => {
  it("expone CATALOG_TOOL_NAME='consultar_catalogo_db' y se registra en ToolRegistry", () => {
    expect(CATALOG_TOOL_NAME).toBe("consultar_catalogo_db");

    const catalogClient = { query: vi.fn(async () => ({ action: "resumen" })) };
    const toolDef = createCatalogTool(catalogClient);
    const registry = new ToolRegistry().register(toolDef);

    expect(registry.has("consultar_catalogo_db")).toBe(true);
    const sdkTools = registry.toAiSdkTools({});
    expect(sdkTools.consultar_catalogo_db).toBeDefined();
  });

  it("valida parámetros con Zod y rechaza valores fuera de rango o acciones inválidas", () => {
    const toolDef = createCatalogTool({ query: vi.fn() });

    expect(toolDef.inputSchema.safeParse({}).success).toBe(true);
    expect(
      toolDef.inputSchema.safeParse({
        action: "buscar",
        soloMasVendidos: true,
        ordenarPor: "precio_asc",
        limite: 5,
      }).success
    ).toBe(true);
    expect(
      toolDef.inputSchema.safeParse({
        action: "detalle",
        productoId: "sofa-patagonia",
      }).success
    ).toBe(true);
    expect(toolDef.inputSchema.safeParse({ action: "categorias" }).success).toBe(true);
    expect(toolDef.inputSchema.safeParse({ action: "resumen" }).success).toBe(true);

    expect(toolDef.inputSchema.safeParse({ limite: 0 }).success).toBe(false);
    expect(toolDef.inputSchema.safeParse({ limite: 31 }).success).toBe(false);
    expect(toolDef.inputSchema.safeParse({ precioMin: -1 }).success).toBe(false);
    expect(toolDef.inputSchema.safeParse({ action: "eliminar" }).success).toBe(false);
  });

  it("execute delega los argumentos a catalogClient.query", async () => {
    const expected = { action: "buscar", totalCoincidencias: 1, productos: [] };
    const catalogClient = { query: vi.fn(async () => expected) };
    const toolDef = createCatalogTool(catalogClient);

    const args = { action: "buscar", query: "mesa", soloConStock: true };
    const result = await toolDef.execute(args);

    expect(catalogClient.query).toHaveBeenCalledTimes(1);
    expect(catalogClient.query).toHaveBeenCalledWith(args);
    expect(result).toBe(expected);
  });
});
