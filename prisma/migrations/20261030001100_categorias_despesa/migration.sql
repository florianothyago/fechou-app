ALTER TABLE "Salon" ADD COLUMN "categorias_despesa" TEXT[] NOT NULL DEFAULT ARRAY['Aluguel','Produtos','Luz e água','Internet e sistema','Contador','Limpeza e café','Outros'];
ALTER TABLE "despesas" ADD COLUMN "categoria" TEXT NOT NULL DEFAULT 'Outros';
ALTER TABLE "despesas_recorrentes" ADD COLUMN "categoria" TEXT NOT NULL DEFAULT 'Outros';
ALTER TABLE "profissionais" ADD COLUMN "chave_pix" TEXT;
CREATE TABLE "recebimentos_aluguel" (
 "id" TEXT NOT NULL PRIMARY KEY, "salon_id" TEXT NOT NULL, "profissional_id" TEXT NOT NULL,
 "mes" TEXT NOT NULL, "valor_centavos" INTEGER NOT NULL, "forma" TEXT NOT NULL,
 "registrado_por" TEXT NOT NULL, "em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "chave_idempotencia" TEXT NOT NULL, "estorno_de_id" TEXT,
 CONSTRAINT "recebimentos_aluguel_salon_id_fkey" FOREIGN KEY ("salon_id") REFERENCES "Salon"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "recebimentos_aluguel_profissional_id_fkey" FOREIGN KEY ("profissional_id") REFERENCES "profissionais"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "recebimentos_aluguel_estorno_de_id_fkey" FOREIGN KEY ("estorno_de_id") REFERENCES "recebimentos_aluguel"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "recebimentos_aluguel_salon_id_chave_idempotencia_key" ON "recebimentos_aluguel"("salon_id","chave_idempotencia");
CREATE UNIQUE INDEX "recebimentos_aluguel_estorno_de_id_key" ON "recebimentos_aluguel"("estorno_de_id");
CREATE INDEX "recebimentos_aluguel_salon_id_profissional_id_mes_idx" ON "recebimentos_aluguel"("salon_id","profissional_id","mes");
