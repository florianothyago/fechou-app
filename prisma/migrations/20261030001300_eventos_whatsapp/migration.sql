ALTER TABLE "mensagens_disparo" ADD COLUMN "uso_contabilizado_em" TIMESTAMP(3);
CREATE TABLE "eventos_whatsapp" ("id" TEXT NOT NULL PRIMARY KEY, "salon_id" TEXT NOT NULL, "chave_idempotencia" TEXT NOT NULL, "hash_corpo" TEXT NOT NULL, "recebido_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "eventos_whatsapp_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon"("id") ON DELETE RESTRICT ON UPDATE CASCADE);
CREATE UNIQUE INDEX "eventos_whatsapp_salon_id_chave_idempotencia_key" ON "eventos_whatsapp"("salon_id","chave_idempotencia");
