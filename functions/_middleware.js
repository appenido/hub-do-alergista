import {enabled as billingEnabled,accessPaid} from '../lib/hub-billing.mjs';
// Hub do Alergista • sessão separada da Central. Nunca registrar cookies ou formulários.
const base = 'https://jpdtqtenlivxgjkyizcg.supabase.co';
const key = 'sb_publishable_CzAI8BUm2Po7CfobLlxv8A_NtuTil8j';
const cookie = '__Host-hub_acesso';
const refresh = '__Host-hub_renovacao';
const privateHeaders = {'Cache-Control':'private, no-store','Vary':'Cookie','Referrer-Policy':'no-referrer',
  'X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff'};
const fields = 'nome telefone estudante area outra_area crm uf_crm especialista especialidade possui_rqe rqe cep logradouro numero complemento bairro cidade uf'.split(' ');
const publicPage = /^\/(?:acesso|termos|privacidade|instalar|(?:uct|snot22|score|uas7)-paciente)(?:\.html)?$/;
// A Central tem autenticação própria; somente a interface sem dados e o endpoint que valida o papel de administrador ficam acessíveis antes do login.
const centralAssets = new Set(['/central-hub.js','/central-hub.css','/central-home.js','/central-inteligencia.js','/central-saude.js','/central-cadastros.js','/central-cadastros.css']);
const publicAssets = new Set(['/acesso.css','/acesso.js','/sw.js','/logo-premium-192.png','/logo-premium-512.webp','/assinatura.js',
  '/assets/logo-hub.webp','/desktop-universal.css','/hub-i18n.css','/hub-i18n.js','/scores-qr-data.js',
  '/scores-qr-common.js','/scores-qr-paciente.js','/uas7-diario.css','/uas7-paciente.js','/manifest.json','/manifest.webmanifest']);
// Reutiliza a validação por até 30 segundos apenas para arquivos estáticos da mesma sessão.
const recent=new Map();
async function cacheKey(value){
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));
  return Array.from(new Uint8Array(hash)).join('.');
}
async function remember(access){
  try{
    const payload=access.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');
    const expiry=Number(JSON.parse(atob(payload)).exp)*1000;
    if(!(expiry>Date.now()))return;
    if(recent.size>=256)recent.clear();
    recent.set(await cacheKey(access),Math.min(expiry,Date.now()+30000));
  }catch{}
}
async function protectedContent(next){
  const result=await next();
  const res=new Response(result.body,result);
  for(const [name,value] of Object.entries(privateHeaders))res.headers.set(name,value);
  return res;
}
function json(data,status=200) {
  return Response.json(data,{status,headers:privateHeaders});
}
function sessionCookies(res,session) {
  for (const [name,value] of [[cookie,session?.access_token],[refresh,session?.refresh_token]]) {
    res.headers.append('Set-Cookie',name+'='+encodeURIComponent(value||'')+
      '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+(value?43200:0));
  }
  res.headers.append("Set-Cookie","__Host-hub=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax");
  return res;
}
function read(request,name) {
  const item = (request.headers.get('Cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(name+'='));
  try{return item ? decodeURIComponent(item.slice(name.length+1)) : '';}catch{return '';}
}
async function call(path,access,body,extra={}) {
  const headers = {apikey:key,'Content-Type':'application/json',...extra};
  if(access) headers.Authorization = 'Bearer '+access;
  // Pages Functions aceita redirecionamento manual. Nunca encaminhar credenciais a outro destino.
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),12000);
  try{
    const response=await fetch(base+path,{method:body?'POST':'GET',headers,
      body:body?JSON.stringify(body):undefined,redirect:'manual',signal:controller.signal});
    if(response.status>=300 && response.status<400)throw Error('redirect');
    return response;
  }finally{clearTimeout(timer);}
}
async function account(access) {
  if(!access) return null;
  const res = await call('/auth/v1/user',access);
  if([401,403,404].includes(res.status)) return null;
  if(!res.ok) throw Error('auth');
  const user = await res.json();
  return user.id && user.email_confirmed_at && user.email && !user.is_anonymous ? user : null;
}
function completeProfile(p) {
  if(!p)return false;
  const required=['nome','telefone','area','cep','logradouro','numero','bairro','cidade','uf'];
  if(!required.every(k=>typeof p[k]==='string'&&p[k].trim().length>0))return false;
  if(typeof p.estudante!=='boolean')return false;
  if(p.area==='Outra'&&!(p.outra_area||'').trim())return false;
  if(!p.estudante&&typeof p.especialista!=='boolean')return false;
  if(p.especialista&&!(p.especialidade||'').trim())return false;
  if(!p.estudante&&p.area==='Medicina'&&(!p.crm||!p.uf_crm||typeof p.possui_rqe!=='boolean'||(p.possui_rqe&&!p.rqe)))return false;
  return true;
}
async function profile(access,user,full=false) {
  const res=await call('/rest/v1/hub_perfis?usuario=eq.'+encodeURIComponent(user.id)+'&select='+(full?'*':fields.join(',')),access);
  if(!res.ok) throw Error('profile');
  return (await res.json())[0] || null;
}
function sameOrigin(request,url){
  const origin=request.headers.get('Origin'),site=request.headers.get('Sec-Fetch-Site');
  // Referrer-Policy: no-referrer pode produzir Origin: null em POSTs da própria página.
  // Fetch Metadata é definido pelo navegador, e não pode ser forjado por JS de outra origem.
  if(site && site!=='same-origin')return false;
  return origin===url.origin || ((!origin||origin==='null')&&site==='same-origin');
}
async function billingAllowed(access,user){
 const [subs,roles]=await Promise.all([call('/rest/v1/hub_subscriptions?user_id=eq.'+encodeURIComponent(user.id)+'&select=plan_code,status,current_period_ends_at',access),call('/rest/v1/hub_admin_roles?user_id=eq.'+encodeURIComponent(user.id)+'&select=user_id',access)]);
 if(!subs.ok||!roles.ok)throw Error('billing');
 return (await roles.json()).some(r=>r.user_id===user.id)||accessPaid((await subs.json())[0]);
}
// Temporary one-time handoff: no secrets in the response or repo.
const BILLING_EDGE=base+'/functions/v1/hub-billing';
async function billingEdge(route,jwt,body){
 return fetch(BILLING_EDGE+'/'+route,{method:'POST',headers:{apikey:key,Authorization:'Bearer '+jwt,'Content-Type':'application/json'},body:JSON.stringify(body),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(25000)});
}
async function billingBootstrap(request,env){
 if(request.method!=='POST'||new URL(request.url).origin!=='https://hubdoalergista.pages.dev')return json({},403);
 const token=request.headers.get('x-hub-setup-token')||'';
 if(!/^[a-f0-9]{64}$/.test(token))return json({},401);
 let digest;
 try{digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),b=>b.toString(16).padStart(2,'0')).join('');}catch{return json({stage:'digest'},503);}
 if(digest!=='2ac9bedee3ab8c38048e7fe79d2f5acb19a624952578eb54464ce3c6c07a373a')return json({},401);
 if(!env.ASAAS_API_KEY)return json({ok:false,stage:'missing_cloudflare_secret'},503);
 const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),45000);
 try{
 const res=await fetch(BILLING_EDGE+'/bootstrap',{method:'POST',headers:{'x-hub-setup-token':token,'apikey':key,'Content-Type':'application/json'},body:JSON.stringify({key:env.ASAAS_API_KEY}),redirect:'manual',signal:controller.signal});
 const d=await res.json().catch(()=>({}));
 return json({ok:d.ok===true,stage:d.stage||'edge_response',ready:d.ready===true,providerStatus:d.providerStatus||null,edgeStatus:res.status},res.status);
 }catch{return json({ok:false,stage:'server_transport'},503);}finally{clearTimeout(timer);}
}

async function handle({request,next,waitUntil,env={}}) {
  const url=new URL(request.url);
  const path=url.pathname;
  const api=path==='/hub-conta';
  const subscriptionPage=/^\/assinatura(?:\.html)?$/.test(path);
  if(path==='/hub-billing-bootstrap')return billingBootstrap(request,env);
  if(path==='/asaas-webhook')return json({},410);
  if(path==='/hub-billing-admin'){
   if(request.method!=='POST'||!sameOrigin(request,url))return json({},403);
   const jwt=(request.headers.get('Authorization')||'').replace(/^Bearer /,'');
   const user=await account(jwt);if(!user)return json({},401);
   const roles=await call('/rest/v1/hub_admin_roles?select=user_id&user_id=eq.'+encodeURIComponent(user.id),jwt);
   if(!roles.ok||!(await roles.json()).some(r=>r.user_id===user.id))return json({},403);
   return billingEdge('setup',jwt,{});
  }
  if(path==='/' && url.searchParams.has('token_hash')){
    return new Response(null,{status:302,headers:{...privateHeaders,Location:'/acesso'+url.search}});
  }
  if(publicPage.test(path))return next();
  if(path==='/central-auth')return next(); // O endpoint aplica sua própria proteção CSRF e autorização de administrador.
  if(/^\/central-hub(?:\.html)?$/.test(path)){
    if(!['GET','HEAD'].includes(request.method))return json({},405);
    return protectedContent(next);
  }
  if(publicAssets.has(path)||centralAssets.has(path)){
    const asset=await next();
    return /text\/html/i.test(asset.headers.get('Content-Type')||'')?new Response(null,{status:404}):asset;
  }
  const assetRequest=request.method==='GET' && /\.(?:js|css|json|svg|png|jpe?g|webp|ico|woff2?|mp4|webm|pdf|gif)$/i.test(path);
  let data={};
  if(api){
    if(request.method!=='POST' || !sameOrigin(request,url) ||
       !/^application\/json(?:;|$)/i.test(request.headers.get('Content-Type')||''))return json({},403);
    const raw=await request.text();
    if(raw.length>16000) return json({},413);
    try{data=JSON.parse(raw);}catch{return json({},400);}
    if(!data||typeof data.action!=='string')return json({},400);
  }
  let access=read(request,cookie);
  if(assetRequest&&access&&recent.get(await cacheKey(access))>Date.now())return protectedContent(next);
  if(api && data.action==='sair'){
    if(access)recent.delete(await cacheKey(access));
    if(access)waitUntil(call('/auth/v1/logout?scope=local',access,{}).catch(()=>{}));
    return sessionCookies(json({ok:true}),null);
  }
  let session=null;
  if(api && data.action==='entrar'){
    if(typeof data.access_token!=='string'||typeof data.refresh_token!=='string'||!data.refresh_token)return json({},400);
    session=data;
    access=data.access_token;
  }
  let user=await account(access);
  if(!user && !session && read(request,refresh)){
    const res=await call('/auth/v1/token?grant_type=refresh_token','',{refresh_token:read(request,refresh)});
    if(res.ok){
      session=await res.json();
      access=session.access_token;
      user=await account(access);
    } else if(res.status>=500 || res.status===429)throw Error('refresh');
  }
  const wrap=res=>session?sessionCookies(res,session):res;
  const redirect=()=>new Response(null,{status:302,headers:{...privateHeaders,Location:'/acesso'}});
  if(!user)return api||assetRequest?json({},401):request.method==='GET'||request.method==='HEAD'?redirect():json({},401);
  if(api){
    if(['billing-status','billing-start','billing-sync','billing-cancel'].includes(data.action)){
      if(!completeProfile(await profile(access,user)))return wrap(json({erro:'Conclua seu cadastro.'},403));
      return wrap(await billingEdge('action',access,{action:data.action,consent:data.consent}));
    }
    if(data.action==='privacidade'){
      if(!['acesso_correcao','exclusao'].includes(data.tipo))return json({},400);
      const result=await call('/rest/v1/rpc/privacy_submit_request',access,{p_kind:data.tipo});
      return wrap(result.ok?json({ok:true}):json({},503));
    }
    if(data.action==='salvar'){
      if(data.uid!==user.id)return json({},401);
      const row=Object.fromEntries(fields.map(k=>[k,data.perfil?.[k]??null]));
      if(Object.values(row).some(v=>v!==null && !['boolean','string'].includes(typeof v)))return json({},400);
      if(!completeProfile(row))return wrap(json({erro:'Preencha todos os dados obrigatórios.'},422));
      const res=await call('/rest/v1/hub_perfis?on_conflict=usuario',access,{...row,usuario:user.id},
        {Prefer:'resolution=merge-duplicates,return=minimal'});
      return wrap(res.ok?json({ok:true}):json({},res.status===400?422:503));
    }
    if(!['entrar','estado','perfil'].includes(data.action))return json({},400);
    const full=data.action==='perfil';
    const existing=await profile(access,user,full);
    const completo=completeProfile(existing);
    const assinaturaNecessaria=completo&&billingEnabled(env)&&!await billingAllowed(access,user);
    return wrap(json({completo,assinaturaNecessaria,perfil:full?existing:undefined,email:full?user.email:undefined,id:user.id}));
  }
  if(!completeProfile(await profile(access,user)))return wrap(request.method==='GET'?redirect():json({},403));
  if(subscriptionPage&&['GET','HEAD'].includes(request.method))return wrap(await protectedContent(next));
  if(billingEnabled(env)&&!await billingAllowed(access,user))return wrap(!assetRequest&&['GET','HEAD'].includes(request.method)?new Response(null,{status:302,headers:{...privateHeaders,Location:'/assinatura'}}):json({},403));
  await remember(access);
  return wrap(await protectedContent(next));
}
export async function onRequest(ctx){
  try{return await handle(ctx);}
  catch{return json({erro:'Não foi possível verificar o acesso. Tente novamente.'},503);}
}
