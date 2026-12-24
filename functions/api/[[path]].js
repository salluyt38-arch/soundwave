// Cloudflare Pages Function: /api/* ko SoundWave Render backend par proxy karo.
// Security: sirf /api/ path, sirf GET/HEAD/POST, cookies/auth headers aage nahi bhejte,
// taaki ye open proxy na bane.
const BACKEND = 'https://soundwave-5y5z.onrender.com';

export async function onRequest(context) {
  const url = new URL(context.request.url);
  if (!url.pathname.startsWith('/api/')) {
    return new Response('Not found', { status: 404 });
  }
  if (!['GET', 'HEAD', 'POST'].includes(context.request.method)) {
    return new Response('Method not allowed', { status: 405 });
  }
  const cl = Number(context.request.headers.get('content-length') || 0);
  if (context.request.method === 'POST' && cl > 10 * 1024 * 1024) {
    return new Response('Payload too large', { status: 413 });
  }
  const headers = new Headers(context.request.headers);
  headers.delete('cookie');
  headers.delete('authorization');
  headers.delete('host');
  const init = {
    method: context.request.method,
    headers,
    redirect: 'follow',
    signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(25000) : undefined
  };
  if (context.request.method === 'POST') {
    init.body = context.request.body;
  }
  const res = await fetch(BACKEND + url.pathname + url.search, init);
  const out = new Headers(res.headers);
  out.delete('access-control-allow-origin');
  out.set('X-Content-Type-Options', 'nosniff');
  return new Response(res.body, { status: res.status, headers: out });
}
