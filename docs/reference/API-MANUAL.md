---
title: Conferir a API local manualmente
updated: 2026-11-06
status: current
lifecycle: reference
knowledge_kind: reusable
project: Fechou
---

# Conferir a API local manualmente

> **Objetivo:** repetir pelo terminal as consultas da auditoria e entender status HTTP, autorização e conteúdo do JSON. Os exemplos de consulta não alteram cadastros ou dinheiro.

## Também dá para ver no navegador

Entre no aplicativo com o papel desejado e abra as ferramentas de desenvolvedor do navegador (Inspecionar). Na aba **Rede/Network**, filtre **Fetch/XHR** e execute a ação na tela. Ao selecionar uma requisição:

- **Headers/Cabeçalhos:** rota, método e status HTTP.
- **Payload/Request:** parâmetros ou JSON enviados.
- **Response/Resposta:** JSON devolvido pelo servidor, inclusive campos que a interface não mostra.

Repetir o mesmo fluxo em sessões separadas da gestora, profissional e recepcionista permite comparar as respostas. “Copiar como cURL”, quando disponível, reproduz a requisição com a sessão dessa pessoa; o comando carrega essa autenticação e deve ser usado apenas no ambiente local da conferência.

## 1. Confirmar o servidor

Na raiz do repositório `Vittra/`:

```sh
curl -sS http://localhost:3000/api/health | python3 -m json.tool
```

Esperado: `status: ok`, `database: ok`. O ambiente de desenvolvimento deve usar o PostgreSQL local identificado; nunca trocar seu destino pelo `.env` remoto para tentar fazer um teste passar.

## 2. Fazer login e guardar a sessão

```sh
python3 scripts/auditoria-api-login.py --cookies /tmp/fechou-recepcao.cookies
```

Digite o e-mail da conta local de recepcionista e a senha quando solicitado. A senha não aparece na tela e não fica escrita no comando. O auxiliar só acessa o servidor local e guarda um cookie privado em arquivo temporário; não sobrescreve uma sessão existente. Repetir com outros arquivos, por exemplo `/tmp/fechou-gestora.cookies` e `/tmp/fechou-profissional.cookies`, entrando com a conta do respectivo papel.

O login é uma chamada `POST /api/auth/login` com JSON `{email, senha}`. O servidor responde com o cookie `fechou-session`. Nas próximas chamadas, `curl -b` apresenta essa sessão: o servidor identifica a pessoa, o salão e o papel. Só mudar uma propriedade `role` no corpo de uma chamada não muda a permissão.

Conferir quem está autenticado:

```sh
curl -sS -b /tmp/fechou-recepcao.cookies \
  http://localhost:3000/api/auth/me | python3 -m json.tool
```

## 3. Conferir acesso e conteúdo

Agenda da recepção, com JSON formatado:

```sh
curl -sS -b /tmp/fechou-recepcao.cookies \
  http://localhost:3000/api/agenda | python3 -m json.tool
```

Esperado: HTTP 200 e dados apenas do próprio salão. Conferir os campos, não só o status. A recepção pode receber preços/itens e totais necessários para cobrar as comandas dos atendimentos do dia, conforme decisão de Thyago em 2026-11-06. Conferir que não recebe divisão, comissões, lucro, saldos, repasses, caixa, despesas ou relatórios financeiros; Clientes também não deve expor total gasto.

Financeiro, exibindo cabeçalhos e status:

```sh
curl -i -b /tmp/fechou-recepcao.cookies \
  http://localhost:3000/api/financeiro/repasses
```

Esperado: HTTP 403. A rota financeira não deve funcionar para recepção nem profissional. Sem cookie, uma rota privada deve responder 401:

```sh
curl -i http://localhost:3000/api/auth/me
```

| Conta | Consulta | Resultado esperado |
| --- | --- | --- |
| Gestora | `/api/agenda`, `/api/financeiro/repasses` | 200, somente o próprio salão |
| Recepcionista | `/api/agenda`, `/api/clientes` | 200 com projeção permitida para o papel |
| Recepcionista | `/api/financeiro/repasses` | 403 |
| Profissional | `/api/profissional/ganhos?periodo=dia&ref=2026-11-06` | 200, apenas os próprios ganhos; trocar a data |
| Profissional | `/api/financeiro/repasses` | 403 |
| Sem sessão | `/api/auth/me` | 401 |
| Pessoa autenticada | `/api/clientes/ID_DE_OUTRO_SALAO` | 403 ou 404, sem dados do outro salão |

Um 400 pode ser parâmetro inválido, não falha de permissão. Exemplos de parâmetros reais: semana usa `inicio=YYYY-MM-DD`; mês da agenda usa `inicio` e `fim`; ganhos da profissional usa `periodo=dia|semana|mes` e `ref=YYYY-MM-DD`.

## 4. Calcular uma prévia sem fechar a comanda

Com ID de atendimento da massa local de teste e a conta correta:

```sh
curl -i -b /tmp/fechou-gestora.cookies \
  -H 'Content-Type: application/json' \
  --data '{"agendamentoId":"ID_DO_ATENDIMENTO_DE_TESTE","formaPagamento":"pix"}' \
  http://localhost:3000/api/atendimentos/previa
```

Essa rota POST calcula uma prévia. Já `/api/atendimentos/fechar` e `/api/saldos/pagar` gravam dinheiro. Para testar escrita, repetição, concorrência e reversões, usar a massa exclusiva do [script de auditoria](../../tests/e2e/auditoria-mvp.spec.ts) no banco E2E verificado 55435, sem reaproveitar atendimentos demo ou reais.

A mesma intenção de escrita deve reutilizar `Idempotency-Key` e o mesmo corpo para recuperar uma resposta perdida. Outra intenção usa outra chave. A API gerar uma chave quando ela falta não torna repetição sem chave segura.

## 5. Conferir o que foi gravado

A chamada HTTP não mostra automaticamente o banco. A auditoria faz uma leitura separada no PostgreSQL usando Prisma, após a resposta da API. Os valores da API são normalmente em BRL: `200` significa R$ 200. No banco, os campos monetários são inteiros em centavos: `20000` significa R$ 200. Confira a unidade de cada contrato antes de comparar.

Uma tela dizer “pago” ou a API retornar 200 não basta: conferir pagamento, comissão, lançamento, saldo e eventual recibo da mesma operação. O script faz essas comparações dentro do salão exclusivo que criou.

## 6. Ler os resultados

- 200/201: a consulta/operação foi aceita; ainda é preciso conferir corpo, escopo e persistência quando aplicável.
- 400: entrada recusada; ler a mensagem e conferir parâmetros.
- 401: sessão ausente, inválida ou revogada.
- 403: pessoa reconhecida, mas ação negada ao papel/escopo.
- 404: recurso ausente ou não visível nesse escopo; não implica permissão para procurar recursos de terceiros.
- 409: conflito, por exemplo horário ocupado ou repetição incompatível.
- 5xx: falha do servidor; guardar rota, horário e identificação da operação, sem concluir que uma escrita não ocorreu.

Ao terminar as consultas, apagar apenas os arquivos temporários de cookie que você criou. Para repetir o mesmo login sem sobrescrever o anterior, use outro nome de arquivo.

Para rodar os testes do auxiliar, sem login real:

```sh
python3 tests/auditoria-api-login.test.py
```
