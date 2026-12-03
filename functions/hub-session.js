import {cookie, membership} from '../lib/hub-session.mjs';

export async function onRequest({request}) {
  const headers = new Headers({'Cache-Control':'private, no-store', 'Referrer-Policy':'no-referrer'});
  const reply = (message, status) => new Response(message, {status, headers});
  const origin = new URL(request.url).origin;
  if (!['POST','DELETE'].includes(request.method)) {
    headers.set('Allow','POST, DELETE');
    return reply(null,405);
  }
  if (request.headers.get('Origin') !== origin) return reply(null,403);
  if (request.method === 'DELETE') {
    headers.set('Set-Cookie',cookie('',0));
    return reply(null,204);
  }
  headers.set('Set-Cookie',cookie('',0));
  const token = /^Bearer ([\w.-]{40,6000})$/.exec(request.headers.get('Authorization') || '')?.[1];
  if (!token) return reply(null,401);
  try {
    const expires = await membership(token);
    if (!expires) return reply(null,403);
    headers.set('Set-Cookie',cookie(token, Math.max(0, expires-Math.floor(Date.now()/1000))));
    return reply(null,204);
  } catch {
    return reply('Acesso temporariamente indisponível.',503);
  }
}
