# Conta Hub — Firebase / homologação

Projeto Firebase: hub-central-56cc9 (Spark). Aplicativo Web registrado e provedores Google e e-mail/senha ativados conforme capturas do console. Firestore default e regras publicadas conforme histórico exibido pelo console. Região e regras completas ainda requerem confirmação técnica.

## Código
- conta-preview.html: interface visual, formulários e estado da conta.
- firebase-hub-account.mjs: SDK modular fixado em 12.11.0, Auth, perfil e operações de favoritos.
- firebase-account-ui.mjs: integração de formulários, sessão, verificação de e-mail, recuperação e edição do perfil.
- firestore-hub-auth.review.rules: referência das regras publicadas, bloquear acesso por padrão.
- conta-piloto-termos.html: minuta exclusivamente de homologação; validar controlador, contato e bases legais antes de cadastro público.
- hub-paginas.js: entrada Minha conta nas preferências, apenas na branch.
- _headers: no-store na página de conta e proteção de indexação.

## Estado
Não fazer merge sem revisar. O código clínico em produção continua público. A tela de autenticação não constitui controle de acesso aos assets. O repositório público também não garante exclusividade. Não registrar dados clínicos. Os favoritos ainda precisam ser conectados aos controles de favoritos existentes, com migração opcional dos dados locais e isolamento ao trocar de conta. Não utilizar credenciais ou perfil autodeclarado para autorização administrativa.

## Testes obrigatórios
1. Confirmar ambiente de homologação restrito e domínio OAuth autorizado.
2. Verificar e-mail/senha: cadastro, envio de confirmação, reenvio, verificação, login, recuperação, logout e persistência. Testar também senha incorreta, bloqueios e rede indisponível.
3. Google em Chrome/Safari; navegador interno do Instagram deve orientar abertura externa se popup bloqueado. Não solicitar senha Google no Hub.
4. Perfil: CRM/UF e especialidade para médicos, RQE opcional; estudante sem CRM. E-mail verificado obrigatório. Não tratar CRM autodeclarado como verificação pelo conselho.
5. Regras: anônimo negado, e-mail não verificado negado, usuário A não lê/escreve perfil ou favoritos de B, tentativa de inserir papel admin negada, alterações de aceite e datas negadas, documentos válidos de A permitidos. Testar com emulador e piloto antes do lançamento.
6. Favoritos e troca de conta: não revelar registros de outro usuário; integrar identificadores estáveis e evitar dados clínicos.
7. Central: métricas agregadas, consentimento de analytics existente, UTM sem identificadores pessoais, administrador com autenticação separada e autorização server-side. Não enviar UID/e-mail para analytics público.
8. Revisar privacidade/termos e email de suporte, fluxo de exclusão de conta e dados, limites de uso e mitigação de abuso. Não ativar Blaze sem autorização.
9. Definir autenticação server-side para recursos profissionais; preservar rotas QR autorizadas, termos, instalação e landing. Rever origem dos assets, conteúdo do GitHub público e cache PWA.
10. Regressão desktop/mobile e PT/EN/ES, scores QR, cards expansíveis, preferências, busca, notícias, módulos e atualização diária.

Até aprovação de todos os testes relevantes, manter versão pública atual sem bloqueio e não iniciar campanha.
