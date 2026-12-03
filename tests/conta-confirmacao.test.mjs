import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const html=read('conta-preview.html');
const source=read('firebase-account-ui.mjs').replace("import('./firebase-hub-account.mjs')",'Promise.resolve(accountApi)');
const settle=()=>new Promise(resolve=>setImmediate(resolve));

async function page(hasProfile=false){
  const nodes=new Map([...html.matchAll(/\bid="([^"]+)"/g)].map(([,id])=>[id,{
    hidden:true,value:'',parentElement:{},setAttribute(){},focus(){this.focused=true;}
  }]));
  const logout={};
  const document=Object.assign(new EventTarget(),{hidden:false,getElementById:id=>nodes.get(id),querySelectorAll:()=>[logout]});
  const window=new EventTarget(),timers=new Map(),visits=[];
  let nextTimer=0,watch;
  const user={uid:'piloto',emailVerified:false,email:'teste@example.test'};
  const api={
    watch:fn=>{watch=fn;},closeSession:async()=>{},refresh:async u=>u.emailVerified?u:null,
    profile:async()=>hasProfile?{name:'Piloto',contact:hasProfile===true?{phone:'31999999999'}:null}:null,saveProfile:async()=>{hasProfile=true;},
    openSession:async()=>{assert.ok(user.emailVerified && hasProfile);},
    logout:()=>watch(null)
  };
  await vm.runInNewContext('(async()=>{'+source+'\n})()',{
    accountApi:api,document,window,AbortController,navigator:{onLine:true},URLSearchParams,
    location:{hash:'',search:'',replace:path=>visits.push(path)},
    setTimeout:fn=>{timers.set(++nextTimer,fn);return nextTimer;},clearTimeout:id=>timers.delete(id)
  });
  await watch(user);await settle();
  const tick=async()=>{const callbacks=[...timers.values()];timers.clear();for(const fn of callbacks)await fn();await settle();};
  return {user,nodes,api,window,document,visits,timers,tick,logout};
}

test('confirmar o e-mail avança ao primeiro cadastro, e salvar o perfil abre a Home',async()=>{
  const p=await page();
  assert.equal(p.nodes.get('verify').hidden,false);
  assert.equal(p.nodes.has('check-verification'),false);
  await p.tick();assert.equal(p.nodes.get('profile').hidden,true);
  p.user.emailVerified=true;await p.tick();
  assert.equal(p.nodes.get('verify').hidden,true);
  assert.equal(p.nodes.get('profile').hidden,false);
  assert.equal(p.nodes.get('profile-heading').focused,true);
  assert.equal(p.timers.size,0);
  p.nodes.get('profile').onsubmit({preventDefault(){}});
  await settle();assert.deepEqual(p.visits,['/']);
});

test('o retorno do e-mail retoma a verificação em celular e abre o Hub para um perfil existente',async()=>{
  const p=await page(true);
  p.document.hidden=true;p.document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(p.timers.size,0);
  p.user.emailVerified=true;
  p.document.hidden=false;p.document.dispatchEvent(new Event('visibilitychange'));
  p.window.dispatchEvent(new Event('focus'));
  await settle();
  assert.deepEqual(p.visits,['/']);
  assert.equal(p.timers.size,0);
});

test('a verificação é retomada depois de uma falha de conexão',async()=>{
  const p=await page();
  p.api.refresh=async()=>{throw Error('offline');};
  await p.tick();
  assert.match(p.nodes.get('verification-status').textContent,/conexão/);
  p.user.emailVerified=true;
  p.api.refresh=async()=>p.user;
  p.window.dispatchEvent(new Event('online'));await settle();
  assert.equal(p.nodes.get('profile').hidden,false);
});

test('sair durante uma consulta impede o avanço tardio e cancela novas consultas',async()=>{
  const p=await page(true);
  let finish,calls=0;
  p.api.refresh=()=>{calls++;return new Promise(resolve=>finish=resolve);};
  p.window.dispatchEvent(new Event('focus'));p.window.dispatchEvent(new Event('pageshow'));
  assert.equal(calls,1);
  p.logout.onclick();await settle();
  p.user.emailVerified=true;finish(p.user);await settle();
  p.window.dispatchEvent(new Event('online'));await p.tick();
  assert.equal(p.nodes.get('login').hidden,false);
  assert.equal(calls,1);assert.deepEqual(p.visits,[]);
});

test('perfil antigo conserva dados e pede contato antes de abrir a Home',async()=>{
  const p=await page('antigo');
  p.user.emailVerified=true;await p.tick();
  assert.equal(p.nodes.get('profile').hidden,false);
  assert.equal(p.nodes.get('name').value,'Piloto');
  assert.equal(p.nodes.get('profile-email').value,p.user.email);
  assert.equal(p.nodes.get('accepted').required,true);
  assert.deepEqual(p.visits,[]);
  p.nodes.get('profile').onsubmit({preventDefault(){}});
  await settle();assert.deepEqual(p.visits,['/']);
});
