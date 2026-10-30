CREATE TABLE "webhook_email_eventos" ("id" TEXT NOT NULL, "salon_id" TEXT NOT NULL, "mensagem_id" TEXT NOT NULL, "tipo" TEXT NOT NULL, "recebido_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "webhook_email_eventos_pkey" PRIMARY KEY ("id"));
CREATE INDEX "webhook_email_eventos_salon_id_idx" ON "webhook_email_eventos"("salon_id");
ALTER TABLE "clientes" ADD COLUMN "opt_out_email" BOOLEAN NOT NULL DEFAULT false;
