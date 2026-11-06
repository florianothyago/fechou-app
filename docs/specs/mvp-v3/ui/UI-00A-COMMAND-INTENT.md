---
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../../execution/WORK-QUEUE.json).

# UI-00.A — Intenção financeira estável, independente de React/HTTP

Status: IMPLEMENTED_LOCAL — helper e 16 testes; wiring/PG/E2E da jornada pendentes. Base: ee09ad4. Dono: executor exclusivo desta microtarefa. Dependências: nenhuma para o helper; integração em telas depende UI-00.C e CORE-ID. Fonte normativa: IMP-02 / AC-02.1..4; UI-00 define contratos comuns.

## Resultado e escopo fechado

Criar `src/features/shared/commands/command-intent.ts` e `src/features/shared/commands/__tests__/command-intent.test.ts`. Não editar página, hook, backend, schema, storage global de outra feature ou dependências. O helper gerencia identidade e snapshot do comando; não faz fetch, não importa React/Next/Prisma e não afirma que uma operação foi persistida no servidor.

## Contrato obrigatório

- `CommandScope = {salonId:string; userId:string}`; ambos obrigatórios e não vazios, recebidos por injeção. Nunca derivar escopo por slug ou inventar sessão.
- `CommandState = 'prepared' | 'sending' | 'uncertain' | 'confirmed' | 'rejected'`.
- `CommandPayload`: objeto JSON de valores finitos, arrays e objetos simples. Proibir Date, undefined, NaN, Infinity, bigint, funções, ciclos e protótipos customizados. Chaves/ordem de objetos são canonizadas; ordem de arrays é preservada. Snapshot deep-clonado/deep-frozen não muda se o chamador editar o objeto original.
- `CommandIntent = {version:1; scope:Readonly<CommandScope>; lane:string; key:string; payload:Readonly<CommandPayload>; state:CommandState}`. Não persistir resposta do servidor, cookie, senha ou grant.
- Lane é identificador privado estável por ação+entidade, por exemplo `financeiro:pagar:profissional-123`. Não é URL externa nem credencial.
- `StoragePort`: `length`, `key(index)`, `getItem`, `setItem`, `removeItem`, compatível com sessionStorage e fake em memória. Storage opcional: sem ele o helper funciona só em memória. A UI futura decide usar sessionStorage somente para DTOs privados mínimos/permitidos.
- Construtor `new CommandIntentStore(storage?, newKey?)`; gerador padrão `globalThis.crypto.randomUUID()`; sem fallback Math.random. Keys respeitam formato aceito pelo servidor: `[A-Za-z0-9:_-]{1,200}`.
- `prepare(scope,lane,payload,allowedFields:readonly string[]):CommandIntent`: validar que todos os campos de primeiro nível estão explicitamente na allowlist do chamador; negar chaves sensíveis em qualquer nível (`senha`, `password`, `cookie`, `authorization`, `token`, `accessToken`, `jwt`, `secret`, `webhookSecret`, case-insensitive). Isso é defesa adicional, não detector universal de conteúdo sensível; allowlist do DTO permanece obrigatória.
- Chave de storage usa prefixo versionado e encodeURIComponent de cada parte do escopo/lane, sem colisão por separadores. Nenhum scan/clear fora do próprio prefixo/escopo.
- Primeira intenção recebe chave antes do envio. Se existe intenção pendente na lane com snapshot canônico igual, devolver mesma chave e mesmo payload (não criar UUID). Snapshot diferente enquanto `prepared/sending/uncertain` lança erro de conflito explícito, sem apagar o anterior. Nova intenção depois de terminal recebe chave nova mesmo com valores iguais.
- `get(scope,lane):CommandIntent|null`: recuperar de memória ou storage. Validar versão, escopo, lane, estado, key e payload do registro. `sending` recuperado de storage vira `uncertain` porque o resultado pode ter sido confirmado no servidor. `prepared` continua prepared. Registro corrompido/incompatível não é descartado silenciosamente: lançar erro tipado orientando reconciliação e não gerar nova chave automaticamente.
- `markSending(scope,lane,key)`, `markUncertain(scope,lane,key)`: exigem key atual. Transições válidas: prepared→sending; sending→uncertain; uncertain→sending; marcação idempotente do mesmo estado permitida. Terminal não volta para pendente. Objeto retornado sempre é snapshot imutável.
- `confirm(scope,lane,key)` / `reject(scope,lane,key)` finalizam somente sending/uncertain ou o mesmo terminal, com chave atual. Retornam `{intent:CommandIntent; cleanupFailed:boolean}`. Remover registro pendente do storage; manter resultado terminal em memória sem persistir recibo. Se removeItem falhar, **não transformar confirmação conhecida em rejeição/erro de negócio**: retornar terminal com cleanupFailed=true. Registro anterior remanescente ainda contém mesma key e poderá ser recuperado como incerto, nunca reenviado com key nova automaticamente.
- Falha de gravação em prepare/markSending lança erro de persistência antes de o chamador poder enviar. Em falha de persistência de markUncertain, preservar intenção/chave em memória e lançar erro tipado; controlador deve manter o estado incerto e permitir reconciliação. Não prometer recuperação após recarga se storage está indisponível.
- `clearScope(scope):void`: limpar memória/records somente do usuário+salão exatos. Uso previsto no logout/troca de conta será integrado em UI-00.C; não modificar useSession agora.

## Passos

1. Implementar tipos, erros tipados, canonização e snapshots, sem bibliotecas novas.
2. Implementar store injetável, persistência versionada, recuperação e transições.
3. Escrever casos comportamentais abaixo em Vitest/node com fake StoragePort; nenhum banco necessário para esta camada.
4. Rodar testes desta microtarefa, test:arch e TypeScript. Registrar arquivos, comandos, resultado e limites ao coordenador. Não editar documentos globais ou commitar.

## Aceite UI-00.A-AC

1. Objeto original editado e retorno de get editado não mudam snapshot/key; JSON com ordem distinta de chaves reutiliza intenção; arrays distintos não.
2. Resultado incerto/reload recupera key+payload; outro payload na mesma lane é bloqueado. Não autorizar replay sem autenticação: helper não é backend.
3. Duas intenções legítimas iguais, separadas por confirmação/rejeição, recebem keys diferentes. Resposta atrasada com key anterior não finaliza nova intenção.
4. Mesma lane em usuários/salões diferentes não cruza dados; clearScope preserva os demais escopos e chaves externas.
5. Dados JSON inválidos, chaves sensíveis, campos não permitidos e records corrompidos não geram comando enviável ou apagam pendência silenciosamente.
6. Falha de setItem impede primeiro envio; falha de removeItem depois de confirmação retorna confirmed com cleanupFailed. Memória pura funciona sem window/sessionStorage.
7. Preparar/marcar não executa nenhuma rede; sem imports de servidor no cliente.

## Limites e retorno

Esta fatia não conclui AC-02.1..4: integração de repasse/fechamento, limpeza no logout e SQL/E2E continuam obrigatórios. Não criar endpoint de consulta por operationId. Rollback remove consumidores futuros mantendo recibos no servidor; nunca apagar recibos/ledger para desfazer UI.

## Prompt para executor menor

> Implemente somente UI-00.A a partir desta spec e UI-00 comum. Você possui os dois arquivos indicados; outros agentes estão no repositório, não reverta trabalho alheio e não edite fontes fora do escopo. Preserve todos os contratos acima, escreva testes comportamentais e relate falhas. Não faça integração de páginas, fetch, migração, commit/push ou alteração de regra de negócio. Se precisar mudar contrato, pare a parte afetada e envie a divergência ao coordenador.
