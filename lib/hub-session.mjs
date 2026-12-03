// Sessão de leitura do Hub. A Central continua com autenticação própria.
import {projectId, webApiKey, termsVersion, contactNotice} from './hub-config.mjs';
export const cookieName = '__Host-hub_access';
export const lifetime = 15 * 60;
const recent = new Map();
const encoder = new TextEncoder();

export function cookie(value, seconds) {
  return cookieName + '=' + value + '; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=' + seconds;
}

export function splitCookies(request) {
  const all = (request.headers.get('Cookie') || '').split(';').map(v=>v.trim()).filter(Boolean);
  const ours = all.filter(v => v.startsWith(cookieName+'='));
  return {token:ours.length===1?ours[0].slice(cookieName.length+1):'', others:all.filter(v=>!v.startsWith(cookieName+'=')).join('; ')};
}

export async function membership(token, send = fetch) {
  if (typeof token!=='string' || token.length>3600 || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token)) return null;
  let claims;
  try {
    const payload = atob(token.split('.')[1].replaceAll('-','+').replaceAll('_','/'));
    claims = JSON.parse(new TextDecoder().decode(Uint8Array.from(payload,c=>c.charCodeAt(0))));
  } catch { return null; }
  const now = Math.floor(Date.now()/1000);
  // A verificação local só descarta solicitações; o Firebase decide se o token é válido.
  if (claims?.aud!==projectId || claims.iss!=='https://securetoken.google.com/'+projectId ||
      !claims.sub || claims.firebase?.sign_in_provider!=='password' || claims.email_verified!==true || !Number.isSafeInteger(claims.exp) ||
      !Number.isSafeInteger(claims.auth_time) || claims.exp<=now) return null;
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(token))),
    byte=>byte.toString(16).padStart(2,'0')).join('');
  const expires = Math.min(now + lifetime, claims.exp);
  if ((recent.get(hash)||0)>now) return expires;
  const identity = await send('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + webApiKey, {
    method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({idToken:token}), redirect:'error'
  });
  if ([400,401,403].includes(identity.status)) return null;
  if (!identity.ok) throw Error('Firebase indisponível');
  const [user] = (await identity.json()).users || [];
  if (!user?.localId || user.disabled || !user.emailVerified || user.localId!==claims.sub ||
      claims.auth_time < Number(user.validSince || 0)) return null;
  const url = 'https://firestore.googleapis.com/v1/projects/' + projectId +
    '/databases/(default)/documents/hub_accounts/' + encodeURIComponent(user.localId);
  const options = {headers:{Authorization:'Bearer ' + token}, redirect:'error'};
  const [profile,contact] = await Promise.all([
    send(url+'?mask.fieldPaths=termsVersion&mask.fieldPaths=profession&mask.fieldPaths=acceptedAt',options),
    send(url+'/contact/professional?mask.fieldPaths=noticeVersion&mask.fieldPaths=acceptedAt',options)
  ]);
  if ([profile,contact].some(r=>[401,403,404].includes(r.status))) return null;
  if (!profile.ok || !contact.ok) throw Error('Perfil indisponível');
  const fields = (await profile.json()).fields;
  const notice = (await contact.json()).fields;
  if (fields?.termsVersion?.stringValue !== termsVersion || !fields.acceptedAt?.timestampValue ||
      !['medico','residente','estudante'].includes(fields.profession?.stringValue) ||
      notice?.noticeVersion?.stringValue !== contactNotice || !notice.acceptedAt?.timestampValue) return null;
  // Guardamos apenas o hash por até dois minutos, sem dados de perfil.
  if(recent.size>=512)recent.delete(recent.keys().next().value);
  recent.set(hash,Math.min(now+120,expires));
  return expires;
}
