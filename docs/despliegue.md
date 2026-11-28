# Guía de despliegue: Atlas, Railway y Netlify

Orden recomendado: base de datos, API y front-end. Ningún secreto se guarda en el repositorio.

## 1. MongoDB Atlas

1. Crea un proyecto y un clúster gratuito.
2. **Database Access → Add New Database User:** autenticación por contraseña, contraseña generada y privilegio **Read and write to a specific database** limitado a `tareas`. No uses un rol de administrador. La API crea sus propios índices con este permiso.
3. **Network Access:** Railway no ofrece una IP fija en este plan, por lo que hay que permitir `0.0.0.0/0`. Es un riesgo aceptado y documentado: lo compensan la contraseña larga, el usuario de mínimo privilegio y que Atlas exige TLS.
4. **Connect → Drivers:** copia la cadena `mongodb+srv://...` y sustituye usuario y contraseña. Guárdala solo en Railway.
5. **Respaldo:** revisa en la consola de Atlas si tu clúster ofrece respaldos. Si no, usa `mongodump` desde tu computador, sin subir el archivo al repositorio:

```sh
mongodump --uri "$MONGODB_URI" --db tareas --out respaldo-$(date +%F)
# Restaurar: mongorestore --uri "$MONGODB_URI" --db tareas respaldo-AAAA-MM-DD/tareas
```

## 2. Railway (API)

1. **New Project → Deploy from GitHub repo**, elige el repositorio de la API y la rama `despliegue`.
2. **Variables**, en el panel de Railway:

| Variable | Valor |
| --- | --- |
| `MONGODB_URI` | Cadena de Atlas |
| `MONGODB_DB` | `tareas` |
| `SESSION_SECRET` | 48 o más caracteres aleatorios (`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`) |
| `NODE_ENV` | `production` |
| `TRUST_PROXY` | `1` |
| `COOKIE_SAMESITE` | `none` |
| `CORS_ORIGINS` | URL de Netlify, por ejemplo `https://tu-sitio.netlify.app` (se completa en el paso 3) |

3. **Settings → Networking → Generate Domain** para obtener la URL HTTPS. El health check (`/api/health`) y la política de reinicio vienen de `railway.json`.
4. Comprueba `https://TU-API.up.railway.app/api/health`: debe responder `{"data":{"status":"ok"}}`.

## 3. Netlify (front-end)

1. **Add new site → Import from Git** con el repositorio `Tareas`. El build (`npm run build`, carpeta `dist`) viene de `netlify.toml`.
2. **Site configuration → Environment variables:** `VITE_API_URL=https://TU-API.up.railway.app/api`.
3. Despliega, copia la URL del sitio y colócala en `CORS_ORIGINS` de Railway (sin barra final); Railway se vuelve a desplegar solo.

## 4. Verificación

- Registro, inicio de sesión y CRUD desde la URL de Netlify.
- En las herramientas del navegador, la cookie `tasks.sid` debe ser `Secure`, `HttpOnly` y `SameSite=None`.
- Dos pestañas: los cambios se reflejan por SSE.
- `npm run carga -- https://TU-API.up.railway.app 200 10` para las métricas de la API y Lighthouse sobre la URL de Netlify para las del front.

## 5. Flujo de pruebas, build y despliegue

Un push a `despliegue` ejecuta GitHub Actions (`check` y pruebas con MongoDB). En Railway, activa **Wait for CI** para que solo se despliegue si pasa. Netlify construye el front en cada push.

## 6. Reversión

- **API:** en Railway, **Deployments**, elige un despliegue anterior y usa **Rollback**; o `git revert` del commit problemático y push.
- **Front:** en Netlify, **Deploys**, abre un despliegue anterior y pulsa **Publish deploy**.
- **Datos:** restaura con `mongorestore` el último respaldo.

## 7. Límites conocidos

- Safari y otros navegadores que bloquean cookies de terceros pueden impedir el inicio de sesión entre dominios distintos. La solución sería servir front y API bajo un mismo dominio.
- Con varias réplicas, los eventos SSE solo llegan a los clientes conectados a la misma réplica.
- En el plan gratuito de Railway el servicio puede dormirse y el crédito mensual es limitado.
