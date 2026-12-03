import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {initializeApp,deleteApp} from 'firebase/app';
import {initializeAuth,inMemoryPersistence,connectAuthEmulator,signInWithEmailAndPassword,reload} from 'firebase/auth';
const host='http://127.0.0.1:9099';
const project='demo-hub-accounts';
const email='piloto-'+randomUUID()+'@example.test';
const pass='Teste-local-'+randomUUID();
async function auth(operation,data) {
  return fetch(host+'/identitytoolkit.googleapis.com/v1/accounts:'+operation+'?key=demo',{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)
  });
}
async function success(response) {
  const data=await response.json();
  assert.ok(response.ok,data.error?.message);
  return data;
}
async function oob(mode,idToken) {
  await success(await auth('sendOobCode',mode==='VERIFY_EMAIL'?{requestType:mode,idToken}:{requestType:mode,email}));
  const {oobCodes}=await success(await fetch(host+'/emulator/v1/projects/'+project+'/oobCodes'));
  const code=oobCodes.findLast(x=>x.email===email && x.requestType===mode)?.oobCode;
  assert.ok(code); return code;
}
test('cadastro por e-mail, confirmação, primeiro perfil, recuperação de senha e novo login no emulador',async t=>{
  const account=await success(await auth('signUp',{email,password:pass,returnSecureToken:true}));
  const doc='http://127.0.0.1:8080/v1/projects/'+project+'/databases/(default)/documents/hub_accounts/'+account.localId;
  const getProfile=idToken=>fetch(doc,{headers:{Authorization:'Bearer '+idToken}});
  assert.equal((await getProfile(account.idToken)).status,403);
  const app=initializeApp({projectId:project,apiKey:'demo'},'aguardando-confirmacao');
  t.after(()=>deleteApp(app));
  const client=initializeAuth(app,{persistence:inMemoryPersistence});
  connectAuthEmulator(client,host,{disableWarnings:true});
  const {user}=await signInWithEmailAndPassword(client,email,pass);
  assert.equal(user.emailVerified,false);
  await success(await auth('update',{oobCode:await oob('VERIFY_EMAIL',account.idToken)}));
  await reload(user);
  assert.equal(client.currentUser,user);
  assert.equal(user.emailVerified,true);
  const verified=await user.getIdTokenResult(true);
  assert.equal(verified.signInProvider,'password');
  assert.equal(verified.claims.email_verified,true);
  assert.equal((await getProfile(verified.token)).status,404);
  const signin=async password=>auth('signInWithPassword',{email,password,returnSecureToken:true});
  const fields=Object.fromEntries(Object.entries({name:'Teste local',profession:'estudante',specialty:'',crm:'',uf:'',rqe:'',termsVersion:'pilot-2026-12-01'}).map(([k,v])=>[k,{stringValue:v}]));
  const name='projects/'+project+'/databases/(default)/documents/hub_accounts/'+account.localId;
  const write=await fetch('http://127.0.0.1:8080/v1/projects/'+project+'/databases/(default)/documents:commit',{
    method:'POST',headers:{Authorization:'Bearer '+verified.token,'Content-Type':'application/json'},
    body:JSON.stringify({writes:[
      {update:{name,fields},updateTransforms:['createdAt','acceptedAt'].map(fieldPath=>({fieldPath,setToServerValue:'REQUEST_TIME'}))},
      {update:{name:name+'/contact/professional',fields:Object.fromEntries(Object.entries({
        phone:'31999999999',postalCode:'30000000',street:'Rua de Teste',streetNumber:'s/n',complement:'',
        district:'Centro',city:'Belo Horizonte',addressState:'MG',institution:'',noticeVersion:'contato-2026-12-02'
      }).map(([k,v])=>[k,{stringValue:v}]))},updateTransforms:[{fieldPath:'acceptedAt',setToServerValue:'REQUEST_TIME'}]}
    ]})
  });
  await success(write);
  assert.equal((await getProfile(verified.token)).status,200);
  const contact=await success(await fetch(doc+'/contact/professional',{headers:{Authorization:'Bearer '+verified.token}}));
  assert.equal(contact.fields.streetNumber.stringValue,'s/n');
  const replacement='Nova-senha-'+randomUUID();
  await success(await auth('resetPassword',{oobCode:await oob('PASSWORD_RESET'),newPassword:replacement}));
  assert.equal((await signin(pass)).ok,false);
  const restored=await success(await signin(replacement));
  assert.equal(restored.localId,account.localId);
  assert.equal((await getProfile(restored.idToken)).status,200);
});
