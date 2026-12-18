// Cloudflare Pages Function: /api/* ko SoundWave Render backend par proxy karo.
// Isse soundwaveapp.pages.dev par search/stream same-origin chalta hai,
// browser cross-origin fetch fail nahi hota aur poora gaana bajta hai.
const BACKEND = 'https://soundwave-5y5z.onrender.com';

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const target = BACKEND + url.pathname + url.search;
  const init = {
    method: context.request.method,
    headers: context.request.headers,
    redirect: 'follow',
  };
  if (!['GET', 'HEAD'].includes(context.request.method)) {
    init.body = context.request.body;
  }
  const res = await fetch(target, init);
  const headers = new Headers(res.headers);
  headers.set('Access-Control-Allow-Origin', '*');
  return new Response(res.body, { status: res.status, headers });
}
