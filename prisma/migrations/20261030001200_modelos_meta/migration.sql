ALTER TABLE "conversas_robo" ADD COLUMN "ultima_entrada_cliente_em" TIMESTAMP(3);
CREATE TABLE "modelos_meta" (
 "id" TEXT NOT NULL PRIMARY KEY, "salon_id" TEXT NOT NULL, "tipo_mensagem" TEXT NOT NULL,
 "nome" TEXT NOT NULL, "idioma" TEXT NOT NULL DEFAULT 'pt_BR', "variaveis" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
 "aprovado" BOOLEAN NOT NULL DEFAULT false,
 CONSTRAINT "modelos_meta_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "modelos_meta_salon_id_tipo_mensagem_key" ON "modelos_meta"("salon_id","tipo_mensagem");
