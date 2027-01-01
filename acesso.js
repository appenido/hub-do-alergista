(() => {
'use strict';
const $=id=>document.getElementById(id);
const f=$('profile').elements, a=$('address').elements;
const sb='https://jpdtqtenlivxgjkyizcg.supabase.co/auth/v1/';
const key='sb_publishable_CzAI8BUm2Po7CfobLlxv8A_NtuTil8j';
const redirect='?redirect_to='+encodeURIComponent(location.origin+'/');
const route=/^#\/[a-zA-Z0-9_/-]+$/.test(location.hash)?location.hash:'';
const states='AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');
const areas='Medicina|Enfermagem|Farmácia|Fisioterapia|Nutrição|Odontologia|Biomedicina|Psicologia|Fonoaudiologia|Terapia ocupacional|Educação física|Outra'.split('|');
const labels={
 login:['Acesse sua conta','Entre com seu e-mail e senha para continuar.'],
 signup:['Crie sua conta','Use um e-mail ao qual você tenha acesso.',1],
 verify:['Como continuar','Escolha a opção adequada para o seu e-mail.',1],
 recover:['Recupere sua senha','Informe seu e-mail para receber um link de recuperação.'],
 reset:['Defina uma nova senha','Use uma senha diferente da anterior.'],
 profile:['Complete seu cadastro','Nome completo, telefone e profissão são obrigatórios para acessar o Hub.',2],
 address:['Complete sua localização','Informe o endereço profissional ou da instituição de ensino. O acesso só será liberado após concluir o cadastro.',3]
};
let email='',recovery='',busy=false,uid='';
function notice(text='',ok=false){
 $('message').textContent=text;
 $('message').classList.toggle('ok',ok);
 if(text)$('message').scrollIntoView({block:'nearest'});
}
function show(id,desc){
 for(const form of document.forms){
   form.hidden=form.id!==id;
   for(const input of form.querySelectorAll('input[name=password],input[name=confirmation]')){
     if(input.type==='text'){input.type='password';input.nextElementSibling.setAttribute('aria-label','Mostrar senha');input.nextElementSibling.innerHTML=icon('M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0a3 3 0 1 1 6 0');}
     if(form.hidden)input.value='';
   }
 }
 const [title,subtitle,n]=labels[id];
 $('title').textContent=title;
 if(id==='verify'){
   $('codePanel').open=false;
   $('verify').reset();
   $('intro').textContent=desc||email;
 }else $('intro').textContent=desc||subtitle;
 const etapaValida=Number.isInteger(n)&&n>=1&&n<=3;
 $('steps').hidden=!etapaValida;
 $('step').textContent=etapaValida?'ETAPA '+n+' DE 3':'';
 document.querySelectorAll('#steps i').forEach((i,k)=>i.classList.toggle('done',etapaValida&&k<n));
 if(['signup','recover','login'].includes(id))$(id).elements.email.value=email;
 notice(); $('title').focus({preventScroll:true});window.scrollTo(0,0);
}
function icon(path){
 return '<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';
}
function decorate(){
 const eye='M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0a3 3 0 1 1 6 0';
 for(const input of document.querySelectorAll('input[type=email],input[type=password]')){
   const pass=input.type==='password',wrap=document.createElement('span');
   input.setAttribute('aria-label',input.parentNode.textContent.trim());
   wrap.className='control';input.replaceWith(wrap);
   wrap.innerHTML=icon(pass?'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3':'M3 5h18v14H3zM3 6l9 7 9-7');
   wrap.append(input);
   if(!pass)continue;
   const button=document.createElement('button');button.type='button';
   button.setAttribute('aria-label','Mostrar senha');button.innerHTML=icon(eye);
   button.onclick=()=>{
    const visible=input.type==='password';
    input.type=visible?'text':'password';
    button.setAttribute('aria-label',visible?'Ocultar senha':'Mostrar senha');
    button.innerHTML=icon(eye+(visible?'M3 3L21 21':''));
   };
   wrap.append(button);
 }
 document.querySelectorAll('.primary').forEach(b=>b.insertAdjacentHTML('beforeend',icon('M4 12h16m-6-6 6 6-6 6')));
 const svg=$('anticorpo');
 // Ilustração vetorial de um anticorpo, em filamentos.
 let art='<g stroke="url(#fibra)" stroke-width="1.25" stroke-linecap="round">';
 for(const side of [-1,1]){
   art+='<g transform="translate(240 0) scale('+side+' 1)">';
   for(let j=0;j<17;j++){
    const t=j/16;
    art+='<path opacity="'+(.44+.49*t)+'" d="M'+(4+t*25)+' 282 C'+(40-t*38)+' 243 '+(-5+t*54)+' 193 '+(6+t*21)+' 162 S'+(82+t*28)+' 95 '+(89+t*19)+' '+(52+17*t)+'"/>';
    art+='<path opacity=".72" d="M'+(46+t*18)+' '+(149+14*t)+' C'+(84+t*18)+' 137 '+(97+t*25)+' 99 '+(118+t*16)+' '+(81+16*t)+'"/>';
   }
   art+='</g>';
 }
 art+='</g>';
 for(const [x,y,r] of [[82,248,10],[339,54,10],[57,116,6],[242,173,14],[404,245,8],[241,282,7],[123,92,11],[376,184,5],[296,32,5],[408,81,9],[144,295,6]]){
   art+='<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="url(#luz)"/>';
 }
 svg.insertAdjacentHTML('beforeend',art);
}
function conditional(){
 const student=f.estudante.value, doctor=student==='false'&&f.area.value==='Medicina';
 const specialty=f.especialista.value==='true';
 $('areaLabel').textContent=student==='true'?'Curso na área da saúde':student==='false'?'Profissão na área da saúde':'Profissão ou curso';
 const titles=['Médico(a)','Enfermeiro(a)','Farmacêutico(a)','Fisioterapeuta','Nutricionista','Cirurgião-dentista','Biomédico(a)','Psicólogo(a)','Fonoaudiólogo(a)','Terapeuta ocupacional','Profissional de educação física','Outra'];
 areas.forEach((area,k)=>{f.area.options[k+1].text=student==='false'?titles[k]:area;});
 $('other').hidden=f.area.value!=='Outra';
 $('doctor').hidden=!doctor;
 $('professional').hidden=student!=='false';
 $('specialty').hidden=!specialty;
 $('rqeBox').hidden=!(doctor&&specialty);
 $('rqeField').hidden=f.possui_rqe.value!=='true';
 for(const input of $('profile').querySelectorAll('input,select')){
   input.disabled=!!input.closest('[hidden]:not(form)');
   if(input.disabled)input.setCustomValidity('');
 }
}
function validate(form){
 const digits=s=>s.replace(/\D/g,'');
 for(const input of form.querySelectorAll('input:not(:disabled)')){
  const v=input.value.trim();
  let msg='';
  if(input.required&&!v)msg='Preencha este campo.';
  else if(input.name==='nome'&&!/^\p{L}[\p{L}\p{M}.'’ -]*\s+\p{L}[\p{L}\p{M}.'’ -]*$/u.test(v))msg='Informe nome e sobrenome.';
  else if(input.name==='telefone'&&!/^[1-9]\d{9,10}$/.test(digits(v)))msg='Informe o telefone com o DDD.';
  else if(input.name==='cep'&&(!/^\d{8}$/.test(digits(v))||!/[1-9]/.test(v)))msg='Informe os 8 dígitos do CEP.';
  else if(['rqe','crm'].includes(input.name)&&(!/^\d{1,9}$/.test(v)||!/[1-9]/.test(v)))msg='Digite somente o número do registro.';
  else if(['outra_area','especialidade','cidade','logradouro'].includes(input.name)&&v.length<2)msg='Preencha o campo por extenso.';
  else if(input.name==='confirmation'&&input.value!==form.elements.password.value)msg='As senhas precisam ser iguais.';
  input.setCustomValidity(msg);
 }
 return form.reportValidity();
}
async function auth(action,payload,bearer){
 const headers={apikey:key,'Content-Type':'application/json'};
 if(bearer)headers.Authorization='Bearer '+bearer;
 const res=await fetch(sb+action,{method:action==='user'?'PUT':'POST',headers,body:JSON.stringify(payload),cache:'no-store',signal:AbortSignal.timeout(18000)});
 const data=await res.json().catch(()=>({}));
 if(res.ok)return data;
 const code=data.error_code||data.code;
 if(code==='email_not_confirmed'){
   show('verify','Confirme o endereço '+email+' para entrar.');
   throw Error('Se precisar de outra mensagem, toque em Reenviar confirmação.');
 }
 if(res.status===429)throw Error('Limite de tentativas atingido. Aguarde alguns minutos antes de tentar novamente.');
 // A política de senha é definida no serviço de autenticação.
 const minimum=String(data.msg||data.message||data.error_description||'').match(/at least (\d{1,3}) characters/i);
 if(code==='weak_password'||minimum){
   if(minimum)throw Error('Use pelo menos '+minimum[1]+' caracteres na senha.');
   throw Error('Escolha uma senha mais forte. Evite senhas comuns ou já utilizadas.');
 }
 if(code==='same_password')throw Error('Escolha uma senha diferente da atual.');
 if(action.startsWith('token'))throw Error('Não foi possível entrar. Confira seu e-mail e sua senha.');
 if(action==='verify'||action==='user')throw Error('O link ou código é inválido ou expirou. Solicite outro.');
 if(code==='email_address_not_authorized'||code==='signup_disabled')throw Error('O cadastro não está disponível para este e-mail no momento. Se já tiver uma conta, use o login.');
 if(action.startsWith('signup')&&/already|exists/.test(code))return {};
 throw Error('Não foi possível concluir a solicitação. Confira os dados e tente novamente mais tarde.');
}
async function api(action,body={}){
 const res=await fetch('/hub-conta',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...body}),credentials:'same-origin',referrerPolicy:'origin',cache:'no-store',signal:AbortSignal.timeout(30000)});
 if(res.status===401){
   if(action==='perfil')return null;
   show('login');throw Error('Entre novamente para continuar.');
 }
 if(res.status===422)throw Error('Confira os dados do perfil e do endereço.');
 if(!res.ok||!res.headers.get('content-type')?.includes('application/json'))throw Error('Serviço de acesso indisponível. Tente novamente em instantes.');
 return res.json();
}
function openHub(){location.replace('/'+route);}
async function start({access_token,refresh_token}){
 if(!access_token||!refresh_token)throw Error('Entre com seu e-mail e senha para continuar.');
 const state=await api('entrar',{access_token,refresh_token});
 uid=state.id;
 if(state.completo)return openHub();
 const saved=await api('perfil');
 if(saved)return hydrate(saved);
 throw Error('Não foi possível verificar o cadastro. Entre novamente.');
}
function hydrate(state){
 uid=state.id;
 for(const [key,value] of Object.entries(state.perfil||{})){
  const el=f.namedItem(key)||a.namedItem(key);
  if(el&&value!==null)el.value=String(value);
 }
 conditional();
 show('profile','E-mail confirmado: '+state.email+'. Complete todos os dados obrigatórios para acessar o Hub.');
}
async function run(fn){
 if(busy)return;
 busy=true;notice();
 const buttons=[...document.querySelectorAll('button')];
 buttons.forEach(b=>b.disabled=true);
 try{await fn();}
 catch(e){notice(e instanceof TypeError||e.name==='TimeoutError'?'Falha na conexão. Confira sua internet e tente novamente.':e.message);}
 finally{busy=false;buttons.forEach(b=>b.disabled=false);}
}
async function submit(form){
 const data=Object.fromEntries(new FormData(form));
 if(data.email)email=data.email.trim().toLowerCase();
 const credentials={email,password:data.password};
 switch(form.id){
 case 'login':{
   const session=await auth('token?grant_type=password',credentials);
   form.reset();return start(session);
 }
 case 'signup':{
   const session=await auth('signup'+redirect,{...credentials,data:{app:'hub'}});
   form.reset();
   if(session.access_token)return start(session);
   // Uma resposta de sucesso também pode representar um cadastro repetido.
   // Não revelar se o e-mail está cadastrado nem prometer envio de um código.
   return show('verify');
 }
 case 'verify':return start(await auth('verify',{type:'signup',email,token:data.token}));
 case 'recover':
   await auth('recover'+redirect,{email});
   show('login');return notice('Se houver uma conta, você receberá um link para redefinir a senha. Confira também a pasta de spam.',true);
 case 'reset':
   await auth('user',{password:data.password},recovery);
   await auth('logout?scope=local',{},recovery).catch(()=>{});
   await api('sair');
   recovery='';form.reset();show('login');return notice('Senha alterada. Entre com a nova senha.',true);
 case 'profile':return show('address');
 case 'address':{
   if(!$('profile').checkValidity()){show('profile');validate($('profile'));return;}
   const perfil={...Object.fromEntries(new FormData($('profile'))),...data};
   for(const k of Object.keys(perfil))perfil[k]=perfil[k].trim()||null;
   for(const k of ['telefone','cep'])perfil[k]=perfil[k].replace(/\D/g,'');
   for(const k of ['estudante','especialista','possui_rqe'])if(k in perfil)perfil[k]=perfil[k]==='true';
   if(!perfil.estudante&&perfil.area==='Medicina'&&!perfil.especialista)perfil.possui_rqe=false;
   const saved=await api('salvar',{perfil,uid});
   if(!saved?.ok)throw Error('Não foi possível salvar o cadastro.');
   const checked=await api('estado');
   if(!checked?.completo||checked.id!==uid)throw Error('Cadastro incompleto. Confira todos os dados obrigatórios.');
   return openHub();
 }
 }
}
async function init(){
 const params=new URLSearchParams(location.search),hash=new URLSearchParams(location.hash.slice(1));
 const type=hash.get('type')||params.get('type');
 const token_hash=hash.get('token_hash')||params.get('token_hash');
 const edit=params.has('editar');
 if(!route)history.replaceState(null,'',location.pathname);
 if(hash.has('error')||params.has('error'))throw Error('Link inválido ou expirado. Solicite um novo envio.');
 if(['recovery','signup','email'].includes(type)){
   const result=token_hash?await auth('verify',{token_hash,type}):Object.fromEntries(hash);
   if(type==='recovery'&&result.access_token){recovery=result.access_token;return show('reset');}
   return start(result);
 }
 if(params.get('recuperar')==='1')return show('recover');
 const state=await api('perfil');
 if(state?.completo&&!edit)return openHub();
 if(state)hydrate(state);
}
decorate();
for(const area of areas)f.area.add(new Option(area,area));
for(const select of [f.uf_crm,a.uf]){
 select.add(new Option('UF',''));
 for(const state of states)select.add(new Option(state,state));
}
f.telefone.oninput=()=>{
 let v=f.telefone.value.replace(/\D/g,'').slice(0,11);
 f.telefone.value=v.replace(/^(\d{2})(\d)/,'($1) $2').replace(/(\d{4,5})(\d{4})$/,'$1-$2');
};
a.cep.oninput=()=>{a.cep.value=a.cep.value.replace(/\D/g,'').slice(0,8).replace(/^(\d{5})(\d)/,'$1-$2');};
$('profile').addEventListener('change',conditional);
conditional();
for(const form of document.forms){
 form.addEventListener('input',e=>{e.target.setCustomValidity('');if(form.elements.confirmation)form.elements.confirmation.setCustomValidity('');});
 form.onsubmit=e=>{e.preventDefault();if(validate(form))run(()=>submit(form));};
}
document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>{
 const form=b.form;
 if(form.elements.email)email=form.elements.email.value.trim();
 if(form.id!=='address'){form.reset();for(const item of form.querySelectorAll('input'))item.setCustomValidity('');}
 recovery='';show(b.dataset.go);
});
$('resend').onclick=()=>run(async()=>{
 await auth('resend'+redirect,{type:'signup',email});notice('O reenvio vale apenas para cadastros pendentes. Se já confirmou o e-mail, entre ou recupere sua senha.',true);
});
document.querySelector('.leave').onclick=()=>run(async()=>{await api('sair');location.replace('/acesso');});
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}).catch(()=>{});
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
// Um link de e-mail pode voltar à mesma aba, mudando somente o fragmento.
window.addEventListener('hashchange',()=>{
 const hash=new URLSearchParams(location.hash.slice(1));
 if(hash.has('error')||['signup','email','recovery'].includes(hash.get('type')))location.reload();
});
run(init);
})();
