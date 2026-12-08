# Estado CI/CD — Hermanos Jota

**Última actualización:** 2026-12-03
**Fase actual:** Todas las fases (0 a 5) completadas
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
| Fase 4 | GHCR e infraestructura base en Azure | Completada |
| Fase 5 | Despliegue continuo (CD), smoke test y operación | Completada |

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
- `D-26`: Opción A — Entorno único `Production` con CD automático en `push` a `main`.
- `D-27`: Opción A — Rollout por tag inmutable `sha-<7>` vía `az containerapp update` (ACA Express `Single` mode).
- `D-28`: Opción A — `seed.js` solo manual inicial, nunca en CD.
- `D-29`: Opción A — Rollback automático en workflow si falla Smoke Test post-deploy.
- `D-30`: Opción A — Dominio `*.azurecontainerapps.io` + Log Analytics (`hermanosjota-logs`).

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
- `[2026-12-03]` Usuario habilitó `0.0.0.0/0` en MongoDB Atlas: `hermanosjota-backend` pasó a `Healthy / Running` (1 réplica).
- `[2026-12-03]` Diagnóstico de red en `hermanosjota-env` (ACA Express): `external: false` devuelve `404` desde `client` (`nslookup hermanosjota-backend` -> `NXDOMAIN`). Plan aprobado por el usuario para cerrar Fase 4 + ejecutar Fase 5 en próxima sesión.
- `[2026-12-03]` Gate Fase 4 completado y cerrado:
  - PR #6 (`fix/phase-4-closure`, `3766b7e`) pasó los 5 checks CI + Semgrep OSS y se fusionó en `main` (`411e85a`): `hermanosjota-backend` con `external: true`, `CORS_ORIGINS=https://hermanosjota-client.calmbeach-1570bf4d.brazilsouth.azurecontainerapps.io`, output `backendFqdn`, y `client` Nginx con `resolver` DNS dinámico (`valid=30s`, `40-env-config.sh` + `default.conf.template`).
  - Ante degradación/demoras de GitHub Actions (incidente 2026-12-04 01:00 UTC) que retrasó el `push` de `sha-411e85a` en GHCR, se desplegó `infra/main.bicep` con las imágenes `sha-8f667ff` ya publicadas por CI; el `resolver` dinámico de `411e85a` entrará en Azure en el primer deploy de Fase 5.
  - Smoke test HTTPS en vivo (`https://hermanosjota-client.calmbeach-1570bf4d.brazilsouth.azurecontainerapps.io`): `/health` `200` (`{"status":"ok","db":"connected","readyState":1}`), `/` `200`, `/productos` `200`, `/env-config.js` `200` (`REACT_APP_API_URL: "/api"`), `/api/productos` `200` (`12` productos en Atlas), `/images/Catalogo/Sof%C3%A1-Patagonia.png` `200` (`image/png`).
  - Verificación de seguridad directa sobre `hermanosjota-backend`: `GET /api/users` y `POST /api/productos` sin token -> `401`; `OPTIONS /api/productos` refleja `Access-Control-Allow-Origin` solo para el origen del cliente y lo omite para `https://evil.example.com`. (`CORS_ORIGINS` restringe navegadores; la seguridad de escritura/admin depende de `verificarToken`/`verificarRol` + allowlists, dado que ACA Consumption sin VNet+NAT Gateway no garantiza IP saliente fija para `ipSecurityRestrictions`).

- `[2026-12-03]` Gate Fase 5 completado y verificado:
  - PR #7 (`feat/cd-phase-5`, `49166ec`) pasó los 5 checks CI + `Semgrep OSS` y se fusionó en `main` (`804d514`): corrigió `paths-ignore` bajo `push:`, agregó `workflow_dispatch` con input `image_tag`, expuso `outputs.image_tag` en `publish-ghcr`, y reemplazó `verify-azure-oidc` por `deploy-azure` (`environment: Production`, `azure/login@v2` OIDC, captura previa de imágenes, rollout `az containerapp update`, Smoke Test HTTPS y rollback automático en `if: failure()`). (`docs/runbook-operacion.md` omitido del repositorio por decisión del usuario).
  - Flujo completo en `push` a `main` (run `47246449259`): CI → Semgrep → E2E → `Publish Images to GHCR` (`sha-804d514`) → `Deploy to Azure (Production)` + Smoke Test HTTPS en verde. Desplegó también el `resolver` DNS dinámico de Nginx (`411e85a`).
  - Simulacro de rollback ejecutado sin pérdida de disponibilidad:
    - Rollback a `sha-8f667ff` vía `workflow_dispatch` (run `47247272947`): jobs CI y `publish-ghcr` omitidos (`skipped`), `deploy-azure` en verde, `/health` `200`.
    - Restauración a `sha-804d514` vía `workflow_dispatch` (run `47247646182`): `deploy-azure` en verde en 45s, `/health` `200` y `/api/productos` `200` (`12` productos).
- `[2026-12-03]` Validación en vivo completada por el usuario: dominio autorizado en Google reCAPTCHA v2 y flujos completos probados en producción (inicio de sesión, compra y formulario de contacto). Confirmado también que `paths-ignore` bajo `push:` evitó disparar CI/CD innecesario en el commit de documentación `dfedaaf`.

## Próximas Iteraciones (Diferidas)
- Persistencia en MongoDB para carrito y formulario de contacto (`D-02` Opción B, para habilitar `maxReplicas > 1` en backend).
- Escaneo SCA / Trivy en CI (`D-19` Opción B).
- Dominio propio y alertas por fallos 5xx (`D-30` Opción B).
