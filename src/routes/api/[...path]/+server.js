const API = 'http://127.0.0.1:3101';
async function proxy({ request, params }) {
  const headers = new Headers();
  const contentType = request.headers.get('content-type');
  const cookie = request.headers.get('cookie');
  if (contentType) headers.set('content-type', contentType);
  if (cookie) headers.set('cookie', cookie);
  headers.set('x-forwarded-host', request.headers.get('x-forwarded-host') || request.headers.get('host') || '');
  headers.set('x-forwarded-proto', request.headers.get('x-forwarded-proto') || new URL(request.url).protocol.replace(':', ''));
  // The legacy API checks same-origin POST requests; this internal origin matches its host.
  headers.set('origin', API);
  const method = request.method.toUpperCase();
  const body = ['GET', 'HEAD'].includes(method) ? undefined : await request.arrayBuffer();
  const upstream = await fetch(`${API}/api/${params.path}`, { method, headers, body });
  const out = new Headers();
  for (const name of ['content-type', 'cache-control']) {
    const value = upstream.headers.get(name);
    if (value) out.set(name, value);
  }
  for (const value of upstream.headers.getSetCookie?.() || []) out.append('set-cookie', value);
  return new Response(await upstream.arrayBuffer(), { status: upstream.status, headers: out });
}
export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
