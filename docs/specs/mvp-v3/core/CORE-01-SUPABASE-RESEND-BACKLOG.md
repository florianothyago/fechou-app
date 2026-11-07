---
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../../execution/WORK-QUEUE.json).

# Backlog — integração Supabase Auth + Resend

Data: 2026-10-28. **Estado: selecionada e adiada por Thyago para a etapa de implementação. Não executar durante a prototipação.**

Pedido literal: “a integracao co supabase e resend. fica registrado em backlog para quando estivermos nesse momento de implementacao”. Direção escolhida: Supabase Auth para autenticação e Resend para e-mails transacionais (convite, confirmação quando aplicável e recuperação de acesso). Não houve configuração externa, compra, migração ou envio real.

## Vínculo com o plano existente

- `RECOVERY`: recuperação e política de revogação após troca de senha, D-03 e ambiente real ainda necessários.
- `UI-01.FINAL`: telas de login, convite e recuperação após escolha dos protótipos/fluxos.
- `API-I` / identidade: integração de sessão e preservação da relação entre usuário, salão, profissional e permissões.
- `CID-C`: fundação de controle de abuso existente; verificar e integrar proteção real, sem inferir que mecanismo isolado testado já está ativo.

Não criar novos IDs nem alterar a contagem de61 pacotes para registrar esta escolha. Não bloquear protótipos de UI/UX por esta integração futura.

## Escopo a detalhar quando a implementação começar

1. Conferir projeto/contas autorizados, domínio remetente, ambiente e limites atuais dos planos gratuitos. Domínio e serviço de envio são dependências de configuração; nenhuma compra está autorizada por este registro.
2. Definir mapeamento entre identidade do provedor e usuário/salonId/profissionalId existentes; manter autorização e isolamento no servidor, inclusive nas operações financeiras e nos replays.
3. Definir estratégia de migração de contas/credenciais existentes com prova local; não presumir compatibilidade de hashes nem criar segunda fonte ativa de senhas/sessões por conveniência.
4. Implementar login/logout/convite/recuperação conforme fluxo escolhido. Cliente pública permanece sem conta, salvo decisão posterior explícita.
5. Configurar Supabase Auth e SMTP Resend com chaves apenas no servidor/configuração apropriada; registrar variáveis necessárias sem expor segredos.
6. Fechar a política de expiração e revogação de sessões após troca/reset; validar controle de abuso e respostas que não revelem existência de conta.
7. Validar URLs/retorno, cookie e sessão no navegador desktop e Safari/iPhone; ambiente de produção com configuração adequada de HTTPS.
8. Provar fluxo completo de envio/recebimento com destinatário autorizado, link/código expirado/reutilizado, sessão anterior e acesso ao salão correto; registrar evidência e reversão de migração antes de publicar.

## Critério de saída

Contas existentes e novas conseguem acessar e recuperar a conta sem ampliar permissões ou misturar salões; mensagens chegam por envio configurado; política de sessões comprovada; testes reais e limites documentados. Prototipação, mock e sucesso de uma chamada isolada não concluem este item.

## Dependências e retomada

Selecionar este item somente quando Thyago retomar a implementação correspondente. D-03 está parcialmente resolvida pela escolha das ferramentas, mas a política de sessões e detalhes de migração/ambiente continuam pendentes. Prototipação atual permanece isolada em `docs/prototypes/ui-exploration-20261028/`.

Fontes para revalidar no momento: [Supabase Auth](https://supabase.com/docs/guides/auth/passwords), [Supabase SMTP](https://supabase.com/docs/guides/auth/auth-smtp), [Resend com Supabase SMTP](https://resend.com/docs/send-with-supabase-smtp), [limites Supabase](https://supabase.com/pricing), [limites Resend](https://resend.com/pricing).
