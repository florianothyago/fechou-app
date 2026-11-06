---
lifecycle: historical
---

> **Histórico arquivado em 2026-11-05:** instruções, contagens e estados abaixo pertencem à data do registro. Não autorizam despacho; use a [execução vigente](../../../execution/README.md).

# IMP-04 — Salão pronto para operar

Estado: especificado. Prioridade: média. Dependências: IMP-03; IMP-01 para confirmação de fuso; IMP-11 para componentes.

## Evidência e alternativa

`PrismaIdentidadeRepository.onboarding` aceita contagens independentes. `onboarding-wizard.tsx` guarda etapa/servicoId só na memória. Existem edição de catálogo em `cadastros/page.tsx` e `config-drawer.tsx`.
Riscos: prontidão falsa, repetição de cadastros após recarga e comportamentos divergentes. Alternativas: manter wizard linear ou checklist recuperável. Recomenda-se checklist derivado de configuração persistida e um formulário compartilhado por entidade.

## Contrato

- Definir apresentação dispensada separadamente de prontidão. Pular não cria cadastro fictício nem muda condições de uso.
- Checklist valida conjunto coerente: profissional ativa, serviço ativo/preço/duração válidos, expediente, fuso definido e regra financeira aplicável ao serviço que será usado. Mostrar pendências com link para corrigi-las.
- Salão com profissional sublocada respeita exceções financeiras vigentes; não exigir régua indevida apenas para completar checklist. Serviços comissionados sem regra devem ser sinalizados antes da primeira cobrança.
- Recarga identifica dados existentes e permite continuar/editá-los; voltar a uma etapa não cria duplicata. Validar API, não só botão. Falha parcial mostra o que já foi salvo.
- Reutilizar formulários de profissional, serviço, adicionais e régua entre drawer/cadastros/onboarding, preservando os acessos existentes. Nunca implementar segunda regra de comissão no frontend.
- Inativação preserva histórico e informa o impedimento quando há reservas ativas. Configuração de serviço afeta novas operações conforme regra atual; preços/regras de cobrança histórica são preservados em seus registros financeiros.
- Não introduzir vínculo obrigatório profissional-serviço baseado apenas no histórico; isso exige decisão de produto separada.

## Aceite e testes

- AC-04.1: serviço ativo sem régua e régua de serviço inativo não geram falso pronto para fechamento comissionado.
- AC-04.2: criar profissional, recarregar e continuar não duplica registro; cancelar etapa mantém estado salvo claramente identificado.
- AC-04.3: fluxo mínimo configura salão e conclui reserva/fechamento real; sublocada continua operável conforme `geraFinanceiro`.
- AC-04.4: percentuais inválidos/tenant cruzado/inativo são rejeitados também via API. Soft-delete preserva histórico e vínculos.

E2E-02/03/07; componentes para recarga/erro; PostgreSQL para vínculos. Read: identidade/catalogo, regras BR-CAD/COM; write: prontidão via ports/fachadas, UI compartilhada e testes. Persistência adicional de preferência de apresentação somente se necessária, com migration aditiva e contrato documentado. Reversão mantém dados criados; não apaga catálogo para reabrir onboarding.
