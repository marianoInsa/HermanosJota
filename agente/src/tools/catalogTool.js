import { z } from "zod";

export const CATALOG_TOOL_NAME = "consultar_catalogo_db";

export function createCatalogTool(catalogClient) {
  return {
    name: CATALOG_TOOL_NAME,
    description:
      "Consulta en tiempo real la base de datos de productos de Hermanos Jota: precios actuales en ARS, stock disponible, productos más vendidos (best sellers), categorías y fichas técnicas completas.",
    inputSchema: z.object({
      action: z
        .enum(["buscar", "detalle", "categorias", "resumen"])
        .optional()
        .describe(
          "Tipo de consulta: 'buscar' para filtrar/ordenar productos, 'detalle' para ficha completa de un producto, 'categorias' para listar categorías y 'resumen' para estadísticas generales."
        ),
      query: z
        .string()
        .trim()
        .max(200)
        .optional()
        .describe(
          "Texto a buscar en nombre, descripción, categoría o materiales del producto."
        ),
      productoId: z
        .string()
        .trim()
        .max(120)
        .optional()
        .describe(
          "Slug o ID exacto del producto cuando se consulta action='detalle'."
        ),
      categoria: z
        .string()
        .trim()
        .max(80)
        .optional()
        .describe(
          "Nombre de categoría para filtrar (ej. Living, Comedor, Dormitorio, Oficina)."
        ),
      soloConStock: z
        .boolean()
        .optional()
        .describe("Si es true, devuelve solo productos con stock mayor a 0."),
      soloMasVendidos: z
        .boolean()
        .optional()
        .describe(
          "Si es true, devuelve solo productos marcados como más vendidos (best sellers)."
        ),
      precioMin: z
        .number()
        .nonnegative()
        .optional()
        .describe("Precio mínimo en ARS."),
      precioMax: z
        .number()
        .nonnegative()
        .optional()
        .describe("Precio máximo en ARS."),
      ordenarPor: z
        .enum([
          "relevancia",
          "precio_asc",
          "precio_desc",
          "stock_desc",
          "titulo_asc",
        ])
        .optional()
        .describe("Criterio de ordenamiento para resultados de búsqueda."),
      limite: z
        .number()
        .int()
        .min(1)
        .max(30)
        .optional()
        .describe("Cantidad máxima de productos a devolver (por defecto 10)."),
    }),
    execute: async (args) => {
      return catalogClient.query(args);
    },
  };
}
