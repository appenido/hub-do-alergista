// Hub do Alergista • sessão separada da Central. Nunca registrar cookies ou formulários.
const base = 'https://jpdtqtenlivxgjkyizcg.supabase.co';
const key = 'sb_publishable_CzAI8BUm2Po7CfobLlxv8A_NtuTil8j';
const cookie = '__Host-hub_acesso';
const refresh = '__Host-hub_renovacao';
const privateHeaders = {'Cache-Control':'private, no-store','Vary':'Cookie','Referrer-Policy':'no-referrer',
  'X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff'};
const fields = 'nome telefone estudante area outra_area crm uf_crm especialista especialidade possui_rqe rqe cep logradouro numero complemento bairro cidade uf'.split(' ');
const publicPage = /^\/(?:acesso|termos|privacidade|instalar|central-hub|(?:uct|snot22|score|uas7)-paciente)(?:\.html)?\/?$/;
function json(data,status=200) {
  return Response.json(data,{status,headers:privateHeaders});
}
function sessionCookies(res,session) {
  for (const [name,value] of [[cookie,session?.access_token],[refresh,session?.refresh_token]]) {
    res.headers.append('Set-Cookie',name+'='+encodeURIComponent(value||'')+
      '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+(value?43200:0));
  }
  return res;
}
function read(request,name) {
  const item = (request.headers.get('Cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(name+'='));
  return item ? decodeURIComponent(item.slice(name.length+1)) : '';
}
async function call(path,access,body,extra={}) {
  const headers = {apikey:key,'Content-Type':'application/json',...extra};
  if(access) headers.Authorization = 'Bearer '+access;
  return fetch(base+path,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined,
    redirect:'error',signal:AbortSignal.timeout(12000)});
}
async function account(access) {
  if(!access) return null;
  const res = await call('/auth/v1/user',access);
  if([401,403,404].includes(res.status)) return null;
  if(!res.ok) throw Error('auth');
  const user = await res.json();
  return user.id && user.email_confirmed_at && user.email && !user.is_anonymous ? user : null;
}
async function profile(access,user,full=false) {
  const res=await call('/rest/v1/hub_perfis?usuario=eq.'+encodeURIComponent(user.id)+'&select='+(full?'*':'usuario'),access);
  if(!res.ok) throw Error('profile');
  return (await res.json())[0] || null;
}
async function handle({request,next,waitUntil}) {
  const url=new URL(request.url);
  const path=url.pathname;
  const api=path==='/hub-conta';
  if(path==='/' && url.searchParams.has('token_hash')){
    return new Response(null,{status:302,headers:{...privateHeaders,Location:'/acesso'+url.search}});
  }
  // Public pages have independent access rules. Reject SPA fallbacks on static URLs.
  if(publicPage.test(path) || path==='/central-auth') return next();
  if(!api && /\.(?:js|css|json|svg|png|jpe?g|webp|ico|woff2?|mp4|webm|pdf|txt|xml|gif|mjs|webmanifest)$/i.test(path)){
    const asset=await next();
    return /text\/html/i.test(asset.headers.get('Content-Type')||'') ? new Response(null,{status:404}) : asset;
  }
  let data={};
  if(api){
    if(request.method!=='POST' || request.headers.get('Origin')!==url.origin ||
       !/^application\/json(?:;|$)/i.test(request.headers.get('Content-Type')||''))return json({},403);
    const raw=await request.text();
    if(raw.length>16000) return json({},413);
    try{data=JSON.parse(raw);}catch{return json({},400);}
    if(!data||typeof data.action!=='string')return json({},400);
  }
  let access=read(request,cookie);
  if(api && data.action==='sair'){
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
  if(!user)return api?json({},401):request.method==='GET'||request.method==='HEAD'?redirect():json({},401);
  if(api){
    if(data.action==='privacidade'){
      if(!['acesso_correcao','exclusao'].includes(data.tipo))return json({},400);
      const result=await call('/rest/v1/rpc/privacy_submit_request',access,{p_kind:data.tipo});
      return wrap(result.ok?json({ok:true}):json({},503));
    }
    if(data.action==='salvar'){
      if(data.uid!==user.id)return json({},401);
      const row=Object.fromEntries(fields.map(k=>[k,data.perfil?.[k]??null]));
      if(Object.values(row).some(v=>v!==null && !['boolean','string'].includes(typeof v)))return json({},400);
      const res=await call('/rest/v1/hub_perfis?on_conflict=usuario',access,{...row,usuario:user.id},
        {Prefer:'resolution=merge-duplicates,return=minimal'});
      return wrap(res.ok?json({ok:true}):json({},res.status===400?422:503));
    }
    if(!['entrar','estado','perfil'].includes(data.action))return json({},400);
    const full=data.action==='perfil';
    const existing=await profile(access,user,full);
    return wrap(json({completo:!!existing,perfil:full?existing:undefined,email:full?user.email:undefined,id:user.id}));
  }
  if(!await profile(access,user))return wrap(request.method==='GET'?redirect():json({},403));
  const result=await next();
  const res=new Response(result.body,result);
  for (const [name,value] of Object.entries(privateHeaders))res.headers.set(name,value);
  return wrap(res);
}
export async function onRequest(ctx){
  try{return await handle(ctx);}
  catch{return json({erro:'Não foi possível verificar o acesso. Tente novamente.'},503);}
}
