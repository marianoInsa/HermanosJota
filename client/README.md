# Hermanos Jota — Cliente Web

SPA frontend de e-commerce para catálogo, compras, gestión administrativa y asistente conversacional.

## Stack

- **UI y Enrutamiento:** React 19 (`react` ^19.1.1) y React Router 7 (`react-router-dom` ^7.9.2).
- **Estado global:** React Context API (`AuthContext`, `CarritoContext`).
- **Mapas:** Leaflet (`leaflet` ^1.9.4).
- **Producción:** Nginx como servidor de estáticos y reverse proxy (`/api/`, `/images/`, `/agente/`, `/health`).

## Vistas y módulos clave

- **Home / Hero (`/`):** Portada y acceso principal.
- **Catálogo (`/productos`, `/ProductDetail/:id`):** Listado, detalle de productos y contacto (`/contacto`).
- **Carrito y Checkout (`/carrito`, `/checkout`, `/confirmacion-compra`):** Carrito lateral, compra y confirmación.
- **Mis Compras (`/mis-compras`, `/mis-compras/:id`, `/profile`):** Historial, detalle de órdenes y perfil de usuario.
- **Panel Admin RBAC (`/admin`, `/admin/crear-producto`, `/admin/editar-producto/:id`, `/admin/ver-compras/`, `/admin/detalle-compra/:id`):** Rutas protegidas (`ProtectedRoute adminOnly`).
- **ChatWidget:** Asistente integrado de forma global en la aplicación.

## Configuración en runtime

En producción, Nginx sirve `/env-config.js` (sin caché) para inyectar `window.__ENV__` con fallback a `process.env`:

- `REACT_APP_API_URL` (default `/api`)
- `REACT_APP_AGENTE_URL` (default `/agente`)
- `REACT_APP_RECAPTCHA_SITE_KEY`
- `REACT_APP_CARTO_API_KEY`

## Scripts

```bash
npm start        # Servidor de desarrollo (proxy a http://localhost:4000)
npm run build    # Build de producción
npm run test:ci  # Ejecución de tests sin watch
```
