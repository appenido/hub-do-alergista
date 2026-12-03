import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import assert from 'node:assert/strict';
const src=await readFile(new URL('../functions/central-firebase-report.js',import.meta.url),'utf8');
const {onRequestPost}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
const url='https://example.test/central-firebase-report';
function req(origin='https://example.test',token=''){return new Request(url,{method:'POST',headers:{Origin:origin,'Sec-Fetch-Site':'same-origin',...(token?{Authorization:'Bearer '+token}:{})}});}
const jwt='a'.repeat(90);
const adminId='12345678-1234-1234-1234-123456789012';
test('origem externa e ausência de autorização são negadas',async()=>{const a=await onRequestPost({request:req('https://outside.test',jwt),env:{}});assert.equal(a.status,403);const b=await onRequestPost({request:req(),env:{}});assert.equal(b.status,403);assert.match(b.headers.get('Cache-Control'),/no-store/);});
test('conta autenticada sem papel administrativo não consulta Firebase',async()=>{const original=globalThis.fetch;let calls=0;try{globalThis.fetch=async u=>{calls++;if(calls===1)return Response.json({id:adminId});assert.match(u,/hub_admin_roles/);return Response.json([]);};const r=await onRequestPost({request:req(undefined,jwt),env:{}});assert.equal(r.status,403);assert.equal(calls,2);}finally{globalThis.fetch=original;}});
test('administrador sem credencial de relatório recebe indisponibilidade, não zero fictício',async()=>{const original=globalThis.fetch;let calls=0;try{globalThis.fetch=async()=>Response.json(++calls===1?{id:adminId}:[{user_id:adminId}]);const r=await onRequestPost({request:req(undefined,jwt),env:{}});assert.equal(r.status,503);const data=await r.json();assert.equal('total' in data,false);assert.equal(calls,2);}finally{globalThis.fetch=original;}});

test('Central obtém seis métricas agregadas sob autorização e entrega apenas contagens',async t=>{
 const pair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',hash:'SHA-256',modulusLength:2048,publicExponent:new Uint8Array([1,0,1])},true,['sign','verify']);
 const der=Buffer.from(await crypto.subtle.exportKey('pkcs8',pair.privateKey)).toString('base64');
 const credential=JSON.stringify({project_id:'hub-central-56cc9',client_email:'teste@demo.iam.gserviceaccount.com',private_key:'-----BEGIN PRIVATE KEY-----\n'+der+'\n-----END PRIVATE KEY-----'});
 let aggregates=0;
 t.mock.method(globalThis,'fetch',async (url,options)=>{
   if(url.includes('/auth/v1/user'))return Response.json({id:adminId});
   if(url.includes('/hub_admin_roles'))return Response.json([{user_id:adminId}]);
   if(url.includes('oauth2.googleapis.com'))return Response.json({access_token:'somente-teste'});
   assert.ok(url.endsWith(':runAggregationQuery'));
   assert.equal(options.headers.Authorization,'Bearer somente-teste');
   const query=JSON.parse(options.body).structuredAggregationQuery;
   assert.deepEqual(query.aggregations,[{alias:'total',count:{}}]);
   aggregates++;
   return Response.json([{result:{aggregateFields:{total:{integerValue:'0'}}}}]);
 });
 const r=await onRequestPost({request:req(undefined,jwt),env:{HUB_FIREBASE_REPORT_CREDENTIAL:credential}});
 assert.equal(r.status,200);assert.equal(aggregates,6);
 const {generatedAt,...counts}=await r.json();
 assert.ok(Date.parse(generatedAt)>0);
 assert.deepEqual(counts,{total:0,week:0,month:0,medicos:0,residentes:0,estudantes:0});
});
