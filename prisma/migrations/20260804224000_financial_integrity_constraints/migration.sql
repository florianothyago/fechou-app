ALTER TABLE "profissionais"
  ADD CONSTRAINT "profissionais_aluguel_mensal_non_negative"
  CHECK ("aluguel_mensal" >= 0);

ALTER TABLE "servicos"
  ADD CONSTRAINT "servicos_preco_base_non_negative"
  CHECK ("preco_base" >= 0);

ALTER TABLE "adicionais"
  ADD CONSTRAINT "adicionais_preco_non_negative"
  CHECK ("preco" >= 0),
  ADD CONSTRAINT "adicionais_valor_fixo_non_negative"
  CHECK ("valor_fixo" >= 0);

ALTER TABLE "reguas_comissao"
  ADD CONSTRAINT "reguas_comissao_percentuais_validos"
  CHECK ("percentual_a" BETWEEN 0 AND 10000 AND "percentual_b" BETWEEN 0 AND 10000 AND "percentual_c" BETWEEN 0 AND 10000);

ALTER TABLE "reguas_comissao_adicional"
  ADD CONSTRAINT "reguas_comissao_adicional_percentuais_validos"
  CHECK ("percentual_a" BETWEEN 0 AND 10000 AND "percentual_b" BETWEEN 0 AND 10000 AND "percentual_c" BETWEEN 0 AND 10000);

ALTER TABLE "pagamentos"
  ADD CONSTRAINT "pagamentos_valores_non_negative"
  CHECK ("valor_total" >= 0 AND "valor_servicos" >= 0 AND "valor_gorjeta" >= 0);

ALTER TABLE "comissoes"
  ADD CONSTRAINT "comissoes_valor_item_non_negative"
  CHECK ("valor_item" >= 0);

ALTER TABLE "comissoes_beneficiarios"
  ADD CONSTRAINT "comissoes_beneficiarios_valor_non_negative"
  CHECK ("valor" >= 0);

ALTER TABLE "saldo_profissional"
  ADD CONSTRAINT "saldo_profissional_saldo_non_negative"
  CHECK ("saldo_a_pagar" >= 0);

ALTER TABLE "agendamentos"
  ADD CONSTRAINT "agendamentos_duracao_valida"
  CHECK ("duracao_minutos" IS NULL OR "duracao_minutos" BETWEEN 1 AND 1440);
