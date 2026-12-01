/* Aggregate professional profile counts, available only to the existing Hub administrator.
 * Google credential must be configured server-side, with read-only IAM. Never use public Auth tokens as admin credentials.
 */
const project='hub-central-56cc9';
const sb='https://jpdtqtenlivxgjkyizcg.supabase.co';
const key='sb_publishable_CzAI8BUm2Po7CfobLlxv8A_NtuTil8j';
const oauth='https://oauth2.googleapis.com/token';
const encoder=new TextEncoder();
const response=(status,data)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store, private, max-age=0','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Vary':'Authorization'}});
async function authorized(request){
 const jwt=request.headers.get('Authorization')||'';
 if(!/^Bearer [A-Za-z0-9_.-]{80,8192}$/.test(jwt))return false;
 const headers={apikey:key,Authorization:jwt};
 const u=await fetch(sb+'/auth/v1/user',{headers});
 if(!u.ok)return false;
 const user=await u.json();
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(user?.id||''))return false;
 const r=await fetch(sb+'/rest/v1/hub_admin_roles?select=user_id&user_id=eq.'+encodeURIComponent(user.id)+'&limit=1',{headers});
 if(!r.ok)return false;
 const roles=await r.json();
 return Array.isArray(roles)&&roles.length===1&&roles[0]?.user_id===user.id;
}
function b64url(bytes){let s='';for(const b of bytes)s+=String.fromCharCode(b);return btoa(s).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');}
async function getGoogleToken(env){
 const c=JSON.parse(env.HUB_FIREBASE_REPORT_CREDENTIAL);
 if(c.project_id!==project||typeof c.client_email!=='string'||!c.client_email.endsWith('.iam.gserviceaccount.com')||typeof c.private_key!=='string')throw Error('invalid credential');
 const pem=c.private_key.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g,'');
 const pk=Uint8Array.from(atob(pem),v=>v.charCodeAt(0));
 const signingKey=await crypto.subtle.importKey('pkcs8',pk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['sign']);
 const now=Math.floor(Date.now()/1000);
 const unsigned=b64url(encoder.encode(JSON.stringify({alg:'RS256',typ:'JWT'})))+'.'+b64url(encoder.encode(JSON.stringify({iss:c.client_email,scope:'https://www.googleapis.com/auth/datastore',aud:oauth,iat:now,exp:now+600})));
 const sig=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',signingKey,encoder.encode(unsigned));
 const r=await fetch(oauth,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:unsigned+'.'+b64url(new Uint8Array(sig))})});
 if(!r.ok)throw Error('oauth unavailable');const data=await r.json();if(!data.access_token)throw Error('no token');return data.access_token;
}
function filter(field,op,value){return {fieldFilter:{field:{fieldPath:field},op,value}};}
async function count(token,where){
 const query={from:[{collectionId:'hub_accounts'}],...(where?{where}:{})};
 const url='https://firestore.googleapis.com/v1/projects/'+project+'/databases/(default)/documents:runAggregationQuery';
 const r=await fetch(url,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({structuredAggregationQuery:{structuredQuery:query,aggregations:[{alias:'total',count:{}}]}})});
 if(!r.ok)throw Error('aggregation unavailable');
 const rows=await r.json();const value=Array.isArray(rows)?rows.find(x=>x.result?.aggregateFields?.total)?.result.aggregateFields.total.integerValue:null;
 if(value===null||value===undefined||!/^\d+$/.test(String(value)))throw Error('invalid count');
 const n=Number(value);if(!Number.isSafeInteger(n))throw Error('invalid count');return n;
}
export async function onRequestPost({request,env}){
 const origin=request.headers.get('Origin'),site=request.headers.get('Sec-Fetch-Site');
 if(origin!==new URL(request.url).origin||(site&&site!=='same-origin'))return response(403,{error:'Acesso não autorizado.'});
 try{
  if(!await authorized(request))return response(403,{error:'Acesso não autorizado.'});
  if(!env.HUB_FIREBASE_REPORT_CREDENTIAL)return response(503,{error:'Relatório ainda não configurado.'});
  const t=await getGoogleToken(env),now=Date.now();
  const date=days=>({timestampValue:new Date(now-days*86400000).toISOString()});
  const [total,week,month,medicos,residentes,estudantes]=await Promise.all([
   count(t),count(t,filter('createdAt','GREATER_THAN_OR_EQUAL',date(7))),count(t,filter('createdAt','GREATER_THAN_OR_EQUAL',date(30))),
   ...['medico','residente','estudante'].map(p=>count(t,filter('profession','EQUAL',{stringValue:p})))
  ]);
  return response(200,{total,week,month,medicos,residentes,estudantes,generatedAt:new Date().toISOString()});
 }catch(_){return response(503,{error:'Relatório indisponível. Verifique a configuração administrativa.'});}
}
