import { randomBytes } from 'node:crypto';
import { createApp } from './app.js';

const production = process.env.NODE_ENV === 'production';
let sessionSecret = process.env.SESSION_SECRET;
if (!sessionSecret) {
  if (production) throw new Error('Configura SESSION_SECRET (mínimo 32 caracteres) en producción.');
  sessionSecret = randomBytes(48).toString('hex');
  console.warn('SESSION_SECRET no definida: se usa una clave temporal y las sesiones no sobrevivirán a un reinicio.');
}
const host = process.env.HOST || (production ? '0.0.0.0' : '127.0.0.1');
const port = Number(process.env.PORT || 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT debe estar entre 1 y 65535.');
const corsOrigins = (process.env.CORS_ORIGINS || '').split(',').map(origin => origin.trim()).filter(Boolean);

const runtime = await createApp({
  mongoUri: process.env.MONGODB_URI,
  dbName: process.env.MONGODB_DB || 'tareas',
  sessionSecret,
  production,
  trustProxy: process.env.TRUST_PROXY === '1',
  corsOrigins,
  cookieSameSite: process.env.COOKIE_SAMESITE || 'strict',
  requestLog: process.env.LOG_REQUESTS !== '0',
});
const server = runtime.app.listen(port, host, () => {
  console.log(`API de tareas escuchando en ${host}:${port} (producción: ${production}, orígenes permitidos: ${corsOrigins.length})`);
});
server.on('error', async error => { console.error('No se pudo iniciar el servidor:', error.message); await runtime.close(); process.exitCode = 1; });
let stopping = false;
function stop() {
  if (stopping) return;
  stopping = true;
  runtime.closeStreams();
  server.close(() => runtime.close());
  server.closeIdleConnections();
  const timeout = setTimeout(() => { server.closeAllConnections(); }, 5000);
  timeout.unref();
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
