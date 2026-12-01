# Conta do Hub — critérios de implantação

Prévia visual: conta-preview.html. Reutiliza a logo premium, Manrope, DM Serif Display, paleta e cards do index.html. Não coleta dados, não altera a Home e não autentica.

## Antes de ativar
- Usar projeto de autenticação dedicado ao Hub, independente da central-penido, ou comprovar isolamento de todas as políticas, funções, armazenamento e privilégios existentes antes de aceitar novos usuários. Não reutilizar o acesso de administrador como acesso de médico.
- Configurar Supabase Auth, e-mail confirmado, SMTP de produção, limites de abuso, URLs autorizadas e provedor Google. Usar SDK com versão fixada; não expor chaves secretas. Revisar termos e política de privacidade antes de coletar dados.
- Cadastro com nome, e-mail e categoria; CRM/UF para médicos e residentes, RQE opcional. Categoria e CRM autodeclarados não constituem verificação profissional. Permissões administrativas somente via atribuição confiável no servidor; MFA para administradores.
- Fazer login, cadastro, recuperação, confirmação, logout e sessão persistente. Preferências/favoritos por usuário com RLS por proprietário. Não armazenar dados clínicos de pacientes.
- Manter uma landing pública e preservar as rotas públicas necessárias para QR de questionários não identificáveis; não reativar armazenamento clínico desativado. Revisar os links existentes e não criar exceção genérica por query string.
- Restringir conteúdo profissional no servidor (incluindo HTML/JS/assets, APIs e caches/service worker). O repositório hoje é público: se houver necessidade de confidencialidade do conteúdo, avaliar mudança de visibilidade e remover conteúdo protegido do bundle público. Uma tela sobre a Home não é controle de acesso.
- Central administrativa: métricas agregadas, origem UTM, acesso por perfil administrativo, exclusão do próprio tráfego. Não misturar com dados clínicos.
- Testar em ambiente de homologação: celular e desktop, teclado, leitores de tela, login válido/inválido, recuperação, confirmação, expiração, acesso direto sem sessão, troca de conta, isolamento RLS, permissões administrativas, offline/PWA, QR, atualização automática, idiomas PT/EN/ES e regressão dos cards expansíveis.

Não publicar nem bloquear o Hub atual até aprovação dos testes de segurança e regressão.
