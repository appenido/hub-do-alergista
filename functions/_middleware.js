const SB='https://jpdtqtenlivxgjkyizcg.supabase.co';
const KEY='sb_publishable_CzAI8BUm2Po7CfobLlxv8A_NtuTil8j';
const cookie='__Host-hub';
const openPaths=new Set(['/privacidade','/privacidade.html','/sw.js','/lgpd-runtime.js','/logo-premium-192.png','/assets/logo-hub.webp','/desktop-universal.css','/hub-i18n.css','/hub-i18n.js','/scores-qr-data.js','/scores-qr-common.js','/scores-qr-paciente.js','/uas7-diario.css','/uas7-paciente.js','/manifest.json','/manifest.webmanifest']);
for(const id of ['score','uas7','uct','snot22']){
  openPaths.add('/'+id+'-paciente');
  openPaths.add('/'+id+'-paciente.html');
}
const login=`<!doctype html><html lang="pt-BR" data-login><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Entrar | Hub do Alergista</title><style>*{box-sizing:border-box}body{background:#eff5fa}#contaHub::backdrop{background:#eff5fa}</style></head><body><div hidden id="page-mais"><div id="hubContaSlot"></div></div><noscript>Ative o JavaScript para entrar.</noscript><script>var CATEGORIA_LABEL = {
  academico:   'Acadêmico(a) de Medicina',
  generalista: 'Médico(a) generalista',
  residente:   'Médico(a) residente',
  especialista:'Médico(a) especialista',
  alergista:   'Médico(a) alergista e imunologista'
}</script><script src="/lgpd-runtime.js?v=20261228"></script></body></html>`;
const headers={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff'};
function session(value,age){
  return new Response(null,{status:204,headers:{...headers,'Set-Cookie':cookie+'='+value+'; Path=/; Max-Age='+age+'; Secure; HttpOnly; SameSite=Lax'}});
}
const recent=new Map();
async function valid(jwt){
  if(!jwt||jwt.length>3800||!/^[-\w]+\.[-\w]+\.[-\w]+$/.test(jwt))return false;
  const id=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(jwt));
  const key=Array.from(new Uint8Array(id)).join('.');
  if(recent.get(key)>Date.now())return true;
  try{
    const r=await fetch(SB+'/auth/v1/user',{headers:{apikey:KEY,Authorization:'Bearer '+jwt},redirect:'error'});
    if(!r.ok)return false;
    const user=await r.json();
    if(!user.id||!user.email||user.is_anonymous)return false;
    const part=jwt.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');
    const exp=Number(JSON.parse(atob(part)).exp)*1000;
    if(!(exp>Date.now()))return false;
    if(recent.size>=256)recent.clear();
    recent.set(key,Math.min(exp,Date.now()+30000));
    return true;
  }catch{return false}
}
export async function onRequest({request,next}){
  const url=new URL(request.url),path=url.pathname;
  if(path==='/hub-session'){
    if(request.headers.get('Origin')!==url.origin)return new Response(null,{status:403,headers});
    if(request.method==='DELETE')return session('',0);
    const jwt=(request.headers.get('Authorization')||'').replace(/^Bearer /,'');
    if(request.method==='POST'&&await valid(jwt))return session(jwt,3600);
    return new Response(null,{status:401,headers});
  }
  if(openPaths.has(path))return next();
  const jwt=(request.headers.get('Cookie')||'').split(/;\s*/).find(x=>x.startsWith(cookie+'='))?.slice(cookie.length+1);
  if(!await valid(jwt)){
    if(request.method==='GET'&&(path==='/'||path==='/index.html'||request.headers.get('Sec-Fetch-Dest')==='document')){
      return new Response(login,{headers:{...headers,'Content-Type':'text/html; charset=utf-8'}});
    }
    return new Response(null,{status:401,headers});
  }
  const original=await next();
  const response=new Response(original.body,original);
  for(const [k,v] of Object.entries(headers))response.headers.set(k,v);
  return response;
}