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
A produção segue com acesso público. A homologação possui controle no servidor e integração dos favoritos existentes por conta, sem importação automática dos itens locais. Não registrar dados clínicos no cadastro. O perfil autodeclarado não concede privilégios administrativos.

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

## Central administrativa — consulta agregada
A rota POST /central-firebase-report exige JWT Supabase válido e consulta ao papel administrativo existente no servidor. Retorna somente contagem de perfis completos no projeto compartilhado, perfis dos últimos 7/30 dias e categorias autodeclaradas. Não retorna nomes, e-mails, CRM ou UID. A consulta é manual, sem cache e não altera o analytics pseudônimo existente.

Para ativar: provisionar credencial de serviço Google exclusivamente de leitura no projeto hub-central-56cc9, revisar IAM e usar a variável secreta HUB_FIREBASE_REPORT_CREDENTIAL na Cloudflare Pages Functions. Preferir identidade federada sem chave se disponível; se chave for necessária, armazenar somente no gerenciador de segredos, nunca no GitHub, frontend ou chat. Não usar credencial Owner/Editor, nem conta de serviço Firebase Admin genérica. A API IAM de servidor não obedece às regras Firestore do cliente; restringir e auditar acesso. Não incluir dados clínicos nesse projeto. Sem credencial a rota retorna 503 e nenhum número fictício. Verificar permissões e cotas antes de ativar.
Referências: https://developers.google.com/identity/protocols/oauth2/service-account e https://docs.cloud.google.com/firestore/docs/reference/rest/v1/projects.databases.documents/runAggregationQuery.

Retenção, usuários ativos, conversão de cadastro por Instagram e exclusão dos perfis de teste requerem desenho adicional, consentimento e validação. Não inferir essas métricas a partir de sessões anônimas. A integração existente com favoritos está em homologação; não migra itens locais automaticamente.

Os testes com emulador ficam em tests-auth/. A homologação do commit c189c3d passou nas verificações de estabilidade, privacidade e autenticação no GitHub. O cadastro por e-mail, a confirmação, o primeiro perfil e a recuperação de senha foram verificados no emulador. A entrega de e-mail e o login Google reais permanecem pendentes. Em 01/12, a configuração pública do Firebase incluía o domínio de produção e ainda não incluía feature-login-premium-hub.hubdoalergista.pages.dev, domínio estável da prévia.

## Homologação do acesso ao conteúdo — 01/12/2026

Na branch, o servidor exige conta Firebase com e-mail confirmado e perfil com o aceite do piloto para entregar a Home, os catálogos e as APIs profissionais. O perfil continua autodeclarado, inclusive para estudantes. O servidor usa o token do próprio usuário para consultar a categoria e a versão e data de aceite no Firestore. O cookie de acesso é HttpOnly, Secure e dura até 15 minutos. A decisão positiva pode ser reutilizada por até dois minutos por processo com base no hash do token. O navegador renova o acesso enquanto a Home está aberta. A saída remove o cookie e encerra a sessão do SDK. A Central mantém sua autorização Supabase independente.

O worker servido pela homologação elimina os caches legados do Hub na ativação e deixa a área profissional dependente de conexão. Uma instalação que jamais se reconectou pode manter conteúdo que já recebeu. As rotas de pacientes, os recursos de tradução públicos, a instalação e a apresentação institucional continuam disponíveis sem conta. As funções Supabase dos scores aceitam a origem de produção; a abertura do formulário em uma prévia não comprova o envio. Para um ensaio de envio isolado, usar um backend de teste e dados fictícios. Não ampliar as origens aceitas pelo banco de produção.

Antes de liberar: validar o login Google e a entrega de e-mails com a conta de teste no domínio autorizado da prévia; comparar regras implantadas com a revisão da branch; confirmar o contato institucional, a exclusão e os termos definitivos; conferir o relatório administrativo com uma identidade de leitura; conferir a configuração *Fail closed* nas Pages Functions e as origens alternativas, prévias históricas e visibilidade do repositório. O controle atende ao domínio em que esta versão está implantada. A exclusividade não se estende a cópias públicas anteriores.
