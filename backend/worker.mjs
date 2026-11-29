const berlinDay = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit',
});

async function readReceipt(request) {
  if (!request.body || !request.headers.get('Content-Type')?.startsWith('application/json')) return;
  const reader = request.body.getReader();
  let payload = '';
  let size = 0;
  const decoder = new TextDecoder();
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 128) {
        await reader.cancel();
        return;
      }
      payload += decoder.decode(value, { stream: true });
    }
    const data = JSON.parse(payload + decoder.decode());
    if (data && Object.keys(data).length === 1 && typeof data.id === 'string' && /^[a-f0-9]{32}$/.test(data.id)) return data.id;
  } catch {
    return;
  }
}

export async function handleRequest(request, env, now = new Date()) {
  if (new URL(request.url).pathname !== '/rounds') return new Response(null, { status: 404 });
  const origin = request.headers.get('Origin');
  const headers = {
    'Access-Control-Allow-Origin': env.APP_ORIGIN,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Cache-Control': 'no-store',
  };
  if (origin && origin !== env.APP_ORIGIN) return new Response(null, { status: 403 });
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });

  const day = berlinDay.format(now);
  if (request.method === 'GET') {
    const totals = await env.DB.prepare(`
      SELECT COALESCE(SUM(CASE WHEN day = ? THEN rounds ELSE 0 END), 0) AS today,
             COALESCE(SUM(rounds), 0) AS total
      FROM days
    `).bind(day).first();
    return Response.json(totals, { headers });
  }
  if (request.method !== 'POST') return new Response(null, { status: 405, headers });
  if (origin !== env.APP_ORIGIN) return new Response(null, { status: 403, headers });
  const id = await readReceipt(request);
  if (!id) return new Response(null, { status: 400, headers });
  await env.DB.prepare('INSERT OR IGNORE INTO receipts (id, day) VALUES (?, ?)').bind(id, day).run();
  return new Response(null, { status: 204, headers });
}

export default {
  async fetch(request, env) {
    try { return await handleRequest(request, env); }
    catch { return new Response(null, { status: 503 }); }
  },
};
