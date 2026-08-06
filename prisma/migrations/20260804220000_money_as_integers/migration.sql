DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "profissionais" WHERE "aluguel_mensal"::numeric <> round("aluguel_mensal"::numeric, 2) OR "aluguel_mensal" < 0 OR abs("aluguel_mensal"::numeric * 100) > 2147483647)
    OR EXISTS (SELECT 1 FROM "servicos" WHERE "preco_base"::numeric <> round("preco_base"::numeric, 2) OR "preco_base" < 0 OR "preco_base"::numeric * 100 > 2147483647)
    OR EXISTS (SELECT 1 FROM "adicionais" WHERE "preco"::numeric <> round("preco"::numeric, 2) OR "preco" < 0 OR "preco"::numeric * 100 > 2147483647 OR "valor_fixo"::numeric <> round("valor_fixo"::numeric, 2) OR "valor_fixo" < 0 OR "valor_fixo"::numeric * 100 > 2147483647)
    OR EXISTS (SELECT 1 FROM "pagamentos" WHERE "valor_total"::numeric <> round("valor_total"::numeric, 2) OR "valor_total" < 0 OR "valor_total"::numeric * 100 > 2147483647 OR "valor_servicos"::numeric <> round("valor_servicos"::numeric, 2) OR "valor_servicos" < 0 OR "valor_servicos"::numeric * 100 > 2147483647 OR "valor_gorjeta"::numeric <> round("valor_gorjeta"::numeric, 2) OR "valor_gorjeta" < 0 OR "valor_gorjeta"::numeric * 100 > 2147483647)
    OR EXISTS (SELECT 1 FROM "comissoes" WHERE "valor_item"::numeric <> round("valor_item"::numeric, 2) OR "valor_item" < 0 OR "valor_item"::numeric * 100 > 2147483647)
    OR EXISTS (SELECT 1 FROM "comissoes_beneficiarios" WHERE "valor"::numeric <> round("valor"::numeric, 2) OR "valor" < 0 OR "valor"::numeric * 100 > 2147483647)
    OR EXISTS (SELECT 1 FROM "ledger" WHERE "valor"::numeric <> round("valor"::numeric, 2) OR abs("valor"::numeric * 100) > 2147483647)
    OR EXISTS (SELECT 1 FROM "saldo_profissional" WHERE "saldo_a_pagar"::numeric <> round("saldo_a_pagar"::numeric, 2) OR "saldo_a_pagar" < 0 OR "saldo_a_pagar"::numeric * 100 > 2147483647)
  THEN
    RAISE EXCEPTION 'Dados monetarios invalidos para conversao em centavos';
  END IF;

  IF EXISTS (SELECT 1 FROM "reguas_comissao" WHERE "percentual_a" < 0 OR "percentual_a" > 100 OR "percentual_b" < 0 OR "percentual_b" > 100 OR "percentual_c" < 0 OR "percentual_c" > 100 OR "percentual_a"::numeric <> round("percentual_a"::numeric, 2) OR "percentual_b"::numeric <> round("percentual_b"::numeric, 2) OR "percentual_c"::numeric <> round("percentual_c"::numeric, 2))
    OR EXISTS (SELECT 1 FROM "reguas_comissao_adicional" WHERE "percentual_a" < 0 OR "percentual_a" > 100 OR "percentual_b" < 0 OR "percentual_b" > 100 OR "percentual_c" < 0 OR "percentual_c" > 100 OR "percentual_a"::numeric <> round("percentual_a"::numeric, 2) OR "percentual_b"::numeric <> round("percentual_b"::numeric, 2) OR "percentual_c"::numeric <> round("percentual_c"::numeric, 2))
  THEN
    RAISE EXCEPTION 'Percentuais invalidos para conversao em basis points';
  END IF;
END $$;

ALTER TABLE "profissionais" ALTER COLUMN "aluguel_mensal" TYPE INTEGER USING round("aluguel_mensal"::numeric * 100)::integer;
ALTER TABLE "servicos" ALTER COLUMN "preco_base" TYPE INTEGER USING round("preco_base"::numeric * 100)::integer;
ALTER TABLE "adicionais" ALTER COLUMN "preco" TYPE INTEGER USING round("preco"::numeric * 100)::integer;
ALTER TABLE "adicionais" ALTER COLUMN "valor_fixo" TYPE INTEGER USING round("valor_fixo"::numeric * 100)::integer;
ALTER TABLE "reguas_comissao" ALTER COLUMN "percentual_a" TYPE INTEGER USING round("percentual_a"::numeric * 100)::integer;
ALTER TABLE "reguas_comissao" ALTER COLUMN "percentual_b" TYPE INTEGER USING round("percentual_b"::numeric * 100)::integer;
ALTER TABLE "reguas_comissao" ALTER COLUMN "percentual_c" TYPE INTEGER USING round("percentual_c"::numeric * 100)::integer;
ALTER TABLE "reguas_comissao_adicional" ALTER COLUMN "percentual_a" TYPE INTEGER USING round("percentual_a"::numeric * 100)::integer;
ALTER TABLE "reguas_comissao_adicional" ALTER COLUMN "percentual_b" TYPE INTEGER USING round("percentual_b"::numeric * 100)::integer;
ALTER TABLE "reguas_comissao_adicional" ALTER COLUMN "percentual_c" TYPE INTEGER USING round("percentual_c"::numeric * 100)::integer;
ALTER TABLE "pagamentos" ALTER COLUMN "valor_total" TYPE INTEGER USING round("valor_total"::numeric * 100)::integer;
ALTER TABLE "pagamentos" ALTER COLUMN "valor_servicos" TYPE INTEGER USING round("valor_servicos"::numeric * 100)::integer;
ALTER TABLE "pagamentos" ALTER COLUMN "valor_gorjeta" TYPE INTEGER USING round("valor_gorjeta"::numeric * 100)::integer;
ALTER TABLE "comissoes" ALTER COLUMN "valor_item" TYPE INTEGER USING round("valor_item"::numeric * 100)::integer;
ALTER TABLE "comissoes_beneficiarios" ALTER COLUMN "valor" TYPE INTEGER USING round("valor"::numeric * 100)::integer;
ALTER TABLE "ledger" ALTER COLUMN "valor" TYPE INTEGER USING round("valor"::numeric * 100)::integer;
ALTER TABLE "saldo_profissional" ALTER COLUMN "saldo_a_pagar" TYPE INTEGER USING round("saldo_a_pagar"::numeric * 100)::integer;
