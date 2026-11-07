---
lifecycle: historical
---

> **Histórico arquivado em 2026-11-05:** instruções, contagens e estados abaixo pertencem à data do registro. Não autorizam despacho; use a [execução vigente](../../../execution/README.md).

# IMP-03 — Cadastro, sessão e acesso revogado

Estado: especificado; entrega de recuperação de senha depende D-03. Prioridade: alta para revogação; média para onboarding de conta.
Dependências: IMP-02 para comandos quando aplicável; não migrar provedor de identidade.

## Evidência, risco e escolha

`src/app/login/page.tsx` pede novo login apesar de `sessionResponse` emitir sessão no cadastro. Middleware valida JWT; login verifica profissional ativa, mas `PrismaAgendaRepository.owned` não faz essa verificação do ator para cancelamento. Isso exige regressão de sessão emitida antes da desativação; não declarar exploração já executada.
Alternativas: sessão stateless até expirar ou autorização dinâmica no servidor. Recomenda-se revalidar usuário/profissional nas fronteiras privadas, inclusive replay, mantendo JWT para identificação.

## Contrato

- Cadastro bem-sucedido abre onboarding autenticado com confirmação persistente. Não apagar mensagens por timer; falha preserva campos não sensíveis. Não persistir senha em storage.
- Normalizar email por política única (trim/minúsculas) em cadastro/login/convites; antes de criar unicidade normalizada, auditar colisões do legado e não fundir contas automaticamente. Validação de entrada explícita, erros HTTP consistentes e proteção contra enumeração no login/recuperação.
- Manter papéis gestor/profissional e tenant atual. Nenhum superadmin global será criado. Gestor tem administração apenas do próprio salão.
- Verificar usuário existente e vínculo profissional ativo/same-tenant no servidor em todas as operações privadas e recuperação de recibos. Testar acesso depois de desativação e exclusão/revogação do usuário. Middleware não confia em headers recebidos do cliente.
- Logout remove cookie; sessão expirada conduz a login com destino interno permitido, sem open redirect. Verificar retorno de POST/GET inválidos e cookie seguro no ambiente final.
- Convite isolado da sessão, consumo único por vínculo, prazo atual preservado. Aceite concorrente cria um único usuário; inativação impede aceite e uso privado.
- Proteção de abuso em login/cadastro/convite público: limites configuráveis por IP e identificador de conta pseudonimizado, respostas 429 com Retry-After. Proposta inicial: 5 falhas/15min por combinação IP+conta e 100 tentativas/15min por IP; cadastro 10/h/IP. Documentar risco de IP compartilhado e calibrar por evidência. Produção com múltiplas réplicas exige estado compartilhado; memória por processo comprova somente execução local. Não armazenar email claro em logs do limitador.
- Recuperação de senha: contrato proposto de token aleatório forte, hash persistido, finalidade exclusiva, expiração 30min, uso único, resposta pública indistinguível para email existente/ausente e revogação de sessões após troca. Envio somente via port com provedor local de teste nesta etapa. D-03 define canal/provedor antes de ativar entrega real; não simular email enviado em produção sem entrega configurada. Schema/invalidação de sessão precisam desenho compatível antes de migration.

## Aceite

- AC-03.1: cadastro → área autenticada sem segundo login; duplicidade e erro de rede claros, com dados não sensíveis preservados.
- AC-03.2: profissional já logada e depois inativada não lê nem altera agenda/financeiro nem recupera recibo; gestor de outro salão é bloqueado.
- AC-03.3: convite não autentica sessão, expiração e corrida de aceite são verificadas; logout e redirect interno funcionam.
- AC-03.4: limiter produz 429 e recupera após janela; não permite contornar alternando representações do mesmo email.
- AC-03.5: se implementar recuperação após D-03, token expirado/usado não troca senha e sessões anteriores deixam de funcionar; não vaza token em logs.

## Testes e fronteiras

E2E-01/02/11 com sessões reais; testes de autorização e PostgreSQL para convites/recuperação. Read: identidade, auth/authz, middleware, shared HTTP. Write: identidade, fronteira HTTP comum, UI de login/convite e testes. Não chamar infraestrutura de identidade diretamente de application de outro módulo; usar port/fachada. Reversão de revogação não pode reabrir acessos bloqueados; fallback seguro é negar ação sensível. Supabase Auth não é o mecanismo atual e sua adoção seria outra decisão.
