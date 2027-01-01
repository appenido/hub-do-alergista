// Hub billing: server-side Asaas key, explicit authentication for every route.
import {billingAction,handleWebhook,setupWebhook,testCheckout} from './hub-billing.mjs';
const SB='https://jpdtqtenlivxgjkyizcg.supabase.co', WEBHOOK=SB+'/functions/v1/hub-billing/webhook';
const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'', pub=Deno.env.get('SUPABASE_ANON_KEY')||'sb_publishable_CzAI8BUm2Po7CfobLlxv8A_NtuTil8j';
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
async function call(path,method='GET',body=undefined,jwt=service){
 const r=await fetch(SB+path,{method,headers:{apikey:jwt===service?service:pub,Authorization:'Bearer '+jwt,'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)}),redirect:'error',signal:AbortSignal.timeout(15000)});
 if(!r.ok)throw new Error('upstream');return r.status===204?null:r.json();
}
const rpc=(name,body={})=>call('/rest/v1/rpc/'+name,'POST',body);
function context(c){return {ASAAS_API_KEY:c.key||Deno.env.get('ASAAS_API_KEY')||'',SUPABASE_SERVICE_ROLE_KEY:service,HUB_BILLING_ENABLED:c.ready&&c.enabled?'true':'false',HUB_WEBHOOK_URL:WEBHOOK};}
async function authorize(req){const token=req.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];if(!token||token===service)return null;try{const u=await call('/auth/v1/user','GET',undefined,token);return u?.id&&u.email_confirmed_at&&!u.is_anonymous?u:null;}catch{return null;}}
async function isAdmin(u){return !!u&&(await call('/rest/v1/hub_admin_roles?select=user_id&user_id=eq.'+encodeURIComponent(u.id))).length===1;}
async function setup(req,u){
 const reservation=await rpc('hub_billing_begin_setup');
 if(reservation==='ready')return json({ok:true,enabled:true});
 if(reservation!=='new')return json({erro:'Configuração já em andamento. Atualize a Central.'},409);
 let completed=false;
 try{
  let c=await rpc('hub_billing_server_credentials');
  if(!c.key){
   const raw=await req.text();if(raw.length>4096)return json({},413);
   const d=raw?JSON.parse(raw):{};
   const key=Deno.env.get('ASAAS_API_KEY')||d.serverKey;
   if(typeof key!=='string'||key.length<16||key.length>2048)return json({erro:'O segredo ASAAS_API_KEY não foi localizado. Confirme seu nome e ambiente no servidor.',stage:'missing_key'},503);
   const probe=await fetch('https://api.asaas.com/v3/webhooks?limit=1',{headers:{access_token:key,'User-Agent':'Hub-do-Alergista/1.0'},redirect:'error',signal:AbortSignal.timeout(12000)});
   if(!probe.ok)return json({erro:'O Asaas não aceitou a credencial ou as permissões.',providerStatus:probe.status,stage:'asaas_key'},502);
   await probe.body?.cancel();
   if(!await rpc('hub_billing_store_key',{p_key:key}))return json({erro:'Não foi possível armazenar a chave com segurança.'},503);
   c=await rpc('hub_billing_server_credentials');
  }
  if(!c.key)return json({erro:'Credencial não disponível no servidor.'},503);
  const env=context(c);
  const result=await setupWebhook(env,u.email);
  const data=await result.json();
  if(!result.ok)return json({erro:data.erro||'Falha no webhook.',providerStatus:data.providerStatus||null},result.status);
  // Sem pagador, cartão ou cobrança real: somente criação e cancelamento de checkout.
  const qa=await testCheckout(env);
  if(!qa.ok)return json({erro:'O Asaas não concluiu o teste de criação e cancelamento do checkout. Assinaturas continuam desativadas.',stage:qa.stage,providerStatus:qa.providerStatus},502);
  if(!await rpc('hub_billing_finish_setup'))return json({erro:'Não foi possível ativar o plano.'},503);
  completed=true;
  return json({ok:true,enabled:true,checkoutTest:true});
 }finally{if(!completed)try{await rpc('hub_billing_mark_ready',{p_ready:false});}catch{}}
}
Deno.serve(async req=>{
 try{
 const route=new URL(req.url).pathname.split('/').filter(Boolean).at(-1);
 if(req.method!=='POST')return json({},405);
 if(!service)return json({},503);
 if(route==='webhook'){
  const c=await rpc('hub_billing_server_credentials');
  return handleWebhook(req,context(c));
 }
 if(!['setup','action'].includes(route))return json({},404);
 const u=await authorize(req);if(!u)return json({},401);
 if(route==='setup'){if(!await isAdmin(u))return json({},403);return setup(req,u);}
 const c=await rpc('hub_billing_server_credentials');
 const profiles=await call('/rest/v1/hub_perfis?usuario=eq.'+encodeURIComponent(u.id)+'&select=usuario&limit=1');
 if(!profiles.length)return json({erro:'Conclua seu cadastro.'},403);
 const raw=await req.text();if(raw.length>1000)return json({},413);
 const d=JSON.parse(raw);if(!['billing-status','billing-sync','billing-start','billing-cancel'].includes(d.action))return json({},400);
 return billingAction(context(c),u,d.action,d.consent);
 }catch{return json({erro:'Serviço de assinatura temporariamente indisponível.'},503);}
});