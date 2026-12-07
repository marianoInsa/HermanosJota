# Mejoras Web — Hermanos Jota

**Última actualización:** 2026-12-07
**Fase actual:** Todas las fases (0 a 4) completadas

## Estado de Fases

| Fase | Alcance | Estado | Gate de Validación |
| :--- | :--- | :--- | :--- |
| Fase 0 | Plan y tablero de estado (`docs/mejoras.md`) | Completada | `docs/mejoras.md` creado |
| Fase 1 | Navegación, Scroll Reset, Header, Footer y Hero | Completada | Unit + Build CI |
| Fase 2 | Skeleton Loaders (Home/Productos) y altura de filtros | Completada | Unit + Build CI |
| Fase 3 | Reestructuración de Contacto y Mapa Leaflet | Completada | Unit + Build CI |
| Fase 4 | E2E Playwright, regresión completa y cierre | Completada | E2E + Regresión |

## Decisiones

- **Hero:** mantener 3 tarjetas visuales; unificar destino de tarjeta 1 (`/productos?stock` → `/productos`, `key` por `id`).
- **Mapa Contacto:** reemplazar iframe de Google Maps por `leaflet` vanilla con tiles claro/oscuro y pin personalizado.

## Checklist por Fase

### Fase 1 — Navegación, Scroll Reset, Header, Footer y Hero
- [x] Logo y texto en `Header.js` redirigen a `/` (`<Link to="/">`).
- [x] `Footer.js`: `+54 11 4567-8900` → `https://wa.me/541145678900`, `info@hermanosjota.com.ar` → `mailto:info@hermanosjota.com.ar`, dirección → Google Maps (`Av. San Juan 2847`).
- [x] `Carousel.js`: tarjeta 1 apunta a `/productos` (`key` única); `Home.js`: `VER TODO` usa `<Link to="/productos">`.
- [x] `ScrollManager.js` en `App.js`: reset de scroll al cambiar o repetir ruta; scroll a `#contacto-form` tras montar ruta `React.lazy` + `scroll-margin-top` en `Contacto.css`.
- [x] **Gate 1:** `NavigationAndScroll.test.js`, `npm run test:ci`, `CI=true npm run build`.

### Fase 2 — Skeleton Loaders y Altura de Filtros
- [x] `ProductList.js`: skeletons accesibles (`aria-busy="true"`, `role="status"`, `.tarjeta-producto-skeleton`) en `Home` (`Best Sellers` y `Ver todo`) y `Productos` (sin early-return).
- [x] `StyleProductos.css`: `<aside class="filtros">` ajustado a su contenido (`align-items: start`, `height: fit-content`).
- [x] **Gate 2:** `SkeletonAndFilters.test.js`, `npm run test:ci`, `CI=true npm run build`.

### Fase 3 — Reestructuración de Contacto y Mapa Leaflet
- [x] Instalar `leaflet` y crear `MapaUbicacion.js` con tiles CartoDB claro/oscuro, filtro cálido, pin SVG y popup DOM seguro.
- [x] Reestructurar `Contacto.js` y `Contacto.css`: grilla superior 2 columnas simétricas (`Nuestra Historia` izq. = `Haga una pregunta` + `Contacto Digital` der.) y `Nuestra Ubicación` abajo.
- [x] **Gate 3:** `Contacto.test.js`, `npm run test:ci`, `CI=true npm run build`.

### Fase 4 — E2E Playwright y Cierre
- [x] `e2e/tests/ui-improvements.spec.js`: navegación, scroll reset, skeletons, altura filtros, geometría Contacto y Leaflet claro/oscuro.
- [x] **Gate 4:** suite completa `client` (`test:ci` + `CI=true npm run build`) y Playwright E2E (`e2e/`).

## Registro de Gates

- [2026-12-07] Fase 0 completada: `docs/mejoras.md` creado.
- [2026-12-07] Fase 1 completada: `npm run test:ci` (11 suites, 31 tests en verde) + `CI=true npm run build` sin warnings.
- [2026-12-07] Fase 2 completada: `npm run test:ci` (12 suites, 34 tests en verde) + `CI=true npm run build` sin warnings.
- [2026-12-07] Fase 3 completada: `npm run test:ci` (13 suites, 36 tests en verde) + `CI=true npm run build` sin warnings.
- [2026-12-07] Fase 4 completada: `e2e/` Playwright (12/12 tests en verde contra `docker-compose.ci.yml` en 37.1s), `client` `npm run test:ci` (13 suites, 36 tests) y `CI=true npm run build` sin warnings.
- [2026-12-07] Soporte runtime `REACT_APP_CARTO_API_KEY` (Opción A): `api.js`, `MapaUbicacion.js`, `40-env-config.sh`, `Dockerfile`, tile CARTO `200`, `npm run test:ci` (13 suites, 37 tests).
