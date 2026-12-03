# Estado CI/CD — Hermanos Jota

**Última actualización:** 2026-12-03
**Fase actual:** Fase 1 completada — listo para Fase 2
**Repo:** `marianoInsa/HermanosJota` (rama `main`)

## Entorno Verificado
- Local: Windows, PowerShell 5.1, Node `v24.14.0`, npm `11.9.0`.
- Contenedores: Podman `5.7.1` (`podman-machine` WSL) + `docker-compose.exe`. (`docker` CLI no instalado; usar imágenes calificadas `docker.io/...`).
- Azure CLI: autenticado (`Azure for Students`).
- GitHub CLI: autenticado (`marianoInsa`); environment `Production` existente.
- Secretos locales `.env`: `REACT_APP_RECAPTCHA_SITE_KEY` y `RECAPTCHA_SECRET` actualizados por el usuario.

## Estado de Fases
| Fase | Descripción | Estado |
| :--- | :--- | :--- |
| Fase 0 | Preparación y habilitadores del código base | Completada |
| Fase 1 | Contenerización producción y entorno CI | Completada |
| Fase 2 | Testing (unitario, integración, regresión, E2E) | Pendiente |
| Fase 3 | Semgrep SAST y workflow GitHub Actions | Pendiente |
| Fase 4 | GHCR e infraestructura base en Azure | Pendiente |
| Fase 5 | Despliegue continuo (CD), smoke test y operación | Pendiente |

## Decisiones Resueltas
- `D-01`: Opción A — Corregir warnings ESLint en `client/src/` y mantener `CI=true`.
- `D-02`: Opción A — Mantener estado en memoria (`carritos` con `Map`, `formularios`) con `minReplicas: 1, maxReplicas: 1` temporal en Azure.
- `D-03`: Opción A — Eliminar archivo huérfano de 39,7 MB (`client/src/public/videos/Video institucional Hermanos Jota`).
- `D-04`: Opción A — Remediar rutas sin auth/rol y mass assignment en Fase 0.
- `D-05`: Opción A — Nginx reverse proxy (`/api/`, `/images/`, `/health`) hacia `BACKEND_URL` en runtime.
- `D-06`: Opción A — Inyección runtime `/env-config.js` (`window.__ENV__`) en entrypoint de Nginx.
- `D-07`: Opción A — Mantener activos estáticos dentro de los contenedores en MVP.
- `D-08`: Opción A — Dockerfile único multi-stage (`dev` y `prod`) por servicio.

## Registro de Progreso
- `[2026-12-03]` Relevamiento inicial completo y archivo `docs/estado-ci-cd.md` creado. Iniciando Fase 0.
- `[2026-12-03]` Fase 0 completada: `backend/app.js` desacoplado (`GET /health` 200/503, `CORS_ORIGINS`), `verificarRol`, allowlists en `Users`/`Productos`/`Compras`, `Map` en `carritoRoutes`, video huérfano 39.7 MB eliminado, `setupTests.js` movido, headers `Authorization` alineados y `CI=true npm run build` en verde (0 warnings).
- `[2026-12-03]` Archivos de Fase 1 creados (`Dockerfile` multi-stage en `backend/` y `client/`, Nginx template + `40-env-config.sh`, `docker-compose.yml` target `dev`, `docker-compose.ci.yml`).
- `[2026-12-03]` Gate Fase 1 verificado con Podman (`podman-machine`):
  - Imágenes `prod` y `dev` construidas sin errores (`backend:prod` 217 MB, `client:prod` 105 MB).
  - Usuarios no-root confirmados (`uid=1000(node)` en backend, `uid=101(nginx)` en client) y sin `nodemon`/`.env` embebidos.
  - Stack `docker-compose.ci.yml` (`mongo:7` + `backend:prod` + `seed` + `client:prod`) saludable en `:8080`: `/health` 200 (`db: connected`), `/env-config.js` 200, SPA reload `/productos` 200, `/api/productos` 200 (12 productos seeded), `/images/Catalogo/Sofá-Patagonia.png` 200 (`image/png`).
  - Seguridad validada: `POST /api/productos` y `GET /api/users` sin token -> 401; `POST /api/register` con `rol: "administrador"` fuerza `rol: "visitante"`.

## Próximo Paso
- Iniciar Fase 2: configurar Jest + Supertest en `backend/`, validar tests en `client/`, crear suite `@regression` y Playwright E2E en `e2e/` contra `docker-compose.ci.yml`.
- Nota para agentes en Windows: iniciar `podman machine start podman-machine` antes de usar `podman compose`.
