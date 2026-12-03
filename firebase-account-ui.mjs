const $=id=>document.getElementById(id);
const message=t=>{$('feedback').textContent=t||'';};
const modes=['login','register','reset','profile','verify','account'];
let api, current=null, savedProfile=null, revision=0, busy=false;
function show(mode){for(const id of modes)$(id).hidden=id!==mode;const tabs=$('tab-login').parentElement;tabs.hidden=!['login','register','reset'].includes(mode);for(const id of ['login','register'])$('tab-'+id).setAttribute('aria-selected',String(mode===id));}
function medical(){const yes=['medico','residente'].includes($('profession').value);$('professional').hidden=!yes;for(const id of ['crm','uf','specialty'])$(id).required=yes;}
const profileFields=['name','profession','specialty','crm','uf','rqe'];
const contactFields=['phone','postalCode','street','streetNumber','complement','district','city','addressState','institution'];
function fill(p,user){
 for(const k of profileFields)$(k).value=p?.[k]||'';
 for(const k of contactFields)$(k).value=p?.contact?.[k]||'';
 $('profile-email').value=user?.email||'';
 medical();
 $('profile-consent').hidden=!!p?.contact;
 $('accepted').required=!p?.contact;
 $('accepted').checked=false;
}
const safeError=e=>({'auth/invalid-credential':'E-mail ou senha incorretos.','auth/email-already-in-use':'Se já possui conta, entre ou recupere a senha.','auth/too-many-requests':'Muitas tentativas. Aguarde e tente novamente.','auth/unauthorized-domain':'Este endereço de homologação precisa ser autorizado no Firebase.','auth/network-request-failed':'Verifique a conexão.','permission-denied':'Não foi possível acessar o perfil. Confira o e-mail e as regras do Firebase.','auth/weak-password':'Escolha uma senha mais forte.'}[e?.code]|| (e?.code?'Não foi possível concluir. Confira a conexão e tente novamente.':e?.message||'Não foi possível concluir.'));
async function action(fn){if(busy||!api)return;busy=true;message('');try{await fn();}catch(e){message(safeError(e));}finally{busy=false;}}
let verificationWatch;

function waitForEmail(user){
 const controller=new AbortController();
 verificationWatch=controller;
 const {signal}=controller;
 const status=$('verification-status');
 let timer,checking=false,delay=4000;
 const cancelTimer=()=>clearTimeout(timer);
 const visible=()=>!signal.aborted && !document.hidden && navigator.onLine!==false;
 async function check(){
   cancelTimer();
   if(!visible() || checking)return;
   checking=true;
   try{
     const confirmed=await api.refresh(user);
     if(signal.aborted)return;
     if(confirmed){
       message('E-mail confirmado.');
       await render(confirmed,true);
       return;
     }
     status.textContent='Aguardando confirmação…';
     delay=4000;
   }catch{
     if(signal.aborted)return;
     status.textContent='Aguardando conexão para verificar seu e-mail…';
     delay=Math.min(delay*2,60000);
   }finally{
     checking=false;
     if(visible())timer=setTimeout(check,delay);
   }
 }
 signal.addEventListener('abort',cancelTimer,{once:true});
 document.addEventListener('visibilitychange',check,{signal});
 for(const event of ['focus','pageshow','online'])window.addEventListener(event,check,{signal});
 window.addEventListener('pagehide',cancelTimer,{signal});
 status.textContent='Aguardando confirmação…';
 void check();
}
async function render(user,openAfter=false){
 const wasWaiting=verificationWatch && user===current;
 verificationWatch?.abort();
 verificationWatch=null;
 const n=++revision;
 current=user;
 savedProfile=null;
 if(!user || !user.emailVerified){
   show(user?'verify':'login');
   try{await api.closeSession();}catch(e){if(n===revision)message(safeError(e));}
   if(user && n===revision)waitForEmail(user);
   return;
 }
 const shouldOpen=openAfter || wasWaiting || new URLSearchParams(location.search).has('entrar');
 show('account');
 $('enter-hub').hidden=true;
 $('retry-account').hidden=true;
 $('account-name').textContent='Carregando perfil…';
 $('account-email').textContent='';
 $('edit-profile').disabled=true;
 try{
   const p=await api.profile();
   if(n!==revision)return;
   savedProfile=p;
   if(!p?.contact){
     await api.closeSession();
     if(n!==revision)return;
     fill(p,user);
     if(!p)$('name').value=user.displayName||'';
     show('profile');
     $('profile-heading').focus();
     return;
   }
   $('account-name').textContent=p.name;
   $('account-email').textContent=user.email||'';
   $('edit-profile').disabled=false;
   $('enter-hub').hidden=false;
   if(shouldOpen)await enterHub(user,n);
 }catch(e){
   if(n!==revision)return;
   if(!savedProfile?.contact){
     $('account-name').textContent='Perfil indisponível';
     $('retry-account').hidden=false;
     $('retry-account').onclick=()=>action(()=>render(user,shouldOpen));
   }
   message(safeError(e));
 }
}
async function enterHub(user,n){
 if(!savedProfile?.contact || !user)return;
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
$('reset').onsubmit=e=>{e.preventDefault();action(async()=>{await api.reset($('resetemail').value.trim());message('Se houver uma conta associada, você receberá instruções de recuperação.');});};
$('resend-verification').onclick=()=>action(async()=>{await api.resend();message('E-mail de confirmação enviado.');});
$('profile').onsubmit=e=>{
 e.preventDefault();
 action(async()=>{
   const values=keys=>Object.fromEntries(keys.map(k=>[k,$(k).value]));
   const user=current,completing=!savedProfile?.contact;
   await api.saveProfile({...values(profileFields),contact:values(contactFields),accepted:$('accepted').checked});
   if(current===user){message('Perfil salvo.');await render(user,completing);}
 });
};
$('edit-profile').onclick=()=>{fill(savedProfile,current);show('profile');message('');};
document.querySelectorAll('[data-logout]').forEach(b=>b.onclick=()=>action(async()=>{
 const user=current;
 verificationWatch?.abort();
 verificationWatch=null;
 ++revision;
 try{await api.logout();}catch(e){if(current===user)await render(user);throw e;}
 clearPasswords();
 for(const id of ['email','newemail','resetemail'])$(id).value='';
 fill(null);
 $('account-name').textContent='';
 $('account-email').textContent='';
 message('Sessão encerrada.');
}));
try{api=await import('./firebase-hub-account.mjs');for(const id of ['login','register','reset'])$(id).inert=false;api.watch(render);}catch(e){message('Autenticação indisponível nesta versão. Verifique a conexão e a configuração do Firebase.');}
