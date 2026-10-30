ALTER TABLE "profissionais" ADD COLUMN "whatsapp" TEXT, ADD COLUMN "especialidade" TEXT, ADD COLUMN "convite_expira_em" TIMESTAMP(3);
ALTER TABLE "reguas_comissao" ADD COLUMN "salon_id" TEXT;
UPDATE "reguas_comissao" r SET "salon_id"=s."salon_id" FROM "servicos" s WHERE s.id=r."servico_id";
ALTER TABLE "reguas_comissao" ALTER COLUMN "servico_id" DROP NOT NULL;
CREATE TABLE "reguas_servicos" (
 "salon_id" TEXT NOT NULL, "regua_id" TEXT NOT NULL, "servico_id" TEXT NOT NULL,
 CONSTRAINT "reguas_servicos_pkey" PRIMARY KEY ("regua_id","servico_id"),
 CONSTRAINT "reguas_servicos_regua_id_fkey" FOREIGN KEY ("regua_id") REFERENCES "reguas_comissao"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 CONSTRAINT "reguas_servicos_servico_id_fkey" FOREIGN KEY ("servico_id") REFERENCES "servicos"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "reguas_servicos" ("salon_id","regua_id","servico_id") SELECT "salon_id",id,"servico_id" FROM "reguas_comissao" WHERE "servico_id" IS NOT NULL;
CREATE INDEX "reguas_servicos_salon_id_servico_id_idx" ON "reguas_servicos"("salon_id","servico_id");
-- Keep the former service relation for compatibility; all new writes use salon ownership and links.
