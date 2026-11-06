---
lifecycle: reference
---

> **Referência de contrato/aceite:** consulte a seção v3 e as decisões datadas mais recentes. Estar nesta pasta não significa implementação integral ou aceite. Trabalho pendente é definido exclusivamente pela [fila vigente](../../../execution/WORK-QUEUE.json).

# COM-A — Brief Comercial, Roteiro de Descoberta e Oferta Revisável do Piloto

**Data:** 2026-10-27
**Status:** Pronto para revisão e preenchimento por Thyago (`PILOT-SALON` e `PRICE-TERMS` abertos — zero preços, clientes ou promessas inventadas).
**Regra de Privacidade (`OPS-04`):** Não versionar nomes reais de clientes finais, números de telefone pessoais, dados bancários ou comprovantes de transferência neste arquivo público. Manter dados sensíveis no canal privado de Thyago e registrar aqui apenas identificadores operacionais, estrutura da oferta e status de validação.

---

## 1. Ficha de Identificação e Descoberta do Primeiro Salão (`COM-A`)

> Preencher durante ou imediatamente após a conversa/observação presencial da rotina no salão candidato.

| Campo | Valor / Status | Evidência / Observação |
| --- | --- | --- |
| **Código Interno do Salão Candidato** | `[PENDENTE: ex. PILOT-01]` | Não expor razão social/CNPJ se confidencial |
| **Decisor(a) (Quem aprova e paga)** | `[PENDENTE: Papel/Iniciais]` | Confirmar autonomia de decisão |
| **Operadoras do Dia a Dia** | `[PENDENTE: Nº de gestoras / Nº de profissionais]` | Quantas comissionadas vs sublocadas |
| **Controle Atual Utilizado** | `[PENDENTE: Caderno / Planilha / Outro sistema]` | Onde ocorrem erros ou retrabalho hoje |
| **Tempo Gasto Hoje no Fechamento/Repasse** | `[PENDENTE: min/dia ou horas/semana]` | Medido ou relatado pela gestora |
| **Principal Dor Relatada (Sem Indução)** | `[PENDENTE]` | Ex.: divergência de comissão, furo de agenda, esquecimento de retorno |
| **Critério da Gestora para Pagar pelo Sistema** | `[PENDENTE]` | O que precisa funcionar na 1ª semana para valer o pagamento |

### Roteiro de Observação da Rotina (Sem Promessa de Retorno)
1. **Agendamento e Mudanças:** Como um horário é marcado hoje? Quem avisa a cliente e a profissional quando há remarcação?
2. **Fechamento de Comanda:** Como calculam régua de comissão (Salão / Fornecedor / Executor), adicionais, taxa de maquininha, assistente e gorjeta?
3. **Acerto de Contas e Caixa:** Como sabem quanto cada profissional tem a receber (`saldoAPagar`) e se algum lançamento foi estornado?
4. **Retorno de Clientes (CRM):** Como identificam clientes que passaram do ciclo de retorno (ex.: 60 dias) e como evitam mandar mensagem duplicada?

---

## 2. Oferta Revisável dos Três Pilares (`COM-B` — `DEC-025`)

### O Problema que o Fechou Resolve no Salão
Salões com equipe comissionada e sublocada perdem tempo e dinheiro quando agenda, cálculo de comissões complexas (serviço + adicionais + fornecedor + assistente + gorjeta) e histórico de retorno das clientes ficam espalhados entre WhatsApp, caderno e planilha.

### Escopo Entregue no Piloto (Os 3 Pilares do MVP)
1. **Pilar 1 — Agenda Operacional e Reserva Pública:**
   - Página pública do salão (`/[slug]`) com horários disponíveis reais, confirmação com link seguro de gestão (`bookingGrant`) e bloqueio de conflitos.
   - Agenda da gestora e portal individual da profissional (`/profissional`) com isolamento de acesso.
2. **Pilar 2 — Fechamento Financeiro, Comissões e Caixa Auditável:**
   - Motor de comissões (`ComissionEngine`) com réguas configuráveis (Salão/Fornecedor/Executor), modos `herda`/`proprio`/`fixo` para adicionais, gorjeta, assistente e profissionais sublocadas.
   - Prévia antes de confirmar (`FIN-B`), proteção contra cobrança duplicada em queda de rede (`Idempotency-Key`), saldo por profissional, repasses e conferência de caixa.
3. **Pilar 3 — CRM de Retenção e Comunicação Rastreável:**
   - Histórico de atendimentos e fila de clientes elegíveis para retorno, respeitando opt-out e cooldown promocional.
   - **Modo de Comunicação Acordado no Piloto:**
     - `[ ]` **Modo Assistido (`wa.me`):** O sistema prepara a mensagem e o link oficial do WhatsApp; a gestora revisa e dispara manualmente (`FECHOU_WEBHOOK_DELIVERY_ENABLED=false`).
     - `[ ]` **Modo Automatizado (Webhook):** Disparo via worker após aprovação explícita do provedor e credenciais do salão.

### Implantação Assistida e Responsabilidades
- **O que está incluído na implantação assistida (`OPS-03`):**
  - Configuração inicial do catálogo de serviços, adicionais, profissionais e réguas de comissão junto com a gestora.
  - Acompanhamento assistido do primeiro turno real de operação (agendar $\rightarrow$ atender $\rightarrow$ fechar $\rightarrow$ conferir saldo/caixa).
  - Canal direto de suporte com Thyago em horário comercial acordado: `[PENDENTE: definir janela e SLA de suporte]`.
- **Responsabilidades do Salão:**
  - Conferir e aprovar os percentuais das réguas de comissão e preços cadastrados antes do início das operações.
  - Manter o controle anterior em paralelo durante os primeiros `[PENDENTE: N]` dias até a reconciliação final assinada pela gestora.

---

## 3. Termos Comerciais e Condições (`PRICE-TERMS` — Preenchimento Exclusivo de Thyago)

> **Atenção:** Nenhum valor abaixo deve ser inferido ou preenchido pelo agente sem decisão explícita de Thyago.

| Item Comercial | Definição Pendente (`PRICE-TERMS`) |
| --- | --- |
| **Modalidade Inicial** | `[ ] Piloto pago com prazo fixo` / `[ ] Assinatura mensal direta` |
| **Taxa de Implantação Assistida (Setup)** | `R$ [PENDENTE]` |
| **Mensalidade Recorrente** | `R$ [PENDENTE] / mês` |
| **Data de Início da Cobrança / Vencimento** | `[PENDENTE: DD/MM/AAAA]` |
| **Canal de Recebimento Escolhido por Thyago** | `[PENDENTE: PIX / Boleto / Link manual]` |
| **Critério Objetivo de Aceite do Piloto** | Executar reserva $\rightarrow$ fechamento $\rightarrow$ repasse $\rightarrow$ caixa em 2 turnos consecutivos sem divergência de centavos e sem intervenção manual no banco. |

---

## 4. Checklist de Passagem para Cobrança e Receita Conciliada (`COM-C` $\rightarrow$ `COM-D`)

- [ ] **1. Entrevista e escolha do salão concluídas (`COM-A`):** decisor, operadoras e rotina atual registrados no controle privado.
- [ ] **2. Termos e preços definidos por Thyago (`PRICE-TERMS`):** proposta revisada e apresentada ao decisor.
- [ ] **3. Implantação assistida executada (`PIL-A` / `COM-C`):** gestora e profissional operaram suas jornadas reais sem edição manual no banco.
- [ ] **4. Cobrança manual emitida e conciliada (`COM-D`):** pagamento efetivamente recebido e conciliado por Thyago (proposta aceita não conta como receita antes da liquidação financeira).
