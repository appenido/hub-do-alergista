import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync,existsSync} from 'node:fs';
import vm from 'node:vm';
import {onRequest as gate} from '../functions/_middleware.js';
import {onRequest as session} from '../functions/hub-session.js';
import {membership,cookieName} from '../lib/hub-session.mjs';
import {projectId,termsVersion,contactNotice} from '../lib/hub-config.mjs';

const origin='https://homologacao.example';
const now=()=>Math.floor(Date.now()/1000);
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const encode=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
function fixture(uid,overrides={}) {
  return 'fixture.'+encode({aud:projectId,iss:'https://securetoken.google.com/'+projectId,sub:uid,
    firebase:{sign_in_provider:'password'},email_verified:true,exp:now()+3600,auth_time:now()-5,...overrides})+'.test';
}
function screen(path,headers={},next=()=>new Response('origem')) {
  return gate({request:new Request(origin+path,{headers}),next});
}

test('Home, recursos clínicos, traduções completas e APIs exigem sessão antes da entrega',async()=>{
  for(const path of ['/','/index','/index.html','/asma-dispositivos.js','/data/hub-i18n-en.json','/news','/api/traduzir','/uas7-profissional','/nova-rota']) {
    const r=await screen(path,{},()=>assert.fail('origem privada foi chamada'));
    assert.equal(r.status,401,path);
    assert.match(r.headers.get('Cache-Control'),/no-store/);
  }
  const page=await screen('/?origem=teste',{'Accept':'text/html'});
  assert.equal(page.status,303);
  assert.equal(page.headers.get('Location'),'/conta-preview?entrar=1');
  assert.deepEqual(JSON.parse(read('_routes.json')),{version:1,include:['/*'],exclude:[]});
});

test('páginas públicas e dependências locais dos pacientes abrem sem conta',async()=>{
  for(const name of ['score-paciente','uas7-paciente','uct-paciente','snot22-paciente','privacidade','termos','conta-preview','conta-piloto-termos','instalar','conheca','central-hub']){
    const html=read(name+'.html');
    const paths=new Set(['/'+name,'/'+name+'.html']);
    for(const match of html.matchAll(/(?:src|href|poster)="([^"]+)"/g)){
      if(match[1].startsWith('#'))continue;
      const url=new URL(match[1],origin+'/'+name);
      if(url.origin===origin && url.pathname!=='/')paths.add(url.pathname);
    }
    for(const p of paths){
      assert.equal((await screen(p)).status,200,name+' usa '+p);
      assert.ok(existsSync(new URL('..'+p+(p==='/'+name?'.html':''),import.meta.url)),p);
    }
  }
  for(const lang of ['en','es']){
    assert.equal((await screen('/data/public-'+lang+'.json')).status,200);
    const subset=JSON.parse(read('data/public-'+lang+'.json'));
    assert.ok(subset['Formulário clínico desativado']);
    assert.ok(!Object.keys(subset).some(k=>k.startsWith('Primeira linha na anafilaxia.')));
  }
});

test('o worker entregue pelo servidor apaga somente o cache legado do Hub e não intercepta conteúdo',async()=>{
  const result=await screen('/sw.js'), listeners={},removed=[];
  vm.runInNewContext(await result.text(),{self:{addEventListener:(type,fn)=>listeners[type]=fn,
    clients:{claim:()=>{}},skipWaiting:()=>{}},caches:{keys:()=>['outro','hub-alergista-v1286'],delete:key=>removed.push(key)}});
  let done;listeners.activate({waitUntil:work=>done=work});await done;
  assert.deepEqual(removed,['hub-alergista-v1286']);
  assert.equal(listeners.fetch,undefined);
});

test('emissão, navegação e saída preservam a autorização separada da Central',async t=>{
  const token=fixture('perfil');
  const calls=[];
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    calls.push(url);
    if(url.includes('accounts:lookup')){
      assert.deepEqual(JSON.parse(options.body),{idToken:token});
      return Response.json({users:[{emailVerified:true,localId:'perfil'}]});
    }
    if(url.includes('/contact/professional')){
      assert.deepEqual(new URL(url).searchParams.getAll('mask.fieldPaths'),['noticeVersion','acceptedAt']);
      return Response.json({fields:{noticeVersion:{stringValue:contactNotice},acceptedAt:{timestampValue:'2026-12-02T00:00:00Z'}}});
    }
    assert.deepEqual(new URL(url).searchParams.getAll('mask.fieldPaths'),['termsVersion','profession','acceptedAt']);
    assert.equal(options.headers.Authorization,'Bearer '+token);
    return Response.json({fields:{termsVersion:{stringValue:termsVersion},profession:{stringValue:'estudante'},acceptedAt:{timestampValue:'2026-12-01T00:00:00Z'}}});
  });
  const req=(method,from=origin)=>new Request(origin+'/hub-session',{method,headers:{Origin:from,Authorization:'Bearer '+token}});
  assert.equal((await session({request:req('POST','https://externo.example')})).status,403);
  const reply=await session({request:req('POST')});
  assert.equal(reply.status,204);
  const cookie=reply.headers.get('set-cookie');
  for(const flag of ['Secure','HttpOnly','SameSite=Lax','Path=/'])assert.ok(cookie.includes(flag));
  const cookieHeader=cookie.split(';')[0]+'; pref=local';
  const res=await screen('/data/medicamentos-apresentacoes.json',{Cookie:cookieHeader},r=>{
    assert.equal(r.headers.get('Cookie'),'pref=local');return Response.json({ok:true});
  });
  assert.equal(res.status,200);assert.match(res.headers.get('Cache-Control'),/no-store/);
  assert.equal(calls.length,3);
  const central=await screen('/central-auth',{Cookie:cookieHeader},r=>new Response(null,{status:r.headers.has('Authorization')?200:403}));
  assert.equal(central.status,403);
  const end=await session({request:req('DELETE')});
  assert.equal(end.status,204);assert.match(end.headers.get('Set-Cookie'),/Max-Age=0/);
});

test('perfil ausente, aceite diferente, identidade desativada, projeto diferente e token vencido não liberam a sessão',async()=>{
  const cases=[
    {uid:'sem-perfil',profile:new Response(null,{status:404})},
    {uid:'sem-contato',contact:new Response(null,{status:404}),profile:Response.json({fields:{termsVersion:{stringValue:termsVersion},acceptedAt:{timestampValue:'2026-12-01'},profession:{stringValue:'medico'}}})},
    {uid:'termos-antigos',profile:Response.json({fields:{termsVersion:{stringValue:'antiga'}}})},
    {uid:'desativado',disabled:true},{uid:'revalidar',validSince:now()+10},{uid:'email',verified:false},
    {uid:'expirado',claims:{exp:now()-5},local:true},{uid:'projeto',claims:{aud:'outro'},local:true},
    {uid:'sem-confirmacao',claims:{email_verified:false},local:true},
    {uid:'sessao-federada',claims:{firebase:{sign_in_provider:'google.com'}},local:true},
    {uid:'sem-provedor',claims:{firebase:{}},local:true}
  ];
  for(const c of cases){
    const result=await membership(fixture(c.uid,c.claims),async url=>{
      assert.ok(!c.local);
      if(url.includes('accounts:lookup'))return Response.json({users:[{localId:c.uid,emailVerified:c.verified??true,disabled:c.disabled,validSince:c.validSince}]});
      if(url.includes('/contact/professional'))return c.contact??Response.json({fields:{}});
      return c.profile;
    });
    assert.equal(result,null,c.uid);
  }
});

test('falha do provedor impede servir páginas privadas e mantém QR disponível',async t=>{
  t.mock.method(globalThis,'fetch',async()=>new Response(null,{status:503}));
  const headers={Cookie:cookieName+'='+fixture('falha')};
  assert.equal((await screen('/',headers,()=>assert.fail('origem privada foi chamada'))).status,503);
  assert.equal((await screen('/uas7-paciente',headers)).status,200);
});

test('as rotas canônicas da Cloudflare recebem os cabeçalhos de privacidade do respectivo HTML',()=>{
  const config=read('_headers');
  function section(path) {
    const lines=config.split('\n'),i=lines.indexOf(path);
    assert.ok(i>=0,path);
    const headers=[];
    for(let n=i+1;n<lines.length && lines[n].startsWith('  ');n++)headers.push(lines[n]);
    return headers;
  }
  for(const name of ['score-paciente','uas7-paciente','snot22-paciente','uct-paciente','central-hub','conta-preview','conta-piloto-termos']){
    const canonical=section('/'+name);
    assert.deepEqual(canonical,section('/'+name+'.html'));
    assert.ok(canonical.some(s=>s.includes('no-store')));
  }
});
