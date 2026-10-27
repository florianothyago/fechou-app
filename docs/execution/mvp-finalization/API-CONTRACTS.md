# Contratos de integração congelados para as tarefas desta rodada

Base ee09ad4. Estes são contratos técnicos de implementação propostos para a rodada, não afirmações de endpoints já existentes. Mudança incompatível exige revisão do coordenador antes de outro executor consumir. Regras de produto/decisões D-01..04 continuam nas fontes originais. HTTP financeiro continua em reais BRL; JSON durável continua centavos. Adições não removem campos consumidos pelo código atual.

## CORE-ID — sessão privada (CID-A)

`GET /api/auth/me`: acrescentar `salonId:string`; manter `id:string` (usuário), `nome`, `email`, `papel:'gestor'|'profissional'`, `profissionalId:string|null`, `profissional` e `salao` existentes. UI converte id→userId, não deriva identidade por slug. O servidor resolve o tenant do ator validado e não aceita scope vindo do corpo/query. Ator removido/inativo é negado; nenhum hash/segredo é retornado.

## CORE-READY — prontidão (CID-D)

`GET /api/onboarding/status`: preservar contagens e completo; acrescentar `pendencias:Array<{code:'ACTIVE_PROFESSIONAL'|'ACTIVE_SERVICE'|'APPLICABLE_COMMISSION_RULE'|'BUSINESS_HOURS'|'TIME_ZONE';entityId?:string;action:'professionals'|'services'|'rules'|'configuration'}>`. `completo` deriva de invariantes backend, não de preferência de apresentação. TIME_ZONE só pode ser satisfeito pela fonte aprovada D-01, sem default de navegador. Sublocada com regras vigentes não recebe régua artificial.

## BKG-SUMMARY — gestão pública (AG-A)

Novo `POST /api/agenda/[id]/resumo-publico`, `Authorization: Bearer <bookingGrant>`; sem mutation body. DTO `{id:string,status:string,dataHoraCivil:string,duracaoMinutos:number,profissional:{id:string,nome:string},servico:{id:string,nome:string}}`. `dataHoraCivil` representa os campos civis da reserva (contrato legado wall-clock, não instante local inferido). Não retornar telefone/cliente/ledger/grant. Verificar assinatura/finalidade/expiração, bookingId, tenant e publicActorId atual no banco; resposta no-store. Cookie público sozinho não basta. Códigos de erro seguem padrão autorizado, sem dados cruzados. Mutação pública existente continua usando seu protocolo atual; não migrar token/body globalmente nesta tarefa.

## FIN-PREVIEW — fechamento (FIN-B)

Novo `POST /api/atendimentos/previa`, autenticado; body CloseInput atual, sem expectedPreviewVersion. Somente gestora do tenant ou profissional da própria comanda. DTO:

```ts
interface ClosePreview {
 agendamentoId: string
 unit: 'BRL'
 valorServicos: number
 valorGorjeta: number
 valorTotal: number
 descontoAplicado: number
 distribuicao: { salao: number; profissionais: { profissionalId:string; valor:number }[] }
 previewVersion: string
}
```

O backend usa o mesmo domínio/regras e interpreta descontos/gorjeta/assistente como o fechamento real. Prévia não grava pagamento/ledger/recibo, não reserva saldo e não chama gateway. Beneficiários são do tenant autorizados; não expor contatos/saldos de terceiros. `previewVersion` é digest estável do snapshot de negócio e inputs normalizados usados no cálculo (serviço, preços, adicionais, réguas, vínculos/geraFinanceiro, responsáveis e valores), com ordenação determinística. Excluir operationId, expectedPreviewVersion e timestamps de mera leitura do digest. Não é credencial nem prova de reserva de preço.

Adicionar **opcionalmente** `expectedPreviewVersion:string` ao comando de fechamento existente. Ausência preserva cliente legado. Presença inválida é 400; snapshot diferente na primeira mutação é 409 `PREVIEW_SUPERADA`, sem escrita, e exige obter nova prévia/confirmar nova intenção. Comparação é dentro da transação com os dados autoritativos. Replay de recibo já confirmado é autorizado e devolve o recibo original **antes de recalcular/exigir uma prévia nova**; não transformar sucesso passado em conflito por alteração posterior. CloseResult atual preservado. Testar explicitamente essa ordem e os dois caminhos de compatibilidade.

## FIN-SERIES — leitura de período (FIN-A/D)

Adicionar a `GET /api/historico` campos `unit:'BRL'`, `series:Array<{date:'YYYY-MM-DD';total:number}>` e `period:{fromInclusive:string;toExclusive:string;basis:'appointment-civil'|'settlement-instant';timeZone:string|null}`. Datas da série são chaves civis, não labels; preservar itens/resumoDiario/total/quantidade existentes durante migração. Últimos sete dias incluindo hoje usam `[hoje-6,amanhã)` e sete linhas, inclusive zeros confirmados. `timeZone=null` só indica limitação do contrato legado antes de D-01; não apresentar como dia operacional final. Corte final é integrado após TMP-C. Filtro inválido é 400, indisponibilidade é erro; não produzir série vazia de sucesso por falha.

## FIN-MOVEMENTS — seleção de estorno (FIN-E)

Novo `GET /api/financeiro/movimentos?cursor=&limit=&from=&to=` privado de gestora, com paginação estável por createdAt/id, limit inteiro 1..100 (default50), intervalo ISO validado e tenant obrigatório. DTO `{unit:'BRL',items:Array<{id:string;kind:string;amount:number;occurredAt:string;profissionalId:string|null;agendamentoId:string|null;estornoDeId:string|null;reversed:boolean;canReverse:boolean;description:string}>,nextCursor:string|null}`. `amount` tem o sinal do ledger em reais, `occurredAt` é instante UTC ISO. Cursor opaco codifica ordem e é validado; não traz credenciais nem permite mudar tenant.

`canReverse` é indicação da possibilidade conforme a regra existente: negar a linha que já é estorno/já foi estornada e limitações de saldo conhecidas. Não autoriza estorno nem promete que saldo não mudou depois da leitura. `estornar` revalida tudo na mesma transação, compensa uma linha e nunca apresenta isso como desfazer atendimento inteiro. Nenhuma mudança de semântica ou exclusão de movimento. Não expor contato/segredo. Campos de forma de saída/conferência novos só após D-02; registro antigo continua não classificado onde dado não existe.

## Protocolo comum de erros e integração

Preservar `{erro,code}` de erros; HTTP 401/403/409/429/5xx são diferenciados no cliente. Payload inválido em resposta 2xx não comprova comando confirmado e requer recuperação pela mesma key. Não logar body/grant/secret. Um único API-I integra rotas/authz/API.md depois de receber exports/DTOs dos owners dos módulos; workers de feature não inventam rota enquanto esse contrato estiver ausente. Toda integração traz testes de contrato, autorização e SQL/E2E quando exigido.

## CLOSING-CONTEXT — recuperação privada de fechamento

Implementado nesta rodada: `GET /api/atendimentos/[id]/fechamento`, sessão autenticada de gestora/profissional; `Cache-Control: private, no-store`. Retorna `{id,client,service,serviceId,price,additions:string[],status}`. Nomes são consultados no servidor, nunca persistidos no comando do navegador. `price` é referência atual do serviço/adicionais em reais BRL; não é recibo, valor historicamente cobrado ou FIN-PREVIEW. Consulta também atendimentos de outros dias/finalizados; limita tenant de atendimento e relações, e profissional só lê o próprio atendimento. Usuário removido/vínculo inativo:403; ausente/fora do escopo:404. Nenhuma mutação ou acesso público.

Esta tradução HTTP é uma fatia de API-I entregue junto do fechamento. Não aguarda agenda/CRM/fuso de áreas independentes. FIN-PREVIEW continua pendente no FIN-B.
