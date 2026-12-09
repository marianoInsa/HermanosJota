# Agente — Hermanos Jota

Microservicio de asistente virtual conversacional con RAG y consulta de catálogo para Hermanos Jota.

## Stack
- **Runtime**: Node.js >= 22 (ESM)
- **API**: Express 5, CORS, Zod
- **IA**: Vercel AI SDK v7 (`ai`) con Groq y fallback a Google Gemini
- **Tests**: Vitest, Supertest

## Módulos internos (`src/`)
- `orquestador`: flujo multi-paso del agente y ejecución de herramientas.
- `memoria`: almacén de sesiones en memoria con TTL y límite de mensajes.
- `base-de-conocimiento`: identidad de marca, bienvenida y sugerencias iniciales.
- `modelo`: fábrica de candidatos LLM y fallback entre proveedores.
- `tools`: registro y clientes HTTP para ChatBot-RAG y catálogo del backend.

## Endpoints
| Método | Ruta | Descripción |
| --- | --- | --- |
| `POST` | `/agente/chat` | Procesa un turno de conversación (`message`, `sessionId`) |
| `POST` | `/agente/warmup` | Precalienta el servicio ChatBot-RAG |
| `GET` | `/agente/suggestions` | Devuelve mensaje de bienvenida y sugerencias iniciales |
| `DELETE` | `/agente/session/:sessionId` | Limpia el historial de una sesión |
| `GET` | `/health` | Estado del servicio y proveedores (alias `/agente/health`) |

## Configuración
Copiar `.env.example` a `.env` y completar las variables de entorno (puerto, CORS, claves LLM, URLs/tokens de RAG y backend, límites de sesión y rate limit).

## Scripts
- `npm run dev` — Servidor en desarrollo con `nodemon`
- `npm start` — Servidor en producción (`node server.js`)
- `npm test` — Ejecuta la suite con Vitest
- `npm run test:coverage` — Ejecuta tests con reporte de cobertura
