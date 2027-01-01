// Hub Premium • Asaas Checkout. No card data or API credentials reach the browser.
const SB='https://jpdtqtenlivxgjkyizcg.supabase.co';
const ASAAS='https://api.asaas.com/v3';
const SITE='https://hubdoalergista.pages.dev';
export const PRICE=29.90;
const validId=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,150}$/.test(x);
const paidStatuses=new Set(['CONFIRMED','RECEIVED']);
const EVENTS=['CHECKOUT_PAID','CHECKOUT_CANCELED','CHECKOUT_EXPIRED','PAYMENT_CREATED','PAYMENT_CONFIRMED','PAYMENT_RECEIVED','PAYMENT_OVERDUE','PAYMENT_REFUNDED','PAYMENT_PARTIALLY_REFUNDED','PAYMENT_DELETED','PAYMENT_CHARGEBACK_REQUESTED','PAYMENT_CHARGEBACK_DISPUTE','PAYMENT_AWAITING_CHARGEBACK_REVERSAL','SUBSCRIPTION_CREATED','SUBSCRIPTION_UPDATED','SUBSCRIPTION_DELETED','SUBSCRIPTION_INACTIVATED'];
export const enabled=env=>env?.HUB_BILLING_ENABLED==='true';
const configured=env=>!!(env?.ASAAS_API_KEY&&env?.SUPABASE_SERVICE_ROLE_KEY);
const out=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
class RemoteError extends Error{constructor(status){super('Serviço de pagamento indisponível.');this.status=status;}}
async function remote(base,path,key,headers,method='GET',body){
 const res=await fetch(base+path,{method,headers:{...headers,'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)}),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000)});
 if(!res.ok)throw new RemoteError(res.status);
 return res.status===204?null:res.json();
}
const asaas=(env,path,method,body)=>remote(ASAAS,path,env.ASAAS_API_KEY,{access_token:env.ASAAS_API_KEY,'User-Agent':'Hub-do-Alergista/1.0'},method,body);
function db(env,path,method,body,extra={}){
 const key=env.SUPABASE_SERVICE_ROLE_KEY;
 if(!key)throw new RemoteError(503);
 return remote(SB+'/rest/v1',path,key,{apikey:key,...(key.startsWith('eyJ')?{Authorization:'Bearer '+key}:{}),...extra},method,body);
}
async function rows(env,filter){return db(env,'/hub_subscriptions?'+filter+'&limit=2');}
async function one(env,field,value){
 if(!['user_id','provider_checkout_id','provider_subscription_id'].includes(field)||!validId(value))return null;
 const r=await rows(env,field+'=eq.'+encodeURIComponent(value));
 return r[0]||null;
}
async function patch(env,row,change){
 const p='user_id=eq.'+encodeURIComponent(row.user_id)+'&billing_attempt=eq.'+encodeURIComponent(row.billing_attempt)+'&updated_at=eq.'+encodeURIComponent(row.updated_at);
 const data=await db(env,'/hub_subscriptions?'+p,'PATCH',{...change,updated_at:new Date().toISOString()},{Prefer:'return=representation'});
 if(!Array.isArray(data)||data.length!==1)throw new RemoteError(409);
 return data[0];
}
export function accessPaid(row,now=Date.now()){
 return !!row&&row.plan_code==='mensal'&&['ativo','cancelado'].includes(row.status)&&Date.parse(row.current_period_ends_at)>now;
}
export function nextMonthEnd(date){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date||''))return null;
 const [y,m,d]=date.split('-').map(Number);
 const last=new Date(Date.UTC(y,m+1,0)).getUTCDate();
 const v=new Date(Date.UTC(y,m,Math.min(d,last),3)); // midnight in Brasilia
 return Number.isFinite(+v)?v.toISOString():null;
}
export function entitlement(payments,cancelled=false,now=Date.now()){
 const end=payments.filter(p=>paidStatuses.has(p.status)&&p.billingType==='CREDIT_CARD'&&Math.round(Number(p.value)*100)===2990&&!p.deleted)
 .map(p=>nextMonthEnd(p.dueDate)).filter(Boolean).sort().at(-1)||null;
 return {current_period_ends_at:end,status:cancelled?'cancelado':end&&Date.parse(end)>now?'ativo':'vencido'};
}
export function checkoutPayload(attempt,now=new Date()){
 const date=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
 return {billingTypes:['CREDIT_CARD'],chargeTypes:['RECURRENT'],minutesToExpire:60,externalReference:'hub-'+attempt,
 callback:{successUrl:SITE+'/assinatura?retorno=sucesso',cancelUrl:SITE+'/assinatura?retorno=cancelado',expiredUrl:SITE+'/assinatura?retorno=expirado'},
 items:[{name:'Hub do Alergista Premium',description:'Acesso integral mensal, renovação automática; cancelamento sem fidelidade.',quantity:1,value:PRICE}],
 subscription:{cycle:'MONTHLY',nextDueDate:date}};
}
export function checkoutLink(data){
 if(!validId(data?.id))throw new RemoteError(502);
 const url=new URL(data.link||('https://asaas.com/checkoutSession/show?id='+encodeURIComponent(data.id)));
 if(url.protocol!=='https:'||!['asaas.com','www.asaas.com'].includes(url.hostname)||url.username||url.password)throw new RemoteError(502);
 return url.href;
}
async function list(env,path){
 const result=[];let offset=0;
 for(let i=0;i<20;i++){
  const page=await asaas(env,path+(path.includes('?')?'&':'?')+'limit=100&offset='+offset);
  if(!Array.isArray(page?.data))throw new RemoteError(502);
  result.push(...page.data);
  if(!page.hasMore)return result;
  if(!page.data.length)throw new RemoteError(502);
  offset+=page.data.length;
 }
 throw new RemoteError(502);
}
async function reconcile(env,row){
 if(!row||!row.billing_attempt)return row;
 let sub=row.provider_subscription_id;
 if(!sub&&row.provider_checkout_id){
  const payments=await list(env,'/payments?checkoutSession='+encodeURIComponent(row.provider_checkout_id));
  const ids=[...new Set(payments.filter(p=>validId(p.subscription)).map(p=>p.subscription))];
  if(ids.length>1)throw new RemoteError(409);
  if(!ids.length)return row;
  sub=ids[0];
 }
 if(!validId(sub))return row;
 let remoteSub,removed=false;
 try{remoteSub=await asaas(env,'/subscriptions/'+encodeURIComponent(sub));}
 catch(e){if(e.status!==404)throw e;removed=true;}
 if(remoteSub&&(!['MONTHLY'].includes(remoteSub.cycle)||Math.round(Number(remoteSub.value)*100)!==2990||remoteSub.billingType!=='CREDIT_CARD'))throw new RemoteError(409);
 const payments=(await list(env,'/payments?subscription='+encodeURIComponent(sub))).filter(p=>p.subscription===sub);
 const cancelled=removed||remoteSub?.deleted===true||['INACTIVE','EXPIRED'].includes(remoteSub?.status);
 const state=entitlement(payments,cancelled);
 return patch(env,row,{...state,provider_subscription_id:sub,provider_customer_id:remoteSub?.customer||row.provider_customer_id||null,checkout_state:cancelled?'closed':'settled',checkout_url:null});
}
function summary(row,env){
 return {enabled:enabled(env),ready:configured(env),price:PRICE,status:row?.status||'gratuito',paid:accessPaid(row),until:row?.current_period_ends_at||null,
 pending:!!row&&['creating','open','settled'].includes(row.checkout_state)&&!row.provider_subscription_id,
 hasSubscription:!!row?.provider_subscription_id&&row.status!=='cancelado'};
}
export async function billingAction(env,user,action,consent){
 if(!configured(env))return action==='billing-status'?out(summary(null,env)):out({erro:'Pagamento ainda não configurado.'},503);
 try{
  let row=await one(env,'user_id',user.id);
  if(action==='billing-status')return out(summary(row,env));
  if(action==='billing-sync'){
   if(row)row=await reconcile(env,row);
   return out(summary(row,env));
  }
  if(action==='billing-start'){
   if(!enabled(env))return out({erro:'Assinaturas ainda não habilitadas.'},503);
   if(consent!==true)return out({erro:'Confirme a contratação mensal.'},422);
   // A reserva é atômica. Nunca repetir criação em caso de resposta ambígua.
   const reservation=await db(env,'/rpc/hub_billing_reserve','POST',{p_user:user.id});
   if(reservation.result==='open')return out({url:checkoutLink({id:'existing',link:reservation.url})});
   if(reservation.result!=='new')return out({erro:'Já existe uma assinatura ou checkout pendente. Atualize a situação.'},409);
   row=await one(env,'user_id',user.id);
   if(!row||row.billing_attempt!==reservation.attempt)throw new RemoteError(409);
   let created;
   try{created=await asaas(env,'/checkouts','POST',checkoutPayload(reservation.attempt));}
   catch(e){if([400,401,403,422].includes(e.status))await patch(env,row,{checkout_state:'closed'});throw e;}
   const link=checkoutLink(created);
   await patch(env,row,{provider_checkout_id:created.id,checkout_url:link,checkout_state:'open',checkout_expires_at:new Date(Date.now()+60*60000).toISOString()});
   return out({url:link});
  }
  if(action==='billing-cancel'){
   if(consent!==true)return out({erro:'Confirme o cancelamento da renovação.'},422);
   if(!row?.provider_subscription_id||!validId(row.provider_subscription_id))return out({erro:'Não existe assinatura para cancelar.'},409);
   try{await asaas(env,'/subscriptions/'+encodeURIComponent(row.provider_subscription_id),'DELETE');}
   catch(e){if(e.status!==404)throw e;}
   // Não retira um período pago. O estado é confirmado pelo serviço de pagamento.
   row=await reconcile(env,row);
   return out(summary(row,env));
  }
  return out({},400);
 }catch(e){return out({erro:'Não foi possível concluir a operação. Atualize a situação antes de tentar novamente.'},e.status===409?409:503);}
}
async function webhookToken(env){
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(env.SUPABASE_SERVICE_ROLE_KEY),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const bytes=new Uint8Array(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode('hub-asaas-webhook-v1')));
 return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
}
export function equalToken(a,b){
 if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;
 let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0;
}
export async function handleWebhook(request,env){
 if(request.method!=='POST')return out({},405);
 if(!configured(env))return out({},503);
 if(!equalToken(request.headers.get('asaas-access-token'),await webhookToken(env)))return out({},401);
 try{
  const raw=await request.text();if(raw.length>128000)return out({},413);
  const e=JSON.parse(raw);if(typeof e.id!=='string'||typeof e.event!=='string')return out({},400);
  if(!EVENTS.includes(e.event))return out({ok:true});
  // Re-read current state at provider; replayed events do not add entitlement twice.
  let row=null;
  if(e.checkout?.id)row=await one(env,'provider_checkout_id',e.checkout.id);
  else if(e.payment){if(e.payment.subscription)row=await one(env,'provider_subscription_id',e.payment.subscription);
   if(!row&&e.payment.checkoutSession)row=await one(env,'provider_checkout_id',e.payment.checkoutSession);}
  else if(e.subscription?.id)row=await one(env,'provider_subscription_id',e.subscription.id);
  if(!row)return out({ok:true});
  const fresh=await reconcile(env,row);
  if(['CHECKOUT_CANCELED','CHECKOUT_EXPIRED'].includes(e.event)&&!fresh.provider_subscription_id&&fresh.checkout_state==='open'){
   const payments=await list(env,'/payments?checkoutSession='+encodeURIComponent(fresh.provider_checkout_id));
   if(!payments.length)await patch(env,fresh,{checkout_state:'closed',checkout_url:null});
  }
  return out({ok:true});
 }catch(e){return out({},503);}
}
export async function testCheckout(env){
 let created;
 try{
  const payload=checkoutPayload('qa-'+crypto.randomUUID());payload.minutesToExpire=10;payload.items[0].name='Hub Premium QA - não pagar';
  created=await asaas(env,'/checkouts','POST',payload);
  if(!validId(created?.id))return {ok:false,providerStatus:502,stage:'checkout_create'};
  checkoutLink(created);
  await asaas(env,'/checkouts/'+encodeURIComponent(created.id)+'/cancel','POST',{});
  return {ok:true};
 }catch(e){
  if(validId(created?.id))try{await asaas(env,'/checkouts/'+encodeURIComponent(created.id)+'/cancel','POST',{});}catch{}
  return {ok:false,providerStatus:Number.isInteger(e.status)?e.status:null,stage:'checkout_test'};
 }
}
export async function setupWebhook(env,email){
 if(!configured(env))return out({erro:'Configure ASAAS_API_KEY e SUPABASE_SERVICE_ROLE_KEY no servidor.'},503);
 try{
  // Só é chamado após confirmação do papel de administrador no middleware.
  const url=env.HUB_WEBHOOK_URL||SITE+'/asaas-webhook';
  const data={name:'Hub Alergista Premium',url,email,enabled:true,interrupted:false,apiVersion:3,authToken:await webhookToken(env),sendType:'SEQUENTIALLY',events:EVENTS};
  const hooks=await list(env,'/webhooks');
  const matches=hooks.filter(h=>h.url===url);
  if(matches.length>1)return out({erro:'Mais de um webhook encontrado. Revise as duplicidades no Asaas.'},409);
  const existing=matches[0];
  if(existing&&!validId(existing.id))throw new RemoteError(502);
  const created=existing?await asaas(env,'/webhooks/'+encodeURIComponent(existing.id),'PUT',data):await asaas(env,'/webhooks','POST',data);
  if(!validId(created?.id))throw new RemoteError(502);
  return out({ok:true,enabled:enabled(env)});
 }catch(e){return out({erro:'Não foi possível configurar o webhook. Confira a chave, permissões e dados comerciais.',providerStatus:Number.isInteger(e.status)?e.status:null},503);}
}
