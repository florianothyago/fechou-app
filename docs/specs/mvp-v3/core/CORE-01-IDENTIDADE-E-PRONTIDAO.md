---
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../../execution/WORK-QUEUE.json).

# CORE-01 — Identidade autorizada e salão realmente pronto

Base ee09ad4. Status: READY nas fatias A/B. Para recuperação manual da gestora, veja GESTORA-RECOVERY abaixo. Fontes: IMP-03/04 e AC-03.1..5, AC-04.1..4. Não reabrir DEC-021..025.

## Leitura e ownership

Ler AGENTS, IMP-03/04, `src/modules/identidade/{application/ports/IIdentidadeRepository.ts,application/ports/IdentidadeResults.ts,application/use-cases/IdentidadeUseCases.ts,infrastructure/PrismaIdentidadeRepository.ts,domain/IdentityPolicy.ts,index.ts}`, `src/lib/auth.ts`, `src/middleware.ts`, `src/lib/authz.ts` e testes de identidade/convites. Um único executor possui `src/modules/identidade/**` durante cada fatia. Rotas globais/auth e authz têm integrador próprio; não editar frontend. Não concorrer com ARC-03 nesta pasta.

## Fatias pequenas

### CID-A — Contrato autenticado mínimo (sem decisão de produto)

Adicionar `salonId:string` ao DTO autenticado de `/api/auth/me`; preservar `id` como ID do usuário, `papel`, `profissionalId` e campos existentes. UI mapeará `userId=data.id`, `salonId=data.salonId`. Não expor senha, hash, secret webhook, JWT ou outro tenant. Tipar papel como enum, conferir usuário no tenant e vínculo profissional ativo. Alteração aditiva; sem migration. Ownership: contrato/use-case/repo/me e teste de contrato; path HTTP só se necessário à tradução. Saída desbloqueia UI-00.C. AC-CID-A1: resposta de gestor/profissional tem IDs corretos; A não recebe B; usuário inexistente/inativo não recebe sessão operacional. AC-CID-A2: campo aditivo não quebra consumidores existentes.

### CID-B — Autorização dinâmica, inclusive replay

Confirmar por regressão H-01: login real, desativar profissional, tentar leitura/comando/replay. Definir snapshot explícito `{userId,salonId,profissionalId,professionalSalonId,professionalActive}` e política pura de identidade exportada pela fachada. Para leituras, facade de identidade resolve/valida ator atual; para mutações, adaptador de cada módulo busca o snapshot na **mesma transação** de autorização/replay, antes de executar ou devolver recibo. Não validar apenas no login, em middleware ou fora da transação de comando. Não passar Prisma pela facade nem abrir transação aninhada de identidade. Sem superadmin. Rotas privadas precisam de mapa completo rota→leitura/mutação→guard, incluindo financeiro/clientes/catálogo/comunicação. Aplicação da política em cada adapter pertence ao dono desse módulo e é integrada antes de ARC correspondente. O integrador único de rotas atualiza guardas de leitura; não editar rotas concorrente a outro backend.

O guard humano não é aplicado como se worker ou cliente público fossem usuários cadastrados. Atores públicos preservam validação de grant/vínculo atual na transação. O worker existente usa contexto interno explícito de serviço, criado somente na composição do processo autorizado e limitado aos tenants que o worker resolve; nunca um modo selecionável por header/body/operationId ou um usuário gestor fictício que bypassa HTTP. Testar que request privado não pode se declarar worker e que a autorização interna não recupera recibos de ator humano.

AC-CID-B1: sessão emitida antes de inativação/remoção não lê, escreve ou recupera recibo privado; sem efeitos novos no SQL. AC-CID-B2: tenant/role/entidade continuam verificados no replay, com recibo histórico preservado. AC-CID-B3: convites isolados, expiração e corrida continuam aprovados pelos testes existentes. Um preflight fora da transação não satisfaz este aceite.

### CID-C — Controles de conta e abuso

Separar normalização de email (trim/minúsculas) de eventual migração de unicidade; auditar colisões antes de regravar/fundir legado. Implementar limitador via port com clock injetado, chaves pseudonimizadas e Retry-After, usando propostas/aceites de IMP-03. Memória local não comprova múltiplas réplicas; o ambiente precisa declarar single-process ou fornecer store compartilhado antes do aceite produtivo. Recuperação por token hash/uso único pode ser preparada/testada com fake; envio real e política de revogação após troca dependem D-03. Sem inventar envio de email bem-sucedido. AC-03.4/5 continuam separados; não chamar CID-A/B de IMP-03 completo.

### CID-D — Prontidão coerente

Substituir contagens independentes por DTO aditivo `{completo,pendencias:[{code,entityId?,action}],profissionais,servicos,reguas}` derivado de profissional/serviço ativos, regra aplicável ao serviço que será cobrado e expediente válido; fuso é pendência explícita após CORE-02. Sublocada respeita `geraFinanceiro`, não exige régua artificial. `pular onboarding` é apresentação, não prontidão. AC-CID-D1: régua de serviço inativo não conta; serviço comissionado sem régua não é pronto; conjunto válido permite reserva+fechamento; exceção sublocada preservada. AC-CID-D2: backend deriva estado após recarga, sem flags falsas ou cadastros fictícios. API/invariantes de catálogo pertencem a seu dono; UI-01 consome o DTO.

## GESTORA-RECOVERY — Recuperação manual da gestora

O responsável pelo sistema opera o script manualmente no ambiente autorizado. Este é o [padrão revisável da D-03](../DECISIONS.md#atualização-de-2026-11-22--recuperação-manual-da-gestora).

1. Confirme por um canal confiável a solicitação da gestora e os identificadores do salão e da conta. Disponibilize `DATABASE_URL` no ambiente do processo a partir da configuração protegida do banco autorizado.
2. Simule para validar que os dois identificadores correspondem a uma gestora. A simulação só consulta o banco e dispensa a senha. Confira o nome do salão, o e-mail mascarado e a versão atual das sessões (data e hora ou `null` se ainda não houve troca).

       bun --no-env-file scripts/recuperar-gestora.ts --salon-id ID_DO_SALAO --user-id ID_DA_GESTORA --dry-run

3. Use `--apply` com os mesmos identificadores para efetivar a troca. Forneça uma senha nova pela entrada padrão, usando leitura oculta. O exemplo abaixo funciona em Bash ou Zsh com o rastreamento de comandos desativado. Use de seis caracteres até 72 bytes, sem quebras de linha ou marcador BOM (caractere invisível que pode vir de arquivos de texto).

       (
         set +x
         printf 'Nova senha: ' >&2
         if IFS= read -r -s senha; then
           printf '\n' >&2
           printf '%s\n' "$senha"
         fi
       ) | bun --no-env-file scripts/recuperar-gestora.ts --salon-id ID_DO_SALAO --user-id ID_DA_GESTORA --apply

4. Oriente a gestora a entrar com a nova senha, usando o canal seguro combinado. Se houver limite de tentativas de login em memória ativo no processo da aplicação, aguarde a janela dele (até 15 minutos) antes de uma nova tentativa. Registre apenas o horário, os identificadores, o responsável e o resultado da operação. Se a recuperação falhar, use o código informado e consulte a versão da sessão com `--dry-run` antes de repetir. Um aviso de desconexão após o sucesso indica que a troca foi aplicada.

A aplicação grava a nova senha protegida e a nova versão de sessão na mesma transação. A escrita exige que o salão, a conta, o papel de gestora e a versão de sessão ainda correspondam ao que foi consultado. A versão cresce mesmo quando duas trocas ocorrem no mesmo milissegundo. As sessões anteriores recebem HTTP 401 no próximo acesso protegido, e o login com a nova senha emite uma sessão válida.

A prévia e o aceite recusam convites e links de redefinição cuja emissão seja anterior à recuperação da autora. Para links antigos sem autora identificada, vale a recuperação mais recente de uma gestora do mesmo salão. Como a emissão do link é registrada em segundos, gere links novos a partir do segundo seguinte à recuperação.

A prova automatizada executa o script em PostgreSQL descartável, confirma que a simulação preserva as contas, verifica a rejeição de alvos indevidos, confere que outra usuária e outro salão mantêm seus dados e sessões e valida o HTTP 401 pelo controle de acesso existente.

## Testes, integração e reversão

Por fatia: testes puros/contrato; para CID-B/C/D, PostgreSQL com tenants/atores reais e cenários de revogação. E2E-01/02/11 conforme IMP-10; nenhuma sessão JWT fabricada como prova de login. Rodar gates comuns. Reversão de UI preserva contrato aditivo; não reabrir acesso revogado, fundir emails ou apagar usuários para voltar testes.

## Prompt para modelo menor

> Execute somente CID-A/B/C/D atribuído, lendo os arquivos indicados e os AC originais. Confirme exclusividade de paths e preserve outros agentes. Entregue contrato/testes/evidência; sem frontend, migração de email, provedor ou token policy inventados. Dependência ausente bloqueia só a fatia afetada. Para CID-B use autorização transacional de verdade; não declare completo com preflight/mock.
