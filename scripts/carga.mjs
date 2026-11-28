// Prueba de carga sencilla (sin dependencias). Uso:
//   node scripts/carga.mjs https://TU-API.up.railway.app [solicitudes] [concurrencia]
// Mide latencia (p50, p95, p99) y solicitudes por segundo de /api/health y de GET /api/tasks con sesión.
const [base, total = '200', conc = '10'] = process.argv.slice(2);
if (!base) { console.error('Indica la URL base de la API.'); process.exit(1); }
const requests = Number(total), concurrency = Number(conc);

async function measure(name, makeRequest) {
  const times = []; let errors = 0, next = 0;
  const start = performance.now();
  await Promise.all(Array.from({ length: concurrency }, async () => {
    while (next++ < requests) {
      const t0 = performance.now();
      try { const r = await makeRequest(); if (!r.ok) errors++; await r.arrayBuffer(); } catch { errors++; }
      times.push(performance.now() - t0);
    }
  }));
  const seconds = (performance.now() - start) / 1000;
  times.sort((a, b) => a - b);
  const q = p => times[Math.min(times.length - 1, Math.floor(times.length * p))].toFixed(1);
  console.log(`${name}: ${times.length} solicitudes, ${(times.length / seconds).toFixed(1)} req/s, p50 ${q(.5)} ms, p95 ${q(.95)} ms, p99 ${q(.99)} ms, errores ${errors}`);
}

await measure('GET /api/health', () => fetch(`${base}/api/health`));

const user = `carga_${Date.now().toString(36)}`;
const reg = await fetch(`${base}/api/auth/register`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: user, password: 'prueba-de-carga-123' }) });
if (!reg.ok) { console.error('No se pudo registrar el usuario de prueba:', reg.status); process.exit(1); }
const cookie = reg.headers.get('set-cookie').split(';')[0];
await fetch(`${base}/api/tasks`, { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: JSON.stringify({ title: 'Tarea de carga' }) });
await measure('GET /api/tasks (con sesión)', () => fetch(`${base}/api/tasks`, { headers: { Cookie: cookie } }));
