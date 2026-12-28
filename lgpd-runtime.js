/* Proteção de dados: sessão autenticada, questionários e direitos dos titulares.
   Registros clínicos não devem ser enviados a IA externa com identificadores. */
(function(){
'use strict';
function erro(msg){throw new Error(msg);}
window._hubRpc=async function(nome,dados){
  if(/^(?:score_|clinical_|uct_|uas7_|snot22_)/.test(nome))erro('Registro clínico de pacientes desativado no Hub.');
  if(nome!=='privacy_submit_request')erro('Operação indisponível.');
  const res=await fetch('/hub-conta',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({action:'privacidade',tipo:dados.p_kind})});
  if(!res.ok)erro('Não foi possível registrar a solicitação.');
};
window._scoreRpc=function(){return Promise.reject(new Error('O cadastro de pacientes foi desativado.'));};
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
async function solicitar(tipo){
  const descricao=tipo==='exclusao'?'exclusão de dados ou da conta':'acesso ou correção de dados';
  if(!confirm('Deseja registrar uma solicitação de '+descricao+'? O pedido será analisado conforme a legislação aplicável.'))return;
  try{await window._hubRpc('privacy_submit_request',{p_kind:tipo},true);alert('Solicitação registrada. Nenhum dado foi alterado ou excluído neste momento.');}
  catch(e){alert('Falha ao registrar: '+e.message);}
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
  const p=document.createElement('p');p.textContent='Cadastros, listas e novos registros clínicos de pacientes estão desativados. As calculadoras funcionam sem salvar dados. Registros históricos anteriores não foram excluídos e dependem de procedimento específico para acesso ou eliminação.';p.style.cssText='font-size:11px;line-height:1.45;color:#495866;margin:0 0 7px;';wrap.appendChild(p);
  function add(label,fn){
    const b=document.createElement('button');b.type='button';b.textContent=label;
    b.style.cssText='display:block;width:100%;text-align:left;padding:8px 10px;margin-top:5px;border:1px solid #dbe5eb;border-radius:8px;background:#f5f9fa;color:#0d1f2d;font-family:inherit;font-size:11.5px;line-height:1.4;font-weight:500;cursor:pointer;';
    b.addEventListener('click',fn);wrap.appendChild(b);
  }
  add('Editar meu cadastro',()=>location.assign('/acesso?editar=1'));
  add('Sair da conta',window.fazerLogout);
  add('Solicitar acesso ou correção',()=>solicitar('acesso_correcao'));
  add('Solicitar exclusão da conta',()=>solicitar('exclusao'));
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
function inicializar(){
  limparChavesLegadas();
  telaPrivacidade();
  if(typeof window.atualizarHero==='function')window.atualizarHero();
  if(typeof window.filtrarHomeArtigos==='function')window.filtrarHomeArtigos();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',inicializar);else inicializar();
})();
