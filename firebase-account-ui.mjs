const $=id=>document.getElementById(id);
const message=t=>{$('feedback').textContent=t||'';};
const modes=['login','register','reset','profile','verify','account'];
let api, current=null, savedProfile=null, revision=0, busy=false;
function show(mode){for(const id of modes)$(id).hidden=id!==mode;const tabs=$('tab-login').parentElement;tabs.hidden=!['login','register','reset'].includes(mode);for(const id of ['login','register'])$('tab-'+id).setAttribute('aria-selected',String(mode===id));}
function medical(){const yes=['medico','residente'].includes($('profession').value);$('professional').hidden=!yes;for(const id of ['crm','uf','specialty'])$(id).required=yes;}
function fill(p){for(const k of ['name','profession','specialty','crm','uf','rqe'])$(k).value=p?.[k]||'';medical();$('profile-consent').hidden=!!p;$('accepted').required=!p;$('accepted').checked=false;}
const safeError=e=>({'auth/invalid-credential':'E-mail ou senha incorretos.','auth/email-already-in-use':'Se já possui conta, entre ou recupere a senha.','auth/too-many-requests':'Muitas tentativas. Aguarde e tente novamente.','auth/unauthorized-domain':'Este endereço de homologação precisa ser autorizado no Firebase.','auth/popup-blocked':'Abra o Hub no Chrome ou Safari e permita a janela do Google.','auth/popup-closed-by-user':'O login do Google foi cancelado.','auth/operation-not-supported-in-this-environment':'Abra o Hub no Chrome ou Safari.','auth/network-request-failed':'Verifique a conexão.','permission-denied':'Não foi possível acessar o perfil. Confira o e-mail e as regras do Firebase.','auth/weak-password':'Escolha uma senha mais forte.'}[e?.code]|| (e?.code?'Não foi possível concluir. Confira a conexão e tente novamente.':e?.message||'Não foi possível concluir.'));
async function action(fn){if(busy||!api)return;busy=true;message('');try{await fn();}catch(e){message(safeError(e));}finally{busy=false;}}
async function render(user){const n=++revision;current=user;savedProfile=null;if(!user || !user.emailVerified){
  show(user?'verify':'login');
  try{await api.closeSession();}catch(e){if(n===revision)message(safeError(e));}
  return;
}show('account');$('enter-hub').hidden=true;$('account-name').textContent='Carregando perfil…';$('account-email').textContent='';$('edit-profile').disabled=true;try{const p=await api.profile();if(n!==revision)return;savedProfile=p;if(!p){await api.closeSession();if(n!==revision)return;fill(null);$('name').value=user.displayName||'';show('profile');}else{$('account-name').textContent=p.name;$('account-email').textContent=user.email||'';$('edit-profile').disabled=false;$('enter-hub').hidden=false;show('account');if(new URLSearchParams(location.search).has('entrar'))await enterHub(user,n);}}catch(e){if(n!==revision)return;if(!savedProfile)$('account-name').textContent='Perfil indisponível';message(safeError(e));}}
async function enterHub(user,n){
 if(!savedProfile || !user)return;
 await api.openSession(user);
 if(n===revision)location.replace('/'+location.hash);
}
$('enter-hub').onclick=()=>action(()=>enterHub(current,revision));
function clearPasswords(){for(const id of ['password','newpassword','confirm'])$(id).value='';}
$('tab-login').onclick=()=>{show('login');message('');};$('tab-register').onclick=()=>{show('register');message('');};
$('forgot').onclick=()=>{$('resetemail').value=$('email').value;show('reset');message('');};
$('back').onclick=()=>show('login');$('profession').onchange=medical;
$('login').onsubmit=e=>{e.preventDefault();action(async()=>{try{await api.login($('email').value.trim(),$('password').value);}finally{clearPasswords();}});};
$('register').onsubmit=e=>{e.preventDefault();action(async()=>{if($('newpassword').value!==$('confirm').value)throw Error('As senhas não coincidem.');try{await api.register($('newemail').value.trim(),$('newpassword').value);await api.resend();message('E-mail de confirmação enviado.');}finally{clearPasswords();}});};
$('google').onclick=()=>action(()=>api.google());
$('reset').onsubmit=e=>{e.preventDefault();action(async()=>{await api.reset($('resetemail').value.trim());message('Se houver uma conta associada, você receberá instruções de recuperação.');});};
$('resend-verification').onclick=()=>action(async()=>{await api.resend();message('E-mail de confirmação enviado.');});
$('check-verification').onclick=()=>action(async()=>{const u=await api.refresh();await render(u);if(u&&!u.emailVerified)message('O e-mail ainda não foi confirmado.');});
$('profile').onsubmit=e=>{e.preventDefault();action(async()=>{const p=Object.fromEntries(['name','profession','specialty','crm','uf','rqe'].map(k=>[k,$(k).value]));p.accepted=$('accepted').checked;await api.saveProfile(p,'pilot-2026-12-01');await render(current);message('Perfil salvo.');});};
$('edit-profile').onclick=()=>{fill(savedProfile);show('profile');message('');};
document.querySelectorAll('[data-logout]').forEach(b=>b.onclick=()=>action(async()=>{await api.logout();clearPasswords();$('email').value='';$('newemail').value='';$('resetemail').value='';fill(null);$('account-name').textContent='';$('account-email').textContent='';message('Sessão encerrada.');}));
try{api=await import('./firebase-hub-account.mjs');for(const id of ['login','register','reset'])$(id).inert=false;$('google').disabled=false;api.watch(render);}catch(e){message('Autenticação indisponível nesta versão. Verifique a conexão e a configuração do Firebase.');}
