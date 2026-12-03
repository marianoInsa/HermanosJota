# Estado CI/CD — Hermanos Jota

**Última actualización:** 2026-12-03
**Fase actual:** Fase 4 (en progreso — GHCR, Azure Container Apps Bicep y OIDC)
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
| Fase 2 | Testing (unitario, integración, regresión, E2E) | Completada |
| Fase 3 | Semgrep SAST y workflow GitHub Actions | Completada |
| Fase 4 | GHCR e infraestructura base en Azure | En progreso |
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
- `D-09`: Opción A — Jest + Supertest en `backend/`.
- `D-10`: Opción A — Jest de CRA 5 (`react-scripts test`) con `moduleNameMapper` para `react-router-dom` v7 y polyfill `TextEncoder`/`TextDecoder`.
- `D-11`: Opción A — `mongo:7` en contenedor para integración/regresión local.
- `D-12`: Opción A — Claves oficiales de testing Google reCAPTCHA v2 en CI/E2E y mock en unit/integración.
- `D-13`: Opción A — Suite `@regression` (contratos API, envío gratis >= $100.000, rutas críticas UI).
- `D-14`: Opción A — Suite completa en cada PR y push a `main`.
- `D-15`: Opción A — `semgrep/semgrep` Open Source generando `semgrep.sarif` para GitHub Code Scanning.
- `D-16`: Opción A — Bloquear merge ante hallazgos `ERROR` (`--severity ERROR --error`).
- `D-17`: Opción A — Jobs de `backend` y `client` en paralelo en cada PR y push a `main`.
- `D-18`: Opción A — Workflow único `.github/workflows/ci-cd.yml`.
- `D-19`: Opción A — Diferir `npm audit` / Trivy a iteración posterior.
- `D-20`: Opción A — Azure Container Apps (ACA) Consumption.
- `D-21`: Opción A — Mantener MongoDB Atlas (`MONGO_URI`).
- `D-22`: Opción A — Bicep declarativo en `infra/main.bicep` + `infra/deploy.ps1`.
- `D-23`: Opción A — Imágenes públicas en GHCR (`sha-<7>` y `latest`).
- `D-24`: Opción A — ACA Secrets nativos (`mongo-uri`, `jwt-secret`, `recaptcha-secret`).
- `D-25`: Región `brazilsouth`, `0.25 vCPU / 0.5 GiB`, backend `1/1` (D-02), client `0/2`.

## Registro de Progreso
- `[2026-12-03]` Relevamiento inicial completo y archivo `docs/estado-ci-cd.md` creado. Iniciando Fase 0.
- `[2026-12-03]` Fase 0 completada: `backend/app.js` desacoplado (`GET /health` 200/503, `CORS_ORIGINS`), `verificarRol`, allowlists en `Users`/`Productos`/`Compras`, `Map` en `carritoRoutes`, video huérfano 39.7 MB eliminado, `setupTests.js` movido, headers `Authorization` alineados y `CI=true npm run build` en verde (0 warnings).
- `[2026-12-03]` Archivos de Fase 1 creados (`Dockerfile` multi-stage en `backend/` y `client/`, Nginx template + `40-env-config.sh`, `docker-compose.yml` target `dev`, `docker-compose.ci.yml`).
- `[2026-12-03]` Gate Fase 1 verificado con Podman (`podman-machine`):
  - Imágenes `prod` y `dev` construidas sin errores (`backend:prod` 217 MB, `client:prod` 105 MB).
  - Usuarios no-root confirmados (`uid=1000(node)` en backend, `uid=101(nginx)` en client) y sin `nodemon`/`.env` embebidos.
  - Stack `docker-compose.ci.yml` (`mongo:7` + `backend:prod` + `seed` + `client:prod`) saludable en `:8080`: `/health` 200 (`db: connected`), `/env-config.js` 200, SPA reload `/productos` 200, `/api/productos` 200 (12 productos seeded), `/images/Catalogo/Sofá-Patagonia.png` 200 (`image/png`).
  - Seguridad validada: `POST /api/productos` y `GET /api/users` sin token -> 401; `POST /api/register` con `rol: "administrador"` fuerza `rol: "visitante"`.
- `[2026-12-03]` Fases 0 y 1 subidas a `origin/main` (commit `8ffeb54`, incluye fix runtime `RECAPTCHA_SITE_KEY` en `ModalRegister.js`). Iniciando Fase 2.
- `[2026-12-03]` Gate Fase 2 completado y verificado (4 niveles, 0% flakiness en 3 corridas):
  - Backend unit (`backend/tests/unit/`): 6 suites, 22 tests en verde.
  - Frontend unit + regresión envío (`client/src/test/`): 5 suites, 14 tests en verde + `CI=true npm run build` sin warnings (`moduleNameMapper` para `react-router-dom` v7 + `TextEncoder`/`TextDecoder`).
  - Backend integración + `@regression` contra `mongo:7`: 3/3 corridas consecutivas en verde (integración: 3 suites / 9 tests; regresión contratos API: 1 suite / 3 tests).
  - Playwright E2E + `@regression` contra `docker-compose.ci.yml` (`e2e/`): 3/3 corridas consecutivas en verde (6/6 tests por corrida, ~18–19s).
  - Prueba negativa E2E (`E2E_BASE_URL=http://127.0.0.1:19999`): falló con exit `1` y generó `playwright-report/index.html` + `trace.zip`, `test-failed-1.png` y `video.webm`.
  - Nota técnica: `ProtectedRoute` redirige a `/` al recargar directo `/mis-compras` si `AuthProvider` aún está en `loading`; el E2E navega vía menú de usuario (sin recarga).
- `[2026-12-03]` Usuario confirmó eliminación de proyectos previos en Render y Vercel (sin producción activa). Referencias residuales removidas de `backend/app.js` y `client/src/config/api.js`.
- `[2026-12-03]` Fase 2 subida a `origin/main` (`6790054`).
- `[2026-12-03]` Gate Fase 3 completado y verificado en GitHub:
  - Baseline Semgrep local: 2 hallazgos `ERROR` iniciales (`missing-user` en stages `dev` de `backend/Dockerfile` y `client/Dockerfile`) remediados con `USER node`; re-escaneo 0 hallazgos bloqueantes.
  - Workflow `.github/workflows/ci-cd.yml` y `.semgrepignore` creados; PR #1 (`feat/ci-phase-3`) pasó los 5 jobs en verde (run `47220507624`) y se fusionó en `main` (`3c6d375`).
  - SARIF (`Semgrep OSS`, `results_count: 0`) aceptado en GitHub Code Scanning.
  - Branch Protection activado en `main` (`strict: true`, 5 status checks requeridos).
  - Prueba negativa (PR #3 temporal con fallo E2E intencional, run `47221687883`): bloqueó merge (`MERGE_STATE=BLOCKED`), subió artefacto `playwright-failure-artifacts` y se cerró/eliminó la rama temporal.
- `[2026-12-03]` Optimización job E2E (PR #4 `5956685`): ejecución en `mcr.microsoft.com/playwright:v1.65.2-noble` (`--network host`, `--ipc=host`) + `paths-ignore` (`docs/**`, `**.md`) en `push` a `main`. Job E2E bajó de ~5m 22s (`228s` install) a **2m 6s** (`2s` npm + `42s` pull+tests) en run `47226368471`.

- `[2026-12-03]` Gate Fase 4 ejecutado:
  - Imágenes publicadas en GHCR (`ghcr.io/marianoinsa/hermanosjota-backend:sha-93f8611` y `hermanosjota-client:sha-93f8611` + `latest`) con pull anónimo verificado.
  - Infraestructura Bicep desplegada en `rg-hermanosjota-prod` (`brazilsouth`): ACA `hermanosjota-env`, `hermanosjota-backend` (`external: false`), `hermanosjota-client` (`https://hermanosjota-client.calmbeach-1570bf4d.brazilsouth.azurecontainerapps.io`), UAMI `hermanosjota-gha-oidc` (`3646dde2-4557-4229-8833-7a16e690c4b9`).
  - Secretos/variables de environment `Production` configurados y login OIDC verificado en GitHub Actions (`Verify Azure OIDC` en verde, run `47230735122`).
  - Bloqueo externo detectado en vivo: `hermanosjota-backend` no conecta a MongoDB Atlas (`IP whitelist`). Requiere habilitar `0.0.0.0/0` en MongoDB Atlas -> Network Access para completar smoke test HTTPS de Fase 4.

## Próximo Paso
- Usuario: habilitar `0.0.0.0/0` en MongoDB Atlas Network Access y confirmar para re-verificar `GET https://hermanosjota-client.calmbeach-1570bf4d.brazilsouth.azurecontainerapps.io/health` (200) y cerrar Fase 4 antes de Fase 5.
