# Plan de Alto Nivel: CI/CD, Contenerización (GHCR) y Despliegue en Azure

Este documento define la hoja de ruta técnica para implementar un pipeline simple, seguro y reproducible de **CI/CD** en el monorepo **Mueblería Hermanos Jota** (`marianoInsa/HermanosJota`), compuesto por:

- **Backend** ([backend/package.json](../backend/package.json)): Node.js 22, Express 5 (`^5.1.0`), Mongoose 8 (`^8.19.2`), JWT y MongoDB Atlas.
- **Frontend** ([client/package.json](../client/package.json)): React 19 (`^19.1.1`), React Router 7 (`^7.9.2`) y Create React App (`react-scripts` `5.0.1`).

**Objetivos del plan:**
1. Automatizar calidad, seguridad y pruebas en cada Pull Request y merge a `main` mediante **GitHub Actions**.
2. Cubrir los **4 niveles de testing**: unitarios, integración, regresión y E2E.
3. Incorporar análisis estático de seguridad (**SAST**) con **Semgrep**.
4. Contenerizar ambos servicios para producción y publicarlos en **GitHub Container Registry (GHCR)** (`ghcr.io`).
5. Desplegar de forma continua y trazable en **Microsoft Azure**.

> **Cómo usar este documento:** Funciona como una hoja de ruta viva dividida en **6 fases (Fase 0 a Fase 5)**. Ninguna fase debe darse por cerrada sin cumplir sus **criterios de validación y verificación** y sin resolver las **decisiones abiertas** asociadas (consolidadas al final en la matriz `D-01` a `D-30`).

---

## Resumen del Estado Actual (Baseline Técnico)

Del relevamiento inicial del repositorio surgen los siguientes puntos de partida que condicionan el diseño del pipeline:

- **Ausencia de CI/CD y de tests en backend:** No existe `.github/workflows/`. [backend/package.json](../backend/package.json) no cuenta con framework ni script de tests, y [backend/server.js](../backend/server.js) ejecuta `conectarDB()` y `app.listen()` al importarse sin exportar la instancia `app`, lo que impide pruebas de integración aisladas con `supertest`.
- **Estado de tests y lint en frontend:** [client/src/test/App.test.js](../client/src/test/App.test.js) conserva el test por defecto de CRA (`learn react`), que hoy falla; [client/src/test/setupTests.js](../client/src/test/setupTests.js) está fuera de `client/src/setupTests.js` (CRA no lo carga automáticamente); y existen warnings de ESLint (por ejemplo, imports/variables sin uso en [App.js](../client/src/App.js), [Productos.js](../client/src/pages/Productos.js) y [Home.js](../client/src/pages/Home.js)) que harán fallar `npm run build` bajo `CI=true`.
- **Contenerización actual orientada solo a desarrollo:** Tanto [backend/Dockerfile](../backend/Dockerfile) como [client/Dockerfile](../client/Dockerfile) ejecutan como `root`. El cliente corre `npm start` (`react-scripts start`) en lugar de servir un bundle estático, y el backend instala `devDependencies` (`nodemon`). Además, existe un archivo sin extensión y sin referencias en el código de **39,7 MB** (`client/src/public/videos/Video institucional Hermanos Jota`) que infla innecesariamente el contexto de Docker (en [Contacto.js](../client/src/pages/Contacto.js) solo se importan las versiones `.mp4` y `.webm`).
- **Acoplamientos que impactan el despliegue en Azure:**
  - CORS está fijo en [backend/server.js](../backend/server.js) (`localhost:3000` y `vercel.app`).
  - `REACT_APP_API_URL` se embebe en *build-time* en [client/src/config/api.js](../client/src/config/api.js), y varias vistas ([Home.js](../client/src/pages/Home.js), [Productos.js](../client/src/pages/Productos.js), [ProductDetail.js](../client/src/components/ProductDetail.js)) construyen URLs de imágenes haciendo `API_BASE_URL.replace('/api', '') + p.imagen`.
  - Existen estructuras en memoria RAM: `let carritos = {}` en [backend/routes/carritoRoutes.js](../backend/routes/carritoRoutes.js) y `const formularios = []` en [backend/controllers/ContactController.js](../backend/controllers/ContactController.js). Escalar a más de una réplica o reiniciar/suspender el contenedor pierde esos datos.
  - El endpoint `GET /` en [backend/server.js](../backend/server.js) devuelve `200` sin verificar el estado de conexión con MongoDB.
- **Dependencia externa de Google reCAPTCHA:** [client/src/components/ReCaptchaCheckbox.js](../client/src/components/ReCaptchaCheckbox.js) lanza un error si falta `REACT_APP_RECAPTCHA_SITE_KEY`, y [backend/controllers/CaptchaController.js](../backend/controllers/CaptchaController.js) valida contra los servidores de Google en vivo.
- **Hallazgos iniciales previsibles de Semgrep:** Contenedores corriendo como `root`; rutas de escritura o administración sin `verificarToken` ni control de rol ([productRoutes.js](../backend/routes/productRoutes.js), [categories.js](../backend/routes/categories.js), [usersRoutes.js](../backend/routes/usersRoutes.js)); *mass assignment* / escalación de privilegios en [UsersController.js](../backend/controllers/UsersController.js) (`rol` aceptado desde `req.body` en registro y `{ ...req.body }` directo en `findByIdAndUpdate`); y uso dinámico de clave de usuario en [carritoRoutes.js](../backend/routes/carritoRoutes.js) (`carritos[usuario]`).

---

## Visión General del Pipeline Objetivo

El pipeline propuesto sigue un flujo único y fácil de mantener: todo Pull Request ejecuta validaciones estáticas, build y los 4 niveles de pruebas; únicamente los merges a `main` publican artefactos inmutables en GHCR y despliegan en Azure con verificación post-deploy.

```mermaid
flowchart TD
    T["Trigger: Pull Request o push a main"] --> S1A["Semgrep SAST (SARIF)"]
    T --> S1B["Lint y Build Check (Client + Backend)"]
    T --> S2A["Unit Tests (Backend + Client)"]
    T --> S2B["Integration Tests (Supertest + Mongo 7)"]

    S1A --> S3["Build Docker Images + Compose CI + Seed + E2E y Regresión (Playwright)"]
    S1B --> S3
    S2A --> S3
    S2B --> S3

    S3 -->|"Solo en push a main"| S4["Push a GHCR (sha + latest)"]
    S4 --> S5["Deploy a Azure (OIDC)"]
    S5 --> S6["Smoke Test Post-Deploy (HTTPS Azure)"]
```

---

## Fases de Implementación

### Fase 0 — Preparación y Habilitadores del Código Base

- **Objetivo:** Desacoplar la aplicación de restricciones locales para que pueda compilarse, testearse en aislamiento y ejecutarse de forma segura en contenedores y en la nube.
- **Alcance de alto nivel:**
  - Separar la definición de Express (`backend/app.js`) del arranque de red/DB (`backend/server.js`) para habilitar pruebas con `supertest`.
  - Agregar un endpoint real de salud (`GET /health`) que valide conectividad con MongoDB (`mongoose.connection.readyState === 1`).
  - Parametrizar `CORS_ORIGINS` por variable de entorno en [backend/server.js](../backend/server.js).
  - Resolver los warnings de ESLint en `client/` para compatibilidad con `CI=true` y mover/reemplazar `setupTests.js` a `client/src/setupTests.js`.
  - Depurar o excluir el archivo de video no referenciado de 39,7 MB en `client/src/public/videos/`.
  - Definir la estrategia frente al estado en memoria (`carritos` y `formularios`) y la remediación de hallazgos críticos de seguridad.
- **Decisiones a tomar:**
  - **D-01 — Warnings ESLint con `CI=true` en `client/`:**
    - *Opción A (Recomendada):* Corregir los warnings reales en el código fuente y mantener `CI=true` estricto.
    - *Opción B:* Forzar `CI=false` en los scripts de CI de forma temporal. *Trade-off:* oculta regresiones de calidad y hooks mal declarados.
  - **D-02 — Estado en memoria del backend (`carritoRoutes.js` y `ContactController.js`):**
    - *Opción A:* Mantener 1 réplica fija (`minReplicas: 1, maxReplicas: 1`) en Azure como solución transitoria sin tocar lógica de negocio aún.
    - *Opción B:* Migrar carrito y mensajes de contacto a colecciones en MongoDB antes del primer despliegue productivo. *Trade-off:* habilita escalado horizontal y cero pérdida de datos entre reinicios, a costa de ampliar el alcance inicial.
  - **D-03 — Archivo no referenciado de 39,7 MB (`Video institucional Hermanos Jota`):**
    - *Opción A (Recomendada):* Eliminarlo del repositorio (tras confirmar que no se usa; ya existen `.mp4` y `.webm`).
    - *Opción B:* Mantenerlo en Git y excluirlo únicamente vía [client/.dockerignore](../client/.dockerignore).
  - **D-04 — Remediación de vulnerabilidades críticas detectadas en el baseline:**
    - *Opción A:* Corregir *mass assignment* y protección de rutas admin/escritura en Fase 0 antes de activar Semgrep.
    - *Opción B:* Abordarlas junto con la configuración de Semgrep en Fase 3.
- **Criterios de validación y verificación (Gate Fase 0):**
  - `CI=true npm run build` en `client/` finaliza sin errores ni warnings bloqueantes.
  - `backend` exporta `app` sin abrir puerto al importarse y responde `GET /health` reflejando el estado real de MongoDB.
  - La ejecución local existente (`docker-compose.yml` o `npm run dev` / `npm start`) continúa funcionando sin regresiones.

---

### Fase 1 — Contenerización de Producción y Entorno Efímero de CI

- **Objetivo:** Construir imágenes productivas livianas, sin privilegios de `root`, y contar con un stack reproducible vía Compose para validar exactamente las mismas imágenes en CI y en local.
- **Alcance de alto nivel:**
  - Refactorizar los `Dockerfile` de `backend/` y `client/` con builds *multi-stage* y usuarios no-root (`USER node` en backend; `nginxinc/nginx-unprivileged:alpine` en puerto `8080` con fallback SPA `try_files $uri /index.html` en frontend).
  - Instalar solo dependencias productivas en backend (`npm ci --omit=dev`).
  - Crear un `docker-compose.ci.yml` que levante `client`, `backend` y `mongo:7` con healthchecks reales y ejecución de [backend/scripts/seed.js](../backend/scripts/seed.js).
- **Decisiones a tomar:**
  - **D-05 — Topología de red Frontend ↔ Backend:**
    - *Opción A (Recomendada):* Nginx del frontend actúa como *reverse proxy* para `/api/` y `/images/` hacia la variable `BACKEND_URL` (inyectada en runtime). Permite compilar el cliente con `REACT_APP_API_URL=/api` una única vez (*build once, deploy anywhere*), expone una sola URL pública, aprovecha el patrón actual `/images/...` y permite dejar el backend privado en Azure sin fricciones de CORS.
    - *Opción B:* Exponer 2 URLs públicas independientes (frontend y API), parametrizando `CORS_ORIGINS` en backend y configuración runtime en frontend.
  - **D-06 — Configuración runtime de `REACT_APP_RECAPTCHA_SITE_KEY`:**
    - *Opción A (Recomendada):* Inyectar un archivo `/env-config.js` en el entrypoint de Nginx (`window.__ENV__`) para reutilizar la misma imagen exacta entre CI (clave de test) y producción (clave real).
    - *Opción B:* Pasar la clave como `ARG` de Docker en tiempo de build, lo que obliga a reconstruir la imagen si cambia el entorno.
  - **D-07 — Alojamiento de activos estáticos (imágenes de catálogo y videos):**
    - *Opción A (Recomendada para MVP):* Servirlos dentro de las imágenes actuales (`backend/public/images` y bundle de `client/`).
    - *Opción B:* Migrar activos pesados (como videos de ~22 MB entre `.mp4` y `.webm`) a Azure Blob Storage / CDN para reducir el tamaño de la imagen de cliente.
  - **D-08 — Organización de Dockerfiles dev vs prod:**
    - *Opción A (Recomendada):* `Dockerfile` único multi-stage por servicio con `target: dev` (para [docker-compose.yml](../docker-compose.yml) local) y `target: prod` (para CI y GHCR).
    - *Opción B:* Mantener archivos separados (`Dockerfile` y `Dockerfile.prod`).
- **Criterios de validación y verificación (Gate Fase 1):**
  - Construcción limpia de ambas imágenes productivas sin errores.
  - Inspección confirma ejecución con usuario no-root (`id` ≠ `0`) y ausencia de `devDependencies` o secretos embebidos.
  - `docker-compose.ci.yml` levanta el stack saludable, ejecuta `seed.js`, permite recargar rutas SPA directas (ej. `/productos`) y carga correctamente imágenes de catálogo.

---

### Fase 2 — Estrategia e Implementación de Testing (Unitario, Integración, Regresión y E2E)

- **Objetivo:** Asegurar cobertura automatizada y determinista en los 4 niveles de prueba requeridos antes de publicar cualquier imagen.
- **Alcance de alto nivel:**
  - **Unitarios:** lógica pura y componentes aislados (`verificarToken`, `recaptchaMiddleware` mockeado, validaciones de controladores, `slugify/categoryFor`, [validarEmail.js](../client/src/utils/validarEmail.js), reglas de [CarritoContext.js](../client/src/context/CarritoContext.js), [AuthContext.js](../client/src/context/AuthContext.js), `ProtectedRoute`).
  - **Integración:** pruebas HTTP reales con `supertest` contra `mongo:7` cubriendo registro/login/JWT, CRUD de categorías y productos (por `_id` y por `id` slug), creación de compras verificando el autoincremento secuencial `nroCompra` de [compras.js](../backend/models/compras.js), y formulario de contacto.
  - **Regresión:** suite dedicada (`@regression`) enfocada en contratos de API (campos clave como `Precio`, rutas `/images/...`, unicidad de `nroCompra`, cálculo de envío gratis >= `$100.000` vs `$25.000`) y rutas críticas de interfaz (`/`, `/productos`, `/carrito`, `/checkout`, `/admin`, `/404`).
  - **E2E:** suite en **Playwright** (`e2e/`) ejecutándose en navegador headless contra las imágenes reales levantadas con `docker-compose.ci.yml` + `seed.js`.
- **Decisiones a tomar:**
  - **D-09 — Test runner en Backend:**
    - *Opción A (Recomendada):* **Jest** + `supertest`, unificando sintaxis y reportes con el frontend.
    - *Opción B:* Vitest o `node --test` nativo de Node 22.
  - **D-10 — Test runner en Frontend:**
    - *Opción A:* Mantener Jest de CRA 5 (`react-scripts test`), validando compatibilidad ESM/polyfills con `react-router-dom` v7 y React 19.
    - *Opción B:* Incorporar Vitest + Testing Library en `client/` si Jest 27 (embebido en `react-scripts` 5) genera fricción excesiva.
  - **D-11 — Base de datos para tests de integración en entorno local:**
    - *Opción A (Recomendada):* Usar el contenedor `mongo:7` vía Docker (máxima paridad con GitHub Actions).
    - *Opción B:* Usar `mongodb-memory-server` para correr sin Docker en local. *Trade-off:* mayor consumo de descarga/RAM en CI si se usa también allí.
  - **D-12 — Manejo de Google reCAPTCHA en Integración y E2E:**
    - *Opción A (Recomendada para E2E):* Utilizar las claves públicas oficiales de testing de Google reCAPTCHA v2 en el entorno de CI/E2E (aprueban sin desafío humano) y mockear `verifyRecaptcha` en unit/integración.
    - *Opción B:* Bypass acotado estrictamente a `NODE_ENV=test` en `recaptchaMiddleware` + interceptación del script en Playwright.
  - **D-13 — Alcance de las pruebas de regresión:**
    - *Opción A (Recomendada para MVP):* Contratos de API + verificación funcional de flujos y rutas críticas (`@regression`).
    - *Opción B:* Añadir *visual regression* mediante comparación de capturas de pantalla en Linux. *Trade-off:* mayor mantenimiento por cambios menores de renderizado.
  - **D-14 — Cadencia de ejecución de E2E y Regresión:**
    - *Opción A (Recomendada inicialmente):* Suite completa en cada PR hacia `main` y en cada push a `main` (viable mientras el tiempo total sea < 5 minutos).
    - *Opción B:* Smoke E2E en PRs y suite de regresión completa solo en `main` o mediante ejecución programada nocturna (`schedule`).
- **Criterios de validación y verificación (Gate Fase 2):**
  - Ejecución exitosa de los 4 niveles de prueba en local contra el entorno contenedorizado.
  - **0% flakiness** comprobado tras 3 corridas consecutivas de E2E/Integración.
  - Pruebas negativas verificadas (un fallo introducido deliberadamente rompe el pipeline y genera reporte/traces de Playwright).

---

### Fase 3 — Análisis Estático (Semgrep SAST) y Workflow de CI en GitHub Actions

- **Objetivo:** Integrar la compuerta de seguridad estática y orquestar todas las verificaciones de CI en GitHub Actions para proteger la rama `main`.
- **Alcance de alto nivel:**
  - Configurar **Semgrep** cubriendo reglas de JavaScript, React, Node.js, OWASP Top 10 y Dockerfile, exportando resultados en formato **SARIF** hacia *GitHub Code Scanning* (pestaña *Security* y anotaciones en PRs).
  - Implementar la estructura CI de `.github/workflows/ci-cd.yml` con caché de dependencias (`npm`) y capas Docker (`type=gha`), políticas de `concurrency`, permisos mínimos (`permissions` por job) y subida de reportes/traces de Playwright en caso de fallo.
  - Configurar reglas de **Branch Protection** en `main` exigiendo todos los checks de CI y SAST en verde.
- **Decisiones a tomar:**
  - **D-15 — Modalidad de ejecución de Semgrep:**
    - *Opción A (Recomendada para iniciar):* `semgrep/semgrep` Open Source en GitHub Actions generando SARIF (cero dependencias externas).
    - *Opción B:* Semgrep AppSec Platform (Free Tier) con `semgrep ci` y `SEMGREP_APP_TOKEN`, que habilita escaneo *diff-aware* en PRs.
  - **D-16 — Política de bloqueo (Gate SAST):**
    - *Opción A (Recomendada):* Bloquear el merge ante hallazgos `ERROR` tras remediar los problemas críticos iniciales del baseline.
    - *Opción B:* Iniciar en modo informativo (solo subida SARIF) y activar `--error` en un segundo hito.
    - *Opción C:* Bloquear `ERROR` y `WARNING` desde el día 1 (riesgo alto de fricción por falsos positivos iniciales).
  - **D-17 — Estrategia de monorepo en CI:**
    - *Opción A (Recomendada):* Ejecutar checks de `backend` y `client` en paralelo en cada PR (al ser 2 servicios pequeños, garantiza validar contratos cruzados en ~3–5 min).
    - *Opción B:* Filtrar ejecución por rutas (`dorny/paths-filter`) según qué carpeta cambió.
  - **D-18 — Organización de archivos de workflow:**
    - *Opción A (Recomendada):* Un único `.github/workflows/ci-cd.yml` con ejecución condicional de CD solo en `push` a `main`.
    - *Opción B:* Dos workflows separados (`ci.yml` y `deploy.yml` encadenado con `workflow_run`).
  - **D-19 — Controles de seguridad complementarios (SCA / Contenedores):**
    - *Opción A:* Diferir `npm audit` / escaneo de imágenes con Trivy a una iteración posterior para mantener el pipeline inicial simple.
    - *Opción B:* Incluir escaneo de vulnerabilidades en imágenes Docker (Trivy) antes del push a GHCR en esta misma fase.
- **Criterios de validación y verificación (Gate Fase 3):**
  - Un Pull Request real dispara Lint, Build, Unit, Integration, Semgrep SARIF y E2E/Regresión sobre las imágenes Docker y finaliza en verde.
  - Los hallazgos de Semgrep (si existen) son visibles en GitHub Security/PR.
  - Un commit con fallo intencional bloquea el merge a `main` y adjunta artefactos de depuración.

---

### Fase 4 — Publicación en GHCR e Infraestructura Base en Azure

- **Objetivo:** Publicar imágenes inmutables en GitHub Container Registry y provisionar de forma repetible la infraestructura destino en Azure con autenticación sin secretos estáticos.
- **Alcance de alto nivel:**
  - Configurar el job de publicación a GHCR (`ghcr.io/marianoinsa/hermanosjota-backend` y `hermanosjota-client`) autenticado con `GITHUB_TOKEN` (`packages: write`), etiquetando cada build de `main` con `sha-<7-chars>` y `latest`.
  - Provisionar los recursos de Azure (Resource Group, entorno de cómputo, servicios para cliente y backend, secretos y permisos).
  - Configurar autenticación **OIDC (Federated Identity Credentials)** entre GitHub Actions y Microsoft Entra ID para usar `azure/login@v2` sin almacenar credenciales JSON estáticas en GitHub Secrets.
- **Decisiones a tomar:**
  - **D-20 — Servicio de cómputo en Azure:**
    - *Opción A (Recomendada):* **Azure Container Apps (ACA)** — soporta múltiples contenedores en un mismo entorno con red interna privada, ingress HTTPS administrado, revisiones inmutables con rollback directo y cuenta con un *Free Grant* mensual generoso. *(Nota de implementación verificada: `hermanosjota-env` se aprovisionó como **ACA Express** con `activeRevisionsMode: 'Single'` y sin service discovery interno para `external: false`; por ello `hermanosjota-backend` usa `external: true` + `CORS_ORIGINS` restringido al cliente —restringiendo navegadores mientras `verificarToken`/`verificarRol` y allowlists protegen las rutas de escritura/admin—, manteniendo Nginx en `hermanosjota-client` como proxy público único con `resolver` DNS dinámico).*
    - *Opción B:* **Azure App Service (Web App for Containers)** — PaaS tradicional, requiere plan pago (ej. B1) para contenedores Linux custom y mayor configuración para comunicar 2 contenedores de forma privada.
  - **D-21 — Base de datos en producción:**
    - *Opción A (Recomendada):* Mantener **MongoDB Atlas** (cluster productivo separado del de pruebas), evitando incompatibilidades de Mongoose con Cosmos DB y conservando costo `$0` en tier M0.
    - *Opción B:* Migrar a Azure Cosmos DB for MongoDB (requiere validar compatibilidad de índices y hooks `pre("validate")` de Mongoose y conlleva costo adicional).
  - **D-22 — Infraestructura como Código (IaC):**
    - *Opción A (Recomendada):* Plantilla mínima declarativa en **Bicep** (nativo de Azure) o **Terraform** dentro de `infra/`.
    - *Opción B:* Script idempotente documentado en Azure CLI (`az`).
  - **D-23 — Visibilidad de paquetes en GHCR:**
    - *Opción A:* Imágenes públicas en GHCR (simplifica la descarga desde Azure sin credenciales de registro).
    - *Opción B:* Imágenes privadas en GHCR (requiere generar y rotar un PAT fino con `read:packages` guardado como secreto en Azure).
  - **D-24 — Gestión de secretos de aplicación en Azure (`MONGO_URI`, `JWT_SECRET`, `RECAPTCHA_SECRET`):**
    - *Opción A (suficiente para MVP):* Secretos nativos de Azure Container Apps.
    - *Opción B:* Azure Key Vault integrado vía Managed Identity (recomendado si crece el equipo o los requisitos de auditoría).
  - **D-25 — Región, sizing y réplicas iniciales:**
    - Definir región Azure según latencia al cluster de MongoDB Atlas y ubicación de usuarios (ej. `eastus2` o `brazilsouth`), recursos mínimos por contenedor (ej. `0.25–0.5 vCPU`, `0.5–1 GiB` RAM) y límite `min=1, max=1` en backend mientras exista estado en memoria (D-02).
- **Criterios de validación y verificación (Gate Fase 4):**
  - Las imágenes existen en GHCR etiquetadas por `sha-<commit>` y pueden descargarse correctamente.
  - La infraestructura en Azure puede crearse/actualizarse de forma repetible sin pasos manuales ocultos.
  - El login OIDC desde GitHub Actions hacia Azure funciona sin credenciales estáticas.
  - Un despliegue inicial de prueba responde correctamente por HTTPS en Azure.

---

### Fase 5 — Despliegue Continuo (CD), Validación Post-Deploy y Operación

- **Objetivo:** Automatizar la entrega continua a Azure solo tras superar todas las compuertas previas, validar la salud del entorno productivo en vivo y garantizar rollback rápido ante incidentes.
- **Alcance de alto nivel:**
  - Activar los jobs de CD en `.github/workflows/ci-cd.yml` para `push` a `main` y agregar disparador manual (`workflow_dispatch`) parametrizable con un tag `sha-*` específico para re-despliegues o rollbacks controlados.
  - Configurar **GitHub Environments** para aislar variables y secretos productivos.
  - Incorporar un **Smoke Test Post-Deploy** contra la URL HTTPS pública de Azure (`/health`, `/` y `/api/productos`).
  - Documentar un runbook breve de operación (rotación de secretos, verificación de logs y procedimiento de rollback).
- **Decisiones a tomar:**
  - **D-26 — Estrategia de entornos:**
    - *Opción A:* Entorno único `production` desplegado automáticamente al hacer merge a `main` (con o sin *Required Reviewer* en GitHub Environments).
    - *Opción B:* Dos entornos (`staging` automático en `main` + `production` con aprobación manual). *Trade-off:* duplica recursos en Azure y requiere BD separada para staging.
  - **D-27 — Estrategia de rollout en Azure:**
    - *Opción A:* Actualización directa de la revisión activa por tag inmutable `sha-*` (`az containerapp update`, compatible con `activeRevisionsMode: 'Single'` de ACA Express; rollback restaurando las imágenes previas `sha-*`).
    - *Opción B:* Despliegue *Blue/Green* aprovechando etiquetas de revisión de ACA para probar la nueva revisión antes de conmutar el 100% del tráfico.
  - **D-28 — Inicialización de datos (`seed.js`) en producción:**
    - *Opción A (Recomendada):* Ejecución única y manual controlada fuera del CD (nunca ejecutar `seed.js` automáticamente en cada despliegue productivo para evitar sobrescribir precios/stock reales).
    - *Opción B:* Script de migración idempotente separado exclusivamente para datos maestros iniciales.
  - **D-29 — Política de rollback ante fallo del Smoke Test:**
    - *Opción A (Recomendada):* Rollback automático en el workflow reactivando la revisión anterior en ACA si falla el Smoke Test post-deploy.
    - *Opción B:* Alertar en el pipeline y ejecutar rollback manual mediante `workflow_dispatch` o CLI de Azure.
  - **D-30 — Dominio y observabilidad mínima:**
    - *Opción A (Recomendada inicialmente):* Usar el dominio HTTPS gestionado (`*.azurecontainerapps.io`) y logs de consola/Log Analytics estándar de ACA.
    - *Opción B:* Configurar dominio propio, alertas por fallos HTTP 5xx/healthcheck y monitoreo externo desde el primer día.
- **Criterios de validación y verificación (Gate Fase 5):**
  - Un merge real de punta a punta en `main` ejecuta CI completo → Semgrep → E2E → Push GHCR → Deploy Azure → Smoke Test en verde.
  - Se ejecuta con éxito un **simulacro de rollback** volviendo a un tag `sha-*` anterior sin pérdida de disponibilidad.
  - La aplicación pública opera correctamente de punta a punta (navegación, login, carrito, compra y contacto con reCAPTCHA real).

---

## Matriz Consolidada de Decisiones Pendientes

| ID | Fase | Decisión | Opción recomendada | Estado |
| :--- | :--- | :--- | :--- | :--- |
| D-01 | Fase 0 | Manejo de warnings ESLint bajo `CI=true` | Corregir warnings y mantener `CI=true` | Resuelta (Opción A) |
| D-02 | Fase 0 | Estado en memoria (`carritos` y `formularios`) | Definir entre 1 réplica fija temporal o migrar a MongoDB | Resuelta (Opción A) |
| D-03 | Fase 0 | Archivo de video no referenciado de 39,7 MB | Eliminar archivo huérfano del repositorio | Resuelta (Opción A) |
| D-04 | Fase 0 | Momento de remediación de rutas/mass assignment | Remediar en Fase 0 antes del gate SAST | Resuelta (Opción A) |
| D-05 | Fase 1 | Topología Frontend ↔ Backend | Nginx reverse proxy (`/api/`, `/images/`) con `BACKEND_URL` runtime | Resuelta (Opción A) |
| D-06 | Fase 1 | Configuración runtime de `REACT_APP_RECAPTCHA_SITE_KEY` | Inyectar `/env-config.js` en arranque del contenedor | Resuelta (Opción A) |
| D-07 | Fase 1 | Alojamiento de activos estáticos pesados | Mantener en contenedores en MVP | Resuelta (Opción A) |
| D-08 | Fase 1 | Organización de Dockerfiles dev vs prod | Multi-stage único con targets `dev` y `prod` | Resuelta (Opción A) |
| D-09 | Fase 2 | Test runner en Backend | Jest + Supertest | Resuelta (Opción A) |
| D-10 | Fase 2 | Test runner en Frontend | Validar Jest (CRA 5) vs migración a Vitest | Resuelta (Opción A) |
| D-11 | Fase 2 | MongoDB para tests de integración locales | `mongo:7` en Docker (paridad con CI) | Resuelta (Opción A) |
| D-12 | Fase 2 | Manejo de reCAPTCHA en Integración y E2E | Claves oficiales de testing de Google v2 en CI/E2E | Resuelta (Opción A) |
| D-13 | Fase 2 | Alcance de la suite de regresión | Contratos API + flujos/rutas críticas funcionales | Resuelta (Opción A) |
| D-14 | Fase 2 | Cadencia de E2E y Regresión | Suite completa en cada PR a `main` (si < 5 min) | Resuelta (Opción A) |
| D-15 | Fase 3 | Modalidad de Semgrep | `semgrep/semgrep` Open Source + SARIF en GitHub | Resuelta (Opción A) |
| D-16 | Fase 3 | Política de bloqueo SAST | Bloquear `ERROR` tras remediación inicial | Resuelta (Opción A) |
| D-17 | Fase 3 | Estrategia monorepo en GitHub Actions | Ejecutar `backend` y `client` en paralelo siempre | Resuelta (Opción A) |
| D-18 | Fase 3 | Organización de workflows | Único `.github/workflows/ci-cd.yml` condicional | Resuelta (Opción A) |
| D-19 | Fase 3 | Controles SCA / Trivy adicionales | Evaluar inclusión en Fase 3 vs iteración posterior | Resuelta (Opción A) |
| D-20 | Fase 4 | Servicio de cómputo en Azure | Azure Container Apps (ACA) | Resuelta (Opción A) |
| D-21 | Fase 4 | Base de datos en producción | Mantener MongoDB Atlas | Resuelta (Opción A) |
| D-22 | Fase 4 | Infraestructura como Código (IaC) | Plantilla mínima en Bicep (o Terraform) en `infra/` | Resuelta (Opción A: Bicep) |
| D-23 | Fase 4 | Visibilidad de paquetes en GHCR | Evaluar público (simple) vs privado (PAT rotado) | Resuelta (Opción A: Público) |
| D-24 | Fase 4 | Gestión de secretos en Azure | ACA Secrets en MVP (Key Vault si escala) | Resuelta (Opción A) |
| D-25 | Fase 4 | Región, sizing y política de réplicas | Región cercana a Atlas; `min=1, max=1` si hay estado en RAM | Resuelta (`brazilsouth`, `0.25 vCPU/0.5Gi`, backend `1/1`, client `0/2`) |
| D-26 | Fase 5 | Estrategia de entornos | Definir `production` único vs `staging` + `production` | Aprobada (Opción A) |
| D-27 | Fase 5 | Estrategia de rollout en Azure | Revisión directa por tag `sha-*` (o Blue/Green ACA) | Aprobada (Opción A) |
| D-28 | Fase 5 | Ejecución de `seed.js` en producción | Solo inicial manual, nunca automático en CD | Aprobada (Opción A) |
| D-29 | Fase 5 | Política de rollback post-deploy | Rollback automático en ACA si falla Smoke Test | Aprobada (Opción A) |
| D-30 | Fase 5 | Dominio y observabilidad mínima | Dominio `*.azurecontainerapps.io` + logs básicos inicialmente | Aprobada (Opción A) |
