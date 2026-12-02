import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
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
test('cadastro por e-mail, confirmação, primeiro perfil, recuperação de senha e novo login no emulador',async()=>{
  const account=await success(await auth('signUp',{email,password:pass,returnSecureToken:true}));
  const doc='http://127.0.0.1:8080/v1/projects/'+project+'/databases/(default)/documents/hub_accounts/'+account.localId;
  const getProfile=idToken=>fetch(doc,{headers:{Authorization:'Bearer '+idToken}});
  assert.equal((await getProfile(account.idToken)).status,403);
  await success(await auth('update',{oobCode:await oob('VERIFY_EMAIL',account.idToken)}));
  const signin=async password=>auth('signInWithPassword',{email,password,returnSecureToken:true});
  const verified=await success(await signin(pass));
  const claims=JSON.parse(Buffer.from(verified.idToken.split('.')[1],'base64url').toString());
  assert.equal(claims.firebase.sign_in_provider,'password');
  assert.equal(claims.email_verified,true);
  assert.equal((await getProfile(verified.idToken)).status,404);
  const fields=Object.fromEntries(Object.entries({name:'Teste local',profession:'estudante',specialty:'',crm:'',uf:'',rqe:'',termsVersion:'pilot-2026-12-01'}).map(([k,v])=>[k,{stringValue:v}]));
  const name='projects/'+project+'/databases/(default)/documents/hub_accounts/'+account.localId;
  const write=await fetch('http://127.0.0.1:8080/v1/projects/'+project+'/databases/(default)/documents:commit',{
    method:'POST',headers:{Authorization:'Bearer '+verified.idToken,'Content-Type':'application/json'},
    body:JSON.stringify({writes:[{update:{name,fields},updateTransforms:['createdAt','acceptedAt'].map(fieldPath=>({fieldPath,setToServerValue:'REQUEST_TIME'}))}]})
  });
  await success(write);
  assert.equal((await getProfile(verified.idToken)).status,200);
  const replacement='Nova-senha-'+randomUUID();
  await success(await auth('resetPassword',{oobCode:await oob('PASSWORD_RESET'),newPassword:replacement}));
  assert.equal((await signin(pass)).ok,false);
  const restored=await success(await signin(replacement));
  assert.equal(restored.localId,account.localId);
  assert.equal((await getProfile(restored.idToken)).status,200);
});
