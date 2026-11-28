# API REST de tareas (MongoDB, sesiones y SSE)

API REST en Node.js 24 y Express 5 para gestionar tareas por usuario. Esta rama (`despliegue`) reemplaza SQLite por **MongoDB Atlas** y está preparada para publicarse en **Railway**, con su front-end en Netlify (<https://github.com/wtrujillov1/Tareas>). La versión de la Unidad 2, con SQLite, permanece en la rama `main`.

Se mantiene el contrato de la Unidad 2: respuestas `{ "data": ... }`, errores `{ "error": { "code", "message" } }`, sesión por cookie, control de versiones con `409` y eventos SSE en `/api/events`.

## Ejecución local

Requisitos: Node.js 24 o superior y un MongoDB accesible (Atlas o uno local, por ejemplo `docker run -p 27017:27017 mongo:7`).

```sh
npm ci
export MONGODB_URI="mongodb://127.0.0.1:27017"   # PowerShell: $env:MONGODB_URI="mongodb://127.0.0.1:27017"
npm start
```

La API queda en <http://127.0.0.1:3000> y sirve la interfaz de demostración en `/`. Para el front en desarrollo (`npm run dev` en el proyecto Vue), define `CORS_ORIGINS=http://localhost:5173` solo si la app llama a la API directamente; con el proxy de Vite no hace falta.

## Variables de entorno

| Variable | Uso |
| --- | --- |
| `MONGODB_URI` | Cadena de conexión (obligatoria). Es un secreto: no se sube al repositorio. |
| `MONGODB_DB` | Nombre de la base (por defecto `tareas`). |
| `SESSION_SECRET` | Clave de sesión de 32 caracteres o más (obligatoria con `NODE_ENV=production`). |
| `CORS_ORIGINS` | Orígenes del front permitidos, separados por comas y sin barra final. |
| `COOKIE_SAMESITE` | `strict` (por defecto) o `none` cuando el front está en otro dominio; `none` exige producción y HTTPS. |
| `NODE_ENV` | `production` activa cookies `Secure` y exige `SESSION_SECRET`. |
| `TRUST_PROXY` | `1` detrás de Railway para que Express reconozca HTTPS. |
| `PORT`, `HOST` | Railway define `PORT`; en producción `HOST` es `0.0.0.0`. |
| `LOG_REQUESTS` | `0` desactiva el registro de peticiones. |

`.env.example` documenta las variables sin valores reales; `.env` está en `.gitignore`.

## Pruebas

```sh
npm run check
npm test
```

Las pruebas de integración necesitan un MongoDB (por defecto `mongodb://127.0.0.1:27017`, o el valor de `MONGODB_URI_TEST`). Cada prueba crea una base propia y la elimina al terminar. Cubren CRUD, validación, aislamiento entre usuarios, persistencia tras reiniciar, ediciones simultáneas, SSE, caducidad de sesión, rechazo de operadores de consulta y CORS. El flujo de GitHub Actions (`.github/workflows/ci.yml`) las ejecuta con un contenedor `mongo:7` en cada push.

## Seguridad y datos

- Las consultas usan valores validados y filtran siempre por propietario; los campos de entrada que no son texto se rechazan, por lo que no se aceptan operadores como `$ne`.
- Contraseñas con scrypt y sal aleatoria; cookie `HttpOnly`, y `Secure` en producción.
- CORS solo para los orígenes de `CORS_ORIGINS`; el rechazo `403` de orígenes no listados protege las escrituras.
- Colecciones: `users` (índice único sobre el nombre en minúsculas), `tasks` (índice por usuario y fecha) y `sessions` (índice TTL que elimina las vencidas).
- El usuario de base de datos de la aplicación solo tiene lectura y escritura sobre su base.

## Operación

- **Health check:** `GET /api/health` responde `200` si la base responde a un ping y `503` si no. Railway lo usa desde `railway.json`.
- **Logs:** una línea JSON por petición (`time`, `method`, `path`, `status`, `ms`), sin cookies ni cuerpos; los errores internos se registran con `console.error`.
- **Rendimiento:** `npm run carga -- https://TU-API.up.railway.app 200 10` mide latencia (p50, p95, p99) y solicitudes por segundo de `/api/health` y de `GET /api/tasks`.

La guía completa de despliegue, respaldo y reversión está en [`docs/despliegue.md`](docs/despliegue.md).
