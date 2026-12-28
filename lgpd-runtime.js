/* Proteção de dados: sessão autenticada, questionários e direitos dos titulares.
   Registros clínicos não devem ser enviados a IA externa com identificadores. */
(function(){
'use strict';
const SB='https://jpdtqtenlivxgjkyizcg.supabase.co';
const KEY='sb_publishable_CzAI8BUm2Po7CfobLlxv8A_NtuTil8j';
const AUTH='hub_secure_auth';
let refreshPending=null;
let recuperacaoPendente=null;
async function sincronizar(access){
  const r=await fetch('/hub-session',{method:'POST',headers:{Authorization:'Bearer '+access},cache:'no-store'});
  if(r.status!==204)throw Error('Não foi possível validar a sessão no servidor.');
}
function lerAuth(){try{return JSON.parse(sessionStorage.getItem(AUTH)||'{}');}catch(_){return {};}}
function erro(msg){throw new Error(msg);}
function limparCredenciais(){
  try{
    sessionStorage.removeItem(AUTH);
    sessionStorage.removeItem('hub_users');
    localStorage.removeItem('hub_session');
  }catch(_){}
  if(typeof window._bloquearApp==='function')window._bloquearApp();
}
function validoJwt(token){
  try{const p=JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));return Number(p.exp||0)*1000;}catch(_){return 0;}
}
function manterIdentidade(email,nome){
  localStorage.setItem('hub_session',JSON.stringify({email:String(email||'').toLowerCase(),nome:String(nome||''),v:3,exp:Date.now()+86400000}));
}
function armazenarAuth(email,nome,access,refresh){
  if(!access||!refresh)erro('A autenticação não retornou uma sessão válida.');
  const exp=validoJwt(access);if(exp<Date.now())erro('A sessão fornecida expirou.');
  sessionStorage.setItem(AUTH,JSON.stringify({access,refresh,exp}));
  manterIdentidade(email,nome);
}
async function token(){
  const a=lerAuth();
  if(a.access && a.exp>Date.now()+60000)return a.access;
  if(!a.refresh){limparCredenciais();erro('Registros clínicos não estão disponíveis na versão pública sem autenticação.');}
  if(!refreshPending){
    refreshPending=fetch(SB+'/auth/v1/token?grant_type=refresh_token',{
      method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},
      body:JSON.stringify({refresh_token:a.refresh})
    }).then(async r=>{const d=await r.json();if(!r.ok||!d.access_token||!d.refresh_token)erro('Sessão expirada. Faça login novamente.');
      const perfil=JSON.parse(localStorage.getItem('hub_session')||'{}');
      armazenarAuth(perfil.email,perfil.nome,d.access_token,d.refresh_token);
      await sincronizar(d.access_token);
      return d.access_token;
    }).catch(e=>{limparCredenciais();throw e;}).finally(()=>{refreshPending=null;});
  }
  return refreshPending;
}
async function rpc(nome,dados,autenticado=true){
  if(/^(?:score_|clinical_|uct_|uas7_|snot22_)/.test(nome))erro('Registro clínico de pacientes desativado no Hub.');
  const jwt=autenticado?await token():KEY;
  const res=await fetch(SB+'/rest/v1/rpc/'+nome,{
    method:'POST',headers:{apikey:KEY,Authorization:'Bearer '+jwt,'Content-Type':'application/json'},
    body:JSON.stringify(dados||{})
  });
  if(!res.ok)erro('Operação não autorizada ou indisponível ('+res.status+').');
  return res.status===204?null:res.json();
}
window._hubTokenValido=token;
window._sbToken=function(){return lerAuth().access||'';};
window._hubRpc=rpc;
window._scoreRpc=function(){return Promise.reject(new Error('O cadastro de pacientes foi desativado.'));};
window._iniciarSessao=function(email,nome,access,refresh){
  armazenarAuth(email,nome,access,refresh);
  var tela=document.getElementById('authScreen');if(tela)tela.style.display='none';
  if(typeof window._mostrarApp==='function')window._mostrarApp();
  if(typeof window._atualizarInfoUsuario==='function')window._atualizarInfoUsuario();
  try{if(typeof window.atualizarHero==='function')window.atualizarHero();}catch(_){}
  if(typeof window.toast==='function')window.toast('✓','Você entrou na sua conta.');
  return true;
};
window.fazerLogin=async function(){
  const campo=(id)=>document.getElementById(id);
  const email=(campo('loginEmail')?.value||'').trim().toLowerCase();
  const senha=campo('loginSenha')?.value||'';
  const aviso=campo('loginErr'),botao=campo('btnEntrarHub');
  const legado=campo('btnCadastroAntigo');
  const reenviar=campo('btnReenviarConfirmacao');
  if(legado)legado.hidden=true;
  if(reenviar)reenviar.hidden=true;
  aviso.textContent='';
  if(!email||!email.includes('@')||!senha){
    aviso.textContent='Informe um e-mail válido e sua senha.';return;
  }
  if(botao){botao.disabled=true;botao.textContent='Entrando…';}
  aviso.textContent='Verificando seus dados…';
  try{
    const resp=await fetch(SB+'/auth/v1/token?grant_type=password',{
      method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},
      body:JSON.stringify({email,password:senha})
    });
    const dados=await resp.json().catch(()=>({}));
    if(!resp.ok||!dados.access_token||!dados.refresh_token){
      const detalhe=String(dados.error_code||dados.error||dados.msg||dados.message||'').toLowerCase();
      if(resp.status===429){erro('Muitas tentativas de acesso. Tente novamente mais tarde.');}
      if(/not.confirmed|email.not.confirmed/.test(detalhe)){
        if(reenviar)reenviar.hidden=false;
        erro('O e-mail ainda não foi confirmado. Confira a mensagem do cadastro ou solicite outro código.');
      }
      if(/invalid|credentials|login|password/.test(detalhe)||resp.status===400)
        erro('E-mail ou senha incorretos. Você pode recuperar a senha abaixo.');
      erro('Não foi possível autenticar sua conta. Tente novamente.');
    }
    const meta=(dados.user&&dados.user.user_metadata)||{};
    if(typeof window._salvarLocal==='function')window._salvarLocal(email,meta);
    window._iniciarSessao(email,meta.nome||email,dados.access_token,dados.refresh_token);
    aviso.textContent='';
    campo('loginSenha').value='';
  }catch(e){
    const m=String(e&&e.message||'');
    aviso.textContent=/failed to fetch|networkerror|network request failed|load failed/i.test(m)
      ?'Não foi possível conectar ao servidor. Verifique a conexão e tente novamente.'
      :m||'Não foi possível entrar. Tente novamente.';
    // Contas antigas podiam existir apenas neste navegador, sem autenticação na nuvem.
    try{
      const antigos=JSON.parse(sessionStorage.getItem('hub_users')||'{}');
      if(antigos[email]&&legado)legado.hidden=false;
    }catch(_){}
  }finally{
    if(botao){botao.disabled=false;botao.textContent='Entrar';}
  }
};
window.reenviarConfirmacaoHub=async function(){
  const campo=document.getElementById('loginEmail');
  const aviso=document.getElementById('loginErr');
  const email=(campo?.value||'').trim().toLowerCase();
  if(!email||!email.includes('@')){aviso.textContent='Informe seu e-mail para reenviar a confirmação.';return;}
  const btn=document.getElementById('btnReenviarConfirmacao');
  if(btn)btn.disabled=true;
  try{
    const r=await fetch(SB+'/auth/v1/resend?redirect_to=https%3A%2F%2Fhubdoalergista.pages.dev%2F',{
      method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},
      body:JSON.stringify({type:'signup',email})
    });
    if(r.status===429)erro('Muitas solicitações. Tente novamente mais tarde.');
    if(!r.ok)erro('Não foi possível reenviar a confirmação. Tente novamente.');
    aviso.textContent='Se houver um cadastro pendente, enviaremos uma nova mensagem de confirmação. Confira também a pasta de spam.';
  }catch(e){aviso.textContent=e.message||'Falha de conexão. Tente novamente.';}
  finally{if(btn)btn.disabled=false;}
};
window.solicitarRecuperacaoSenha=async function(){
  const campo=document.getElementById('loginEmail');
  const aviso=document.getElementById('loginErr');
  const botao=document.getElementById('btnRecuperarSenha');
  const email=(campo&&campo.value||'').trim().toLowerCase();
  if(!email||!email.includes('@')){
    aviso.textContent='Digite seu e-mail no campo acima para recuperar a senha.';
    if(campo)campo.focus();
    return;
  }
  aviso.textContent='Enviando instruções de recuperação…';
  if(botao)botao.disabled=true;
  try{
    const destino='https://hubdoalergista.pages.dev/';
    const r=await fetch(SB+'/auth/v1/recover?redirect_to='+encodeURIComponent(destino),{
      method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},
      body:JSON.stringify({email})
    });
    if(r.status===429)erro('Muitas solicitações. Tente novamente mais tarde.');
    if(!r.ok)erro('Não foi possível enviar as instruções de recuperação. Tente novamente.');
    aviso.textContent='Se houver uma conta com esse e-mail, você receberá as instruções para redefinir a senha. Confira também a pasta de spam.';
  }catch(e){aviso.textContent=e.message||'Falha de conexão. Tente novamente.';}
  finally{if(botao)botao.disabled=false;}
};
window.abrirCadastroExistente=function(){
  const email=(document.getElementById('loginEmail')?.value||'').trim().toLowerCase();
  if(typeof window.authModo==='function')window.authModo('cadastro');
  const emailCampo=document.getElementById('cadEmail');
  if(emailCampo)emailCampo.value=email;
  try{
    const u=JSON.parse(sessionStorage.getItem('hub_users')||'{}')[email]||{};
    const nome=document.getElementById('cadNome');
    const categoria=document.getElementById('cadCategoria');
    if(nome&&u.nome)nome.value=u.nome;
    if(categoria&&u.categoria)categoria.value=u.categoria;
    if(typeof window._cadCatMudou==='function')window._cadCatMudou();
    const especialidade=document.getElementById('cadEspecialidade');
    if(especialidade&&u.especialidade)especialidade.value=u.especialidade;
  }catch(_){}
  const aviso=document.getElementById('cadErr');
  if(aviso)aviso.textContent='Seu cadastro anterior pode estar salvo apenas neste navegador. Para voltar a entrar com segurança, crie uma conta com esse e-mail e confirme a mensagem que receber.';
};
function mostrarRecuperacaoSenha(){window.exibirRecuperacaoHub();}
async function recuperarRetorno(){
  const hash=new URLSearchParams(location.hash.replace(/^#/,''));
  const search=new URLSearchParams(location.search);
  if((hash.get('type')||search.get('type'))!=='recovery')return;
  // Evita manter tokens de recuperação no histórico, em capturas ou em links compartilhados.
  if(typeof history!=='undefined'&&history.replaceState)
    history.replaceState(null,'',location.pathname);
  let access=hash.get('access_token'),refresh=hash.get('refresh_token');
  try{
    const tokenHash=hash.get('token_hash')||search.get('token_hash');
    if(!access&&tokenHash){
      const v=await fetch(SB+'/auth/v1/verify',{
        method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},
        body:JSON.stringify({token_hash:tokenHash,type:'recovery'})
      });
      const d=await v.json();
      if(!v.ok)erro('Link de recuperação inválido ou expirado.');
      access=d.access_token;refresh=d.refresh_token;
    }
    if(!access)erro('O link de recuperação está incompleto. Solicite um novo.');
    const r=await fetch(SB+'/auth/v1/user',{
      headers:{apikey:KEY,Authorization:'Bearer '+access}
    });
    if(!r.ok)erro('O link de recuperação expirou. Solicite um novo.');
    const u=await r.json();
    if(!u||!u.email)erro('Não foi possível validar o titular da conta.');
    recuperacaoPendente={access,refresh,email:u.email,nome:u.user_metadata&&u.user_metadata.nome||u.email};
    mostrarRecuperacaoSenha();
  }catch(e){
    const aviso=document.getElementById('loginErr');
    if(aviso)aviso.textContent=e.message||'Não foi possível validar o link de recuperação.';
    if(typeof window.abrirAuth==='function')window.abrirAuth('login');
  }
}
window.redefinirSenhaHub=async function(){
  const aviso=document.getElementById('novaSenhaErrHub');
  const senha=document.getElementById('novaSenhaHub')?.value||'';
  const repetida=document.getElementById('novaSenhaConfirmacaoHub')?.value||'';
  const botao=document.getElementById('btnSalvarNovaSenhaHub');
  if(!recuperacaoPendente){aviso.textContent='Solicite um novo link de recuperação.';return;}
  if(senha.length<12){aviso.textContent='Crie uma senha com pelo menos 12 caracteres.';return;}
  if(senha!==repetida){aviso.textContent='As senhas não coincidem.';return;}
  if(botao)botao.disabled=true;
  aviso.textContent='Atualizando sua senha…';
  try{
    const r=await fetch(SB+'/auth/v1/user',{
      method:'PUT',headers:{apikey:KEY,Authorization:'Bearer '+recuperacaoPendente.access,'Content-Type':'application/json'},
      body:JSON.stringify({password:senha})
    });
    if(!r.ok)erro('Não foi possível alterar a senha. Solicite um novo link.');
    const email=recuperacaoPendente.email;
    fetch(SB+'/auth/v1/logout',{
      method:'POST',headers:{apikey:KEY,Authorization:'Bearer '+recuperacaoPendente.access}
    }).catch(()=>{});
    recuperacaoPendente=null;
    limparCredenciais();
    const form=document.getElementById('formRedefinirSenha');
    if(form)form.style.display='none';
    if(typeof window.authModo==='function')window.authModo('login');
    const campo=document.getElementById('loginEmail');
    if(campo)campo.value=email;
    document.getElementById('loginErr').textContent='Senha alterada. Entre com sua nova senha.';
  }catch(e){aviso.textContent=e.message||'Erro ao atualizar a senha.';}
  finally{if(botao)botao.disabled=false;}
};
window.fazerCadastro=async function(){
  const get=id=>(document.getElementById(id)||{}).value||'';
  const aviso=document.getElementById('cadErr');
  const botao=document.querySelector('#formCad button.auth-btn');
  const email=get('cadEmail').trim().toLowerCase(),senha=get('cadSenha');
  const cat=get('cadCategoria'),nome=get('cadNome').trim(),esp=get('cadEspecialidade').trim();
  aviso.textContent='';
  if(!nome||!cat||!email.includes('@')){aviso.textContent='Informe nome, categoria e e-mail válido.';return;}
  if(cat==='especialista'&&!esp){aviso.textContent='Informe sua especialidade.';return;}
  if(senha.length<12){aviso.textContent='Use uma senha com pelo menos 12 caracteres.';return;}
  if(senha!==get('cadSenha2')){aviso.textContent='As senhas não coincidem.';return;}
  const meta={app:'hub',nome,categoria:cat,
    especialidade:cat==='especialista'?esp:(typeof CATEGORIA_LABEL!=='undefined'?CATEGORIA_LABEL[cat]||cat:cat),
    telefone:get('cadTelefone').trim(),endereco:get('cadEndereco').trim(),crm:'',rqe:null,interesses:(typeof _interessesSelecionados==='function'?_interessesSelecionados():[])};
  aviso.textContent='Solicitando cadastro…';
  if(botao){botao.disabled=true;botao.textContent='Enviando…';}
  try{
    const r=await fetch(SB+'/auth/v1/signup?redirect_to='+encodeURIComponent('https://hubdoalergista.pages.dev/'),{method:'POST',
      headers:{apikey:KEY,'Content-Type':'application/json'},
      body:JSON.stringify({email,password:senha,data:meta})});
    const d=await r.json().catch(()=>({}));
    if(!r.ok){
      const code=String(d.error_code||d.code||d.error||'').toLowerCase();
      const detalhe=String(d.msg||d.message||d.error_description||'');
      if(r.status===429||code.includes('rate_limit'))
        erro('O servidor atingiu o limite de solicitações de e-mail. Aguarde e tente novamente mais tarde.');
      if(code.includes('email_address_not_authorized'))
        erro('O serviço de e-mail ainda não está habilitado para este destinatário. O administrador precisa configurar SMTP próprio no Supabase.');
      if(/sending.*email|email.*sending|smtp|mailer/i.test(detalhe))
        erro('O servidor não conseguiu enviar a mensagem de confirmação. Avise o administrador do Hub.');
      if(/already.registered|already.exists/i.test(code+' '+detalhe))
        erro('Se já possui cadastro, use Entrar ou Esqueci minha senha, na tela inicial.');
      erro('Não foi possível solicitar o cadastro ('+r.status+'). Tente novamente ou entre em contato com o administrador.');
    }
    if(d.access_token&&d.refresh_token){
      if(typeof _salvarLocal==='function')_salvarLocal(email,meta);
      window._iniciarSessao(email,nome,d.access_token,d.refresh_token);
    }else{
      // O Supabase pode devolver 200 para um e-mail já cadastrado sem enviar e-mail.
      // Não presumir que a mensagem foi enviada; oferecer acesso à conta existente.
      
      if(typeof window._mostrarCodigo==='function')window._mostrarCodigo(email);
      const status=document.getElementById('cadEnvioStatus');
      if(status)status.textContent='Solicitação recebida. Se esta for uma nova conta, procure o código ou link de confirmação no e-mail e no spam. Caso já possua cadastro, utilize Entrar ou Esqueci minha senha.';
    }
    aviso.textContent='';
  }catch(e){
    const m=String(e&&e.message||'');
    aviso.textContent=/failed to fetch|networkerror|load failed/i.test(m)
      ?'Não foi possível conectar ao servidor de cadastro. Verifique a conexão e tente novamente.'
      :m||'Falha ao solicitar cadastro.';
  }finally{
    if(botao){botao.disabled=false;botao.textContent='Criar conta';}
  }
};

window.fazerLogout=async function(){
  window._bloquearApp();
  await fetch('/hub-session',{method:'DELETE',keepalive:true}).catch(()=>{});
  const a=lerAuth();
  if(a.access)fetch(SB+'/auth/v1/logout',{keepalive:true,method:'POST',headers:{apikey:KEY,Authorization:'Bearer '+a.access}}).catch(()=>{});
  limparCredenciais();
  try{sessionStorage.removeItem('hub_snot22_hist');sessionStorage.removeItem('hub_uct_hist');}catch(_){}
  sessionStorage.removeItem('hubVisitante');location.reload();
  if(typeof window._bloquearApp==='function')window._bloquearApp();
};
/* Registro de questionários de pacientes e QR Code desativados. */
const perguntaOriginal=window.perguntarIaHub;
const proibido=/(?:\b\d{3}[. ]?\d{3}[. ]?\d{3}[- ]?\d{2}\b)|(?:\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b)|(?:\b(?:CPF|RG|CNS|prontuário|nome completo|paciente:)[\s:]+\S+)/i;
window.perguntarIaHub=function(){
  const ta=document.getElementById('iaHubPergunta'),q=ta&&ta.value||'';
  if(proibido.test(q)){alert('Remova identificadores de pacientes antes de consultar a IA.');return;}
  if(!sessionStorage.getItem('hub_ia_avisado')){
    if(!confirm('Antes de enviar, confirme que a pergunta não contém informações que identifiquem um paciente. O conteúdo pode ser processado por serviço externo.'))return;
    sessionStorage.setItem('hub_ia_avisado','1');
  }
  if(typeof perguntaOriginal==='function')perguntaOriginal();
};
function limparChavesLegadas(){
  try{
    Object.keys(localStorage).filter(k=>k.indexOf('hub_aikey_')===0).forEach(k=>{
      const v=localStorage.getItem(k);
      if(v&&!sessionStorage.getItem(k))sessionStorage.setItem(k,v);
      localStorage.removeItem(k);
    });
  }catch(_){}
}
async function exportarDados(){
  alert('O cadastro de pacientes está desativado. Registros clínicos históricos não foram excluídos; o acesso deve ser solicitado ao responsável pelo tratamento dos dados.');
}
async function solicitar(tipo){
  const descricao=tipo==='exclusao'?'exclusão de dados ou da conta':'acesso ou correção de dados';
  if(!confirm('Deseja registrar uma solicitação de '+descricao+'? O pedido será analisado conforme a legislação aplicável.'))return;
  try{await rpc('privacy_submit_request',{p_kind:tipo},true);alert('Solicitação registrada. Nenhum dado foi alterado ou excluído neste momento. Acompanhe o andamento nesta seção.');}
  catch(e){alert('Falha ao registrar: '+e.message);}
}
async function consultarPedidos(){
  try{
    const jwt=await token();
    const resp=await fetch(SB+'/rest/v1/privacy_requests?select=kind,status,criado_em&order=criado_em.desc&limit=20',
      {headers:{apikey:KEY,Authorization:'Bearer '+jwt}});
    if(!resp.ok)erro('Consulta de pedidos indisponível.');
    const rows=await resp.json();
    const nomes={acesso_correcao:'Acesso/correção',exclusao:'Exclusão'};
    alert(rows.length?rows.map(x=>(nomes[x.kind]||x.kind)+' — '+x.status+' — '+new Date(x.criado_em).toLocaleDateString('pt-BR')).join('\n'):'Nenhuma solicitação registrada.');
  }catch(e){alert(e.message);}
}
function limparDadosLocais(){
  if(!confirm('Remover históricos clínicos antigos deste navegador e chaves de IA da sessão? Registros antigos do servidor serão preservados.'))return;
  try{
    ['hub_snot22_hist','hub_uct_hist','hub_uas7_hist','igPacientes','vacPacientes'].forEach(k=>{localStorage.removeItem(k);sessionStorage.removeItem(k);});
    Object.keys(localStorage).filter(k=>k.indexOf('hub_aikey_')===0).forEach(k=>localStorage.removeItem(k));
    Object.keys(sessionStorage).filter(k=>k.indexOf('hub_aikey_')===0).forEach(k=>sessionStorage.removeItem(k));
  }catch(_){}
  alert('Histórico local dos questionários e chaves de IA apagados. Os dados armazenados no servidor não foram alterados.');
}
function telaPrivacidade(){
  const destino=document.getElementById('page-perfil');
  if(!destino||document.getElementById('hub-privacidade'))return;
  const wrap=document.createElement('section');wrap.id='hub-privacidade';
  wrap.style.cssText='margin:14px 12px;padding:13px;border:1px solid #dbe5eb;border-radius:12px;background:white;';
  const h=document.createElement('h3');h.textContent='Privacidade e segurança';h.style.cssText='font-size:14px;line-height:1.4;font-weight:650;margin:0 0 7px;color:#0d1f2d';wrap.appendChild(h);
  const p=document.createElement('p');p.textContent='O acesso ao Hub exige login. Cadastros, listas e novos registros clínicos de pacientes estão desativados. As calculadoras funcionam sem salvar dados. Registros históricos anteriores não foram excluídos e dependem de procedimento específico para acesso ou eliminação.';p.style.cssText='font-size:11px;line-height:1.45;color:#495866;margin:0 0 7px;';wrap.appendChild(p);
  function add(label,fn){
    const b=document.createElement('button');b.type='button';b.textContent=label;
    b.style.cssText='display:block;width:100%;text-align:left;padding:8px 10px;margin-top:5px;border:1px solid #dbe5eb;border-radius:8px;background:#f5f9fa;color:#0d1f2d;font-family:inherit;font-size:11.5px;line-height:1.4;font-weight:500;cursor:pointer;';
    b.addEventListener('click',fn);wrap.appendChild(b);
  }
  add('Política de privacidade',()=>location.assign('privacidade.html'));
  add('Limpar dados clínicos antigos deste navegador e chaves de IA',limparDadosLocais);
  add('Limpar preferências deste dispositivo',()=>{
    if(!confirm('Apagar as áreas de interesse selecionadas neste dispositivo?'))return;
    localStorage.removeItem('hub_public_interesses');
    if(typeof window.preencherPerfil==='function')window.preencherPerfil();
    if(typeof window.atualizarHero==='function')window.atualizarHero();
    if(typeof window.carregarFeedHome==='function')window.carregarFeedHome(true);
  });
  add('Privacidade no uso da inteligência artificial',()=>location.assign('privacidade.html#ia'));
  destino.appendChild(wrap);
}
async function validarSessaoNaAbertura(){
  const sessao=lerAuth();
  if(!sessao.access && !sessao.refresh){
    limparCredenciais();
    return;
  }
  try{
    const jwt=await token();
    const resposta=await fetch(SB+'/auth/v1/user',{
      method:'GET',
      headers:{apikey:KEY,Authorization:'Bearer '+jwt},
      cache:'no-store'
    });
    // Ignorar respostas de uma sessão anterior se houve novo login ou saída.
    if(lerAuth().access!==jwt)return;
    if(resposta.status===401||resposta.status===403){
      limparCredenciais();
      return;
    }
    if(!resposta.ok)erro('Não foi possível validar a sessão.');
    const usuario=await resposta.json();
    if(!usuario || !usuario.id || !usuario.email){
      limparCredenciais();
      return;
    }
    const meta=usuario.user_metadata||{};
    manterIdentidade(usuario.email,meta.nome||usuario.email);
    if(typeof window._salvarLocal==='function')window._salvarLocal(usuario.email,meta);
    if(typeof window._mostrarApp==='function')window._mostrarApp();
    if(typeof window._atualizarInfoUsuario==='function')window._atualizarInfoUsuario();
    try{if(typeof window.atualizarHero==='function')window.atualizarHero();}catch(_){}
  }catch(e){
    // Falha na conexão não autoriza abrir o aplicativo sem validação.
    if(typeof window._bloquearApp==='function')window._bloquearApp();
    const aviso=document.getElementById('loginErr');
    if(aviso)aviso.textContent='Não foi possível validar sua sessão. Entre novamente para continuar.';
  }
}
async function confirmarRetornoCadastro(){
  const hash=new URLSearchParams(location.hash.replace(/^#/,''));
  const search=new URLSearchParams(location.search);
  const tipo=hash.get('type')||search.get('type');
  if(tipo!=='signup'&&tipo!=='email')return;
  let access=hash.get('access_token'),refresh=hash.get('refresh_token');
  const tokenHash=hash.get('token_hash')||search.get('token_hash');
  if(history&&history.replaceState)history.replaceState(null,'',location.pathname);
  try{
    if(!access&&tokenHash){
      const resp=await fetch(SB+'/auth/v1/verify',{
        method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},
        body:JSON.stringify({token_hash:tokenHash,type:tipo})
      });
      const dados=await resp.json().catch(()=>({}));
      if(!resp.ok)erro('O link de confirmação é inválido ou expirou.');
      access=dados.access_token;refresh=dados.refresh_token;
    }
    if(!access||!refresh)erro('Não foi possível concluir a confirmação. Entre com seu e-mail e senha.');
    const resp=await fetch(SB+'/auth/v1/user',{
      headers:{apikey:KEY,Authorization:'Bearer '+access},cache:'no-store'
    });
    if(!resp.ok)erro('Não foi possível validar o link de confirmação.');
    const usuario=await resp.json();
    if(!usuario||!usuario.id||!usuario.email)erro('Os dados da conta não foram confirmados.');
    const meta=usuario.user_metadata||{};
    if(typeof window._salvarLocal==='function')window._salvarLocal(usuario.email,meta);
    window._iniciarSessao(usuario.email,meta.nome||usuario.email,access,refresh);
  }catch(e){
    const aviso=document.getElementById('loginErr');
    if(aviso)aviso.textContent=e.message||'Não foi possível validar a confirmação de e-mail.';
    if(typeof window.abrirAuth==='function')window.abrirAuth('login');
  }
}
function instalarConta(){
  const modal=document.createElement('dialog');
  modal.id='contaHub';
  const campo=(id,label,auto,type='text')=>`<label>${label}<span><input id="${id}" name="${id}" autocomplete="${auto}" type="${type}" required ${auto==='new-password'?'minlength="12"':''} ${type==='tel'?'pattern="[0-9 ()+.-]{10,22}"':''}>${type==='password'?'<button type="button" aria-label="Mostrar senha" aria-pressed="false"><svg viewBox="0 0 24 24" width="23" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/></svg></button>':''}</span></label>`;
  modal.innerHTML=`<style>
  #contaHub{margin:auto;padding:0;border:0;border-radius:26px;width:min(434px,96vw);max-width:100%;max-height:94dvh;overflow:auto;overscroll-behavior:contain;background:radial-gradient(ellipse at 100% 0,#d3f4ef,transparent 52%),#eff5fa;color:#102f43;font:14px/1.5 Manrope,system-ui,sans-serif;box-shadow:0 28px 80px #001d3540}
  #contaHub::backdrop{background:#08273dd9;backdrop-filter:blur(9px)}
  #contaHub article{padding:30px 22px 22px}
  #contaHub header{display:flex;align-items:center;justify-content:center;gap:11px;font-size:18px;font-weight:800;letter-spacing:-.45px;margin-bottom:24px}
  #contaHub header img{border-radius:12px;box-shadow:0 4px 12px #00546724}
  #contaHub form{background:white;border:1px solid #e0ebef;border-radius:22px;padding:clamp(17px,5.5vw,26px);box-shadow:0 12px 32px #103d5510}
  #contaHub h2{font:800 clamp(22px,6vw,25px)/1.3 Manrope,system-ui,sans-serif;letter-spacing:-.65px;margin:0 0 18px;color:#10344a}
  #contaHub label{display:block;font-size:13px;font-weight:700;color:#304d60;margin:14px 0 0}
  #contaHub span{display:block;position:relative}
  #contaHub input,#contaHub select{box-sizing:border-box;width:100%;background:#f9fbfd;color:#102936;font:400 16px Manrope,system-ui,sans-serif;padding:0 13px;border:1px solid #c7d6df;border-radius:12px;height:48px;margin-top:6px}
  #contaHub span:has(button) input{padding-right:46px}
  #contaHub button,#contaHub a,#hubContaBtn{background:none;border:0;font:700 13px/1.45 Manrope,system-ui,sans-serif;color:#096975;cursor:pointer;padding:11px 0}
  #contaHub span button{position:absolute;right:2px;top:8px;width:44px;height:44px;display:grid;place-items:center;color:#536d7d}
  #contaHub span svg{width:20px}
  #contaHub span [aria-pressed=true]{color:#008174}
  #contaHub :focus-visible{outline:2px solid #13847b;outline-offset:2px}
  #contaHub :is(input,select):focus{outline:none;background:white;border-color:#26968f;box-shadow:0 0 0 3px #12998b17}
  #contaHub #btnRecuperarSenha{display:block;margin-left:auto;min-height:44px}
  #contaHub .auth-btn,#contaHub .outline{display:block;width:100%;border:1px solid transparent;border-radius:13px;padding:12px;margin:18px 0 0;background:linear-gradient(110deg,#103d59,#007a79);color:white;font-size:15px;min-height:48px;box-shadow:0 5px 12px #07546220}
  #contaHub #btnEntrarHub{margin-top:5px}
  #contaHub .outline{background:#f5fbfb;color:#08636b;border-color:#a5cdcc;box-shadow:none;margin-top:12px}
  #contaHub p,#contaHub footer{text-align:center;margin:16px 0 0;font-size:13px;color:#536b7d}
  #contaHub #formLogin p{display:flex;align-items:center;gap:12px;margin-top:20px}
  #contaHub #formLogin p:before,#contaHub #formLogin p:after{content:'';flex:1;height:1px;background:#deeaef}
  #contaHub footer:has(#voltarHub[hidden]){display:none}
  #contaHub footer button{color:#435f73;min-height:44px}
  #contaHub [role=status]:not(:empty){margin:12px 0;color:#773b19}
  #contaHub button:disabled{opacity:.6}
  @media(max-width:500px){#contaHub{width:100%;height:100dvh;max-height:100dvh;border-radius:0}#contaHub article{padding:calc(clamp(24px,7dvh,72px) + env(safe-area-inset-top)) clamp(12px,4.6vw,22px) 24px;max-width:440px;margin:auto}}
  </style><article><header><img src="/logo-premium-192.png" width="38" height="38" alt="">Hub do Alergista</header>
  <form id="formLogin"><h2>Entrar</h2>${campo('loginEmail','E-mail','username','email')}${campo('loginSenha','Senha','current-password','password')}
  <button id="btnRecuperarSenha" type="button">Esqueci a senha</button>
  <div role="status" id="loginErr"></div><button hidden type="button" id="btnReenviarConfirmacao">Reenviar confirmação</button>
  <button class="auth-btn" id="btnEntrarHub">Entrar</button><p>Primeira vez aqui?</p><button type="button" class="outline" id="criarHub">Criar conta</button></form>
  <form id="formCad" style="display:none"><h2>Criar conta</h2>
  ${campo('cadNome','Nome completo','name')}
  <label>Categoria profissional<select id="cadCategoria" required><option value="">Selecione</option>${Object.entries(CATEGORIA_LABEL).map(([v,t])=>`<option value="${v}">${t}</option>`).join('')}</select></label>
  ${campo('cadEspecialidade','Especialidade','off')}
  ${campo('cadTelefone','Telefone com DDD','tel','tel')}${campo('cadEndereco','Endereço profissional completo','street-address')}
  ${campo('cadEmail','E-mail','username','email')}${campo('cadSenha','Senha (mínimo de 12 caracteres)','new-password','password')}${campo('cadSenha2','Confirmar senha','new-password','password')}
  <p>Usamos seus dados para identificar sua conta e manter contato. <a href="/privacidade.html" target="_blank" rel="noopener">Privacidade</a></p>
  <div role="status" id="cadErr"></div><button class="auth-btn">Criar conta</button></form>
  <form id="formRedefinirSenha" style="display:none"><h2>Redefinir senha</h2>${campo('novaSenhaHub','Nova senha (mínimo de 12 caracteres)','new-password','password')}${campo('novaSenhaConfirmacaoHub','Confirmar senha','new-password','password')}<div role="status" id="novaSenhaErrHub"></div><button class="auth-btn" id="btnSalvarNovaSenhaHub">Salvar nova senha</button></form>
  <footer><button type="button" id="voltarHub">Voltar para entrar</button></footer></article>`;
  document.body.append(modal);
  const el=id=>document.getElementById(id);
  const perfil=document.createElement('button');
  perfil.id='hubContaBtn';
  const aviso=[...document.querySelectorAll('#page-mais div')].find(d=>d.id==='hubContaSlot' || d.textContent.trim().startsWith('Acesso livre, sem login')&&!d.children.length);
  if(aviso)aviso.replaceWith(perfil);else el('page-perfil').prepend(perfil);
  function exibir(id){
    for(const form of modal.querySelectorAll('form'))form.style.display=form.id===id?'':'none';
    el('voltarHub').hidden=id==='formLogin';
    modal.querySelectorAll('input[autocomplete$="-password"]').forEach(i=>{i.value='';i.type='password';i.nextElementSibling.setAttribute('aria-pressed','false');i.nextElementSibling.setAttribute('aria-label','Mostrar senha')});
    modal.setAttribute('aria-label',el(id).querySelector('h2').textContent);
    if(!modal.open)modal.showModal();
    modal.scrollTop=0;
  }
  window.exibirRecuperacaoHub=()=>exibir("formRedefinirSenha");
  window.authModo=window.abrirAuth=m=>exibir(m==='login'?'formLogin':'formCad');
  window._mostrarCodigo=email=>{
    exibir('formLogin');
    el('loginEmail').value=email;
    el('loginErr').textContent='Se a conta for nova, abra a mensagem de confirmação no seu e-mail. Confira também o spam.';
    el('btnReenviarConfirmacao').hidden=false;
  };
  let timer;
  window._mostrarApp=async ()=>{
    const access=lerAuth().access;
    if(!access)return;
    if(document.documentElement.hasAttribute('data-login')){
      try{
        await sincronizar(access);
        if(lerAuth().access!==access)return;
        if(location.pathname==='/'||location.pathname==='/index.html')location.reload();
        else location.replace('/');
      }catch{
        limparCredenciais();
        el('loginErr').textContent='Não foi possível iniciar a sessão. Tente novamente.';
      }
      return;
    }
    try{await sincronizar(access)}catch{limparCredenciais();el('loginErr').textContent='Falha ao confirmar o acesso. Entre novamente.';return}
    if(lerAuth().access!==access)return;
    clearInterval(timer);
    timer=setInterval(()=>token().catch(()=>window._bloquearApp()),30000);
    document.documentElement.classList.add('hub-auth-ok');
    sessionStorage.removeItem('hubVisitante');
    modal.close();
    modal.querySelectorAll('form').forEach(f=>f.reset());
    atualizarCategoria();
    perfil.textContent='Sair da conta';
    perfil.onclick=window.fazerLogout;
  };
  window._bloquearApp=()=>{
    clearInterval(timer);
    perfil.textContent='Entrar ou criar conta';
    perfil.onclick=()=>exibir('formLogin');
    document.documentElement.classList.remove('hub-auth-ok');
    exibir('formLogin');
  };
  function atualizarCategoria(){
    const esp=el('cadEspecialidade');
    esp.disabled=el('cadCategoria').value!=='especialista';
    esp.parentElement.parentElement.style.display=esp.disabled?'none':'';
  }
  el('cadCategoria').onchange=atualizarCategoria;
  atualizarCategoria();
  for(const b of modal.querySelectorAll('span button'))b.onclick=()=>{
    const i=b.previousElementSibling,mostrar=i.type==='password';
    i.type=mostrar?'text':'password';
    b.setAttribute('aria-pressed',String(mostrar));
    b.setAttribute('aria-label',mostrar?'Ocultar senha':'Mostrar senha');
  };
  for(const [id,fn] of [['formLogin',window.fazerLogin],['formCad',window.fazerCadastro],['formRedefinirSenha',window.redefinirSenhaHub]]){
    el(id).onsubmit=e=>{e.preventDefault();if(!el(id).querySelector('.auth-btn').disabled)fn()};
  }
  el('btnRecuperarSenha').onclick=window.solicitarRecuperacaoSenha;
  el('btnReenviarConfirmacao').onclick=window.reenviarConfirmacaoHub;
  el('criarHub').onclick=()=>{el('cadEmail').value=el('loginEmail').value;exibir('formCad')};
  el('voltarHub').onclick=()=>{recuperacaoPendente=null;exibir('formLogin')};
  modal.addEventListener('keydown',event=>{if(event.key==='Enter')event.stopPropagation()},true);
  modal.onclose=()=>{if(!document.documentElement.classList.contains('hub-auth-ok'))exibir('formLogin')};
  modal.oncancel=e=>{e.preventDefault();if(el('formLogin').style.display==='none')el('voltarHub').click();};
  window._bloquearApp();
  const tipo=new URLSearchParams(location.hash.slice(1)).get('type')||new URLSearchParams(location.search).get('type');
  if(['signup','email','recovery'].includes(tipo)){
    limparCredenciais();
    if(tipo==='recovery')recuperarRetorno();else confirmarRetornoCadastro();
  }else validarSessaoNaAbertura();
}
function inicializar(){
  limparChavesLegadas();
  // Migrar somente as preferências não sensíveis antes de descartar as sessões anteriores.
  try{
    if(!localStorage.getItem('hub_public_interesses')){
      const sessao=JSON.parse(localStorage.getItem('hub_session')||'{}');
      const usuarios=JSON.parse(sessionStorage.getItem('hub_users')||localStorage.getItem('hub_users')||'{}');
      const ints=(usuarios[sessao.email]||{}).interesses;
      if(Array.isArray(ints))localStorage.setItem('hub_public_interesses',JSON.stringify(ints.slice(0,3)));
    }
  }catch(_){}
  try{localStorage.removeItem('hub_users');}catch(_){}
  telaPrivacidade();
  instalarConta();
  if(typeof window.atualizarHero==='function')window.atualizarHero();
  if(typeof window.filtrarHomeArtigos==='function')window.filtrarHomeArtigos();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',inicializar);else inicializar();
})();
