ALTER TABLE "regras_repasse" ADD COLUMN "dias_mes" INTEGER[] NOT NULL DEFAULT ARRAY[]::INTEGER[];
ALTER TABLE "ledger" ADD COLUMN "forma_saida" TEXT;
