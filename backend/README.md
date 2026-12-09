# Backend — Hermanos Jota

API REST de Mueblería Hermanos Jota para catálogo, carrito, compras, contacto y gestión de usuarios.

## Stack

- **Runtime / Framework:** Node.js, Express 5
- **Base de datos:** MongoDB / Mongoose
- **Autenticación y seguridad:** JWT (`jsonwebtoken`), `bcryptjs`, CORS, reCAPTCHA

## Endpoints

| Ruta base | Métodos | Descripción |
| --- | --- | --- |
| `/api/productos` | GET, POST, PUT, DELETE | Catálogo de productos (lectura pública; escritura admin/editor) |
| `/api/categories` | GET, POST, PUT, DELETE | Categorías (lectura pública; escritura admin/editor) |
| `/api/carrito/:usuario` | GET, POST, DELETE | Carrito de compras por usuario |
| `/api/compras` | GET, POST, PUT | Órdenes de compra (usuario autenticado y administración) |
| `/api/contacto` | POST, GET | Formulario de contacto con reCAPTCHA y consulta admin |
| `/api/login` | POST | Inicio de sesión y emisión de JWT |
| `/api/register` | POST | Registro de nuevo usuario |
| `/api/usuario` | GET, PUT, DELETE | Perfil de usuario autenticado (y `/api/usuario/password`) |
| `/health` | GET | Estado del servidor y conexión a MongoDB |

## Variables de entorno

Definir en `.env` (sin commitear valores reales):

- `PORT`
- `MONGO_URI`
- `JWT_SECRET`
- `RECAPTCHA_SECRET`
- `CORS_ORIGINS`

## Scripts

- `npm run dev` — Inicia el servidor en modo desarrollo (`nodemon server.js`)
- `npm start` — Inicia el servidor en producción (`node server.js`)
- `npm test` — Ejecuta toda la suite de pruebas (`jest --runInBand`)
- `npm run test:unit` — Ejecuta pruebas unitarias (`jest tests/unit`)
- `npm run test:integration` — Ejecuta pruebas de integración (`jest tests/integration --runInBand`)
- `npm run test:regression` — Ejecuta pruebas de regresión (`jest tests/regression --runInBand`)
