import {membership,splitCookies} from '../lib/hub-session.mjs';

const publicPages = ['conta-preview','conta-piloto-termos','conheca','instalar','termos','privacidade',
  'score-paciente','uas7-paciente','snot22-paciente','uct-paciente','central-hub'];
const publicPaths = new Set([
  ...publicPages.flatMap(name => ['/'+name, '/'+name+'.html']),
  '/firebase-account-ui.mjs','/firebase-hub-account.mjs','/lib/hub-config.mjs',
  '/logo-premium-192.png','/logo-premium-512.webp','/favicon-32.png','/apple-touch-icon.png','/manifest.json',
  '/desktop-universal.css','/hub-i18n.css','/hub-i18n.js','/data/public-en.json','/data/public-es.json',
  '/scores-qr-common.js','/scores-qr-paciente.js','/scores-qr-data.js','/uas7-paciente.js','/uas7-diario.css',
  '/assets/logo-hub.webp','/assets/scores.webp','/assets/home.webp','/assets/biologicos.webp',
  '/assets/video-poster.webp','/assets/hub-demonstracao.mp4',
  '/central-hub.css','/central-hub.js','/central-inteligencia.js','/central-saude.js','/central-home.js'
]);
const independentFunctions = new Set(['/hub-session','/central-auth','/central-firebase-report']);
const cacheHeaders = {'Cache-Control':'private, no-store', 'Referrer-Policy':'no-referrer', 'Vary':'Cookie'};

// Nas instalações existentes, ativar um worker sem cache de conteúdo profissional.
const worker = `self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const name of await caches.keys()) if(name.startsWith('hub-alergista-')) await caches.delete(name);
  await self.clients.claim();
})()));`;

export async function onRequest({request,next}) {
  const url = new URL(request.url);
  const read = request.method === 'GET' || request.method === 'HEAD';
  if (read && url.pathname === '/sw.js')
    return new Response(request.method === 'HEAD' ? null : worker,{headers:{...cacheHeaders,'Content-Type':'application/javascript'}});
  const {token,others} = splitCookies(request);
  function forward(){
    if(!request.headers.get('Cookie')?.includes('__Host-hub_access='))return next();
    const headers=new Headers(request.headers);
    if(others)headers.set('Cookie',others);else headers.delete('Cookie');
    return next(new Request(request,{headers}));
  }
  if (independentFunctions.has(url.pathname) || (read && publicPaths.has(url.pathname))) return forward();
  let allowed;
  try { allowed = await membership(token); }
  catch { return new Response('Área profissional temporariamente indisponível.',{status:503,headers:cacheHeaders}); }
  if (allowed) {
    const original = await forward();
    const response = new Response(original.body,original);
    response.headers.set('Cache-Control','private, no-store');
    response.headers.append('Vary','Cookie');
    return response;
  }
  if (read && (request.headers.get('Sec-Fetch-Mode') === 'navigate' || request.headers.get('Accept')?.includes('text/html'))) {
    return new Response(null,{status:303,headers:{...cacheHeaders, Location:'/conta-preview?entrar=1'}});
  }
  return new Response(null,{status:401,headers:cacheHeaders});
}
