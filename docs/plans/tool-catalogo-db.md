# Plan de Implementación: Tool `consultar_catalogo_db` en Agente Hermanos Jota

**Estado:** Completado  
**Fecha:** 2026-12-08  
**Última actualización:** 2026-12-08  
**Alcance:** `HermanosJota/agente`, infraestructura (`docker-compose.yml`, `docker-compose.ci.yml`, `infra/main.bicep`) y pruebas E2E (`e2e/tests/chatbot-widget.spec.js`)

---

## 1. Decisiones de Arquitectura Acordadas

1. **Acceso a base de datos vía API HTTP pública del backend:** El microservicio `agente` consulta `GET /api/productos` y `GET /api/categories` usando `BACKEND_API_URL` (`http://localhost:4000` / `http://backend:4000`). Mantiene el aislamiento entre microservicios, evita exponer `MONGO_URI` o colecciones sensibles (`users`, `compras`) al agente y no requiere nuevas dependencias npm ni cambios en `backend/`.
2. **Criterio de productos más vendidos:** Se utiliza el campo existente `Producto.masVendidos`, manteniendo consistencia con la sección *Best Sellers* de `client/src/pages/Home.js`.
3. **Metodología TDD estricta:** Cada componente de producción se implementa únicamente después de escribir tests que fallen por la funcionalidad faltante (`RED -> GREEN -> REFACTOR`).

---

## 2. Separación de Responsabilidades entre Herramientas

| Tipo de consulta | Herramienta | Fuente de verdad |
| :--- | :--- | :--- |
| Precios en ARS, stock/disponibilidad, más vendidos, categorías, listado actual, comparaciones de precio y ficha técnica en vivo | `consultar_catalogo_db` | MongoDB vía API HTTP del `backend` |
| Cuidados de madera, envíos, tiempos/costos de entrega, devoluciones, botón de arrepentimiento, showroom, horarios, garantías | `consultar_conocimiento_rag` | Índice documental de `ChatBot-RAG` |
| Consultas mixtas (ej. precio/stock + cuidados/envíos) | Ambas herramientas en el mismo turno | Síntesis del LLM en texto plano puro |

---

## 3. Contrato de `consultar_catalogo_db`

- **Nombre:** `consultar_catalogo_db`
- **Acciones (`action`):**
  - `buscar` (default): filtra por `query`, `categoria`, `soloConStock`, `soloMasVendidos`, `precioMin`, `precioMax`; ordena por `relevancia | precio_asc | precio_desc | stock_desc | titulo_asc`; limita resultados (`limite` entre `1` y `30`, default `10`).
  - `detalle`: busca por `productoId` (slug `id` o `_id`) o mejor coincidencia de `query`; devuelve ficha técnica completa (21 campos de especificaciones no vacíos) o sugerencias si no existe.
  - `categorias`: lista categorías activas con `cantidadProductos`, `productosConStock`, `precioMin` y `precioMax`.
  - `resumen`: métricas agregadas (`totalProductos`, `productosConStock`, `productosSinStock`, `cantidadMasVendidos`, `masVendidos`, `precioMinimo`, `precioMaximo`, `categorias`).
- **Fuentes (`sources`):** `[{ source: "catalogo-db", source_type: "unknown", page: null, title: "Catálogo en vivo Hermanos Jota" }]`.

---

## 4. Progreso por Fases

- [x] **Fase 0:** Crear documento de plan en `docs/plans/tool-catalogo-db.md`.
- [x] **Fase 1 (TDD):** Errores (`ToolServiceError`, `CatalogError`, `RagError`) y configuración (`env.js`, `.env.example`).
- [x] **Fase 2 (TDD):** Cliente HTTP de catálogo (`catalogClient.js`) con normalización, resolución de categorías, búsqueda sin tildes, filtros, acciones `detalle`/`categorias`/`resumen`, caché TTL, modo `mock` y definición Zod (`catalogTool.js`).
- [x] **Fase 3 (TDD):** Orquestador (`orchestrator.js`: fix multi-step de `stopOnSingleRagCall` y propagación de `ToolServiceError`), `prompts.js` y `mock.js`.
- [x] **Fase 4 (TDD):** Integración en `app.js` (`/health` + registro de tool + error handler `ToolServiceError`) y tests de integración HTTP.
- [x] **Fase 5:** Infraestructura (`docker-compose.yml`, `docker-compose.ci.yml`, `infra/main.bicep`) y test E2E en `e2e/tests/chatbot-widget.spec.js`.
- [x] **Fase 6:** Verificación final (`npm run test:coverage` en `agente/`, `npm run test:unit` en `backend/`, validación Compose) y cierre del documento.

---

## 5. Resultados de Verificación

- **`agente` (`npm run test:coverage`):** 10 archivos de prueba, 52 tests aprobados. Cobertura V8: **87.57%** sentencias, **75.53%** ramas, **97.01%** funciones, **87.38%** líneas (umbral mínimo 80% superado).
- **`backend` (`npm run test:unit`):** 6 suites, 22 tests aprobados sin regresiones.
- **Stack CI en Podman (`docker-compose.ci.yml`):** Validación sintáctica (`config -q`), compilación e inicio de `mongo`, `backend`, `seed` (12 productos sembrados), `agente` (`catalogConfigured: true`) y `client` (`:8080`). Smoke tests HTTP aprobados para saludo, más vendidos (`consultar_catalogo_db`), categorías (`consultar_catalogo_db`) y conocimiento documental (`consultar_conocimiento_rag`).
- **Playwright E2E (`e2e/tests/chatbot-widget.spec.js` contra `http://localhost:8080`):** **5/5 tests aprobados** (`16.7s`), incluyendo la nueva prueba `@regression` de consulta de más vendidos y precios reales desde MongoDB con fuente `Catálogo en vivo Hermanos Jota`.
- **Stack Dev en Podman (`docker-compose.yml`):** `backend` (`:4000`), `agente` (`:5000`) y `client` (`:3000`) saludables con smoke test de catálogo aprobado.
