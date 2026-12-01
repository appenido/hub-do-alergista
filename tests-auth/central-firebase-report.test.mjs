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
