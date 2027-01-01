import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {onRequest} from '../functions/_middleware.js';

const read=p=>fs.readFileSync(p,'utf8');
const login=read('acesso.html'), home=read('index.html'), worker=read('sw.js');
for(const field of ['login','signup','recover','reset','verify','profile','address','resend'])assert(login.includes('id="'+field+'"'));
for(const script of ['acesso.js','sessao-hub.js','sw.js','lgpd-runtime.js'])new vm.Script(read(script));
assert(home.includes('sessao-hub.js')&&home.includes('html:not(.hub-auth-ok)'));
assert(!home.includes('Acesso livre, sem login'));
assert(!worker.includes("'index.html'")&&!worker.includes("'./'"));
assert(!worker.includes('cache.put') && worker.includes('caches.delete'));
assert(read('privacidade.html').includes('body{font-size:12.5px'));
assert(!read('acesso.js').includes('localStorage'));
assert(!read('acesso.js').includes('sessionStorage'));
// O servidor informa a política de senha. O reenvio não substitui a recuperação.
assert(!/minlength="12"|12 caracteres|length\s*<\s*12/.test(login+read('acesso.js')));
const nextSteps=login.split('<form id="verify"')[1].split('</form>')[0];
for(const option of ['login','recover','signup'])assert(nextSteps.includes('data-go="'+option+'"'));
assert(nextSteps.includes('autocomplete="one-time-code"'));
const site='https://hub.example';
const valid='__Host-hub_acesso=simulado';
let complete=false;
const sample={nome:'Cadastro Teste',telefone:'31900000000',estudante:true,area:'Medicina',cep:'30100000',logradouro:'Rua Teste',numero:'1',bairro:'Centro',cidade:'Belo Horizonte',uf:'MG'};
globalThis.fetch=async (url,{headers,body,redirect,signal})=>{
 assert.equal(redirect,'manual');
 assert(signal instanceof AbortSignal);
 if(headers.Authorization==='Bearer redirecionado')return Response.redirect('https://externo.example');
 if(url.endsWith('/user'))return headers.Authorization==='Bearer simulado'
  ?Response.json({id:'exemplo',email:'teste@example.invalid',email_confirmed_at:'2026-12-01'})
  :Response.json({},{status:401});
 if(url.includes('grant_type=refresh_token'))return Response.json({access_token:'simulado',refresh_token:'rotativo'});
 if(url.endsWith('/rpc/hub_billing_rollout'))return Response.json(false);
 if(url.includes('/hub_perfis')){
  if(body){
   assert.equal(JSON.parse(body).usuario,'exemplo');
   complete=true;return new Response(null,{status:204});
  }
  return Response.json(complete?[{usuario:'exemplo',...sample}]:[]);
 }
 if(url.includes('logout'))return new Response(null,{status:204});
 throw Error('Requisição inesperada');
};
function request(path,cookie='',data,origin=site,fetchSite='same-origin'){
 return onRequest({
  request:new Request(site+path,{method:data?'POST':'GET',headers:{Cookie:cookie,Origin:origin,'Sec-Fetch-Site':fetchSite,'Content-Type':'application/json'},body:JSON.stringify(data)}),
  next:async()=>new Response('painel',{headers:{'Content-Type':'text/html'}}),waitUntil:()=>{}
 });
}
for(const path of ['/','/index','/index.html','/scores','/crm']){
 const r=await request(path);
 assert.equal(r.status,302);assert.equal(r.headers.get('Location'),'/acesso');
 assert.equal(await r.text(),'');
}
for(const path of ['/acesso','/privacidade','/termos','/score-paciente.html','/uas7-paciente'])assert.equal((await request(path)).status,200);
assert.equal((await request('/hub-conta','',{action:'estado'})).status,401);
assert.equal((await request('/medicamentos-catalogo.js')).status,401);
assert.equal((await request('/hub-conta',valid,{action:'estado'},'https://externo.example')).status,403);
assert.equal((await request('/hub-conta','',{action:'perfil'},'null')).status,401);
assert.equal((await request('/hub-conta','',{action:'perfil'},'null','cross-site')).status,403);
assert.equal((await request('/hub-conta','',{action:'perfil'},site,'cross-site')).status,403);
assert.equal((await request('/central-hub')).status,200);
assert.equal((await request('/central-auth','',{action:'resume'})).status,200); // encaminha ao handler próprio; testado em central-exclusiva
assert.equal((await request('/hub-conta','__Host-hub_acesso=%invalid',{action:'perfil'})).status,401);
assert.equal((await request('/hub-conta','',{action:'entrar',access_token:'redirecionado',refresh_token:'x'})).status,503);
assert.equal((await request('/hub-conta','',{action:'entrar',access_token:'invalido',refresh_token:'x'})).status,401);
const session=await request('/hub-conta','',{action:'entrar',access_token:'simulado',refresh_token:'r'});
assert.equal(session.status,200);assert.equal((await session.json()).completo,false);
for(const c of session.headers.getSetCookie())assert.match(c,/HttpOnly; Secure; SameSite=Lax/);
assert.equal((await request('/',valid)).status,302);
assert.equal((await request('/hub-conta',valid,{action:'salvar',uid:'outro'})).status,401);
assert.equal((await request('/hub-conta',valid,{action:'salvar',uid:'exemplo',perfil:{usuario:'outro'}})).status,422);
assert.equal((await request('/hub-conta',valid,{action:'salvar',uid:'exemplo',perfil:{...sample,usuario:'outro'}})).status,200);
const authorized=await request('/',valid);
assert.equal(await authorized.text(),'painel');
assert.match(authorized.headers.get('Cache-Control'),/no-store/);
const renewed=await request('/','__Host-hub_renovacao=teste');
assert.equal(renewed.status,200);assert.equal(renewed.headers.getSetCookie().length,3);
const logout=await request('/hub-conta',valid,{action:'sair'});
assert.equal(logout.headers.getSetCookie().length,3);
for(const c of logout.headers.getSetCookie())assert.match(c,/Max-Age=0/);
console.log('Acesso, perfil, isolamento, renovação, saída e exceções de QR verificados.');
