ALTER TABLE "profissionais" ADD COLUMN "aluguel_vencimento_dia" INTEGER NOT NULL DEFAULT 5;
ALTER TABLE "profissionais" ADD CONSTRAINT "profissionais_vencimento_dia_check" CHECK ("aluguel_vencimento_dia" BETWEEN 1 AND 31);
